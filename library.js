'use strict';

const catalogParts = [...powerParts, ...airframeParts, ...accessoryParts];
const libraryPanel = document.getElementById('component-library');
libraryPanel.innerHTML = `
  <div class="catalog-filters">
    <label>Category<select id="catalog-category"></select></label>
    <label>Vendor<select id="catalog-vendor"></select></label>
    <label>Find a component<input id="catalog-search" type="search" placeholder="Model or specification"></label>
  </div>
  <div class="catalog-body">
    <div class="catalog-browser">
      <div id="catalog-list" aria-label="Components"></div>
      <div class="catalog-pages">
        <button id="hide-conflicts" aria-pressed="false" title="Hide documented conflicts">Hide conflicts</button><span id="catalog-count" role="status"></span><button id="catalog-installed" aria-pressed="false">In build</button>
        <button id="catalog-prev" aria-label="Previous components">‹</button>
        <button id="catalog-next" aria-label="Next components">›</button>
      </div>
    </div>
    <section class="catalog-detail" id="catalog-wide" aria-label="Component specifications"></section>
  </div>
  <dialog class="catalog-dialog" id="catalog-dialog" aria-labelledby="catalog-dialog-title">
    <header><strong id="catalog-dialog-title">Component details</strong><button id="catalog-close">Done</button></header>
    <div class="catalog-detail" id="catalog-narrow"></div>
  </dialog>
  <dialog id="fit-dialog" aria-labelledby="fit-name"><header><div><small>Compatibility</small><h2 id="fit-name"></h2></div><button id="fit-close">Done</button></header><div id="fit-body"></div></dialog>`;

