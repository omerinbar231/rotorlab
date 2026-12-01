'use strict';

// Only exact catalog variants with documented ratings enter a hard check.
// Each fact inherits the manufacturer's URL on its catalog record.
const fitFacts = {
  'MN2212 V2.0 · 780 KV':{series:[2,4]}, 'MN2212 V2.0 · 920 KV':{series:[2,4]},
  'MN4012 · 340 KV':{series:[4,8]}, '1404 · 3800 KV':{series:[3,4]}, '1505 · 3600 KV':{series:[3,4]},
  'XRotor 8A':{series:[2,2],amps:8},'XRotor 10A':{series:[2,3],amps:10},
  'XRotor 20A':{series:[3,4],amps:20},'XRotor 40A':{series:[2,6],amps:40},
  'Tribunus II 12-80A SBEC':{amps:80,throttle:['PWM'],throttleSource:{name:'Tribunus II input specifications',url:'https://www.scorpionsystem.com/files/download/Tribunus%20II%20Instructions%20-%20220922.pdf'}},
  PM03D:{monitor:'I²C',series:[2,6],amps:60,rails:[[5.2,3]]},PM06D:{monitor:'I²C',series:[2,14],amps:70,rails:[[5.2,3]]},
  'D24V22F5':{volts:[5.3,36],rails:[[5,null]]},
  'PDB-XT60 with connector':{rails:[[5,null],[12,null]]},

  'Pixhawk 6C, plastic case':{outputs:16,throttle:['PWM'],monitor:'Analog'},
  'F405 V4 flight controller':{outputs:8,rails:[[5,3],[4.5,1],[3.3,0.5]]},
  'Micro M10 GPS, cased':{volts:[4.7,5.2]},'Micro M9N GPS, cased':{volts:[4.7,5.2]},
  'RP2 V2 Nano':{nominal:5},'SiK V3, 100 mW':{nominal:5},
  'SF11/C altimeter':{nominal:5},'Atlatl HV V2':{volts:[7,28],rf:'MMCX'},
  'UNIFY PRO32 DP (MMCX)':{volts:[6,25],rf:'MMCX'},'Triumph Pro RHCP MMCX 90°':{rf:'MMCX'},
  'Triumph Pro LHCP U.FL':{rf:'U.FL'},
  'X500 V2 frame kit (30120)':{bolts:['16×16','19×19']},'Nazgul Evoque F7 O4 frame':{bolts:['19×19']},
  'X500 V2 single landing leg':{frame:'X500 V2'},'X650 single landing leg':{frame:'X650'},
  'X500 V2 depth-camera mount':{frame:'X500 V2'}
};

const fitStates={conflict:['×','Mismatch'],pass:['✓','Match']};
const fact=p=>fitFacts[p?.name]||{};
const powerConsumers=['GNSS','Sensor','Receiver','Telemetry','Payload','Video transmitter','Companion computer','Accessory','Voltage regulator'];
const throttleModes=['PWM','OneShot125','DShot150','DShot300','DShot600'];
const measureFields={
  usableOutputs:['Usable motor outputs','outputs'],signal:['Configured throttle protocol','',throttleModes],
  shaft:['Shaft diameter','mm'],bore:['Hub bore','mm'],
  bolt:['Motor bolt pattern','',['12×12','16×16','16×19','19×19','25×25']],
  packPlug:['Plug family','',['XT30','XT60','XT90','EC5']]
};
const fieldsBySlot={'Flight controller':['usableOutputs','signal'],ESC:['signal'],Frame:['bolt'],Motor:['shaft','bolt'],Propeller:['bore'],Battery:['packPlug'],'Power distribution':['packPlug']};
function buildParts(build,candidate){
  const parts=Object.fromEntries(catalogParts.filter(p=>build._parts?.[p.category]===p.name).map(p=>[p.category,p]));
  if(candidate)parts[candidate.category]=candidate;
  return parts;
}
function availableRails(parts){
  const rails=[];
  for(const slot of ['Flight controller','Voltage regulator','Power distribution']){
    const source=parts[slot];
    for(const [v,a] of fact(source).rails||[])rails.push({key:source.name+' '+v+' V',v,a,source});
  }
  return rails;
}
function mainFit(rows){return rows.find(r=>r.state==='conflict')||rows[0];}

