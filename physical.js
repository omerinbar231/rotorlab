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
  let stressMode=true,lockedLimit=null,probe=.25;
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
    const small={Motor:[20,20,15],Battery:[62,30,21],ESC:[22,12,5],'Flight controller':[25,25,5],Payload:[20,18,15]};
    const compactFrame=['freestyle','camera','cine'].includes(current().buildType);
    const base=sizes[p?.name]||estimatedVariants[p?.name]||(!p&&compactFrame&&small[c])||schematic[c];
    const size=['length','width','height'].map((k,i)=>e[k]??base[i]);
    if(c==='Motor')size[1]=size[0];
    return {size,name:p?.name,offset:['x','y','z'].map(k=>e[k]??0)};
  }
  function scene(){
    const g=current(),spec=frameSpecs[partFor('Frame')?.name], prop=partFor('Propeller');
    const span=g.span??spec?.[0]??450;
    const parts={};
    for(const c of Object.keys(schematic)){
      if(partFor(c)||['Battery','Motor','ESC','Flight controller'].includes(c)||(c==='Payload'&&inputs.load>0))parts[c]=envelope(c);
    }
    const isX500=spec?.[0]===500;
    const family=Object.hasOwn(frameTypes,g.family)?g.family:isX500?'tube':'plate';
    const material=g.material??materials[0];
    const catalogDeck=isX500 && family==='tube';
    const data={family,buildType:g.buildType,guardGap:g.guardGap??3.05,guardHeight:g.guardHeight??15,railGap:g.railGap??17,rotatingWeight:(inputs.motorG+inputs.propG)*.00980665,escWeight:inputs.escG*.00980665,
      stress:tab==='mechanics'&&stressMode,thrust:values.thrust,study:tab==='mechanics',
      armHeight:family==='lattice'?(g.railHeight??13):family==='fork'?(g.sparHeight??6):(g.armHeight??g.thickness??(spec?.[0]===321?6:5)),
      outer:g.outer??16,wall:g.wall??1.5,spread:g.spread??Math.min(40,span*.09),
      modulus:g.modulus??({'Carbon composite':55,Aluminium:69,Nylon:2}[material]??55),
      count:inputs.count,diam:inputs.diam*25.4,blades:g.blades??(prop?.vendor==='Gemfan'?3:2),
      span,layout:g.layout??spec?.[1]??'X',material,
      deck:g.deck??(catalogDeck?144:Math.round(span*.33)),breadth:g.breadth??(catalogDeck?144:Math.round(span*.18)),
      arm:family==='lattice'?(g.railWidth??4):family==='fork'?(g.sparWidth??9):(g.arm??Math.max(4,Math.round(span*.044))),thickness:g.thickness??(catalogDeck?2:3),
      gear:g.gear??Math.round(span*.10),parts,exploded,focus:tab==='components'?category:''};
    data.response=frameResponse(data,frameGeometry(data));
    const r=data.response;
    data.limit=lockedLimit??(r.stress||1);data.probe=probe;
    data.amplification=r.error||!r.delta?1:Math.min(g.bendScale??25,.22*r.L/r.delta);
    return data;
  }
  function draw(){
    const b=scene(),name=({2:'Bicopter',3:'Tricopter',4:'Quadcopter',6:'Hexacopter',8:'Octocopter'})[b.count]||b.count+'-rotor aircraft';
    $('aircraft-title').textContent=tab==='mechanics'?frameTypes[b.family].name:name+' · '+b.layout;
    $('studio-scale').textContent=number(b.span,1)+' mm span  ·  '+number(b.diam,1)+' mm prop';
    $('studio-explode').hidden=b.study;
    $('studio-kind').textContent=b.stress?'Steady hover · stress field':b.study?'Steady hover · deflection':'Assembly view';
    $('stress-legend').hidden=!b.stress||!!b.response.error;
    if(b.study)mechanicalReadings(b);
    const mount=$('component-mount');
    if(mount){
      const loc={Battery:'Strapped to the upper deck',Motor:'On each motor shoe',ESC:'On a saddle along each arm',
        Payload:frameGeometry(b).noseCamera?'Between the front camera plates':'Suspended below the lower deck',
        GNSS:'On the rear mast',Antenna:'On the rear bracket',Sensor:'Below the nose',Mount:'Under the payload',
        Connector:'At the rear deck edge','Landing gear':'Under the lower deck'};
      mount.textContent='Default mount · '+(loc[category]||'On spacers inside the electronics bay');
    }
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
  function framePicker(b){
    const wrap=element('div',null,'frame-options');
    for(const [id,type] of Object.entries(frameTypes)){
      const button=element('button');button.setAttribute('aria-pressed',String(id===b.family));
      const shapes={lattice:'<path d="M9 22l38-14 3 12-38 14z M15 24l5 4 2-7zm11-4 5 5 2-8zm12-5 5 5 2-8z" fill-rule="evenodd"/>',plate:'<path d="M12 25L45 12l3 6-33 13z"/>',
        tube:'<path d="M12 24l30-12 4 8-30 12z"/><ellipse cx="44" cy="16" rx="4.5" ry="5.5" fill="white" stroke="currentColor" stroke-width="2"/>',
        fork:'<path d="M10 17l37-6 1 4-34 6zm5 12 31-17 2 3-31 19z"/>'};
      button.innerHTML='<svg aria-hidden="true" viewBox="0 0 58 40"><g fill="currentColor">'+shapes[id]+'</g></svg>';
      button.append(element('span',type.name));button.onclick=()=>{setGeometry('family',id);viewer.fit();render();};
      wrap.append(button);
    }
    fields.append(wrap);
  }
  function sectionControls(b){
    const grid=section(frameTypes[b.family].name+' section · mm');
    const dimensions=b.family==='lattice'?[['railWidth','arm','Side rail width'],['railHeight','armHeight','Side rail height'],['railGap','railGap','Rail centre spacing']]:b.family==='tube'?[['outer','outer','Outside diameter'],['wall','wall','Wall thickness']]:
      b.family==='fork'?[['sparWidth','arm','Single spar width'],['sparHeight','armHeight','Spar thickness'],['spread','spread','Root centre spacing']]:
      [['arm','arm','Arm width'],['armHeight','armHeight','Arm thickness']];
    for(const [key,field,label] of dimensions){
      numeric(grid,label,b[field],.1,1000,v=>setGeometry(key,v));
      if(key==='arm'||key==='spread')grid.lastChild.querySelector('input').dataset.inherit=key;
    }
  }
  function reference(parent,text,url){
    const a=element('a',text+' ↗');a.target='_blank';a.rel='noopener';a.href=url;parent.append(a);
  }
  function mechanics(){
    const b=scene(),type=frameTypes[b.family];
    const modes=element('div',null,'study-modes');
    for(const [key,title] of [[true,'Hover stress'],[false,'Deflection']]){
      const btn=element('button',title);btn.setAttribute('aria-pressed',String(key===stressMode));
      btn.onclick=()=>{stressMode=key;render();};modes.append(btn);
    }
    fields.append(modes);
    const path=element('div',null,'load-path');
    for(const item of type.path.split(' → '))path.append(element('span',item));
    fields.append(path);
    const outputs=element('div',null,'frame-readings');outputs.id='frame-readings';outputs.setAttribute('role','status');fields.append(outputs);
    if(stressMode){
      const sample=element('div',null,'stress-probe'),label=element('label','Section probe · most stressed arm');
      const slider=element('input');slider.type='range';slider.min=0;slider.max=100;slider.value=probe*100;
      slider.oninput=()=>{probe=slider.valueAsNumber/100;draw();};
      label.append(slider);sample.append(label);
      const ends=element('div',null,'probe-ends');ends.append(element('span','Clamp'),element('span','Motor'));sample.append(ends);
      const reading=element('output');reading.id='probe-reading';sample.append(reading);fields.append(sample);
      const controls=element('div',null,'studio-controls'),lock=element('button',lockedLimit===null?'Lock colour scale':'Unlock colour scale');
      lock.id='lock-stress';lock.setAttribute('aria-pressed',String(lockedLimit!==null));
      lock.title='Keep the same MPa range while changing the design';
      lock.onclick=()=>{lockedLimit=lockedLimit===null?scene().limit:null;render();};controls.append(lock);fields.append(controls);
    }
    framePicker(b);sectionControls(b);
    const control=section('Material stiffness');
    numeric(control,'Effective bending modulus (GPa)',b.modulus,.01,600,v=>setGeometry('modulus',v));
    if(!stressMode)select(control,'Display bending at',[1,10,25,100].map(v=>[v,v+'×']),current().bendScale??25,v=>{setGeometry('bendScale',Number(v));draw();});
    const details=element('details',null,'mechanics-notes');
    details.append(element('summary','Frame parts, equations & sources'));
    const n=b.count,fork=b.family==='fork';
    const bom=b.family==='lattice'?n+' ribbed arms (two side rails and six diagonal ribs per arm) and '+n+' motor bridges':b.family==='tube'?n+' hollow booms, '+n+' root collars, '+n+' motor saddles and '+n+' motor shoes':
      fork?(2*n)+' flat spars, '+(2*n)+' retainers with fasteners and '+n+' motor yokes':
      n+' flat arms, '+n+' retainers with fasteners and '+n+' motor shoes';
    details.append(element('p','Assembly includes '+bom+', two hub plates and four standoffs.'));
    if(b.buildType==='cine')details.append(element('p','Each motor carries a prop guard on three struts. The guard is excluded from the arm stiffness estimate.'));
    if(b.buildType==='utility')details.append(element('p','Two skids and four landing struts support the aircraft on the ground. The hover calculation leaves them unloaded.'));
    if(['camera','freestyle','cine'].includes(b.buildType))details.append(element('p','Two cheek plates support the camera at the nose.'));
    details.append(element('p','Level hover supplies equal motor thrust. Each root is fixed to an ideal rigid hub. The motor and propeller weights act downward at the tip. The ESC weight acts at its pictured saddle. The remaining worksheet weight, including frame mass, is lumped at the hub. Equal thrust assumes the centre of gravity lies on the thrust resultant. Moving a component offset does not trim the aircraft.'));
    if(b.family==='lattice')details.append(element('p','Each side rail carries half of each applied load. The diagonal ribs are idealised as load distributors. Use an effective modulus for the moulded material.'));
    if(fork)details.append(element('p','The centred yoke and saddle share their loads equally between symmetric spars. Each spar bends out of plane with a moment-free tip.'));
    details.append(element('p','Cut an arm at distance x from the clamp. Each outboard force bends the cut by its signed force times its remaining lever arm. At the tip that lever arm vanishes. An upward resultant compresses the top face and stretches the bottom. The neutral plane carries zero longitudinal bending stress.'));
    details.append(element('p',type.section+' (mm⁴). M(x) = Σ Fᵢ max(aᵢ − x, 0) in N·mm. Signed fibre stress σ = −M z / I in MPa, with z above the neutral plane. Integrating EI v″ = M gives deflection relative to the hub. Increasing E reduces deflection. For this fixed load and geometry, nominal bending stress stays the same.'));
    details.append(element('p','The frame geometry is a Rotorlab concept. The manufacturer reference illustrates the construction method. The bend overlay is capped at 22% of free length for visibility. The displayed millimetres always give the calculated displacement.'));
    details.append(element('p','Grey parts supply geometry only. Local bolt bearing, clamp slip, plate flex, torsion, shear stress and laminate failure require additional joint and material data. For short beams, a Timoshenko model also needs shear stiffness. For hub or joint peaks, use shell or solid elements with realistic contact and repeat on a refined mesh. For composite ply stresses, specify the layup and directional properties.'));
    reference(details,'Beam stress · MIT','https://ocw.mit.edu/courses/3-11-mechanics-of-materials-fall-1999/resources/mit3_11f99_bstress/');
    reference(details,'Beam theory selection · COMSOL','https://doc.comsol.com/6.4/doc/com.comsol.help.sme/sme_ug_beam.12.02.html');
    reference(details,'Finite element solver · CalculiX','https://www.calculix.de/');
    details.append(element('p','Reference check for the default 20 × 5 mm plate arm. An independent CalculiX solid model used the same clamp and two loads, E = 55 GPa and assumed Poisson ratio 0.30. Refining from 128 to 1,024 quadratic bricks gave 0.490 and 0.491 mm tip travel. The beam gives 0.495 mm. Both recovered 2.57 N vertical reaction and 2.13 MPa mean absolute axial stress over a section band 25–31.25% along the span. This checks the nominal arm field. Joint and laminate behaviour require separate measurements.'));
    reference(details,type.ref,type.link);
    reference(details,'Beam equations · Purdue University','https://www.purdue.edu/freeform/me323/wp-content/uploads/sites/2/2021/03/HW7_Spring-5.pdf#page=6');
    fields.append(details);
  }
  function mechanicalReadings(b){
    const root=$('frame-readings');if(!root)return;
    root.replaceChildren();const r=b.response;
    if($('lock-stress'))$('lock-stress').disabled=!!r.error;
    if($('probe-reading')){const slider=fields.querySelector('.stress-probe input');slider.disabled=!!r.error;$('probe-reading').textContent='';}
    if(r.error){root.append(element('p',r.error,'mechanics-alert'));$('studio-scale').textContent='Check frame geometry';return;}
    $('studio-scale').textContent='Bend ×'+Number(b.amplification.toPrecision(3))+' · teal = thrust';
    if(b.stress){
      const fmt=v=>Number(v.toPrecision(3));
      const legend=$('stress-legend');legend.querySelector('.stress-ramp').style.background='linear-gradient(to right,'+stressStops.join(',')+')';
      const ticks=legend.querySelector('.stress-ticks');ticks.replaceChildren();
      for(const f of [0,.25,.5,.75,1])ticks.append(element('span',String(fmt(b.limit*f))+(f===1&&r.stress>b.limit?' +':'')));
      $('studio-scale').textContent=(lockedLimit===null?'Auto scale':'Locked scale')+' · grey = unanalysed';
      const x=b.probe*r.L,sigma=bendingMoment(r.member,x)*frameGeometry(b).height/(2*r.inertia);
      $('probe-reading').textContent=fmt(x)+' mm from clamp · '+fmt(sigma)+' MPa at outer fibre';
    }
    const label=b.family==='lattice'?'Net lift per rail':b.family==='fork'?'Net lift per spar':'Net lift per arm';
    for(const [name,val,unit] of [[label,r.force,'N'],['Peak tip deflection',r.delta,'mm'],['Root moment per member',r.moment/1000,'N·m'],['Peak bending stress',r.stress,'MPa']]){
      const box=element('div');box.append(element('small',name),element('strong',Number(val.toPrecision(3))+' '+unit));root.append(box);
    }
    root.append(element('p','Rotor thrust '+number(b.thrust,2)+' N ↑ · peak at arm '+(r.member.index+1)+' clamp · free length '+number(r.L,1)+' mm · I '+number(r.inertia,1)+' mm⁴.','study-length'));
    if(r.slender<10||r.ratio>.1)root.append(element('p','Approximation limit. This member is short relative to its depth or bends by more than 10% of its length.','mechanics-alert'));
  }
  function airframe(){
    const b=scene(),g=current(),frame=partFor('Frame');
    const gallery=element('details',null,'build-gallery');gallery.open=!g.buildType;
    gallery.append(element('summary',quadPresets[g.buildType]?.name||'Choose a quad build type'));
    gallery.append(element('p','Applies four rotors, the shown prop size and a generic frame. Electronics and mass budgets carry over.','studio-caption'));
    const cards=element('div',null,'build-cards');gallery.append(cards);fields.append(gallery);
    for(const [key,preset] of Object.entries(quadPresets)){
      const v=preset.geometry,guard=key==='cine',geo=frameGeometry({...v,count:4,spread:v.spread||20});
      const extent=v.span*(guard?.69:.53);
      const line=(a,d,width,colour)=>'<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+d[0]+'" y2="'+d[1]+'" stroke="'+colour+'" stroke-width="'+width+'"/>';
      const strokes=geo.members.map(m=>line(m.root,m.tip,v.railWidth||v.sparWidth||v.arm||v.outer,key==='trainer'&&m.tip[0]>0?'#b65745':'#35534e')).join('');
      const mounts=geo.axes.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="'+(guard?preset.diam*12.7+v.guardGap:v.span*.03)+'" fill="'+(guard?'none':'#648578')+'" stroke="#648578" stroke-width="'+(guard?3:1)+'"/>').join('');
      const button=element('button');button.setAttribute('aria-pressed',String(g.buildType===key));button.setAttribute('aria-label',preset.name);
      button.innerHTML='<svg aria-hidden="true" viewBox="'+[-extent,-extent,2*extent,2*extent].join(' ')+'">'+strokes+mounts+'<rect x="'+(-v.deck/2)+'" y="'+(-v.breadth/2)+'" width="'+v.deck+'" height="'+v.breadth+'" rx="5" fill="#38534e"/></svg>';
      button.append(element('strong',preset.name),element('small',v.span+' mm · '+preset.diam+' in'));
      button.onclick=()=>{
        const prop=partFor('Propeller'),parts={...inputs._parts};delete parts.Frame;
        if(prop && Math.abs(prop.inputs.diam-preset.diam)>.00001)delete parts.Propeller;
        inputs={...inputs,count:4,diam:preset.diam,_parts:parts,_physical:{envelopes:current().envelopes,...v,buildType:key}};
        values=calculate(inputs);persistWorksheet();renderSheet();summary();accents();inspect();compareBuilds();window.componentLibrary?.refresh();viewer.fit();render();
      };
      cards.append(button);
    }
    const preset=quadPresets[g.buildType];
    if(preset){const desc=caption(preset.feature);reference(desc,preset.source,preset.url);}

    fields.append(element('h3','Arm construction'));framePicker(b);
    const plan=section('Configuration');
    select(plan,'Frame layout',layouts,b.layout,v=>{setGeometry('layout',v);draw();});
    numeric(plan,'Rotor count',inputs.count,cells.count.min,cells.count.max,v=>shared('count',v),1);
    const dims=section('Airframe · mm');
    const geometryFields=[['span','Motor-to-motor span',10,10000],['deck','Deck length',4,5000],['breadth','Deck width',4,5000],['thickness','Deck plate thickness',.2,100]];
    if(!partFor('Landing gear'))geometryFields.push(['gear','Landing height',0,1500]);
    for(const [key,label,min,max] of geometryFields){
      numeric(dims,label,b[key],min,max,v=>{
        if(key==='thickness' && current().armHeight===undefined)setGeometry('armHeight',b.armHeight);
        setGeometry(key,v);
        if(key==='span'){
          const updated=scene();
          for(const [i,[field]] of geometryFields.entries()){
            if(field!=='span' && current()[field]===undefined){
              const control=dims.children[i].querySelector('input');control.defaultValue=control.value=updated[field];
            }
          }
          for(const control of fields.querySelectorAll('[data-inherit]')){
            const id=control.dataset.inherit;
            if(current()[id]===undefined)control.defaultValue=control.value=updated[id];
          }
        }
      });
    }
    sectionControls(b);
    if(b.buildType==='cine'){
      const guard=section('Prop guards · mm');
      numeric(guard,'Radial tip clearance',b.guardGap,.2,100,v=>setGeometry('guardGap',v));
      numeric(guard,'Guard height',b.guardHeight,1,150,v=>setGeometry('guardHeight',v));
    }
    const finish=section('Structure & rotors');
    select(finish,'Frame material',materials,b.material,v=>{const {modulus,...rest}=current();inputs._physical=rest;setGeometry('material',v);draw();});
    numeric(finish,'Propeller diameter (in)',Number(inputs.diam.toFixed(5)),1,60,v=>shared('diam',v));
    numeric(finish,'Blades per rotor',b.blades,2,8,v=>setGeometry('blades',v),1);
    if(frame)caption(frame.name+' · '+(g.span===undefined?'Catalog wheelbase.':'Custom wheelbase.'));
    caption('Material sets the starting stiffness for Mechanics. Enter measured frame mass in the sizing workbook.');
  }
  function components(){
    const chooser=element('div',null,'studio-stack');fields.append(chooser);
    const group=groupFor(category),roles=componentGroups[group];
    select(chooser,'Component category',categoryNames,group,v=>{
      category=componentGroups[v].find(c=>partFor(c))||componentGroups[v][0];render();
    });
    if(roles.length>1){
      const row=element('div',null,'role-picks');
      for(const role of roles){
        const btn=element('button',role+(partFor(role)?' ✓':''));
        btn.setAttribute('aria-pressed',String(role===category));btn.onclick=()=>{category=role;render();};row.append(btn);
      }
      chooser.append(row);
    }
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
      caption('').id='component-mount';
    }
  }
  function render(){
    fields.replaceChildren();
    $('geo-tab').setAttribute('aria-pressed',String(tab==='airframe'));$('parts-tab').setAttribute('aria-pressed',String(tab==='components'));
    $('mechanics-tab').setAttribute('aria-pressed',String(tab==='mechanics'));
    if(tab==='airframe')airframe();else if(tab==='mechanics')mechanics();else components();draw();
  }
  $('mechanics-tab').onclick=()=>{tab='mechanics';viewer.fit();render();};
  $('geo-tab').onclick=()=>{tab='airframe';viewer.fit();render();};
  $('parts-tab').onclick=()=>{tab='components';viewer.fit();render();};
  camera.onchange=()=>viewer.camera(camera.value);
  $('studio-explode').onclick=()=>{
    exploded=!exploded;$('studio-explode').setAttribute('aria-pressed',String(exploded));viewer.fit();draw();
  };
  $('zoom-in').onclick=()=>viewer.magnify(1.2);$('zoom-out').onclick=()=>viewer.magnify(1/1.2);
  $('fit-camera').onclick=()=>viewer.fit();
  document.addEventListener('rotorlab:view',e=>{if(e.detail.view==='physical'){viewer.fit();render();}});
  if(location.hash==='#stress')tab='mechanics';
  if(['#stress','#studio'].includes(location.hash))showView('physical');
})();
