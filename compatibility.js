'use strict';

// Only exact catalog variants with documented ratings enter a hard check.
// Each fact inherits the manufacturer's URL on its catalog record.
const fitFacts = {
  'MN2212 V2.0 · 780 KV':{series:[2,4]}, 'MN2212 V2.0 · 920 KV':{series:[2,4]},
  'MN4012 · 340 KV':{series:[4,8]}, '1404 · 3800 KV':{series:[3,4]}, '1505 · 3600 KV':{series:[3,4]},
  'XRotor 8A':{series:[2,2],amps:8},'XRotor 10A':{series:[2,3],amps:10},
  'XRotor 20A':{series:[3,4],amps:20},'XRotor 40A':{series:[2,6],amps:40},
  'Tribunus II 12-80A SBEC':{amps:80},
  PM03D:{series:[2,6],amps:60,rails:[[5.2,3]],digital:true},PM06D:{series:[2,14],amps:70,rails:[[5.2,3]],digital:true},
  'D24V22F5':{volts:[5.3,36],rails:[[5,null]]},
  'PDB-XT60 with connector':{channels:6,rails:[[5,null],[12,null]]},
  'Pixhawk 6C, plastic case':{analog:true,outputs:16,ports:['TELEM1','TELEM2','TELEM3','GPS1','GPS2']},
  'F405 V4 flight controller':{outputs:8,ports:['UART1','UART2','UART3','UART6'],rails:[[5,3],[4.5,1],[3.3,0.5]]},
  'Micro M10 GPS, cased':{volts:[4.7,5.2],serial:true},'Micro M9N GPS, cased':{volts:[4.7,5.2],serial:true},
  'RP2 V2 Nano':{nominal:5,serial:true},'SiK V3, 100 mW':{nominal:5,serial:true},
  'SF11/C altimeter':{nominal:5},'Atlatl HV V2':{volts:[7,28],rf:'MMCX'},
  'UNIFY PRO32 DP (MMCX)':{volts:[6,25],rf:'MMCX'},'Triumph Pro RHCP MMCX 90°':{rf:'MMCX'},
  'Triumph Pro LHCP U.FL':{rf:'U.FL'},
  'X500 V2 single landing leg':{frame:'X500 V2'},'X650 single landing leg':{frame:'X650'},
  'X500 V2 depth-camera mount':{frame:'X500 V2'}
};
const fitNotes={
  Battery:['Power path','Check pack leads, connector rating and burst duration.'],
  Motor:['Motor mount','Check bolt spacing, screw depth and shaft or hub against the chosen frame and propeller.'],
  Propeller:['Clearance','Measure adjacent rotor spacing and body clearance. Check hub attachment and rotation.'],
  ESC:['Control signal','Confirm the ESC and flight firmware support the same output protocol and timing.'],
  Frame:['Installation','Check usable battery bay, electronics stack height and mounting patterns.'],
  'Flight controller':['Firmware','Confirm motor layout, signal protocol, pinout and firmware target.'],
  Receiver:['Radio link','Check the ground transmitter, RF band, firmware version and controller protocol.'],
  Telemetry:['Ground radio','Check the ground radio variant, band and settings.'],
  GNSS:['Data bus','Verify cable pinout, compass bus and firmware driver.'],
  Sensor:['Interface','Verify sensor driver, bus, address and signal levels.'],
  'Video transmitter':['Video link','Check camera format, ground receiver and operating channel.'],
  Antenna:['RF link','Check frequency and ground antenna polarization.'],
  'Companion computer':['Host interface','Check device interface, cable and supported driver.'],
  Payload:['Payload fit','Confirm host, mount, power and movement clearance.'],
  Connector:['Harness','Verify mating contacts, polarity, wire gauge and current rating.'],
  'Landing gear':['Clearance','Check ground clearance with the installed payload.'],
  Mount:['Mount geometry','Verify attachment, payload dimensions and travel.'],
  Accessory:['Interface','Verify host platform, pinout and shared bus resources.'],
  'Power distribution':['Wiring','Check connector, harness and individual branch current ratings.'],
  'Voltage regulator':['Thermal limit','Check continuous rail current at the actual input voltage and cooling.']
};
const fitStates={
  conflict:['×','Conflict'], warning:['△','Estimate'], condition:['◇','Conditional'],
  pass:['✓','Checked'], unknown:['?','Needs data'], estimate:['≈','Estimate']
};
const fact=p=>fitFacts[p?.name]||{};
function buildParts(build,candidate){
  const selected=Object.fromEntries(catalogParts.filter(p=>build._parts?.[p.category]===p.name).map(p=>[p.category,p]));
  if(candidate)selected[candidate.category]=candidate;
  return selected;
}
function availableRails(parts){
  const rails=[];
  for(const slot of ['Flight controller','Voltage regulator','Power distribution']){
    const source=parts[slot];
    for(const [v,a] of fact(source).rails||[]) rails.push({key:source.name+' '+v+' V',v,a,source});
  }
  return rails;
}
const powerConsumers=['GNSS','Sensor','Receiver','Telemetry','Payload','Video transmitter','Companion computer','Accessory'];
function partFit(build,part){
  const slot=part.category, parts=buildParts(build,part);
  const model=calculate(build._parts?.[slot]===part.name?build:{...build,...part.inputs});
  const rows=[];
  function add(state,label,detail,...sources){rows.push({state,label,detail,sources:sources.filter(Boolean)});}
  const relevant=(...cats)=>cats.includes(slot);
  const battery=parts.Battery,fc=parts['Flight controller'],board=parts['Power distribution'];
  const packExact=battery && model.series===battery.inputs.series && model.cellV===battery.inputs.cellV;
  const powertrain=['Battery','ESC','Motor','Propeller'];
  for(const key of ['Motor','ESC','Power distribution']){
    if(!relevant('Battery',key))continue;
    const device=parts[key],range=fact(device).series;
    if(!device||!range){add('unknown',key+' voltage','Choose a part with a published LiPo cell-count range.',device);continue;}
    const ok=model.series>=range[0] && model.series<=range[1];
    add(packExact?(ok?'pass':'conflict'):(ok?'estimate':'warning'),key+' voltage',
      (packExact?battery.name:'Worksheet battery')+' · '+model.series+'S → '+device.name+' rated '+range.join('–')+'S LiPo.',battery,device);
  }
  if(relevant('Flight controller','ESC') && fc){
    add(model.count<=fact(fc).outputs?'pass':'conflict','Motor outputs',model.count+' rotor signals / '+fact(fc).outputs+' physical outputs on '+fc.name+'. Firmware mapping is a separate check.',fc);
  }
  if(relevant('Power distribution','ESC') && fact(board).channels){
    add(model.count<=fact(board).channels?'pass':'conflict','ESC branches',model.count+' ESCs / '+fact(board).channels+' distribution outputs.',board);
  }
  if(relevant('Power distribution','Flight controller') && board && fc && fact(board).digital && fact(fc).analog){
    add('conflict','Power telemetry',board.name+' uses digital monitoring. '+fc.name+' has analog power-module inputs. This check concerns monitoring through the standard power port.',board,fc);
  }
  if(relevant(...powertrain,'Power distribution')){
    const limits=[['Battery',model.packLimit,model.designPackI],['Power distribution',fact(board).amps,model.designPackI]];
    for(const [key,limit,demand] of limits){
      if(parts[key] && limit)add(demand>limit?'warning':'estimate',key+' current',
        number(demand)+' A predicted at required thrust / '+number(limit)+' A continuous. Pack-side worksheet estimate at nominal voltage.',parts[key]);
    }
    if(parts.ESC && relevant(...powertrain))add('unknown','ESC current','Compare measured current at the exact pack, motor and propeller operating point with the ESC rating'+(fact(parts.ESC).amps?' ('+fact(parts.ESC).amps+' A continuous).':'.'),parts.ESC);
    if(parts.Propeller?.vendor==='APC' && relevant(...powertrain)){
      const prop=parts.Propeller,limit=105000/prop.inputs.diam, rpm=model.rpm*Math.sqrt(model.ratio);
      add(rpm>limit?'warning':'estimate','Propeller RPM',number(rpm,0)+' rpm predicted at required thrust / '+number(limit,0)+' rpm APC MR suggested limit.',{name:'APC RPM limits',url:'https://www.apcprop.com/technical-information/rpm-limits/'},prop);
    }
    if(relevant(...powertrain))add(model.timeMargin<0||model.massMargin<0?'warning':'estimate','Mission',number(model.time,1)+' min estimated / '+number(model.duration)+' min target. '+number(model.total)+' g / '+number(model.ceiling)+' g mass limit. Uses the working mass budget.');
  }
  for(const role of ['Accessory','Sensor']){
    const deck=parts[role];
    if(deck?.vendor==='Bitcraze' && fc && relevant(role,'Flight controller')){
      add('condition','Deck interface',deck.name+' requires a Crazyflie expansion interface. Verify an interface adapter and firmware driver for '+fc.name+'.',deck,fc);
    }
  }
  if(relevant('Antenna','Video transmitter')){
    const a=parts.Antenna,v=parts['Video transmitter'];
    if(a && v)add(fact(a).rf===fact(v).rf?'pass':'conflict','RF connector',v.name+' · '+fact(v).rf+' ↔ '+a.name+' · '+fact(a).rf+'. Direct connection.',a,v);
    else add('unknown','RF connector','Select both a video transmitter and antenna.');
  }
  for(const key of ['Landing gear','Mount']){
    if(!relevant('Frame',key) || !parts[key])continue;
    const family=fact(parts[key]).frame;
    if(family && parts.Frame)add(parts.Frame.name.startsWith(family)?'pass':'condition','Frame attachment',
      parts[key].name+' is listed for '+family+'. Selected frame: '+parts.Frame.name+'. Other installations need a verified mounting drawing.',parts[key],parts.Frame);
  }
  if(relevant('Propeller','Frame') && parts.Frame?.name==='GEP-MK5X O3 Standard' && parts.Propeller){
    add('unknown','Blade envelope',parts.Frame.name+' is listed for the 5-inch class; selected diameter '+number(model.diam,2)+' in. Check actual swept clearance.',parts.Frame,parts.Propeller);
  }
  if(relevant('Payload','Companion computer') && parts.Payload?.vendor==='Raspberry Pi' && parts['Companion computer']){
    add('condition','Camera cable','Verify the Pi Zero camera cable and CSI socket on the exact host revision.',parts.Payload,parts['Companion computer']);
  }
  const originalParts=buildParts(build);
  const replacedSource=originalParts[slot];
  const rails=availableRails(parts);
  const wiring=p=>build._wiring?.[p?.name]||{};
  const consumers=Object.values(parts).filter(p=>powerConsumers.includes(p.category));
  for(const p of consumers){
    const {rail,port}=wiring(p);
    const supply=rails.find(r=>r.key===rail);
    const fromPack=rail==='Battery';
    if(rail && !supply && replacedSource && availableRails({[slot]:replacedSource}).some(r=>r.key===rail)){
      add('condition','Reassign supply',p.name+' uses '+rail+'. Choose an output on the replacement.',p,part);
    }
    const using=slot===p.category||supply?.source.category===slot||(fromPack && slot==='Battery');
    if(using){
      const f=fact(p);
      if((!supply && !fromPack)||(!f.volts && !f.nominal))add('unknown',p.category+' supply','Assign a supply and verify the device input voltage range.',p);
      else if(fromPack && !packExact)add('unknown','Pack voltage','Select the actual LiPo pack to check full-charge voltage.',p);
      else{
        const voltage=fromPack?model.series*4.2:supply.v,range=f.volts||[f.nominal,f.nominal];
        const ok=voltage>=range[0] && voltage<=range[1];
        const state=ok?'pass':(f.nominal?'condition':'conflict');
        add(state,p.category+' supply',(fromPack?'LiPo full charge':supply.key)+' · '+number(voltage)+' V → '+p.name+' · '+range.join('–')+' V'+(f.nominal?' nominal.':'.'),p,supply?.source||battery);
        if(fromPack){
          const low=build._observations?.[battery?.name]?.lowV;
          if(low==null)add('unknown','Low battery voltage','Enter the minimum loaded pack voltage in the battery measurements.',p);
          else if(low>voltage)add('condition','Pack measurement','Minimum loaded voltage exceeds full-charge voltage. Recheck the entered measurement.',battery);
          else add(low<range[0]?(f.nominal?'condition':'conflict'):'pass','Low battery voltage',number(low)+' V entered minimum / '+range[0]+' V device input.',p);
        }
      }
    }
    if(fact(p).serial && relevant('Flight controller',p.category)){
      const ports=fact(fc).ports||[];
      const peers=consumers.filter(d=>d!==p && wiring(d).port===port && fact(d).serial);
      if(!port || !fc)add('unknown',p.category+' port','Choose a flight controller and assign a serial port.',p);
      else add(!ports.includes(port)||peers.length?'conflict':'pass',p.category+' port',
        p.name+' → '+port+(peers.length?' also assigned to '+peers.map(q=>q.name).join(', '):ports.includes(port)?' · available serial port. Verify pinout and firmware.':' · absent on this controller.'),fc,p);
    }
  }
  for(const rail of rails){
    const loads=consumers.filter(p=>wiring(p).rail===rail.key);
    if(!loads.length || (!loads.some(p=>p.category===slot) && slot!==rail.source.category))continue;
    const known=loads.filter(p=>Number.isFinite(wiring(p).amps));
    const sum=known.reduce((n,p)=>n+wiring(p).amps,0);
    const state=rail.a && sum>rail.a?'conflict':!rail.a||known.length<loads.length?'unknown':'estimate';
    add(state,'Shared rail',rail.key+' · '+number(sum)+' A entered across '+known.length+'/'+loads.length+' assigned loads. '+(rail.a?rail.a+' A rail rating.':'Check the regulator’s rating at operating temperature.'),rail.source,...loads);
  }
  const regulator=parts['Voltage regulator'];
  if(relevant('Battery','Voltage regulator') && fact(regulator).volts && packExact){
    const high=model.series*4.2;
    add(high>fact(regulator).volts[1]?'conflict':'pass','Pack → regulator',number(high)+' V at full charge / '+fact(regulator).volts[1]+' V maximum if this regulator is pack-fed.',battery,regulator);
  }
  measurementChecks(build,parts,part,model,add);
  const note=fitNotes[slot];if(note)add('unknown',...note,part);
  return rows;
}
function mainFit(rows){
  for(const state of ['conflict','warning','condition','pass','unknown','estimate']){
    const row=rows.find(r=>r.state===state);if(row)return row;
  }
}
/* Installation dimensions are build-specific. All linear values are millimetres,
   measured in the installed orientation. Missing measurements stay unverified. */
