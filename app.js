'use strict';
const $=id=>document.getElementById(id);
const storageKey='rotorlab.sizing.v1';
let inputs={...defaults}, group='mass', selected='load';
let stored=false;
try{
  const saved=JSON.parse(localStorage.getItem(storageKey));
  if(saved) for(const key of Object.keys(defaults)) if(valid(cells[key],saved[key])){inputs[key]=saved[key];stored=true;}
}catch{}
let values=calculate(inputs);
const ids=Object.keys(cells);
const number=(v,d=3)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:Math.abs(v)>999?1:d,maximumSignificantDigits:5}).format(v);
const reading=(id,v=values[id])=>number(v)+(cells[id].unit?' '+cells[id].unit:'');
function equation(c,substitute=false){
  return c.expr.replace(/[a-zA-Z]+|\*|\//g,t=>t==='*'?'×':t==='/'?'÷':t==='sqrt'?'√':substitute?number(values[t]):cells[t].symbol);
}
const refLink=([name,url])=>'<a target="_blank" rel="noopener" href="'+url+'">'+name+' ↗</a>';
$('refs').innerHTML=Object.values(references).map(ref=>'<li>'+refLink(ref)+'</li>').join('');
if(stored)$('saved').textContent='Saved locally';
const menu=$('menu');
menu.innerHTML=Object.entries(sections).map(([g,[name]])=>'<button type="button" data-group="'+g+'">'+name+'</button>').join('');
menu.onclick=e=>{const g=e.target.closest('button')?.dataset.group;if(g)navigate(Object.values(cells).find(c=>c.group===g).id);};
const picker=$('sheet-picker');
picker.innerHTML=Object.entries(sections).map(([key,[name]])=>'<option value="'+key+'">'+name+'</option>').join('');
picker.onchange=()=>navigate(Object.values(cells).find(c=>c.group===picker.value).id);
const compact=matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)');
const dialog=$('parameter-dialog');
const workspace=$('inspector').parentElement;
$('close-details').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{
  workspace.append($('inspector'));
  document.querySelector('[data-row="'+selected+'"] button')?.focus({preventScroll:true});
});
compact.addEventListener('change',()=>{if(!compact.matches && dialog.open)dialog.close();});
function summary(){
  $('summary').innerHTML=['total','thrust','power','time'].map(id=>'<button type="button" data-cell="'+id+'"><span>'+cells[id].label+'</span><strong>'+number(values[id],2)+' <small>'+cells[id].unit+'</small></strong></button>').join('');
}
const batteryModels=[
  {capacity:2600,pack:267,cRate:100,series:4,cellV:3.7},
  {capacity:3000,pack:290,cRate:100,series:4,cellV:3.7},
  {capacity:3700,pack:372,cRate:45,series:4,cellV:3.7},
  {capacity:5200,pack:437,cRate:35,series:4,cellV:3.7}
];
const packPicker=$('pack-picker');
packPicker.add(new Option('Custom specifications',''));
packPicker.options[0].disabled=true;
for(const [i,p] of batteryModels.entries()){
  packPicker.add(new Option('Tattu '+p.capacity+' mAh · '+p.series+'S · '+p.cRate+'C',String(i)));
}
function persistWorksheet(){
  try{localStorage.setItem(storageKey,JSON.stringify(inputs));$('saved').textContent='Saved locally';}
  catch{$('saved').textContent='Session only';}
}
function syncPack(){
  const index=batteryModels.findIndex(p=>Object.entries(p).every(([id,value])=>inputs[id]===value));
  packPicker.value=index<0?'':String(index);
}
packPicker.onchange=()=>{
  Object.assign(inputs,batteryModels[packPicker.value]);
  values=calculate(inputs);
  renderSheet();summary();accents();inspect();compareBuilds();persistWorksheet();
};
function renderSheet(){
  $('pack-library').hidden=group!=='battery';
  syncPack();
  picker.value=group;
  $('sheet-title').textContent=sections[group][0];
  $('message').textContent='';
  for(const b of menu.children)b.setAttribute('aria-current',b.dataset.group===group?'page':'false');
  $('rows').innerHTML=Object.values(cells).filter(c=>c.group===group).map(c=>{
    const value=c.expr?'<output id="result-'+c.id+'"></output>':'<input type="number" inputmode="'+(c.integer?'numeric':'decimal')+'" enterkeyhint="done" aria-label="'+c.label+'" data-input="'+c.id+'" value="'+inputs[c.id]+'" step="'+(c.integer?'1':'any')+'" min="'+c.min+'" max="'+c.max+'" required>';
    return '<tr data-row="'+c.id+'"><th scope="row"><button type="button" data-cell="'+c.id+'">'+c.label+'<small>'+c.symbol+' · '+(c.expr?'calculated':'input')+'</small></button></th><td>'+value+'</td><td>'+ (c.unit||'—')+'</td></tr>';
  }).join('');
}
function accents(){
  $('sheet-figure').innerHTML=sheetFigure(group,values);
  for(const row of $('rows').children){
    const id=row.dataset.row,c=cells[id];
    row.classList.toggle('active',id===selected);
    row.querySelector('button').setAttribute('aria-pressed',String(id===selected));
    if(c.expr){
      const el=$('result-'+id);
      el.textContent=number(values[id]);
      if(checks.includes(id))el.className=values[id]>=0?'pass':'fail';
    }
  }
}
function navigate(id){
  const change=group!==cells[id].group;
  group=cells[id].group;selected=id;
  if(change)renderSheet();
  accents();inspect();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cell]');
  if(!b)return;
  const fromOutside=!b.closest('#rows');
  navigate(b.dataset.cell);
  if(compact.matches){
    if(!dialog.open){
      $('dialog-content').append($('inspector'));
      dialog.showModal();
    }
    dialog.scrollTop=0;
    $('close-details').focus({preventScroll:true});
  }else if(fromOutside)document.querySelector('[data-row="'+selected+'"] button').focus({preventScroll:false});
});
function links(list){
  return list.map(id=>'<button type="button" class="link" data-cell="'+id+'"><span>'+cells[id].label+'</span><b>'+reading(id)+'</b></button>').join('');
}
function trialValue(c){
  const cur=inputs[c.id];
  const step=c.integer?1:Math.max(Math.abs(cur)*.1,c.value*.1,.1);
  return Number((cur+step<=c.max?cur+step:Math.max(c.min,cur-step)).toPrecision(7));
}
function inspect(){
  const c=cells[selected], dependents=ids.filter(id=>cells[id].deps.includes(selected));
  let body='<p class="kicker">'+(c.expr?'Equation inspector':'Input inspector')+'</p><h2 id="parameter-name">'+c.label+'</h2>';
  if(c.expr){
    body+='<div class="formula"><b>'+c.symbol+' = '+equation(c)+'</b><code>'+equation(c,true)+' = '+reading(c.id)+'</code></div>';
    body+='<h3>Flows into '+c.symbol+'</h3><div class="branch upstream">'+links(c.deps)+'</div>';
  }else{
    body+='<h3>What if this value changed?</h3><label class="trial">Try a value <span><input id="trial" type="number" inputmode="'+(c.integer?'numeric':'decimal')+'" enterkeyhint="done" step="'+(c.integer?'1':'any')+'" min="'+c.min+'" max="'+c.max+'" value="'+trialValue(c)+'" required> '+(c.unit||'')+'</span></label><div id="impact" aria-live="polite"></div>';
  }
  if(dependents.length)body+='<h3>'+c.symbol+' feeds</h3><div class="branch">'+links(dependents)+'</div>';
  if(checks.includes(c.id))body+='<p class="check '+(values[c.id]>=0?'pass':'fail')+'">'+(values[c.id]>=0?'Requirement met':'Requirement missed')+'</p>';
  if(c.source)body+='<p class="source">'+refLink(references[c.source])+'</p>';
  body+='<details class="definition"><summary>Definition &amp; assumptions</summary><p>'+c.description+'</p></details>';
  $('inspector').innerHTML=body;
  if(!c.expr){$('trial').oninput=impact;impact();}
}
function impact(){
  const c=cells[selected], trial=$('trial').valueAsNumber;
  if(!valid(c,trial)){$('impact').textContent='Enter '+(c.integer?'a whole number':'a value')+' between '+c.min+' and '+c.max+'.';return;}
  const simulated=calculate({...inputs,[selected]:trial});
  const changed=outcomes.filter(id=>Math.abs(simulated[id]-values[id])>1e-10);
  $('impact').innerHTML=changed.length?impactFigure(changed,values,simulated):'These outcomes are unchanged.';
}
$('rows').addEventListener('focusin',e=>{
  if(e.target.dataset.input && selected!==e.target.dataset.input)navigate(e.target.dataset.input);
});
$('rows').addEventListener('input',e=>{
  const id=e.target.dataset.input;if(!id)return;
  const c=cells[id],v=e.target.valueAsNumber;
  if(!valid(c,v)){
    e.target.setAttribute('aria-invalid','true');
    $('message').textContent=c.label+' requires '+(c.integer?'a whole number':'a number')+' from '+c.min+' to '+c.max+'. Results use the last valid value.';
    return;
  }
  e.target.removeAttribute('aria-invalid');$('message').textContent='';
  inputs[id]=v;values=calculate(inputs);selected=id;syncPack();
  summary();accents();inspect();
  persistWorksheet();
});
$('rows').addEventListener('focusout',e=>{
  const id=e.target.dataset.input;
  if(id && !valid(cells[id],e.target.valueAsNumber)){
    e.target.value=inputs[id];e.target.removeAttribute('aria-invalid');
    $('message').textContent=cells[id].label+' restored to '+reading(id)+'.';
  }
});
renderSheet();summary();accents();inspect();