document.body.append($('fit-dialog'));
const categoryFilter = $('catalog-category');
const vendorFilter = $('catalog-vendor');
const componentSearch = $('catalog-search');
const catalogDialog = $('catalog-dialog');
const catalogMobile = matchMedia('(max-width: 850px), (max-height: 510px)');
let catalogPage = 0;
let catalogPageSize = 5;
let highlightedPart;
const componentGroups={
  Frame:['Frame','Mount'],Motor:['Motor'],Propeller:['Propeller'],ESC:['ESC'],Battery:['Battery'],
  'Power distribution':['Power distribution','Voltage regulator','Connector'],
  'Flight control':['Flight controller','Companion computer'],'Radio link':['Receiver','Telemetry','Antenna'],
  Navigation:['GNSS'],'Sensors & peripherals':['Sensor','Accessory'],'Payload & video':['Payload','Video transmitter'],
  'Landing gear':['Landing gear']
};
const categoryNames=Object.keys(componentGroups);
const groupFor=role=>categoryNames.find(group=>componentGroups[group].includes(role));
const inCatalogGroup=p=>!categoryFilter.value || componentGroups[categoryFilter.value]?.includes(p.category);
categoryFilter.add(new Option('All categories',''));
categoryNames.forEach(name=>categoryFilter.add(new Option(name,name)));
function updateVendorFilter(){
  const previous = vendorFilter.value;
  vendorFilter.replaceChildren(new Option('All vendors',''));
  const eligible = catalogParts.filter(inCatalogGroup);
  const vendors = [...new Set(eligible.map(p=>p.vendor))].sort();
  vendors.forEach(name=>vendorFilter.add(new Option(name,name)));
  if(vendors.includes(previous)) vendorFilter.value=previous;
}
function installedName(category){return inputs._parts?.[category];}
function catalogMatches(){
  const query=componentSearch.value.trim().toLowerCase();
  return catalogParts.filter(p=>inCatalogGroup(p)
    && (!vendorFilter.value || vendorFilter.value===p.vendor)
    && ($('catalog-installed').getAttribute('aria-pressed')==='false' || installedName(p.category)===p.name)
    && (p.vendor+' '+p.name+' '+p.category+' '+p.specs).toLowerCase().includes(query));
}
function el(tag,text){
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  return node;
}
function drawCatalog(){
  const results=new Map(catalogMatches().map(p=>[p,partFit(inputs,p)]));
  const hide=$('hide-conflicts').getAttribute('aria-pressed')==='true';
  const matches=[...results.keys()].filter(p=>!hide || !results.get(p).some(r=>r.state==='conflict'));
  const lastPage=Math.max(0,Math.ceil(matches.length/catalogPageSize)-1);
  catalogPage=Math.min(catalogPage,lastPage);
  const start=compact.matches?0:catalogPage*catalogPageSize;
  const visible=compact.matches?matches:matches.slice(start,start+catalogPageSize);
  if(!visible.includes(highlightedPart)) highlightedPart=visible[0];
  const list=$('catalog-list');
  list.replaceChildren();
  for(const part of visible){
    const button=el('button');
    const meta=el('small',part.category+' · '+part.vendor);
    const picked=installedName(part.category)===part.name;
    if(picked)meta.append(' · In build');
    const primary=mainFit(results.get(part));
    button.append(meta,el('strong',part.name));
    if(primary)button.append(fitBadge(primary));
    button.setAttribute('aria-pressed',String(highlightedPart===part));
    button.onclick=()=>{
      highlightedPart=part;
      for(const row of list.children)row.setAttribute('aria-pressed',String(row===button));
      drawPartDetails();
      if(catalogMobile.matches)catalogDialog.showModal();
    };
    list.append(button);
  }
  if(!visible.length)list.append(el('p','No matching components. Try another vendor or search term.'));
  $('catalog-count').textContent=matches.length?(start+1)+'–'+(start+visible.length)+' of '+matches.length:'0 components';
  if(compact.matches)$('catalog-count').textContent=matches.length+' components';
  $('catalog-prev').disabled=catalogPage===0;
  $('catalog-next').disabled=catalogPage===lastPage;
  drawPartDetails();
}
function drawPartDetails(){
  const host=catalogMobile.matches?$('catalog-narrow'):$('catalog-wide');
  host.replaceChildren();
  const part=highlightedPart;
  if(!part){if(catalogDialog.open)catalogDialog.close();return;}
  const installed=installedName(part.category)===part.name;
  const heading=el('header');
  heading.className='part-heading';
  heading.append(el('small',part.vendor+' / '+part.category),el('h2',part.name));
  const checkButton=el('button');
  checkButton.type='button';checkButton.className='fit-info';
  const fit=partFit(inputs,part);
  checkButton.append(el('strong','Basic fit'));
  for(const [state,[icon,label]] of Object.entries(fitStates)){
    const count=fit.filter(r=>r.state===state).length;
    if(!count)continue;
    const chip=el('span',icon+' '+count);
    chip.className='fit-badge '+state;chip.title=count+' · '+label;
    checkButton.append(chip);
  }
  checkButton.append(el('b','ⓘ'));
  checkButton.title='View compatibility checks and connections';
  checkButton.setAttribute('aria-label','View compatibility checks and connections');
  checkButton.onclick=()=>openFitDetails(part);
  heading.append(checkButton);
  const content=el('div');
  content.className='part-content';
  const specs=el('div');
  specs.append(el('p',part.specs));
  content.append(specs);
  const source=el('a','Manufacturer specifications ↗');
  source.href=part.url;source.target='_blank';source.rel='noopener';
  if(part.productUrl){
    source.textContent='Performance data ↗';
    const product=el('a','Product dimensions and mass ↗');
    product.href=part.productUrl;product.target='_blank';product.rel='noopener';
    specs.append(source,' · ',product);
  }else specs.append(source);
  if(Number.isFinite(part.massGrams))content.append(el('p','Unit mass: '+number(part.massGrams)+' g'));
  const fields=Object.entries(part.inputs);
  if(installed && fields.some(([id,v])=>inputs[id]!==v)){
    content.append(el('p','This build has edited specifications. Apply to restore the catalog values.'));
  }
  if(fields.some(([id,value])=>inputs[id]!==value)){
    const predicted=calculate({...inputs,...part.inputs});
    const estimate=el('div');
    estimate.className='part-estimate';
    estimate.append(el('small','With this part'),el('strong',number(predicted.total)+' g takeoff · '+number(predicted.time,1)+' min hover'));
    content.append(estimate);
  }
  if(fields.length){
    for(const [index,[id,value]] of fields.entries()){
      const block=el('div');
      if(index===0)block.append(el('h3','Current → catalog specification'));
      const dl=el('dl');
      dl.append(el('dt',cells[id].label),el('dd',number(inputs[id])+' → '+number(value)+' '+cells[id].unit));
      block.append(dl);
      content.append(block);
    }
  }
  if(part.category==='Motor')content.append(el('p','Motor fields omitted above use your worksheet assumptions.'));
  if(part.category==='Propeller' && !('ct' in part.inputs && 'cp' in part.inputs))content.append(el('p','Thrust and power still use your worksheet coefficients. Enter a matched pair for this propeller and speed.'));

  let budget, budgetInput, remainder, massSum;
  if(Number.isFinite(part.massGrams) && !fields.length){
    budget=massBucket(part);
    const picks={...inputs._parts,[part.category]:part.name};
    const group=catalogParts.filter(p=>picks[p.category]===p.name && massBucket(p)===budget && !Object.keys(p.inputs).length && Number.isFinite(p.massGrams));
    massSum=group.reduce((sum,p)=>sum+p.massGrams,0);
    const label=el('label');
    budgetInput=el('input');budgetInput.type='checkbox';
    label.className='catalog-budget';
    label.append(budgetInput,' Update '+cells[budget].label+' from selected parts');
    content.append(label);
    const editor=el('label','Additional mass (g)');
    editor.hidden=true;
    remainder=el('input');remainder.type='number';remainder.inputMode='decimal';remainder.min=0;remainder.step='any';
    remainder.placeholder='Enter remaining mass, or 0';
    editor.append(remainder,el('small','Total = '+number(massSum)+' g of selected parts + additional mass. Include wiring, mounts and unweighed equipment here.'));
    content.append(editor);
    budgetInput.onchange=()=>{editor.hidden=!budgetInput.checked;paginate(editor.hidden?label:editor);};
  }
  if(!fields.length && !budget)content.append(el('p','Saves the part to the build. Enter its contribution in the worksheet.'));
  const replaced=installedName(part.category);
  if(replaced && !installed)content.append(el('p','Replaces '+replaced+' in this build.'));
  const actions=el('div');actions.className='catalog-actions';
  const apply=el('button',installed?'Apply specifications':'Use in build');
  apply.onclick=()=>{
    const updates={...part.inputs};
    if(budgetInput?.checked){
      const extra=remainder.valueAsNumber;
      if(!Number.isFinite(extra)||extra<0||!valid(cells[budget],massSum+extra)){
        paginate(remainder.closest('label'));
        remainder.setCustomValidity('Enter an allowance within the worksheet mass limit.');remainder.reportValidity();remainder.oninput=()=>remainder.setCustomValidity('');return;
      }
      updates[budget]=massSum+extra;
    }
    applyComponent(part.category,part.name,updates);
  };
  actions.append(apply);
  if(installed){
    const remove=el('button','Unlink part');remove.onclick=()=>applyComponent(part.category,'',{});
    actions.append(remove);
    content.append(el('small','Linked to this build. Unlinking keeps the worksheet values.'));
  }
  const footer=el('footer');
  footer.className='part-footer';
  const pages=el('div');
  pages.className='part-pager';
  const previous=el('button','‹'), next=el('button','›'), counter=el('span');
  previous.setAttribute('aria-label','Previous details');
  next.setAttribute('aria-label','Next details');
  pages.append(previous,counter,next);
  footer.append(pages,actions);
  host.append(heading,content,footer);

  let current=0, groups=[];
  function displayPage(){
    groups.forEach((group,index)=>{
      for(const item of group)item.classList.toggle('off-page',index!==current);
    });
    previous.disabled=current===0;
    next.disabled=current>=groups.length-1;
    pages.hidden=groups.length<=1;
    counter.textContent=(current+1)+' / '+groups.length;
    content.scrollTop=0;
  }
  function paginate(focusItem){
    if(compact.matches){
      for(const block of content.children)block.classList.remove('off-page');
      pages.hidden=true;
      return;
    }
    const height=content.clientHeight;
    if(!height)return;
    groups=[];
    let used=0;
    for(const block of content.children)block.classList.remove('off-page');
    for(const block of content.children){
      if(block.hidden)continue;
      const rect=block.getBoundingClientRect();
      const css=getComputedStyle(block);
      const h=rect.height+parseFloat(css.marginTop)+parseFloat(css.marginBottom);
      if(!groups.length || (used>0 && used+h>height-2)){
        groups.push([]);used=0;
      }
      groups[groups.length-1].push(block);used+=h;
    }
    current=Math.min(current,groups.length-1);
    if(focusItem)current=Math.max(0,groups.findIndex(g=>g.includes(focusItem)));
    displayPage();
  }
  previous.onclick=()=>{if(current>0){current--;displayPage();}};
  next.onclick=()=>{if(current<groups.length-1){current++;displayPage();}};
  if(host._partSizeObserver)host._partSizeObserver.disconnect();
  host._partSizeObserver=new ResizeObserver(()=>paginate());
  host._partSizeObserver.observe(content);
  paginate();
}
function massBucket(part){
  if(['Frame','Mount','Landing gear'].includes(part.category))return 'frame';
  return part.category==='Payload'?'load':'systems';
}
$('fit-close').onclick=()=>$('fit-dialog').close();
$('hide-conflicts').onclick=e=>{
  const b=e.currentTarget;b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));resetCatalog();
};
$('catalog-close').onclick=()=>catalogDialog.close();
$('catalog-prev').onclick=()=>{catalogPage--;drawCatalog();};
$('catalog-next').onclick=()=>{catalogPage++;drawCatalog();};
$('catalog-installed').onclick=e=>{
  const b=e.currentTarget;
  b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));
  resetCatalog();
};
function resetCatalog(){catalogPage=0;drawCatalog();}
categoryFilter.onchange=()=>{vendorFilter.value='';updateVendorFilter();resetCatalog();};
vendorFilter.onchange=componentSearch.oninput=resetCatalog;
catalogMobile.addEventListener('change',()=>{if(catalogDialog.open)catalogDialog.close();drawCatalog();});
document.addEventListener('rotorlab:view',event=>{
  if(event.detail.view==='library' && event.detail.category){
    categoryFilter.value=groupFor(event.detail.category)||event.detail.category;
    $('catalog-installed').setAttribute('aria-pressed','false');
    vendorFilter.value='';componentSearch.value='';
    updateVendorFilter();resetCatalog();
  }
});
compact.addEventListener('change',()=>{catalogPage=0;drawCatalog();});
new ResizeObserver(entries=>{
  const h=entries[0].contentRect.height;
  if(!h || compact.matches)return;
  const nextSize=Math.max(1,Math.min(20,Math.floor(h/62)));
  if(nextSize!==catalogPageSize){catalogPageSize=nextSize;drawCatalog();}
}).observe($('catalog-list'));
window.componentLibrary={refresh:drawCatalog};
updateVendorFilter();
drawCatalog();
function fitBadge(row){
  const [icon,label]=fitStates[row.state];
  const badge=el('b',icon+' '+row.label);
  badge.className='fit-badge '+row.state;
  badge.title=label+' · '+row.detail;
  badge.setAttribute('aria-label',badge.title);
  return badge;
}

