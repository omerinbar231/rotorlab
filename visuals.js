'use strict';
const palette=['#227f7a','#447dac','#bd794a','#7767a2','#718960'];
const fmtVisual=v=>Number(v.toPrecision(3)).toLocaleString('en-US',{maximumSignificantDigits:3});
function figure(title,content,caption){
  return '<figure class="diagram"><figcaption>'+title+'</figcaption>'+content+'<p>'+caption+'</p></figure>';
}
function stacked(title,parts,unit,caption){
  const total=parts.reduce((sum,part)=>sum+part[1],0);
  const strip=parts.map(([label,v],i)=>'<i style="width:'+100*v/total+'%;background:'+palette[i]+'"></i>').join('');
  const labels=parts.map(([label,v,id],i)=>{
    const content='<i style="background:'+palette[i]+'"></i><span>'+label+'</span><b>'+fmtVisual(v)+' '+unit+'</b>';
    return id?'<button type="button" data-cell="'+id+'">'+content+'</button>':'<div>'+content+'</div>';
  }).join('');
  return figure(title,'<div class="strip" aria-hidden="true">'+strip+'</div><div class="key-grid">'+labels+'</div>',caption);
}
function rotorPicture(v){
  const n=v.count, cx=95,cy=69,r=47,disc=Math.min(19,r*Math.sin(Math.PI/n)*.85);
  let arms='',rotors='';
  for(let i=0;i<n;i++){
    const a=(i+.5)*2*Math.PI/n, x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);
    arms+='<path d="M95 69 L'+x+' '+y+'" stroke="#708b93" stroke-width="5"/>';
    rotors+='<circle cx="'+x+'" cy="'+y+'" r="'+disc+'" fill="#d7edeb" stroke="#287c76"/><path d="M'+(x-disc*.72)+' '+y+'h'+disc*1.44+'" transform="rotate('+i*47+' '+x+' '+y+')" stroke="#2b6467" stroke-width="3"/>';
  }
  return '<svg viewBox="0 0 190 138" role="img" aria-label="'+n+' equal rotors in plan view">'+arms+rotors+'<rect x="82" y="58" width="26" height="22" rx="5" fill="#345464"/></svg>';
}
function sheetFigure(group,v){
  if(group==='mass')return stacked('What makes up '+fmtVisual(v.total)+' g?',[
    ['Frame',v.frame,'frame'],['Battery',v.pack,'pack'],['Rotor sets',v.groupMass,'groupMass'],['Payload',v.load,'load'],['Avionics',v.systems,'systems']
  ],'g','Each segment is its share of takeoff mass.');
  if(group==='battery')return stacked('Where the pack energy goes',[
    ['Usable',v.usable,'usable'],['Held in reserve',v.energy-v.usable,'reserve']
  ],'Wh',fmtVisual(v.volts)+' V × '+fmtVisual(v.capacity/1000)+' Ah = '+fmtVisual(v.energy)+' Wh nominal.');
  if(group==='motor')return figure('How the rotors share the load','<div class="rotor-figure">'+rotorPicture(v)+'<div><b>'+v.count+' rotors</b><span>'+fmtVisual(v.weight)+' N aircraft weight</span><strong>'+fmtVisual(v.thrust)+' N per rotor</strong></div></div>','Equal thrust in level hover. Each added rotor also adds a motor, propeller and controller.');
  if(group==='hover'){
    const mechanical=v.count*v.shaft, motor=v.count*v.motorV*v.motorI;
    return stacked('Where '+fmtVisual(v.power)+' W goes in hover',[
      ['Propeller shafts',mechanical,'shaft'],['Motor losses',motor-mechanical],['ESC losses',motor/(v.eff/100)-motor],['Avionics',v.aux,'aux'],['Payload',v.payloadW,'payloadW']
    ],'W','Power is summed across all rotors. Each shaft value in the worksheet is per rotor.');
  }
  const pairs=group==='mission'?[['Takeoff mass','total','ceiling','massMargin'],['Hover duration','duration','time','timeMargin']]:
    [['Takeoff mass','total','ceiling','massMargin'],['Hover duration','duration','time','timeMargin'],['Motor voltage','designV','volts','voltageMargin'],['Motor current','designI','ampLimit','motorMargin'],['Pack current','designPackI','packLimit','packMargin']];
  const rows=pairs.map(([name,demand,supply,margin])=>{
    const used=v[demand],available=v[supply],max=Math.max(used,available)*1.12;
    const pass=v[margin]>=0;
    return '<button class="gauge" data-cell="'+margin+'"><span>'+name+'</span><span class="track"><i style="width:'+used/max*100+'%"></i><b style="left:'+available/max*100+'%"></b></span><small>'+fmtVisual(used)+' / '+fmtVisual(available)+' '+cells[demand].unit+'</small><em class="'+(pass?'pass':'fail')+'">'+(pass?'Met':'Missed')+'</em></button>';
  }).join('');
  return figure(group==='mission'?'Mission targets':'Demand against available capacity','<div class="gauges">'+rows+'</div>','Bar = demand. Tick = available. Electrical checks use '+fmtVisual(v.ratio)+'× hover thrust.');
}
function responseCurve(inputId, outputId, base, trial) {
  const c=cells[inputId], original=base[inputId], alternative=trial[inputId];
  const gap=Math.max(Math.abs(alternative-original),Math.abs(original)*.35,c.integer?1:.01);
  const lo=Math.min(original,alternative)-gap, hi=Math.max(original,alternative)+gap;
  const low=Math.max(c.min,c.integer?Math.floor(lo):lo);
  const high=Math.min(c.max,c.integer?Math.ceil(hi):hi);
  const samples=new Set([original,alternative]);
  for(let i=0;i<=36;i++){
    const value=low+(high-low)*i/36;
    samples.add(c.integer?Math.round(value):value);
  }
  const points=[...samples].sort((a,b)=>a-b).map(x=>[x,calculate({...base,[inputId]:x})[outputId]]);
  const bottom=Math.min(...points.map(p=>p[1])),top=Math.max(...points.map(p=>p[1]));
  if(top===bottom)return '';
  const X=x=>58+(x-low)/(high-low)*222,Y=y=>80-(y-bottom)/(top-bottom)*55;
  const dots=points.map(([x,y])=>X(x)+','+Y(y)).join(' ');
  const mark=(x,y,trialPoint)=>trialPoint?'<path d="M'+X(x)+' '+(Y(y)-5)+'l5 5 -5 5 -5 -5z" fill="#925221" stroke="white"/>':'<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="4.5" fill="#16756f" stroke="white"/>';
  return '<figure class="sweep"><figcaption>'+cells[outputId].label+' ('+cells[outputId].unit+')</figcaption><svg viewBox="0 0 315 110" role="img" aria-label="'+cells[outputId].label+' versus '+c.label+'. Current '+fmtVisual(base[outputId])+', trial '+fmtVisual(trial[outputId])+' '+cells[outputId].unit+'"><path d="M58 25v55h222 M58 25h222" fill="none" stroke="#c5d5d3"/><polyline points="'+dots+'" fill="none" stroke="#207d78" stroke-width="2.5"/>'+mark(original,base[outputId],false)+mark(alternative,trial[outputId],true)+'<g fill="#465f69" font-size="11"><text x="53" y="29" text-anchor="end">'+fmtVisual(top)+'</text><text x="53" y="83" text-anchor="end">'+fmtVisual(bottom)+'</text><text x="58" y="101">'+fmtVisual(low)+'</text><text x="280" y="101" text-anchor="end">'+fmtVisual(high)+'</text></g></svg><div>'+c.label+' ('+(c.unit||'unitless')+')</div><small>● Current &nbsp; ◆ Trial · Other inputs fixed</small></figure>';
}
function impactFigure(ids,base,trial,view){
  // Margins can cross zero. Compare them in native units; percentages use
  // only the positive physical outcomes and a common, signed percent scale.
  const physical=ids.filter(id=>!checks.includes(id));
  const margins=ids.filter(id=>checks.includes(id));
  if(view==='chart'){
    if(!ids.length)return 'These outcomes are unchanged.';
    return responseCurve(selected,ids.includes('time')?'time':ids[0],base,trial);
  }
  const changes=physical.map(id=>100*(trial[id]-base[id])/base[id]);
  const scale=Math.max(...changes.map(Math.abs),1);
  const rows=physical.map((id,i)=>{
    const delta=changes[i],len=50*Math.abs(delta)/scale;
    return '<div class="delta"><span>'+cells[id].label+'</span><div class="delta-track" aria-hidden="true"><i style="left:'+(delta<0?50-len:50)+'%;width:'+len+'%"></i></div><b>'+(delta>0?'+':'')+fmtVisual(delta)+'%</b><small>'+fmtVisual(base[id])+' → '+fmtVisual(trial[id])+' '+cells[id].unit+'</small></div>';
  }).join('');
  const marginRows=margins.map(id=>'<div class="margin-row"><span>'+cells[id].label+'</span><b>'+fmtVisual(base[id])+' → '+fmtVisual(trial[id])+' '+cells[id].unit+'</b><em class="'+(trial[id]>=0?'pass':'fail')+'">'+(trial[id]>=0?'Met':'Missed')+'</em></div>').join('');
  if(view==='margins')return marginRows || 'Requirement margins are unchanged.';
  return rows?'<div class="delta-key">← Decrease <span>Change from current</span> Increase →</div>'+rows:'Hover estimates are unchanged.';
}