document.getElementById('startup-note').remove();
const buildPrefix='rotorlab.build.v1.';
let library=new Map();
function refreshBuilds(){
  library=new Map();
  try{
    for(const key of Object.keys(localStorage).filter(k=>k.startsWith(buildPrefix)).sort()){
      let snapshot;
      try{snapshot=JSON.parse(localStorage.getItem(key));}catch{continue;}
      if(snapshot && Object.keys(defaults).every(id=>valid(cells[id],snapshot[id])))library.set(key,snapshot);
    }
  }catch{}
  for(const id of ['baseline','candidate']){
    const select=$(id), previous=select.value;
    select.replaceChildren();
    if(id==='candidate')select.add(new Option('Current worksheet',''));
    for(const key of library.keys())select.add(new Option(key.slice(buildPrefix.length),key));
    if(library.has(previous))select.value=previous;
  }
  $('comparison').hidden=!library.size;
  compareBuilds();
}
function compareBuilds(){
  const base=library.get($('baseline').value);
  if(!base)return;
  const other=library.get($('candidate').value)||inputs;
  const a=calculate(base),b=calculate(other);
  const root=$('comparison-results');
  root.replaceChildren();
  function table(title,keys){
    const t=document.createElement('table');
    t.createCaption().textContent=title;
    const head=t.createTHead().insertRow();
    for(const label of ['Parameter','Baseline','Comparison','Change']){
      head.appendChild(document.createElement('th')).textContent=label;
    }
    const body=t.createTBody();
    for(const id of keys){
      const row=body.insertRow();
      row.appendChild(document.createElement('th')).textContent=cells[id].label+' '+cells[id].unit;
      const delta=b[id]-a[id];
      for(const value of [number(a[id]),number(b[id]),(delta>0?'+':'')+number(delta)])row.insertCell().textContent=value;
    }
    root.append(t);
  }
  table('Hover estimates',['total','thrust','power','time']);
  const different=Object.keys(defaults).filter(id=>a[id]!==b[id]);
  if(different.length)table('Inputs that differ',different);
  else root.append('Both builds use identical inputs.');
  table('Requirement margins',checks);
}
$('save-build').onsubmit=e=>{
  e.preventDefault();
  const name=$('build-name').value.trim();
  if(!name){$('build-status').textContent='Enter a build name.';return;}
  const key=buildPrefix+name;
  try{
    if(localStorage.getItem(key)!==null){$('build-status').textContent='That name is already saved. Choose another name.';return;}
    localStorage.setItem(key,JSON.stringify(inputs));
  }catch{$('build-status').textContent='This browser could not save the build.';return;}
  refreshBuilds();
  if(library.size>1)$('candidate').value=key;
  compareBuilds();
  $('build-name').value='';
  $('build-status').textContent='Saved '+name+'.';
};
$('baseline').onchange=$('candidate').onchange=compareBuilds;
$('load-build').onclick=()=>{
  const key=$('baseline').value;
  if(!library.has(key))return;
  if(Object.keys(defaults).some(id=>inputs[id]!==library.get(key)[id]) && !confirm('Replace current worksheet values with this saved build?'))return;
  inputs={...library.get(key)};values=calculate(inputs);
  persistWorksheet();
  renderSheet();summary();accents();inspect();compareBuilds();
  $('build-status').textContent='Loaded '+key.slice(buildPrefix.length)+'.';
};
$('rows').addEventListener('input',compareBuilds);
window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith(buildPrefix))refreshBuilds();});
refreshBuilds();