function partFit(build,part){
  const parts=buildParts(build,part),rows=[];
  const battery=parts.Battery,board=parts['Power distribution'];
  const wiring=p=>build._wiring?.[p.name]||{};
  const measurement=(p,id)=>build._observations?.[p?.name]?.[id];
  function check(ok,label,detail,...ends){
    if(ends.includes(part))rows.push({state:ok?'pass':'conflict',label,detail,sources:ends});
  }
  // These are direct hardware comparisons. Use the linked part's published rating,
  // including when the worksheet contains a separate what-if value.
  for(const device of [parts.Motor,parts.ESC,board]){
    const range=fact(device).series;
    if(!battery||!range)continue;
    const s=battery.inputs.series;
    check(s>=range[0] && s<=range[1],device.category+' voltage',
      battery.name+' supplies '+s+'S LiPo. '+device.name+' accepts '+range.join('–')+'S.',battery,device);
  }
  const fc=parts['Flight controller'],esc=parts.ESC;
  if(fc && fact(fc).outputs && Number.isInteger(build.count)){
    const hardware=fact(fc).outputs,entered=measurement(fc,'usableOutputs');
    const configured=Number.isInteger(entered) && entered>=0 && entered<=hardware;
    const count=configured?entered:hardware;
    check(build.count<=count,'Motor outputs',build.count+' motors / '+count+(configured?' usable outputs in this build.':' physical outputs on '+fc.name+'. Enter the usable count if outputs are reserved.'),fc);
  }
  if(fc && esc){
    const tx=measurement(fc,'signal'),rx=measurement(esc,'signal');
    const txSet=throttleModes.includes(tx),rxSet=throttleModes.includes(rx);
    const output=txSet?[tx]:fact(fc).throttle||[],input=rxSet?[rx]:fact(esc).throttle||[];
    const shared=output.some(mode=>input.includes(mode));
    // A shared mode proves a match. An incomplete capability list cannot prove a mismatch.
    if(shared || (txSet && input.length && (rxSet || fact(esc).throttleSource))){
      const refs=[fc,esc];
      if(!rxSet && fact(esc).throttleSource)refs.push(fact(esc).throttleSource);
      check(shared,'Throttle protocol',fc.name+' · '+output.join(' / ')+(txSet?' (configured)':' (documented)')+' → '+esc.name+' · '+input.join(' / ')+(rxSet?' (configured).':' (documented input).'),...refs);
    }
  }
  if(fact(fc).monitor && fact(board).monitor){
    check(fact(fc).monitor===fact(board).monitor,'Power monitor signal',board.name+' sends '+fact(board).monitor+' data. '+fc.name+' accepts '+fact(fc).monitor+' data at its POWER port.',board,fc);
  }
  const need=build._observations?.['@build']||{};
  const continuous=(p,demand,limit,label)=>{
    if(p && Number.isFinite(demand) && demand>0 && Number.isFinite(limit))
      check(demand<=limit,label,demand+' A required by this build / '+number(limit)+' A continuous rating on '+p.name+'.',p);
  };
  continuous(parts.ESC,need.escAmps,fact(parts.ESC).amps,'ESC current');
  continuous(board,need.packAmps,fact(board).amps,'Board current');
  if(battery)continuous(battery,need.packAmps,battery.inputs.capacity/1000*battery.inputs.cRate,'Pack current');

  const rails=availableRails(parts);
  const loads=Object.values(parts).filter(p=>powerConsumers.includes(p.category));
  for(const p of loads){
    const rail=wiring(p).rail;
    const supply=rails.find(r=>r.key===rail && r.source!==p);
    const device=fact(p),range=device.volts;
    if(supply && range)check(supply.v>=range[0] && supply.v<=range[1],'Supply voltage',
      supply.key+' → '+p.name+' accepts '+range.join('–')+' V.',p,supply.source);
    else if(supply && device.nominal===supply.v)check(true,'Nominal voltage',
      supply.key+' → '+p.name+' specifies '+device.nominal+' V nominal.',p,supply.source);
    if(rail==='Battery' && battery && range){
      const full=battery.inputs.series*4.2;
      check(full>=range[0] && full<=range[1],'Full-charge voltage',
        number(full)+' V at full charge (4.2 V/cell) → '+p.name+' accepts '+range.join('–')+' V.',battery,p);
    }
  }
  for(const rail of rails){
    const assigned=loads.filter(p=>p!==rail.source && wiring(p).rail===rail.key);
    if(!assigned.length||!rail.a)continue;
    const known=assigned.filter(p=>Number.isFinite(wiring(p).amps) && wiring(p).amps>=0);
    const sum=known.reduce((n,p)=>n+wiring(p).amps,0);
    if(sum>rail.a || known.length===assigned.length)
      check(sum<=rail.a,'Rail current',number(sum)+' A of entered loads / '+rail.a+' A on '+rail.key+'.',rail.source,...assigned);
  }

  const antenna=parts.Antenna,vtx=parts['Video transmitter'];
  if(fact(antenna).rf && fact(vtx).rf)
    check(fact(antenna).rf===fact(vtx).rf,'RF connector',vtx.name+' · '+fact(vtx).rf+' ↔ '+antenna.name+' · '+fact(antenna).rf+'. Direct connector family.',vtx,antenna);
  if(board && battery){
    const plug=measurement(battery,'packPlug')||(battery.vendor==='Ovonic'?'XT60':null);
    const socket=measurement(board,'packPlug')||(['PM06D','PM03D','PDB-XT60 with connector'].includes(board.name)?'XT60':null);
    if(plug && socket)check(plug===socket,'Plug family',battery.name+' · '+plug+' ↔ '+board.name+' · '+socket+'.',battery,board);
  }
  const shaft=measurement(parts.Motor,'shaft'), bore=measurement(parts.Propeller,'bore');
  if(Number.isFinite(shaft) && Number.isFinite(bore))check(shaft===bore,'Hub diameter',
    shaft+' mm measured shaft / '+bore+' mm measured bore. Direct fit.',parts.Motor,parts.Propeller);
  const pattern=measurement(parts.Motor,'bolt'),framePattern=measurement(parts.Frame,'bolt');
  const patterns=framePattern?[framePattern]:fact(parts.Frame).bolts;
  if(pattern && patterns)check(patterns.includes(pattern),'Bolt spacing',
    'Motor: '+pattern+' mm. Frame: '+patterns.join(' or ')+' mm.',parts.Frame,parts.Motor);
  for(const accessory of [parts['Landing gear'],parts.Mount]){
    const family=fact(accessory).frame;
    if(family && parts.Frame?.name.startsWith(family))check(true,'Frame mount',
      accessory.name+' is listed for '+family+'.',parts.Frame,accessory);
  }
  return rows;
}