function openFitDetails(part,build=inputs,readOnly=false){
  const dialog=$('fit-dialog'), body=$('fit-body');
  $('fit-name').textContent=part.name;
  body.replaceChildren();
  const rows=partFit(build,part);
  if(!rows.length)body.append(el('p','No comparable ratings or dimensions for this selection yet.'));
  const severity=['conflict','pass'];
  rows.sort((a,b)=>severity.indexOf(a.state)-severity.indexOf(b.state));
  for(const row of rows){
    const info=el('details');
    const summary=el('summary');
    const [symbol,label]=fitStates[row.state];
    const mark=el('b',symbol);mark.className='fit-mark '+row.state;
    summary.append(mark,el('strong',row.label),el('small',label));
    summary.title=row.detail;
    info.append(summary,el('p',row.detail));
    for(const src of [...new Set(row.sources)]){
      const link=el('a',src.name+' ↗');link.href=src.url;link.target='_blank';link.rel='noopener';
      info.append(link);
    }
    body.append(info);
  }
  const installed=installedName(part.category)===part.name;
  if(!readOnly && installed && powerConsumers.includes(part.category)){
    const parts=buildParts(inputs);
    const conf=inputs._wiring?.[part.name]||{};
    const form=el('form');form.className='fit-wiring';
    form.append(el('h3','Connections'));
    function choice(caption,choices,value){
      const label=el('label',caption), select=el('select');
      select.setAttribute('aria-label',caption);select.add(new Option('Unassigned',''));
      for(const name of new Set([...choices,...(value?[value]:[])]))select.add(new Option(name,name));
      select.value=value||'';label.append(select);form.append(label);return select;
    }
    const rail=choice('Power from',['Battery',...availableRails(parts).filter(r=>r.source!==part).map(r=>r.key)],conf.rail);
    const label=el('label','Peak rail load (A)'),amps=el('input');
    amps.type='number';amps.min='0';amps.step='any';amps.placeholder='Unknown';amps.value=conf.amps??'';
    label.append(amps);form.append(label);
    const save=el('button','Save connections');form.append(save);
    form.onsubmit=e=>{
      e.preventDefault();
      inputs._wiring={...inputs._wiring,[part.name]:{...conf,rail:rail.value,amps:amps.value===''?null:amps.valueAsNumber}};
      persistWorksheet();compareBuilds();drawCatalog();openFitDetails(part);announce('Connections saved');
    };
    const setup=el('details');setup.append(el('summary','Power connection'),form);body.append(setup);
  }
  if(!readOnly && ['Battery','ESC','Power distribution'].includes(part.category)){
    const key=part.category==='ESC'?'escAmps':'packAmps';
    const req=inputs._observations?.['@build']||{};
    const section=el('details'),form=el('form');form.className='fit-wiring';
    const label=el('label',key==='escAmps'?'Required per ESC (A)':'Required at the pack (A)');
    const value=el('input');value.type='number';value.min='0.001';value.step='any';value.placeholder='Unknown';
    value.value=req[key]??'';label.append(value);form.append(label,el('button','Save'));
    section.append(el('summary','Build continuous current'),form);body.append(section);
    form.onsubmit=e=>{
      e.preventDefault();const next={...req};
      if(value.value==='')delete next[key];else next[key]=value.valueAsNumber;
      inputs._observations={...inputs._observations,'@build':next};
      persistWorksheet();compareBuilds();drawCatalog();openFitDetails(part);announce('Build current updated');
    };
  }
  const editor=readOnly?null:measurementEditor(part);if(editor)body.append(editor);
  if(!dialog.open)dialog.showModal();
}
function measurementEditor(part){
  const keys=fieldsBySlot[part.category];
  if(!keys)return null;
  const saved=inputs._observations?.[part.name]||{};
  const details=el('details'), summary=el('summary',part.category==='ESC'||part.category==='Flight controller'?'Signal setup':'Installation measurements');
  const form=el('form');form.className='fit-wiring';
  const key=el('select');key.setAttribute('aria-label','Measurement');
  for(const k of keys)key.add(new Option(measureFields[k][0]+(saved[k]!=null?' ✓':''),k));
  const label=el('label'), field=el('label','Property');field.append(key);
  let value;
  function change(){
    const [name,unit,choices]=measureFields[key.value];
    label.replaceChildren(document.createTextNode(unit||'Value'));
    if(choices){
      value=el('select');value.add(new Option('Unknown',''));
      for(const opt of choices)value.add(new Option(opt,opt));
    }else{
      value=el('input');value.type='number';value.min='0.001';value.step='any';value.placeholder='Unknown';
      if(key.value==='usableOutputs'){value.min='0';value.max=String(fact(part).outputs);value.step='1';}
    }
    value.setAttribute('aria-label',name);value.value=saved[key.value]??'';label.append(value);
  }
  key.onchange=change;change();
  const save=el('button','Save value');
  form.append(field,label,save);details.append(summary,form);
  form.onsubmit=e=>{
    e.preventDefault();
    const entry={...saved},k=key.value;
    if(value.value==='')delete entry[k];else entry[k]=value.type==='number'?value.valueAsNumber:value.value;
    inputs._observations={...inputs._observations,[part.name]:entry};
    persistWorksheet();compareBuilds();drawCatalog();openFitDetails(part);announce('Measurement saved');
  };
  return details;
}
function fitComparison(base,other){
  const t=el('table'),head=t.createTHead().insertRow(),body=t.createTBody();
  for(const label of ['Component','Baseline','Comparison'])head.append(el('th',label));
  const builds=[base,other], sets=builds.map(b=>buildParts(b));
  const categories=new Set(sets.flatMap(s=>Object.keys(s)));
  if(!categories.size)return el('p','Select a library component to compare its fit.');
  for(const category of categories){
    const row=body.insertRow();row.append(el('th',category));
    sets.forEach((parts,i)=>{
      const cell=row.insertCell(), part=parts[category];
      if(!part){cell.textContent='—';return;}
      const button=el('button');
      button.title=part.name;
      button.setAttribute('aria-label',part.name+' compatibility');
      const primary=mainFit(partFit(builds[i],part));
      if(!primary){cell.textContent='—';return;}
      button.append(fitBadge(primary));
      button.onclick=()=>openFitDetails(part,builds[i],true);
      cell.append(button);
    });
  }
  return t;
}