const measureFields={
  signal:['Configured ESC signal','',['PWM','OneShot125','DShot150','DShot300','DShot600']],
  clearance:['Usable rotor diameter','mm'], shaft:['Propeller mounting shaft','mm'], bore:['Propeller hub bore','mm'],
  bolt:['Motor bolt pattern','',['12×12','16×16','16×19','19×19','25×25']],
  trayL:['Usable tray length','mm'],trayW:['Usable tray width','mm'],trayH:['Usable tray height','mm'],
  length:['Installed pack length','mm'],width:['Installed pack width','mm'],height:['Installed pack height','mm'],
  groundBand:['Ground radio band','',['2.4 GHz','868 MHz','915 MHz']],groundRadio:['Ground radio system','',['ExpressLRS','Other']],
  groundPol:['Ground antenna polarization','',['RHCP','LHCP','Linear']],
  packPlug:['Mating connector family','',['XT30','XT60','XT90','EC5']],
  wireLimit:['Harness continuous limit','A'],lowV:['Minimum loaded pack voltage','V'],
  hostBus:['Camera interface','',['CSI-2','USB','Ethernet']],groundClear:['Available payload drop','mm'],payloadDrop:['Installed payload drop','mm']
};
const fieldsBySlot={
  ESC:['signal'],'Flight controller':['signal'],Frame:['clearance','bolt','trayL','trayW','trayH'], Motor:['shaft','bolt'], Propeller:['bore'],
  Battery:['length','width','height','packPlug','lowV'], 'Power distribution':['packPlug','wireLimit'],
  Receiver:['groundBand','groundRadio'],Antenna:['groundPol'], 'Landing gear':['groundClear'],
  Payload:['payloadDrop','hostBus'],'Companion computer':['hostBus']
};
function measurementChecks(build,parts,part,model,add){
  const slot=part.category;
  const read=(p,k)=>build._observations?.[p?.name]?.[k];
  const match=(a,b)=>slot===a||slot===b;
  function measuredPair(a,b,ka,kb,label,kind,bValue){
    if(!match(a,b))return;
    const left=read(parts[a],ka),right=bValue??read(parts[b],kb);
    if(left==null||right==null){add('unknown',label,'Record '+measureFields[ka][0].toLowerCase()+' for '+a+' and '+measureFields[kb][0].toLowerCase()+' for '+b+'.');return;}
    const ok=kind==='space'?left>=right:left===right;
    const state=ok?'pass':kind==='adapter'?'condition':'conflict';
    add(state,label,'Build measurements · '+a+': '+left+' / '+b+': '+right+' '+measureFields[ka][1]+'. '+(kind==='adapter'?'Direct mating check; a separately verified adapter may be required.':'Checked in the recorded installation orientation.'));
  }
  if(match('Frame','Propeller') && parts.Propeller){
    const clear=read(parts.Frame,'clearance'), diameter=parts.Propeller.inputs.diam*25.4;
    if(clear!=null)add(diameter>clear?'conflict':'pass','Rotor clearance',number(diameter)+' mm catalog diameter / '+clear+' mm measured usable diameter with clearance allowance.',parts.Propeller);
    else add('unknown','Rotor clearance','Enter usable rotor diameter on the frame, including the required gap and body clearance.');
  }
  measuredPair('Motor','Propeller','shaft','bore','Hub fit','adapter');
  measuredPair('Frame','Motor','bolt','bolt','Motor bolts','adapter');
  for(const [tray,pack] of [['trayL','length'],['trayW','width'],['trayH','height']]){
    measuredPair('Frame','Battery',tray,pack,measureFields[tray][0],'space');
  }
  measuredPair('Landing gear','Payload','groundClear','payloadDrop','Ground clearance','space');
  measuredPair('Companion computer','Payload','hostBus','hostBus','Camera interface','equal');
  if(match('Battery','Power distribution') && parts.Battery && parts['Power distribution']){
    const board=parts['Power distribution'];
    const plug=read(parts.Battery,'packPlug')||(parts.Battery.vendor==='Ovonic'?'XT60':null);
    const socket=read(board,'packPlug')||(['PM06D','PM03D','PDB-XT60 with connector'].includes(board.name)?'XT60':null);
    if(plug&&socket)add(plug===socket?'pass':'condition','Plug family',plug+' ↔ '+socket+'. Verify contact gender, polarity and current rating.',board,parts.Battery);
    const amps=read(board,'wireLimit');
    if(amps!=null)add(model.designPackI>amps?'warning':'estimate','Harness current',number(model.designPackI)+' A predicted / '+amps+' A entered continuous limit.');
  }
  if(match('Flight controller','ESC')){
    const signal=read(parts['Flight controller'],'signal'), accepted=read(parts.ESC,'signal');
    if(signal && accepted)add(signal===accepted?'pass':'condition','ESC signal','Controller output '+signal+' / ESC input configured for '+accepted+'. Match the configured protocols.',parts.ESC,parts['Flight controller']);
  }
  if(slot==='Receiver' && part.vendor==='RadioMaster'){
    for(const [key,val] of [['groundBand','2.4 GHz'],['groundRadio','ExpressLRS']]){
      const ground=read(part,key);
      if(ground)add(ground===val?'pass':'conflict',measureFields[key][0],val+' receiver / '+ground+' ground transmitter (entered).',part);
    }
  }
  if(slot==='Antenna'){
    const ground=read(part,'groundPol');
    if(ground){const local=part.name.includes('RHCP')?'RHCP':'LHCP';add(local===ground?'pass':'condition','Polarization',local+' airborne / '+ground+' ground antenna. A mismatch reduces received signal.',part);}
  }
}
