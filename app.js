'use strict';
const $=id=>document.getElementById(id);
const storageKey='rotorlab.sizing.v1';
function selectedParts(saved){
  if(!saved || typeof saved!=='object' || Array.isArray(saved))return {};
  return Object.fromEntries(Object.entries(saved).filter(([category,name])=>category && typeof name==='string' && name.length));
}
function restoreParts(snapshot){
  if(!snapshot || typeof snapshot!=='object')return {};
  if(Object.hasOwn(snapshot,'_parts'))return selectedParts(snapshot._parts);
  const battery=powerParts.find(part=>part.category==='Battery' && part.vendor==='Tattu' &&
    [2600,3000,3700,5200].includes(part.inputs.capacity) && part.inputs.series===4 &&
    Object.entries(part.inputs).every(([id,value])=>snapshot[id]===value));
  return battery?{Battery:battery.name}:{};
}
let inputs={...defaults,_parts:{}}, group='mass', selected='load';
let stored=false;
try{
  const saved=JSON.parse(localStorage.getItem(storageKey));
  inputs._parts=restoreParts(saved);
  if(saved?._physical && typeof saved._physical==='object')inputs._physical=saved._physical;
  if(saved?._observations && typeof saved._observations==='object')inputs._observations=saved._observations;
  if(saved?._wiring && typeof saved._wiring==='object')inputs._wiring=saved._wiring;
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
const dashboardViews=['workbook','physical','library','comparison'];
function showView(view,category){
  if(!dashboardViews.includes(view))return;
  if(compact.matches)document.querySelector('main').scrollTop=0;
  for(const id of dashboardViews)$('view-'+id).hidden=id!==view;
  for(const button of document.querySelectorAll('[data-view]')){
    if(button.dataset.view===view)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  if(view==='workbook')schedulePagination();
  if(view==='comparison')refreshBuilds();
  if(view==='library')window.componentLibrary?.refresh();
  document.dispatchEvent(new CustomEvent('rotorlab:view',{detail:{view,category}}));
}
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>showView(button.dataset.view);
$('choose-pack').onclick=()=>showView('library','Battery');
function openSave(){
  $('build-status').textContent='';
  $('save-dialog').showModal();
  $('build-name').focus();
}
$('save-action').onclick=$('first-save').onclick=openSave;
$('cancel-save').onclick=()=>$('save-dialog').close();
$('show-notes').onclick=()=>$('notes-dialog').showModal();
$('close-notes').onclick=()=>$('notes-dialog').close();
let pageStarts=[0], currentPage=0, paginationFrame=0;
function updatePage(){
  const rows=Array.from($('rows').children);
  const first=pageStarts[currentPage]||0, end=pageStarts[currentPage+1]??rows.length;
  rows.forEach((row,index)=>row.hidden=index<first || index>=end);
  $('row-range').textContent=(first+1)+'–'+end+' of '+rows.length;
  $('prev-rows').disabled=currentPage===0;
  $('next-rows').disabled=currentPage>=pageStarts.length-1;
  $('row-viewport').scrollTop=0;
}
function fitRows(revealId){
  const port=$('row-viewport');
  if(!port.clientHeight)return;
  const rows=Array.from($('rows').children);
  const previous=pageStarts[currentPage]||0;
  rows.forEach(row=>row.hidden=false);
  if(compact.matches)return;
  const height=port.clientHeight-port.querySelector('thead').getBoundingClientRect().height;
  let used=0;
  pageStarts=[0];
  for(const [i,row] of rows.entries()){
    const h=row.getBoundingClientRect().height;
    if(used && used+h>height){pageStarts.push(i);used=0;}
    used+=h;
  }
  const target=revealId?rows.findIndex(row=>row.dataset.row===revealId):previous;
  currentPage=0;
  while(currentPage+1<pageStarts.length && pageStarts[currentPage+1]<=target)currentPage++;
  updatePage();
}
function schedulePagination(){
  cancelAnimationFrame(paginationFrame);
  paginationFrame=requestAnimationFrame(()=>fitRows());
}
compact.addEventListener('change',schedulePagination);
new ResizeObserver(schedulePagination).observe($('row-viewport'));
$('prev-rows').onclick=()=>{if(currentPage){currentPage--;updatePage();}};
$('next-rows').onclick=()=>{if(currentPage+1<pageStarts.length){currentPage++;updatePage();}};
function showChart(chart){
  $('sheet-figure').hidden=!chart;
  $('row-viewport').hidden=$('sheet-pager').hidden=chart;
  $('show-chart').setAttribute('aria-pressed',String(chart));
  $('show-parameters').setAttribute('aria-pressed',String(!chart));
  if(!chart)schedulePagination();
}
$('show-parameters').onclick=()=>showChart(false);
$('show-chart').onclick=()=>showChart(true);
function persistWorksheet(){
  try{localStorage.setItem(storageKey,JSON.stringify(inputs));$('saved').textContent='Saved locally';}
  catch{$('saved').textContent='Session only';}
}
function applyComponent(category,name,updates={}){
  if(!category || !Object.entries(updates).every(([id,v])=>Object.hasOwn(defaults,id) && valid(cells[id],v)))return false;
  const parts={...inputs._parts};
  if(name)parts[category]=name;
  else delete parts[category];
  if(category==='Frame' && inputs._parts?.Frame!==name && inputs._physical){
    const {span,layout,deck,breadth,arm,thickness,gear,family,outer,wall,spread,armHeight,buildType,sparWidth,sparHeight,railWidth,railHeight,railGap,guardGap,guardHeight,...rest}=inputs._physical;inputs._physical=rest;
  }
  if(category==='Propeller' && inputs._parts?.Propeller!==name && inputs._physical){
    const {blades,...rest}=inputs._physical;inputs._physical=rest;
  }
  inputs={...inputs,...updates,_parts:parts};values=calculate(inputs);
  persistWorksheet();renderSheet();summary();accents();inspect();compareBuilds();
  window.componentLibrary?.refresh();
  return true;
}
function renderSheet(){
  $('pack-library').hidden=group!=='battery';
  currentPage=0;pageStarts=[0];schedulePagination();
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
  fitRows(id);
  accents();inspect();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cell]');
  if(!b)return;
  const fromOutside=!b.closest('#rows');
  if(fromOutside && !$('sheet-figure').contains(b))showChart(false);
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
// Measure real row heights so a long name or a larger system font gets its own space.
function resultPager(viewport, controls, itemSelector){
  const [label,previous,next]=controls.children;
  let page=0, pages=[], rows=[], frame=0;
  function display(){
    const first=pages[page]||0, end=pages[page+1]??rows.length;
    rows.forEach((row,i)=>row.hidden=i<first || i>=end);
    label.textContent=(first+1)+'–'+end+' of '+rows.length;
    previous.disabled=page===0;
    next.disabled=page+1>=pages.length;
    viewport.scrollTop=0;
  }
  function measure(){
    if(!viewport.clientHeight)return;
    rows=Array.from(viewport.querySelectorAll(itemSelector));
    if(compact.matches){
      rows.forEach(row=>row.hidden=false);
      controls.hidden=true;
      return;
    }
    controls.hidden=!rows.length;
    if(!rows.length)return;
    rows.forEach(row=>row.hidden=false);
    viewport.scrollTop=0;
    const inset=rows[0].getBoundingClientRect().top-viewport.getBoundingClientRect().top;
    const room=viewport.clientHeight-inset-parseFloat(getComputedStyle(viewport).paddingBottom)-1;
    pages=[0];
    let used=0;
    rows.forEach((row,i)=>{
      const h=row.getBoundingClientRect().height;
      if(used && used+h>room){pages.push(i);used=0;}
      used+=h;
    });
    page=Math.min(page,pages.length-1);
    display();
  }
  function schedule(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(measure);
  }
  previous.onclick=()=>{if(page){page--;display();}};
  next.onclick=()=>{if(page+1<pages.length){page++;display();}};
  compact.addEventListener('change',schedule);
  new ResizeObserver(schedule).observe(viewport);
  return ()=>{page=0;schedule();};
}
function pagerMarkup(label){
  return '<span aria-live="polite"></span><button aria-label="Previous '+label+'">‹</button><button aria-label="Next '+label+'">›</button>';
}
const inspector=$('inspector');
inspector.innerHTML='<p class="kicker" id="inspect-type"></p><h2 id="parameter-name"></h2><label class="inspect-view">View <select id="inspect-mode"></select></label><div id="trial-controls"></div><div id="inspect-panel"></div><div class="pager" id="inspect-pager" hidden>'+pagerMarkup('details')+'</div>';
const inspectPanel=$('inspect-panel'), mode=$('inspect-mode');
const resetInspectPager=resultPager(inspectPanel,$('inspect-pager'),'.link,.delta,.margin-row');
let inspectedId, dependents=[];
function inspect(){
  const c=cells[selected];
  const previous=selected===inspectedId?mode.value:'';
  inspectedId=selected;
  dependents=ids.filter(id=>cells[id].deps.includes(selected));
  $('inspect-type').textContent=c.expr?'Equation inspector':'Input inspector';
  $('parameter-name').textContent=c.label;
  mode.replaceChildren();
  const tabs=c.expr?[['formula','Equation'],['up','Inputs to this equation']]:[['chart','What-if chart'],['changes','Change in estimates'],['margins','Change in margins']];
  if(dependents.length)tabs.push(['down','Used by']);
  tabs.push(['definition','Definition & assumptions']);
  for(const [key,title] of tabs)mode.add(new Option(title,key));
  if(tabs.some(([key])=>key===previous))mode.value=previous;
  $('trial-controls').innerHTML=c.expr?'':'<label class="trial">Try a value <span><input id="trial" type="number" inputmode="'+(c.integer?'numeric':'decimal')+'" enterkeyhint="done" step="'+(c.integer?'1':'any')+'" min="'+c.min+'" max="'+c.max+'" value="'+trialValue(c)+'" required> '+c.unit+'</span></label>';
  if(!c.expr)$('trial').oninput=drawInspection;
  drawInspection();
}
mode.onchange=drawInspection;
function drawInspection(){
  const c=cells[selected], view=mode.value;
  const trialView=['chart','changes','margins'].includes(view);
  $('trial-controls').hidden=!trialView;
  inspectPanel.dataset.mode=view;
  if(trialView){
    const trial=$('trial').valueAsNumber;
    if(!valid(c,trial))inspectPanel.textContent='Enter '+(c.integer?'a whole number':'a value')+' between '+c.min+' and '+c.max+'.';
    else{
      const sim=calculate({...inputs,[selected]:trial});
      const changed=outcomes.filter(id=>Math.abs(sim[id]-values[id])>1e-10);
      inspectPanel.innerHTML=impactFigure(changed,values,sim,view);
    }
  }else if(view==='up'||view==='down'){
    inspectPanel.innerHTML='<div class="branch">'+links(view==='up'?c.deps:dependents)+'</div>';
  }else if(view==='definition'){
    inspectPanel.innerHTML='<p>'+c.description+'</p>'+(c.source?'<p class="source">'+refLink(references[c.source])+'</p>':'');
  }else{
    inspectPanel.innerHTML='<div class="formula"><b>'+c.symbol+' = '+equation(c)+'</b><code>'+equation(c,true)+' = '+reading(c.id)+'</code></div>';
    if(checks.includes(c.id))inspectPanel.innerHTML+='<p class="check '+(values[c.id]>=0?'pass':'fail')+'">'+(values[c.id]>=0?'Requirement met':'Requirement missed')+'</p>';
  }
  resetInspectPager();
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
  inputs[id]=v;values=calculate(inputs);selected=id;
  summary();accents();inspect();
  persistWorksheet();
  window.componentLibrary?.refresh();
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
const resetComparisonPager=resultPager($('comparison-results'),$('comparison-pager'),'tbody tr');
function refreshBuilds(){
  library=new Map();
  try{
    for(const key of Object.keys(localStorage).filter(k=>k.startsWith(buildPrefix)).sort()){
      let snapshot;
      try{snapshot=JSON.parse(localStorage.getItem(key));}catch{continue;}
      if(snapshot && Object.keys(defaults).every(id=>valid(cells[id],snapshot[id])))library.set(key,{...snapshot,_parts:restoreParts(snapshot)});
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
  $('comparison-empty').hidden=!!library.size;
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
    t.setAttribute('aria-label',title);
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
  resetComparisonPager();
  switch($('comparison-kind').value){
    case 'outcomes':table('Hover estimates',['total','thrust','power','time']);break;
    case 'checks':table('Requirement margins',checks);break;
    case 'inputs':{
      const different=Object.keys(defaults).filter(id=>a[id]!==b[id]);
      if(different.length)table('Changed inputs',different);
      else root.textContent='Both builds use identical inputs.';
      break;
    }
    case 'fit':root.append(fitComparison(base,other));break;
    case 'parts':{
      const left=selectedParts(base._parts),right=selectedParts(other._parts);
      const categories=[...new Set([...Object.keys(left),...Object.keys(right)])].sort();
      if(!categories.length){root.textContent='Neither build has a library component selected.';break;}
      const t=document.createElement('table');
      const header=t.createTHead().insertRow();
      for(const label of ['Component','Baseline','Comparison'])header.appendChild(document.createElement('th')).textContent=label;
      const body=t.createTBody();
      for(const category of categories){
        const row=body.insertRow();
        row.appendChild(document.createElement('th')).textContent=category;
        row.insertCell().textContent=left[category]||'—';
        row.insertCell().textContent=right[category]||'—';
      }
      root.append(t);
      break;
    }
  }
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
  $('save-dialog').close();
  $('saved').textContent='Saved '+name;
  announce('Saved '+name+'.');
};
$('comparison-kind').onchange=$('baseline').onchange=$('candidate').onchange=compareBuilds;
$('load-build').onclick=()=>{
  const key=$('baseline').value;
  if(!library.has(key))return;
  const snapshot=library.get(key);
  const parts=selectedParts(snapshot._parts);
  const differentParts=Object.keys({...parts,...inputs._parts}).some(k=>parts[k]!==inputs._parts[k]);
  if((differentParts || JSON.stringify(snapshot._physical||{})!==JSON.stringify(inputs._physical||{}) || JSON.stringify(snapshot._observations||{})!==JSON.stringify(inputs._observations||{}) || JSON.stringify(snapshot._wiring||{})!==JSON.stringify(inputs._wiring||{}) || Object.keys(defaults).some(id=>inputs[id]!==snapshot[id])) && !confirm('Replace current worksheet values with this saved build?'))return;
  inputs={...snapshot,_parts:parts};values=calculate(inputs);
  persistWorksheet();
  renderSheet();summary();accents();inspect();compareBuilds();
  showView('workbook');
  window.componentLibrary?.refresh();
  announce('Loaded '+key.slice(buildPrefix.length)+'.');
};
$('rows').addEventListener('input',compareBuilds);
window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith(buildPrefix))refreshBuilds();});
refreshBuilds();


let announcementTimer;
function announce(message){
  const output=$('announcement');
  output.textContent=message;
  clearTimeout(announcementTimer);
  announcementTimer=setTimeout(()=>output.textContent='',3300);
}
