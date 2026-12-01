'use strict';
(()=>{
  // Dimensions belong to the exact catalog variant. Motor envelopes are diameter × diameter × height.
  const sizes={
    '2600 mAh · 4S · 100C':[95,35,30],'3000 mAh · 4S · 100C':[107,35,39],
    '3700 mAh · 4S · 45C':[136,41,27],'5200 mAh · 4S · 35C':[133,45,34],
    '450 mAh · 2S · 75C':[45,24,15],'850 mAh · 3S · 45C':[60,30,22],
    '2200 mAh Short · 4S · 35C':[77,34,34],'2200 mAh · 4S · 120C':[107,34,31],
    'MN2212 V2.0 · 780 KV':[27.5,27.5,26.5],'MN2212 V2.0 · 920 KV':[27.5,27.5,26.5],
    'MN4012 · 340 KV':[44.7,44.7,32.5],
    '1404 · 3800 KV':[18.6,18.6,12.3],
    'XRotor 8A':[44.2,12.2,9.2],'XRotor 10A':[36.5,16.4,4.1],'XRotor 20A':[52.4,21.5,7],
    'XRotor 40A':[68,25,8.7],'Tribunus II 12-80A SBEC':[76.7,36.5,25.4],
    'Pixhawk 6C, plastic case':[84.8,44,12.4],'F405 V4 flight controller':[41.6,39.4,7.8],
    'Micro M10 GPS, cased':[34,28,11],'Micro M9N GPS, cased':[34,28,11],'GOKU GM10 Mini V3':[18,18,4.8],
    'RP2 V2 Nano':[13,11,7],'ER4 PWM':[30,15,5],'PM03D':[84,78,12],'PM06D':[35,35,10],
    'Camera Module 3 Standard':[25,24,11.5],'Global Shutter Camera':[38,38,19.8],
    'A8 mini gimbal camera':[55,55,70],'TFmini-S':[42,15,16],'UNIFY PRO32 DP (MMCX)':[37,28,10]
  };
  const frameSpecs={
    'GEP-MK5X O3 Standard':[225,'Squashed X'],'GEP-MK5 O4 Pro DC':[230,'Deadcat'],
    'Nazgul Evoque F7 O4 frame':[321,'Squashed X'],'X500 V2 frame kit (30120)':[500,'X']
  };
  const schematic={Battery:[105,35,32],Motor:[28,28,24],ESC:[38,17,7],'Flight controller':[36,36,7],
    Payload:[40,32,26],GNSS:[28,28,10],Receiver:[18,12,5],Telemetry:[44,24,12],Sensor:[22,18,10],
    'Power distribution':[40,40,8],'Voltage regulator':[22,18,5],'Companion computer':[65,30,6],
    Accessory:[28,24,8],'Landing gear':[114,6,50],Mount:[24,20,12],Antenna:[12,12,55],
    'Video transmitter':[38,28,8],Connector:[16,10,8]};
  const layouts=['X','Plus','Squashed X','Stretched X','Deadcat'];
  const materials=['Carbon composite','Aluminium','Nylon'];
  const fields=$('studio-fields'), camera=$('studio-camera'),viewer=aircraftPreview($('aircraft'),()=>camera.value='Orbit');
  let tab='airframe',category='Battery',exploded=false;
  const current=()=>inputs._physical||{};
  const partFor=c=>catalogParts.find(p=>p.category===c && p.name===inputs._parts?.[c]);
  const keyFor=c=>c+'|'+(partFor(c)?.name||'');
  const overrides=c=>current().envelopes?.[keyFor(c)]||{};
  function setGeometry(key,value){inputs._physical={...current(),[key]:value};persistWorksheet();}
  function setEnvelope(key,value){
    const envelopes={...current().envelopes,[keyFor(category)]:{...overrides(category),[key]:value}};
    setGeometry('envelopes',envelopes);
  }
  function envelope(c){
    const p=partFor(c), e=overrides(c);
    const estimatedVariants={'1505 · 3600 KV':[21,21,14],'X650 single landing leg':[155,9,85],
      '30° antenna mount':[16,16,24],'VL53L1X distance carrier':[18,13,4],
      'SF11/C altimeter':[50,40,25],'XT60 male/female pair (PRT-10474)':[32,16,8]};
    const base=sizes[p?.name]||estimatedVariants[p?.name]||schematic[c];
    const size=['length','width','height'].map((k,i)=>e[k]??base[i]);
    if(c==='Motor')size[1]=size[0];
    return {size,offset:['x','y','z'].map(k=>e[k]??0)};
  }
  function scene(){
    const g=current(),spec=frameSpecs[partFor('Frame')?.name], prop=partFor('Propeller');
    const span=g.span??spec?.[0]??450;
    const parts={};
    for(const c of Object.keys(schematic)){
      if(partFor(c)||['Battery','Motor','ESC','Flight controller'].includes(c)||(c==='Payload'&&inputs.load>0))parts[c]=envelope(c);
    }
    return {count:inputs.count,diam:inputs.diam*25.4,blades:g.blades??(prop?.vendor==='Gemfan'?3:2),
      span,layout:g.layout??spec?.[1]??'X',material:g.material??materials[0],
      deck:g.deck??Math.round(span*.33),breadth:g.breadth??Math.round(span*.18),
      arm:g.arm??Math.max(4,Math.round(span*.044)),thickness:g.thickness??(spec?.[0]===321?6:4),
      gear:g.gear??Math.round(span*.10),parts,exploded,focus:tab==='components'?category:''};
  }
  function draw(){
    const b=scene(),name=({2:'Bicopter',3:'Tricopter',4:'Quadcopter',6:'Hexacopter',8:'Octocopter'})[b.count]||b.count+'-rotor aircraft';
    $('aircraft-title').textContent=name+' · '+b.layout;
    $('studio-scale').textContent=number(b.span,1)+' mm span  ·  '+number(b.diam,1)+' mm prop';
    viewer.update(b);
  }
  function element(tag,text,className){
    const node=document.createElement(tag);
    if(text)node.textContent=text;if(className)node.className=className;
    return node;
  }
  function section(title){
    const block=element('div',null,'studio-group');block.append(element('h3',title));
    const grid=element('div',null,'studio-grid');block.append(grid);fields.append(block);return grid;
  }
  function caption(text){const p=element('p',text,'studio-caption');fields.append(p);return p;}
  function select(parent,title,options,value,change){
    const label=element('label',title),control=element('select');
    control.setAttribute('aria-label',title);
    for(const item of options){
      const [key,text]=Array.isArray(item)?item:[item,item];control.add(new Option(text,key));
    }
    control.value=value;control.onchange=()=>change(control.value);label.append(control);parent.append(label);
  }
  function numeric(parent,title,initial,min,max,onChange,step='any'){
    const label=element('label',title),input=element('input');input.type='number';
    Object.assign(input,{min,max,step,required:true,value:initial});input.inputMode=step===1?'numeric':'decimal';
    input.defaultValue=initial;
    input.oninput=()=>{if(input.validity.valid){input.defaultValue=input.value;onChange(input.valueAsNumber);draw();}};
    input.onblur=()=>{if(!input.validity.valid)input.value=input.defaultValue;};
    label.append(input);parent.append(label);
  }
  function shared(id,value){
    inputs[id]=value;values=calculate(inputs);persistWorksheet();renderSheet();summary();accents();inspect();compareBuilds();
  }
  function airframe(){
    const b=scene(),g=current(),frame=partFor('Frame');
    const plan=section('Configuration');
    select(plan,'Frame layout',layouts,b.layout,v=>{setGeometry('layout',v);draw();});
    numeric(plan,'Rotor count',inputs.count,cells.count.min,cells.count.max,v=>shared('count',v),1);
    const dims=section('Airframe · mm');
    for(const [key,label,min,max] of [['span','Motor-to-motor span',10,10000],['deck','Deck length',4,5000],['breadth','Deck width',4,5000],
      ['arm','Arm width',1,500],['thickness','Plate thickness',.2,100]]){
      numeric(dims,label,b[key],min,max,v=>{setGeometry(key,v);if(key==='span')syncInheritedFields();});
    }
    if(!partFor('Landing gear'))numeric(dims,'Landing height',b.gear,0,1500,v=>setGeometry('gear',v));
    function syncInheritedFields(){
      const updated=scene();
      for(const [i,key] of ['span','deck','breadth','arm','thickness','gear'].entries()){
        if(i && current()[key]===undefined && dims.children[i]){
          const control=dims.children[i].querySelector('input');control.defaultValue=control.value=updated[key];
        }
      }
    }
    const finish=section('Structure & rotors');
    select(finish,'Frame material',materials,b.material,v=>{setGeometry('material',v);draw();});
    numeric(finish,'Propeller diameter (in)',Number(inputs.diam.toFixed(5)),1,60,v=>shared('diam',v));
    numeric(finish,'Blades per rotor',b.blades,2,8,v=>setGeometry('blades',v),1);
    caption(frame?frame.name+' · '+(g.span===undefined?'Catalog wheelbase.':'Custom wheelbase.'):'Generic frame with editable dimensions.');
    caption('Rotor count and propeller diameter also update the sizing workbook. Material changes the finish. Enter measured mass in the workbook.');
  }
  function components(){
    const chooser=element('div',null,'studio-stack');fields.append(chooser);
    select(chooser,'Component type',categoryNames,category,v=>{category=v;render();});
    const options=catalogParts.filter(p=>p.category===category),part=partFor(category);
    select(chooser,'Installed component',[['','No catalog selection'],...options.map(p=>[p.name,p.vendor+' · '+p.name])],part?.name||'',v=>{
      const next=options.find(p=>p.name===v);
      applyComponent(category,v,next?.inputs||{});render();
    });
    const spec=sizes[part?.name],isFrame=category==='Frame',isProp=category==='Propeller';
    const provenance=caption('');
    function describe(){
      const modified=Object.keys(overrides(category)).some(k=>['length','width','height'].includes(k));
      let desc=modified?'Custom dimensions':spec?'Manufacturer dimensions':'Estimated dimensions';
      if(isFrame)desc=current().span!==undefined?'Custom wheelbase':part?'Manufacturer wheelbase':'Estimated wheelbase';
      if(isProp)desc=part && inputs.diam===part.inputs.diam?'Manufacturer diameter':'Worksheet diameter';
      provenance.replaceChildren(element('strong',desc));
      if(part){
        const a=element('a','Specification ↗');a.href=part.productUrl||part.url;a.target='_blank';a.rel='noopener';provenance.append(a);
      }
    }
    describe();
    if(isFrame||isProp){
      const b=scene(),grid=section(isFrame?'Frame geometry':'Rotor geometry');
      if(isFrame)numeric(grid,'Motor-to-motor span (mm)',b.span,10,10000,v=>{setGeometry('span',v);describe();});
      else numeric(grid,'Propeller diameter (in)',Number(inputs.diam.toFixed(5)),1,60,v=>{shared('diam',v);describe();});
      caption(isFrame?'Deck and arm outlines are schematic. Edit them under Airframe.':'Blade outline and thickness are schematic.');
    }else if(!scene().parts[category]){
      caption('Choose a component to place it on the aircraft.');
    }else{
      const p=envelope(category),grid=section('Envelope · mm');
      const motor=category==='Motor';
      for(const [i,key] of ['length','width','height'].entries()){
        if(motor && i===1)continue;
        numeric(grid,motor&&i===0?'Diameter':key[0].toUpperCase()+key.slice(1),p.size[i],.1,5000,v=>{setEnvelope(key,v);describe();});
      }
      if(!['ESC','Motor','Landing gear'].includes(category)){
        const offsets=section('Position offset · mm');
        for(const [i,k] of ['x','y','z'].entries())numeric(offsets,['Forward','Right','Up'][i],p.offset[i],-5000,5000,v=>setEnvelope(k,v));
      }
      const actions=element('div',null,'studio-controls'),reset=element('button','Restore default geometry');
      reset.onclick=()=>{const envelopes={...current().envelopes};delete envelopes[keyFor(category)];setGeometry('envelopes',envelopes);render();};
      actions.append(reset);fields.append(actions);
      caption('Mounting positions are illustrative. Catalog parts share the selection used in the sizing workbook.');
    }
  }
  function render(){
    fields.replaceChildren();
    $('geo-tab').setAttribute('aria-pressed',String(tab==='airframe'));$('parts-tab').setAttribute('aria-pressed',String(tab==='components'));
    if(tab==='airframe')airframe();else components();draw();
  }
  $('geo-tab').onclick=()=>{tab='airframe';render();};
  $('parts-tab').onclick=()=>{tab='components';render();};
  camera.onchange=()=>viewer.camera(camera.value);
  $('studio-explode').onclick=()=>{
    exploded=!exploded;$('studio-explode').setAttribute('aria-pressed',String(exploded));viewer.fit();draw();
  };
  $('zoom-in').onclick=()=>viewer.magnify(1.2);$('zoom-out').onclick=()=>viewer.magnify(1/1.2);
  $('fit-camera').onclick=()=>viewer.fit();
  document.addEventListener('rotorlab:view',e=>{if(e.detail.view==='physical'){viewer.fit();render();}});
  if(location.hash==='#studio')showView('physical');
})();
