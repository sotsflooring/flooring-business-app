(() => {
  'use strict';
  const STORE_KEY = 'sots-flooring-office-v1';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const money = n => new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:2}).format(Number(n) || 0);
  const dateText = v => v ? new Date(`${v}T12:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : 'Not scheduled';
  const todayISO = () => { const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10); };
  const offsetDate = days => { const d=new Date(); d.setDate(d.getDate()+days); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10); };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmtName = s => (String(s || '').trim().split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]?.toUpperCase()).join('') || 'S');
  const laborSeed = {
    install: {
      lvp:{name:'LVP / LVT',low:0.68,high:1.40}, laminate:{name:'Laminate',low:1.30,high:2.61},
      engineered:{name:'Engineered hardwood',low:1.03,high:2.13}, solid:{name:'Solid hardwood',low:1.87,high:2.28},
      tile:{name:'Ceramic / porcelain tile',low:4.05,high:4.98}, carpet:{name:'Carpet',low:0.51,high:1.02},
      sheetVinyl:{name:'Sheet vinyl (custom rate)',low:null,high:null,custom:true}
    },
    removal:{carpet:{name:'Carpet & pad',low:0.60,high:0.98},resilient:{name:'LVP / laminate / glue-down / hardwood',low:0.92,high:1.59},tile:{name:'Tile & mortar',low:1.11,high:1.95}}
  };
  const materialSeed = window.SOTS_PRICE_DATA;
  const pricingVersion = window.SOTS_PRICE_DATA_META.checkedOn;
  const initialData = () => {
    const now = new Date();
    const day = todayISO();
    const t = (date, time, title, kind, projectId, location) => ({id:uid(),date,time,title,kind,projectId,location,status:'Planned'});
    const c1 = {id:'c-sample-1',role:'Client',name:'Sample · Morgan Reed',company:'',email:'morgan.sample@example.com',phone:'(810) 555-0101',town:'Fenton',source:'Website',followup:offsetDate(2),notes:'Sample contact only. Replace with your client information.'};
    const c2 = {id:'c-sample-2',role:'Lead',name:'Sample · Taylor Brooks',company:'',email:'taylor.sample@example.com',phone:'(810) 555-0102',town:'Linden',source:'Referral',followup:day,notes:'Sample lead; confirm room count and measure date.'};
    const c3 = {id:'c-sample-3',role:'Partner',name:'Sample · Casey Jordan',company:'North Star Property Group',email:'casey.sample@example.com',phone:'(810) 555-0103',town:'Grand Blanc',source:'Partner network',followup:offsetDate(5),notes:'Sample partner contact.'};
    const p1 = {id:'p-sample-1',title:'Sample · Fenton living room',clientId:c1.id,clientName:c1.name,town:'Fenton',address:'Sample address',status:'Measure scheduled',floorType:'LVP / LVT',area:520,plannedDate:day,partnerId:'',materialPayer:'Client',conditions:'pets',notes:'Demo record only — sample project details.',rooms:[{id:uid(),name:'Living room',length:20,width:26,area:520,floorType:'LVP / LVT',notes:'Sample dimensions'}],estimates:[]};
    const p2 = {id:'p-sample-2',title:'Sample · Grand Blanc turnover',clientId:c3.id,clientName:'North Star Property Group',town:'Grand Blanc',address:'Sample unit',status:'Estimate sent',floorType:'Laminate',area:760,plannedDate:offsetDate(3),partnerId:c3.id,materialPayer:'Partner',conditions:'budget',notes:'Sample partner turnover.',rooms:[],estimates:[]};
    return {demo:true,contacts:[c1,c2,c3],events:[t(day,'10:00','Free measure · Fenton living room','measure',p1.id,'Fenton'),t(offsetDate(1),'09:30','Review sample turnover scope','follow',p2.id,'Grand Blanc'),t(offsetDate(3),'08:30','Install · Grand Blanc turnover','install',p2.id,'Grand Blanc')],projects:[p1,p2],mailLog:[{id:uid(),date:day,contact:'Sample · Taylor Brooks',subject:'Free measure options',body:'Sample note only — use Compose to draft a message.'}],materials:structuredClone(materialSeed),pricingVersion,labor:structuredClone(laborSeed),settings:{},inventory:[]};
  };
  let db;
  let lastPersistedSnapshot='';
  try { lastPersistedSnapshot=localStorage.getItem(STORE_KEY)||'';db=JSON.parse(lastPersistedSnapshot || 'null'); } catch { db=null; }
  if (!db || !Array.isArray(db.projects) || !Array.isArray(db.contacts)) db=initialData();
  if(!Array.isArray(db.inventory))db.inventory=[];
  if(db.pricingVersion!==pricingVersion){
    const previousDefaults={lvp:2.35,laminate:2.20,engineered:5.49,solid:5.99,carpet:2.49,'sheet-vinyl':1.79,ceramic:1.79,porcelain:2.79,pad:0.79,underlay:0.49,trim:3.50};
    const previous=db.materials||[];
    db.materials=structuredClone(materialSeed).map(seed=>{
      const old=previous.find(x=>x.id===seed.id);if(!old)return seed;
      const customized=previousDefaults[seed.id]!=null&&Number(old.price)!==previousDefaults[seed.id];
      return customized?{...seed,price:Number(old.price)}:seed;
    });
    db.pricingVersion=pricingVersion;try{const snapshot=JSON.stringify(db);localStorage.setItem(STORE_KEY,snapshot);lastPersistedSnapshot=snapshot;}catch{}
  }
  let lastEstimate = null;
  let savedEstimateSnapshot = null;
  let projectCrewSnapshot = 'null';
  let currentDialog = null;
  let activePhotoProjectId = '';
  let selectedLayoutProject = '';
  let toastTimer;
  const save = () => {try{const stored=localStorage.getItem(STORE_KEY)||'';if(stored!==lastPersistedSnapshot){if(currentDialog&&$('#appDialog')?.open)currentDialog.conflict=true;try{const latest=JSON.parse(stored);if(latest&&Array.isArray(latest.projects)&&Array.isArray(latest.contacts)){db=latest;if(!Array.isArray(db.inventory))db.inventory=[];lastPersistedSnapshot=stored;renderAll();if(lastEstimate)renderEstimateResult();toast('Another tab saved first. Reopen the record and enter your changes again.');return false;}}catch{}toast('Workspace changed in another tab. Reload before saving.');return false;}const snapshot=JSON.stringify(db);localStorage.setItem(STORE_KEY,snapshot);lastPersistedSnapshot=snapshot;return true;}catch{try{db=lastPersistedSnapshot?JSON.parse(lastPersistedSnapshot):initialData();}catch{db=initialData();}if(!Array.isArray(db.inventory))db.inventory=[];toast('Browser storage is full. The change was not saved. Remove photos or export a backup before adding more.');renderAll();if(lastEstimate)renderEstimateResult();return false;}};
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2600); };
  const material = id => db.materials.find(x=>x.id===id) || db.materials[0];
  const project = id => db.projects.find(x=>x.id===id);
  const contact = id => db.contacts.find(x=>x.id===id);
  const projectName = id => project(id)?.title || 'Unlinked';
  const optionsHTML = (arr, selected, allLabel='') => `${allLabel?`<option value="">${esc(allLabel)}</option>`:''}${arr.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(selected)?'selected':''}>${esc(o.label)}</option>`).join('')}`;
  const projectStatusClass = s => s==='Complete'?'complete':s==='Estimate sent'?'estimate-sent':s==='Installation'?'install':'';
  const floorTypeOptions = () => [
    ['lvp','LVP / LVT'],['laminate','Laminate'],['engineered','Engineered hardwood'],['solid','Solid hardwood'],['tile','Ceramic / porcelain tile'],['carpet','Carpet'],['sheet-vinyl','Sheet vinyl']
  ].map(([id,label])=>({value:id,label}));
  const materialForType = id => id==='tile' ? material('ceramic') : material(id==='engineered'?'engineered':id==='solid'?'solid':id);
  const laborInstallFor = id => id==='sheet-vinyl' ? db.labor.install.sheetVinyl : db.labor.install[id];
  const linkForMap = (q, town='Linden, MI') => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${q} near ${town}`)}`;
  const storeLinks = (query,town='Linden, MI') => [
    {label:'Home Depot online',url:`https://www.homedepot.com/s/${encodeURIComponent(query)}`}
  ];
  const getContactProject = c => db.projects.filter(p=>p.clientId===c.id||p.partnerId===c.id).length;

  function renderAll(){
    $('#navProjectCount').textContent=db.projects.length;
    $('#todayLabel').textContent=new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
    $('#demoBanner').style.display=db.demo?'flex':'none';
    renderOverview(); renderProjects(); renderContacts(); renderPartners(); renderSchedule(); renderEstimateSelects(); renderLayouts(); renderMail(); renderPricing(); renderInventory();
    if(activePhotoProjectId)renderPhotoDialog();
  }
  function renderOverview(){
    const active=db.projects.filter(p=>!['Complete'].includes(p.status)).length;
    const leads=db.contacts.filter(c=>c.role==='Lead').length;
    const weekEnd=offsetDate(7);
    const visits=db.events.filter(e=>e.date>=todayISO()&&e.date<=weekEnd).length;
    const metricData=[['ACTIVE PROJECTS',active,'Jobs not yet complete','▦'],['OPEN LEADS',leads,'People to follow up with','◎'],['VISITS THIS WEEK',visits,'Measures, installs & follow-ups','▣'],['MATERIALS AT COST','0%','No markup added in estimates','$']];
    $('#overviewMetrics').innerHTML=metricData.map(([a,b,c,i])=>`<div class="metric"><div class="metric-top"><span>${a}</span><span class="metric-ico">${i}</span></div><div class="metric-value">${b}</div><div class="metric-foot">${c}</div></div>`).join('');
    const todays=db.events.filter(e=>e.date===todayISO()).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
    $('#todaySchedule').innerHTML=todays.length?todays.map(e=>`<div class="agenda-item"><span class="agenda-time">${esc(e.time||'Anytime')}</span><span><b>${esc(e.title)}</b><small>${esc(e.location||projectName(e.projectId))}${e.projectId?` · ${esc(projectName(e.projectId))}`:''}</small></span><i class="agenda-mark ${e.kind==='install'?'install':e.kind==='follow'?'follow':''}"></i></div>`).join(''):`<div class="empty-inline">No events on the calendar today. <button class="text-btn" data-action="new-event">Add one →</button></div>`;
    const leadContacts=db.contacts.filter(c=>c.role==='Lead').slice(0,4);
    $('#leadPulse').innerHTML=leadContacts.length?leadContacts.map(c=>`<div class="lead-row"><span class="avatar">${esc(fmtName(c.name))}</span><div><b>${esc(c.name)}</b><small>${esc(c.source||'New lead')} · ${esc(c.town||'Town not set')}</small></div><span class="lead-stage">${c.followup?`Follow up ${dateText(c.followup)}`:'New'}</span></div>`).join(''):`<div class="empty-inline">No open leads yet. Add a contact as a lead.</div>`;
    const activeProjects=db.projects.filter(p=>p.status!=='Complete').slice(0,5);
    $('#overviewProjects').innerHTML=activeProjects.length?activeProjects.map(p=>`<div class="project-row"><div class="project-main"><span class="project-swatch">⌂</span><span><b>${esc(p.title)}</b><small>${esc(p.clientName||'Client not linked')} · ${esc(p.town||'Town not set')}</small></span></div><span class="project-meta">${esc(p.floorType||'Flooring')}</span><span class="project-meta">${p.area?`${Number(p.area).toLocaleString()} sq ft`:'Area TBD'}</span><span class="status-pill ${projectStatusClass(p.status)}"><i class="status-dot"></i>${esc(p.status)}</span><button class="row-open" data-edit-project="${p.id}" title="Edit project">›</button></div>`).join(''):`<div class="empty-inline">Start your first project to see it here.</div>`;
  }
  function renderProjects(){
    const query=($('#projectSearch')?.value||'').trim().toLowerCase(); const filter=$('#projectFilter')?.value||'all';
    const arr=db.projects.filter(p=>(filter==='all'||p.status===filter)&&`${p.title} ${p.clientName} ${p.town} ${p.floorType}`.toLowerCase().includes(query));
    $('#projectsList').innerHTML=arr.length?arr.map(p=>`<article class="project-tile"><div class="project-tile-top"><span class="tag tag-blue"><i class="status-dot"></i>${esc(p.status)}</span><button class="row-open" data-edit-project="${p.id}" aria-label="Edit ${esc(p.title)}">•••</button></div><h3>${esc(p.title)}</h3><div class="client-line">${esc(p.clientName||'Client not linked')} · ${esc(p.town||'Town TBD')}</div><div class="project-stats"><span>Floor<b>${esc(p.floorType||'TBD')}</b></span><span>Area<b>${p.area?`${Number(p.area).toLocaleString()} sq ft`:'TBD'}</b></span><span>Next date<b>${dateText(p.plannedDate)}</b></span></div><div class="tile-foot"><span class="client-line">Materials: ${esc(p.materialPayer||'Client')}</span><span class="tile-actions"><button class="mini-btn" data-est-project="${p.id}">Estimate</button><button class="mini-btn" data-layout-project="${p.id}">Layout</button><button class="mini-btn" data-edit-project="${p.id}">Edit</button></span></div></article>`).join(''):`<div class="empty-state"><b>No projects match</b>Try another search, or start a new project.</div>`;
    $$('.project-tile', $('#projectsList')).forEach((card,index)=>{const p=arr[index];const actions=$('.tile-actions',card);if(!p||!actions)return;const count=(p.photos?.before?.length||0)+(p.photos?.after?.length||0);actions.insertAdjacentHTML('beforeend',`<button class="mini-btn" data-project-photos="${p.id}">Photos (${count})</button><button class="mini-btn" data-project-schedule="${p.id}">Schedule</button>${p.estimates?.length?`<button class="mini-btn" data-saved-estimate="${p.id}">Latest estimate</button><button class="mini-btn" data-crew-project="${p.id}">Crew list</button>`:''}`);});
  }
  function renderPhotoDialog(){
    const p=project(activePhotoProjectId);if(!p){if($('#photosDialog').open)$('#photosDialog').close();activePhotoProjectId='';return;}
    p.photos=p.photos||{before:[],after:[]};p.photos.before=p.photos.before||[];p.photos.after=p.photos.after||[];
    $('#photoDialogTitle').textContent=p.title;
    const stageHTML=(stage,label)=>{const photos=p.photos[stage];return `<section class="photo-stage"><div class="photo-stage-head"><div><p class="eyebrow">${label.toUpperCase()}</p><b>${label} photos</b></div><button class="mini-btn" type="button" data-add-photo-stage="${stage}">＋ Add ${label.toLowerCase()} photo</button></div>${photos.length?`<div class="photo-grid">${photos.map(photo=>`<figure class="photo-card"><img src="${esc(photo.dataUrl)}" alt="${esc(label)} photo for ${esc(p.title)}"><figcaption><span>${esc(photo.name||'Project photo')}</span><button class="remove-line" type="button" data-remove-photo="${esc(photo.id)}" data-photo-stage="${stage}" aria-label="Remove ${esc(label.toLowerCase())} photo">×</button></figcaption></figure>`).join('')}</div>`:`<p class="photo-empty">No ${label.toLowerCase()} photos yet.</p>`}</section>`;};
    $('#projectPhotoGallery').innerHTML=`${stageHTML('before','Before')}${stageHTML('after','After')}`;
  }
  function openProjectPhotos(projectId){
    const p=project(projectId);if(!p)return;activePhotoProjectId=projectId;p.photos=p.photos||{before:[],after:[]};p.photos.before=p.photos.before||[];p.photos.after=p.photos.after||[];renderPhotoDialog();$('#photosDialog').showModal();
  }
  function blobToDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Could not read the compressed image.'));reader.readAsDataURL(blob);});}
  async function compressProjectPhoto(file){
    if(!file.type.startsWith('image/'))throw new Error('Choose an image file.');
    const bitmap=await createImageBitmap(file);let longest=1200,quality=.76,blob;
    for(let attempt=0;attempt<4;attempt++){
      const scale=Math.min(1,longest/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
      if(blob&&blob.size<=400*1024)break;longest=Math.round(longest*.82);quality=Math.max(.5,quality-.08);
    }
    bitmap.close?.();if(!blob||blob.size>400*1024)throw new Error('That image is still too large after compression. Try a smaller photo.');
    return {id:uid(),name:String(file.name||'Project photo').slice(0,100),type:'image/jpeg',dataUrl:await blobToDataUrl(blob),addedAt:new Date().toISOString()};
  }
  async function addProjectPhotos(stage,files){
    const projectId=activePhotoProjectId;const p=project(projectId);if(!p)return;p.photos=p.photos||{before:[],after:[]};p.photos[stage]=p.photos[stage]||[];const list=[...files];const room=Math.max(0,4-p.photos[stage].length);
    if(!room){toast(`Keep up to four ${stage} photos per project.`);return;}
    for(const file of list.slice(0,room)){
      try{const photo=await compressProjectPhoto(file);const latest=project(projectId);if(!latest){toast('This project was removed in another tab.');return;}latest.photos=latest.photos||{before:[],after:[]};latest.photos[stage]=latest.photos[stage]||[];if(latest.photos[stage].length>=4){toast(`Keep up to four ${stage} photos per project.`);return;}latest.photos[stage].push(photo);if(!save())return;}
      catch(err){toast(err.message||'Could not add that photo.');}
    }
    if(list.length>room)toast(`Added up to four ${stage} photos; remove one to add another.`);renderAll();
  }
  function removeProjectPhoto(stage,id){
    const p=project(activePhotoProjectId);const photos=p?.photos?.[stage];if(!photos)return;const index=photos.findIndex(photo=>photo.id===id);if(index<0)return;const [removed]=photos.splice(index,1);if(!save()){photos.splice(index,0,removed);return;}renderAll();toast('Photo removed.');
  }
  async function copyShoppingList(){
    if(!lastEstimate)return;const floorLabel=floorTypeOptions().find(x=>x.value===lastEstimate.type)?.label||lastEstimate.type;const lines=[`SWORDS OF THE SPIRIT FLOORING · HOME DEPOT MATERIAL LIST`,`Project: ${projectName(lastEstimate.projectId)}`,`Room: ${lastEstimate.room}`,`Flooring: ${floorLabel}`,`Measured area: ${Number(lastEstimate.area)||0} sq ft`,`Waste allowance: ${Math.round((Number(lastEstimate.waste)||0)*100)}%`,'','Materials to review in Home Depot Material List Builder:',...lastEstimate.items.map(it=>{const qty=Number(it.qty)||0;const quantity=qty>0?`${qty} ${it.unit}`:`Quantity TBD (${it.unit})`;const details=it.product&&it.product!==it.name?` — ${it.product}`:'';const identity=it.hdSku?` · Home Depot item #${it.hdSku}`:'';const url=it.hdUrl?` · ${it.hdUrl}`:'';const note=it.note?` (Note: ${it.note})`:'';return `- ${quantity}: ${it.name}${details}${identity}${url}${note}`;}),'','Please confirm product matches, local availability, current prices, and final quantities before ordering.'];
    try{await navigator.clipboard.writeText(lines.join('\n'));toast('Home Depot-ready material list copied.');}catch{const field=document.createElement('textarea');field.value=lines.join('\n');document.body.appendChild(field);field.select();const ok=document.execCommand('copy');field.remove();toast(ok?'Home Depot-ready material list copied.':'Copy is unavailable in this browser.');}
  }
  let pendingHomeDepotSource='';
  let homeDepotDraft={estimateId:'',text:''};
  function safeHomeDepotUrl(value){
    try{const u=new URL(String(value||'').trim());return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/(^|\.)homedepot\.com$/i.test(u.hostname)?u.href:'';}catch{return '';}
  }
  function parseHomeDepotSelection(text){
    const normalizeUnit=value=>{const x=String(value||'').toLowerCase().replace(/\./g,'').trim();if(x.includes('sq')||x.includes('square'))return 'sq ft';if(x.includes('linear'))return 'linear ft';if(x.startsWith('roll'))return 'roll';if(x.startsWith('box'))return 'box';if(x.startsWith('case'))return 'case';if(x.startsWith('bag'))return 'bag';if(x.startsWith('kit'))return 'kit';return 'each';};
    return String(text||'').replace(/\r/g,'').split('\n').filter(line=>line.trim()).map(raw=>{
      let name=raw.trim();let hdUrl='';const urlMatch=name.match(/https?:\/\/[^\s<>"']+/i);if(urlMatch){hdUrl=safeHomeDepotUrl(urlMatch[0].replace(/[),.;]+$/,''));if(hdUrl)name=name.replace(urlMatch[0],' ');}
      const sku=name.match(/\b(?:internet\s*#|sku\s*[:#]|item\s*(?:#|no\.?))\s*([A-Z0-9-]{4,})\b/i);if(sku)name=name.replace(sku[0],' ');
      const qtyMatch=name.match(/\b(?:qty|quantity)\s*[:=#]?\s*([\d,]+(?:\.\d+)?)\s*(sq\.?\s*ft\.?|square\s*feet|linear\s*ft\.?|rolls?|box(?:es)?|cases?|bags?|kits?|each|ea\.?|pcs?)?/i)||name.match(/^\s*([\d,]+(?:\.\d+)?)\s*(?:x|×)\s+/i);
      let qty=0,unit='each';if(qtyMatch){qty=Number(qtyMatch[1].replace(/,/g,''))||0;unit=normalizeUnit(qtyMatch[2]);name=name.replace(qtyMatch[0],' ');}
      const unitPrice=name.match(/\b(?:unit\s*price|price\s*each|each\s*@)\s*[:=]?\s*\$?([\d,]+(?:\.\d{1,2})?)/i);const price=unitPrice?Number(unitPrice[1].replace(/,/g,''))||0:0;if(unitPrice)name=name.replace(unitPrice[0],' ');
      name=name.replace(/^\s*[-*•]\s*/,'').replace(/^[\s|·—–,;]+|[\s|·—–,;]+$/g,'').replace(/\s{2,}/g,' ').trim();
      return {name,qty,unit,price,hdSku:sku?.[1]||'',hdUrl,raw};
    });
  }
  function previewHomeDepotSelection(){
    const source=$('#homeDepotSelectionText').value;if(!source.trim()){toast('Paste the selected Home Depot list first.');return;}const selected=parseHomeDepotSelection(source);if(source.length>50000||selected.length>100){toast('Paste up to 100 lines and 50,000 characters at a time.');return;}pendingHomeDepotSource=source;
    const input=(label,key,value,type='text',extra='')=>`<label>${label}<input type="${type}" data-import-field="${key}" value="${esc(value)}" ${extra}></label>`;
    $('#homeDepotPreview').innerHTML=`<h4>Review each line before importing</h4><p>Copied formats vary. Correct names, quantities, units and prices; remove headings or extra lines. Missing quantities and prices stay at zero until you enter them.</p><div class="import-preview-list">${selected.map((item,i)=>`<div class="import-preview-row" data-import-row data-source="${esc(item.raw)}"><div class="import-preview-head"><b>Line ${i+1}</b><button type="button" class="mini-btn danger-btn" data-remove-import-row>Remove line</button></div>${input('Exact product name / description','name',item.name)}<div class="import-preview-grid">${input('Quantity','qty',item.qty||'', 'number','min="0" step="any" placeholder="TBD"')}${input('Unit (box, each, sq ft…)','unit',item.unit)}${input('Price per unit ($)','price',item.price||'', 'number','min="0" step="0.01" placeholder="TBD"')}${input('Item / Internet #','sku',item.hdSku)}</div>${input('Home Depot product link (optional)','url',item.hdUrl,'url')}<small>Original pasted line: ${esc(item.raw)}</small></div>`).join('')}</div><div class="shopping-import-actions"><button id="addHomeDepotSelection" class="mini-btn" type="button">Add to material lines</button><button id="replaceHomeDepotSelection" class="mini-btn" type="button">Replace material lines</button></div><p>After importing, select Save to project to keep the estimate and original pasted text.</p>`;
  }
  function importHomeDepotSelection(replace){
    if(!lastEstimate)return;if($('#homeDepotSelectionText').value!==pendingHomeDepotSource){toast('The pasted list changed. Review it again before importing.');return;}
    const rows=$$('[data-import-row]',$('#homeDepotPreview'));if(!rows.length){toast('Keep at least one product line to import.');return;}const selected=[];
    for(const row of rows){const value=key=>$(`[data-import-field="${key}"]`,row).value.trim();const name=value('name'),qtyText=value('qty'),priceText=value('price'),unit=value('unit')||'each',sku=value('sku'),url=value('url');const qty=qtyText===''?0:Number(qtyText),price=priceText===''?0:Number(priceText);if(!name||!Number.isFinite(qty)||qty<0||!Number.isFinite(price)||price<0){toast('Check each product name, quantity and unit price.');return;}if(url&&!safeHomeDepotUrl(url)){toast('Use an https:// Home Depot product link, or leave the link blank.');return;}selected.push({id:uid(),name,product:name,qty,unit,price,kind:'material',payer:lastEstimate.payer,required:false,selectedFrom:'Home Depot',hdSku:sku,hdUrl:safeHomeDepotUrl(url),sourceText:row.dataset.source||'',note:`Home Depot selection${sku?` · item #${sku}`:''}${!qty?' · quantity needed':''}${!price?' · unit price needed':''}`});}
    if(replace&&!confirm(`Replace all ${lastEstimate.items.length} existing material lines with these ${selected.length} reviewed item(s)? Room, labor, and payer stay the same.`))return;
    lastEstimate.items=replace?selected:lastEstimate.items.concat(selected);lastEstimate.homeDepotPastes=[...(lastEstimate.homeDepotPastes||[]),{text:pendingHomeDepotSource,date:new Date().toISOString()}];pendingHomeDepotSource='';homeDepotDraft={estimateId:'',text:''};refreshEstimateTotals();renderEstimateResult();toast(`${selected.length} item(s) imported. Save to project to keep them.`);
  }
  function personCard(c, partner=false){
    const count=getContactProject(c); const bits=[];
    if(c.company) bits.push(`Company · ${esc(c.company)}`); if(c.email) bits.push(`✉ ${esc(c.email)}`); if(c.phone) bits.push(`☎ ${esc(c.phone)}`); if(c.town) bits.push(`⌖ ${esc(c.town)}`);
    return `<article class="person-card"><div class="person-top"><span class="avatar">${esc(fmtName(c.name))}</span><div><h3>${esc(c.name)}</h3><small>${esc(c.role)}${c.company?` · ${esc(c.company)}`:''}</small></div><button class="row-open" data-edit-contact="${c.id}" aria-label="Edit contact">•••</button></div><div class="person-info">${bits.map(x=>`<span>${x}</span>`).join('')||'<span>No contact details</span>'}</div><div class="person-foot"><span class="client-line">${count} linked project${count===1?'':'s'}${c.followup?` · Follow-up ${dateText(c.followup)}`:''}</span><span class="tile-actions"><button class="mini-btn" data-edit-contact="${c.id}">Edit</button>${c.email?`<a class="mini-btn" href="mailto:${encodeURIComponent(c.email)}">Email</a>`:''}</span></div></article>`;
  }
  function renderContacts(){
    const q=($('#contactSearch')?.value||'').toLowerCase();const f=$('#contactFilter')?.value||'all';
    const people=db.contacts.filter(c=>c.role!=='Partner'&&(f==='all'||c.role===f)&&`${c.name} ${c.company} ${c.town} ${c.email}`.toLowerCase().includes(q));
    $('#contactsList').innerHTML=people.length?people.map(c=>personCard(c)).join(''):`<div class="empty-state"><b>No matching contacts</b>Add a client or lead to start your relationship list.</div>`;
  }
  function renderPartners(){
    const partners=db.contacts.filter(c=>c.role==='Partner');
    $('#partnersList').innerHTML=partners.length?partners.map(c=>personCard(c,true)).join(''):`<div class="empty-state"><b>No partners yet</b>Save contractor, property-manager, or referral contacts here.</div>`;
  }
  function renderSchedule(){
    const from=$('#scheduleFrom')?.value||todayISO();const to=$('#scheduleTo')?.value||offsetDate(30);
    const events=db.events.filter(e=>e.date>=from&&e.date<=to).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
    const groups={};events.forEach(e=>(groups[e.date]??=[]).push(e));
    $('#scheduleList').innerHTML=Object.keys(groups).length?Object.entries(groups).map(([d,items])=>`<section class="schedule-day"><div class="day-head"><b>${dateText(d)}</b><small>${items.length} event${items.length===1?'':'s'}</small></div>${items.map(e=>`<div class="schedule-event"><span class="event-time">${esc(e.time||'Anytime')}</span><i class="event-stripe ${e.kind==='install'?'install':e.kind==='follow'?'follow':''}"></i><span><b>${esc(e.title)}</b><small>${esc(e.location||'Location TBD')}${e.projectId?` · ${esc(projectName(e.projectId))}`:''}${e.notes?` · ${esc(e.notes)}`:''}</small></span><span class="event-actions"><button class="mini-btn" data-edit-event="${e.id}">Edit</button><button class="mini-btn danger-btn" data-delete-event="${e.id}">×</button></span></div>`).join('')}</section>`).join(''):`<div class="empty-state"><b>No events in this range</b>Schedule a measure, installation, or follow-up.</div>`;
  }
  function renderEstimateSelects(){
    const projectSel=$('#estProject'); const prior=projectSel.value;
    projectSel.innerHTML=optionsHTML([{value:'',label:'No linked project'},...db.projects.map(p=>({value:p.id,label:`${p.title} · ${p.clientName||p.town||'Project'}`}))],prior||'');
    const typeSel=$('#estType');const typePrior=typeSel.value||'auto';
    typeSel.innerHTML=optionsHTML([{value:'auto',label:'Auto-select from room conditions'},...floorTypeOptions()],typePrior);
    const previousMaterial=$('#estMaterial').value, previousPrice=$('#estUnitPrice').value;renderMaterialOptions();if(previousMaterial&&previousMaterial===$('#estMaterial').value)$('#estUnitPrice').value=previousPrice;
  }
  function chooseType(){
    const asked=$('#estType').value; const condition=$('#estCondition').value;
    if(asked!=='auto') return asked;
    if(condition==='moisture'||condition==='pets') return 'lvp';
    if(condition==='budget') return 'laminate';
    return 'lvp';
  }
  function renderMaterialOptions(){
    const type=chooseType(); let list=[];
    if(type==='tile') list=[material('ceramic'),material('porcelain')]; else list=[material(type)];
    const sel=$('#estMaterial');const old=sel.value;
    sel.innerHTML=list.map(m=>`<option value="${m.id}">${esc(m.product)} · ${money(m.price)}/${m.unit}</option>`).join('');
    if(list.some(m=>m.id===old)) sel.value=old;
    const m=material(sel.value||list[0]?.id);$('#estUnitPrice').value=Number(m?.price||0).toFixed(2);
    const label=type==='lvp'?'Waterproof LVP is a flexible baseline for durability and moisture resistance.':type==='laminate'?'Laminate is suggested for a budget-first room; confirm moisture exposure.':type==='tile'?'Ceramic and porcelain are both available; choose by durability, size, and budget.':type==='carpet'?'Carpet is a warm option; a separate pad line will be added.':'A product has been suggested from the details. Change the selection any time.';
    $('#recommendationBox').innerHTML=`<b>Auto-pick: ${esc(floorTypeOptions().find(x=>x.value===type)?.label||'LVP / LVT')}</b><span>${label} This is a starting suggestion; you stay in control.</span>`;
  }
  function renderLayouts(){
    const sel=$('#layoutProject'); if(!sel) return;
    const old=selectedLayoutProject||sel.value||db.projects[0]?.id||'';
    sel.innerHTML=optionsHTML(db.projects.map(p=>({value:p.id,label:`${p.title} · ${p.clientName||p.town||'Project'}`})),old,'Select a project');
    selectedLayoutProject=sel.value;
    const p=project(selectedLayoutProject);
    if(!p){$('#layoutSummary').innerHTML='<div class="empty-state"><b>Add a project first</b>Then add each room and its measurements.</div>';$('#roomsList').innerHTML='';return;}
    p.rooms=p.rooms||[];const total=p.rooms.reduce((s,r)=>s+(Number(r.area)||0),0);
    $('#layoutSummary').innerHTML=`<div class="layout-stat"><span>PROJECT</span><b>${esc(p.title)}</b></div><div class="layout-stat"><span>MEASURED ROOMS</span><b>${p.rooms.length}</b></div><div class="layout-stat"><span>TOTAL AREA</span><b>${total.toLocaleString()} sq ft</b></div><div class="layout-stat"><span>CLIENT / PARTNER</span><b>${esc(p.clientName||'Not linked')}</b></div>`;
    $('#roomsList').innerHTML=p.rooms.length?p.rooms.map(r=>`<article class="room-card"><div class="room-head"><h3>${esc(r.name)}</h3><span class="tag tag-blue">${esc(r.floorType||p.floorType||'Flooring')}</span></div><div class="room-plan"><div class="room-rect" style="width:${Math.min(70,Math.max(25,(Number(r.length)||1)*2.2))}%;height:${Math.min(90,Math.max(30,(Number(r.width)||1)*1.2))}%;">${esc(r.length)}′ × ${esc(r.width)}′</div></div><div class="room-data"><div><span>LENGTH</span><b>${Number(r.length||0)} ft</b></div><div><span>WIDTH</span><b>${Number(r.width||0)} ft</b></div><div><span>AREA</span><b>${Number(r.area||0).toLocaleString()} sq ft</b></div></div>${r.notes?`<p class="fine-print">${esc(r.notes)}</p>`:''}<div class="room-foot"><span>Layout sketch is proportional to recorded dimensions.</span><button class="mini-btn danger-btn" data-delete-room="${r.id}">Remove</button></div></article>`).join(''):`<div class="empty-state"><b>No room measurements yet</b>Add a room to build the project layout.</div>`;
  }
  function renderMail(){
    const sel=$('#mailContact');const old=sel.value;
    sel.innerHTML=optionsHTML(db.contacts.map(c=>({value:c.id,label:`${c.name}${c.email?` · ${c.email}`:''}`})),old,'Choose contact (optional)');
    const log=[...db.mailLog].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    $('#mailLog').innerHTML=log.length?log.map(m=>`<div class="mail-log-item"><b>${esc(m.subject||'Communication note')}</b><small>${esc(m.contact||'No contact')} · ${dateText(m.date)}</small><p>${esc(m.body||'No message text saved.')}</p></div>`).join(''):`<div class="empty-inline">No messages logged yet.</div>`;
  }
  function renderPricing(){
    $('#laborTable').innerHTML=Object.entries(db.labor.install).map(([id,r])=>`<div class="rate-row"><span>${esc(r.name)}${r.custom?'<small>Not included in uploaded sheet · set your own rate</small>':''}</span><span class="rate-value">${r.custom?`<input class="price-edit" data-labor-id="${esc(id)}" data-labor-bound="low" type="number" min="0" step="0.01" value="${r.low??''}" placeholder="Low" aria-label="Sheet vinyl labor low rate"> – <input class="price-edit" data-labor-id="${esc(id)}" data-labor-bound="high" type="number" min="0" step="0.01" value="${r.high??''}" placeholder="High" aria-label="Sheet vinyl labor high rate"> / sq ft`:`${money(r.low)} – ${money(r.high)} / sq ft`}</span></div>`).join('');
    $('#removalTable').innerHTML=Object.entries(db.labor.removal).map(([id,r])=>`<div class="rate-row"><span>${esc(r.name)}</span><span class="rate-value">${money(r.low)} – ${money(r.high)} / sq ft</span></div>`).join('');
    $('#materialTable').innerHTML=db.materials.map(m=>{
      const links=storeLinks(m.query||m.name); const supplied=(m.sources||[]).filter(s=>s.url);
      const evidence=supplied.length?supplied.map(s=>`<a href="${esc(s.url)}" title="${esc(`${s.title||''} — ${s.observed_price||''} ${s.access_note||''}`)}" target="_blank" rel="noopener">${esc(s.retailer||s.title||'Source')} ↗</a>`).join(' · '):links.slice(0,3).map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label.replace(' online',''))} ↗</a>`).join(' · ');
      return `<div class="material-row"><span class="material-name"><b>${esc(m.name)}</b><small>${esc(m.product)} · ${money(m.low)}–${money(m.high)} / ${esc(m.unit)} · ${esc(m.basis||'Planning benchmark')}</small></span><span class="material-price">Avg <input class="price-edit" data-price-id="${m.id}" type="number" min="0" step="0.01" value="${Number(m.price).toFixed(2)}" aria-label="Average price for ${esc(m.name)}"> / ${esc(m.unit)}</span><span class="material-sources">${evidence}<a href="${esc(linkForMap(m.query||m.name))}" target="_blank" rel="noopener">Local ↗</a></span><span class="material-source-note">${m.confidence?esc(m.confidence):'Live product search'}${m.notes?` · ${esc(m.notes)}`:''}</span></div>`;
    }).join('');
  }
  function normalizedItemName(value){return String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
  function unitKey(value){const key=String(value||'').trim().toLowerCase().replace(/\s+/g,' ');const aliases={'boxes':'box','tubes':'tube','packs':'pack','bags':'bag','rolls':'roll','pairs':'pair','sets':'set','tools':'tool','buckets':'bucket','gallons':'gallon','bottles':'bottle','kits':'kit','cases':'case','ea':'each','sq. ft.':'sq ft','square feet':'sq ft','linear feet':'linear ft'};return aliases[key]||key;}
  function inventoryForItem(item){return item.inventoryId?db.inventory.find(x=>x.id===item.inventoryId):null;}
  function validCount(stock){return stock&&stock.qtyOnHand!==null&&stock.qtyOnHand!==''&&Number.isFinite(Number(stock.qtyOnHand))&&Number(stock.qtyOnHand)>=0;}
  function compatibleUnits(item,stock){return Boolean(unitKey(item.unit)&&unitKey(stock?.unit)&&unitKey(item.unit)===unitKey(stock.unit));}
  function usedForLine(e,item,kind){return db.inventory.reduce((total,stock)=>total+(stock.usage||[]).filter(u=>(kind==='crew'&&e.projectId?u.projectId===e.projectId:u.estimateId===e.id)&&u.lineId===item.id&&u.list===kind&&unitKey(u.unit)===unitKey(item.unit)).reduce((a,u)=>a+(Number(u.qty)||0),0),0);}
  function itemStockState(e,item,kind){const stock=inventoryForItem(item);const used=usedForLine(e,item,kind);const planned=Number(item.qty);const knownNeed=Number.isFinite(planned)&&planned>0;const remaining=knownNeed?Math.max(0,planned-used):null;const comparable=Boolean(stock&&validCount(stock)&&compatibleUnits(item,stock));return {stock,used,knownNeed,remaining,comparable,buy:comparable&&knownNeed?Math.max(0,remaining-Number(stock.qtyOnHand)):null};}
  function inventoryControls(e,item,index,kind){const state=itemStockState(e,item,kind),{stock,used,knownNeed,remaining,comparable,buy}=state;const opts=db.inventory.map(x=>`<option value="${esc(x.id)}" ${item.inventoryId===x.id?'selected':''}>${esc(x.name)} · ${esc(x.unit||'unit not set')}</option>`).join('');let status=!stock?'Not linked to inventory':!compatibleUnits(item,stock)?`Unit mismatch: job uses ${esc(item.unit||'unknown')}; stock uses ${esc(stock.unit||'unknown')}.` : !validCount(stock)?'Stock count unknown: update inventory count.':!knownNeed?`On hand: ${esc(stock.qtyOnHand)} ${esc(stock.unit)} · job quantity TBD`:`On hand: ${esc(stock.qtyOnHand)} ${esc(stock.unit)} · remaining job need: ${remaining} ${esc(item.unit)} · individual shortfall: ${buy} ${esc(item.unit)}`;if(used)status+=` · recorded used on this job: ${used} ${esc(item.unit)}`;return `<div class="stock-control"><small>${status}</small><label>Link inventory<select data-inventory-link="${kind}" data-item-index="${index}" aria-label="Link inventory for ${esc(item.name)}"><option value="">Not linked</option>${opts}</select></label><button type="button" class="mini-btn" data-add-item-stock="${kind}" data-item-index="${index}">＋ Add to inventory</button>${comparable&&knownNeed?`<label>Used<input type="number" min="0" step="any" placeholder="0" data-use-input="${kind}" data-item-index="${index}" aria-label="Quantity used from inventory for ${esc(item.name)}"></label><button type="button" class="mini-btn" data-record-use="${kind}" data-item-index="${index}">Record use</button>`:''}</div>`;}

  function renderInventory(){
    const host=$('#inventoryList');if(!host)return;
    host.innerHTML=db.inventory.length?db.inventory.map(item=>{const low=Number(item.qtyOnHand)<=Number(item.reorderAt||0);const last=(item.usage||[]).at(-1);return `<article class="inventory-card"><div class="inventory-main"><span class="inventory-icon">▥</span><div><h3>${esc(item.name)}</h3><p>${esc(item.product||'No product details')}</p><small>${last?`Last used ${esc(last.qty)} ${esc(item.unit||'each')} · ${esc(last.projectName||'job')} · ${dateText(last.date)}`:'No usage recorded yet'}</small></div></div><div class="inventory-count"><span>ON HAND</span><b class="${low?'inventory-low':''}">${esc(item.qtyOnHand)} ${esc(item.unit||'each')}</b><small>Reorder at ${esc(item.reorderAt||0)} ${esc(item.unit||'each')}</small></div><div class="inventory-actions">${safeHomeDepotUrl(item.hdUrl)?`<a class="mini-btn" href="${esc(item.hdUrl)}" target="_blank" rel="noopener">Home Depot ↗</a>`:`<a class="mini-btn" href="${esc(itemStoreUrl(item))}" target="_blank" rel="noopener">Search Home Depot ↗</a>`}<button class="mini-btn" data-edit-inventory="${item.id}">Edit count</button><button class="mini-btn danger-btn" data-delete-inventory="${item.id}">Remove</button></div></article>`;}).join(''):'<div class="empty-state"><b>No inventory counted yet</b>Add the tools, PPE and replaceables you keep on hand. Job crew lists will show stock and purchase shortfalls.</div>';
  }

  const fields = {
    project:[
      {name:'title',label:'Project name',required:true,placeholder:'e.g., Linden entry + living room'},
      {name:'clientName',label:'Client / property name',required:true,placeholder:'Person or company'},
      {name:'clientId',label:'Link contact',type:'select',options:()=>db.contacts.map(c=>[c.id,`${c.name} · ${c.role}`]),empty:'No contact linked'},
      {name:'town',label:'Town',placeholder:'Linden'},
      {name:'address',label:'Job address (optional)',placeholder:'Street address'},
      {name:'status',label:'Project stage',type:'select',options:()=>['Lead','Measure scheduled','Estimate sent','Approved','Materials ordered','Installation','Complete'].map(x=>[x,x])},
      {name:'floorType',label:'Flooring type',type:'select',options:()=>floorTypeOptions().map(o=>[o.label,o.label]),empty:'Not selected yet'},
      {name:'area',label:'Approx. area (sq ft)',type:'number',min:0,placeholder:'500'},
      {name:'plannedDate',label:'Target / next date',type:'date'},
      {name:'materialPayer',label:'Material payer',type:'select',options:()=>[['Client','Client'],['Partner','Partner']]},
      {name:'partnerId',label:'Partner (optional)',type:'select',options:()=>db.contacts.filter(c=>c.role==='Partner').map(c=>[c.id,`${c.company||c.name}`]),empty:'No partner selected'},
      {name:'conditions',label:'Room / project notes',type:'textarea',placeholder:'Traffic, moisture, stairs, subfloor notes…'}
    ],
    contact:[
      {name:'role',label:'Relationship',type:'select',options:()=>[['Client','Client'],['Lead','Lead'],['Partner','Partner']]},
      {name:'name',label:'Name',required:true,placeholder:'Full name'},
      {name:'company',label:'Company (optional)',placeholder:'Company name'},
      {name:'email',label:'Email',type:'email',placeholder:'name@example.com'},
      {name:'phone',label:'Phone',type:'tel',placeholder:'(810) 555-0100'},
      {name:'town',label:'Town',placeholder:'Linden'},
      {name:'source',label:'How they came in',placeholder:'Website, referral, existing client…'},
      {name:'followup',label:'Follow-up date',type:'date'},
      {name:'notes',label:'Notes',type:'textarea',placeholder:'Project needs, next step, preferred time…'}
    ],
    event:[
      {name:'title',label:'Event',required:true,placeholder:'Free measure · entry + living room'},
      {name:'kind',label:'Type',type:'select',options:()=>[['measure','Measure'],['install','Installation'],['follow','Follow-up'],['other','Other']]},
      {name:'date',label:'Date',type:'date',required:true},
      {name:'time',label:'Time',type:'time'},
      {name:'projectId',label:'Project',type:'select',options:()=>db.projects.map(p=>[p.id,p.title]),empty:'No project linked'},
      {name:'location',label:'Town / location',placeholder:'Linden'},
      {name:'notes',label:'Notes',type:'textarea',placeholder:'Access, materials to bring, callback details…'}
    ],
    room:[
      {name:'name',label:'Room / area name',required:true,placeholder:'Kitchen'},
      {name:'length',label:'Length (feet)',type:'number',min:0.1,step:0.1,required:true,placeholder:'12'},
      {name:'width',label:'Width (feet)',type:'number',min:0.1,step:0.1,required:true,placeholder:'10'},
      {name:'floorType',label:'Flooring type',type:'select',options:()=>floorTypeOptions().map(o=>[o.label,o.label]),empty:'Use project type'},
      {name:'notes',label:'Notes',type:'textarea',placeholder:'Doorways, closets, or measure notes…'}
    ],
    email:[
      {name:'contactId',label:'Contact',type:'select',options:()=>db.contacts.map(c=>[c.id,`${c.name}${c.email?` · ${c.email}`:''}`]),empty:'No contact selected'},
      {name:'subject',label:'Subject',required:true},
      {name:'body',label:'Message / note',type:'textarea',required:true}
    ],
    line:[
      {name:'name',label:'Material item',required:true,placeholder:'Adhesive, stair nose, reducer…'},
      {name:'product',label:'Product / description',placeholder:'Brand, color, or notes'},
      {name:'qty',label:'Quantity',type:'number',min:0,step:0.01,required:true,placeholder:'1'},
      {name:'unit',label:'Unit',type:'select',options:()=>[['sq ft','Square feet'],['linear ft','Linear feet'],['each','Each'],['box','Box']]},
      {name:'price',label:'Price per unit ($)',type:'number',min:0,step:0.01,required:true,placeholder:'0.00'}
    ],
    crew:[
      {name:'name',label:'Crew supply / tool',required:true,placeholder:'Razor blades, knee pads…'},
      {name:'product',label:'Product / notes',placeholder:'Type, size, or compatibility'},
      {name:'qty',label:'Quantity needed',type:'number',min:0,step:0.1,required:true,placeholder:'1'},
      {name:'unit',label:'Unit',placeholder:'pack, each, set, box…'}
    ],
    inventory:[
      {name:'name',label:'Inventory item',required:true,placeholder:'Razor blades'},
      {name:'product',label:'Product / notes',placeholder:'Brand, size, or type'},
      {name:'qtyOnHand',label:'Quantity on hand',type:'number',min:0,step:'any',required:true,placeholder:'Enter actual count'},
      {name:'unit',label:'Unit',required:true,placeholder:'pack, each, set, box…'},
      {name:'reorderAt',label:'Reorder when at or below',type:'number',min:0,step:0.1,required:true,placeholder:'0'},
      {name:'hdUrl',label:'Home Depot product link (optional)',type:'url',placeholder:'https://www.homedepot.com/...'}
    ]
  };
  function fieldHTML(f, value=''){
    const req=f.required?'required':'';const id=`field-${f.name}`;let input='';
    if(f.type==='select'){
      const opts=typeof f.options==='function'?f.options():(f.options||[]);
      input=`<select id="${id}" name="${f.name}" ${req}>${f.empty?`<option value="">${esc(f.empty)}</option>`:''}${opts.map(o=>`<option value="${esc(o[0])}" ${String(value)===String(o[0])?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
    }else if(f.type==='textarea') input=`<textarea id="${id}" name="${f.name}" placeholder="${esc(f.placeholder||'')}" ${req}>${esc(value)}</textarea>`;
    else input=`<input id="${id}" name="${f.name}" type="${f.type||'text'}" value="${esc(value)}" placeholder="${esc(f.placeholder||'')}" ${f.min!=null?`min="${f.min}"`:''} ${f.step?`step="${f.step}"`:''} ${req}>`;
    return `<label for="${id}">${esc(f.label)}${input}</label>`;
  }
  function openDialog(kind,id='',opts={}){
    currentDialog={kind,id,opts};const config={project:['PROJECT','Project details'],contact:['CONTACT','Contact details'],event:['SCHEDULE','Calendar event'],room:['LAYOUT','Room measurements'],email:['EMAIL NOTE','Communication log'],line:['MATERIAL','Estimate material item'],crew:['CREW SUPPLY','Crew-list item'],inventory:['INVENTORY','Inventory item']}[kind];
    $('#dialogEyebrow').textContent=config[0];$('#dialogTitle').textContent=id?`Edit ${config[1].toLowerCase()}`:`Add ${config[1].toLowerCase()}`;
    let record={};if(kind==='project')record=project(id)||{};if(kind==='contact')record=contact(id)||{};if(kind==='event')record=db.events.find(e=>e.id===id)||{};
    if(kind==='room')record=opts.record||{};if(kind==='email')record=opts.record||{};if(kind==='line')record=opts.record||{unit:'sq ft',qty:1,price:0};if(kind==='crew')record=opts.record||{qty:1,unit:'each'};if(kind==='inventory')record=db.inventory.find(x=>x.id===id)||opts.record||{qtyOnHand:0,reorderAt:0,unit:'each'};
    if(kind==='project'&&!id){record={status:'Measure scheduled',materialPayer:'Client',plannedDate:'',floorType:''};}
    if(kind==='contact'&&!id)record={role:opts.role||'Lead',followup:''};
    if(kind==='event'&&!id)record={kind:'measure',date:todayISO(),time:'10:00',projectId:opts.projectId||'',location:'Linden'};
    currentDialog.snapshot=id?JSON.stringify(kind==='inventory'?record:fields[kind].map(f=>record[f.name]??'')):'';
    $('#dialogFields').innerHTML=fields[kind].map(f=>fieldHTML(f,record[f.name]??'')).join('');
    const dlg=$('#appDialog');dlg.showModal();
  }
  function saveDialog(ev){
    ev.preventDefault();if(!currentDialog)return;const {kind,id,opts}=currentDialog;if(currentDialog.conflict){toast('This record changed in another tab. Copy your edits, then reopen it.');return;}const form=new FormData($('#dialogForm'));const obj={};for(const f of fields[kind])obj[f.name]=form.get(f.name)||'';
    if(kind==='project'){
      obj.area=Number(obj.area)||0;obj.clientName=obj.clientName.trim();if(obj.clientId){const c=contact(obj.clientId);if(c)obj.clientName=c.name;}
      if(obj.partnerId){const c=contact(obj.partnerId);if(c&&c.company)obj.clientName=obj.clientName||c.company;}
      if(id){Object.assign(project(id),obj);}else{const p={...obj,id:uid(),rooms:[],estimates:[],photos:{before:[],after:[]}};db.projects.unshift(p);}
    }else if(kind==='contact'){
      if(id){Object.assign(contact(id),obj);db.projects.forEach(p=>{if(p.clientId===id)p.clientName=obj.name;if(p.partnerId===id&&!p.clientId)p.clientName=obj.company||obj.name;});}else db.contacts.unshift({...obj,id:uid()});
    }else if(kind==='event'){
      if(id)Object.assign(db.events.find(e=>e.id===id),obj);else db.events.push({...obj,id:uid(),status:'Planned'});
    }else if(kind==='room'){
      const p=project(opts.projectId||selectedLayoutProject);if(!p){toast('Choose a project first.');return;}p.rooms=p.rooms||[];const len=Number(obj.length)||0,wid=Number(obj.width)||0;obj.length=len;obj.width=wid;obj.area=Math.round(len*wid*100)/100;
      if(opts.id){const r=p.rooms.find(x=>x.id===opts.id);Object.assign(r,obj);}else p.rooms.push({...obj,id:uid()});p.area=Math.round(p.rooms.reduce((sum,r)=>sum+(Number(r.area)||0),0)*100)/100;
    }else if(kind==='email'){
      const c=contact(obj.contactId);db.mailLog.unshift({id:uid(),date:todayISO(),contact:c?.name||'No contact',subject:obj.subject,body:obj.body});
    }else if(kind==='line'){
      if(!lastEstimate){toast('Build an estimate first.');return;}lastEstimate.items.push({id:uid(),name:obj.name,product:obj.product||obj.name,qty:Math.max(0,Number(obj.qty)||0),unit:obj.unit||'sq ft',price:Math.max(0,Number(obj.price)||0),kind:'material',payer:lastEstimate.payer,required:false});refreshEstimateTotals();
    }else if(kind==='crew'){
      if(!lastEstimate){toast('Build an estimate first.');return;}lastEstimate.crewItems=lastEstimate.crewItems||[];const existing=opts.editId?lastEstimate.crewItems.find(x=>x.id===opts.editId):null;if(existing&&unitKey(existing.unit)!==unitKey(obj.unit)&&usedForLine(lastEstimate,existing,'crew')>0){toast('This line has recorded use; add a new line for a different unit.');return;}if(existing)Object.assign(existing,{name:obj.name,product:obj.product||'',qty:Math.max(0,Number(obj.qty)||0),unit:obj.unit.trim()});else lastEstimate.crewItems.push({id:uid(),name:obj.name,product:obj.product||'',qty:Math.max(0,Number(obj.qty)||0),unit:obj.unit.trim(),inventoryId:'',hdUrl:''});
    }else if(kind==='inventory'){
      const original=db.inventory.find(x=>x.id===id);if(original&&unitKey(original.unit)!==unitKey(obj.unit)){toast('To change units, add a separate inventory item with a new count.');return;}const item={...obj,id:id||uid(),qtyOnHand:Math.max(0,Number(obj.qtyOnHand)||0),reorderAt:Math.max(0,Number(obj.reorderAt)||0),unit:obj.unit.trim(),usage:original?.usage||[]};
      if(item.hdUrl&&!safeHomeDepotUrl(item.hdUrl)){toast('Use an https:// Home Depot product link, or leave it blank.');return;}
      if(id){const existing=db.inventory.find(x=>x.id===id);if(existing)Object.assign(existing,item);}else db.inventory.unshift(item);if(opts.linkItem&&lastEstimate?.id===opts.estimateId){const list=opts.list==='crew'?lastEstimate.crewItems:lastEstimate.items;const line=list?.find(x=>x.id===opts.linkItem);if(line)line.inventoryId=item.id;}
    }
    if(!['line','crew'].includes(kind)&&!save())return;$('#appDialog').close();renderAll();if(['line','crew'].includes(kind)||(kind==='inventory'&&opts.linkItem))renderEstimateResult();toast(kind==='email'?'Communication note saved.':kind==='line'?'Material line added.':kind==='crew'?'Crew supply updated. Save to project to keep it.':kind==='inventory'&&opts.linkItem?'Inventory saved. Save the estimate to keep the link.':'Saved to this browser.');
  }
  function deleteThing(kind,id,roomProjectId=''){
    const labels={project:'project and its saved estimate/layout details',contact:'contact',event:'calendar event',room:'room measurement'};
    if(!confirm(`Remove this ${labels[kind]}?`))return;
    if(kind==='project')db.projects=db.projects.filter(x=>x.id!==id);
    if(kind==='contact')db.contacts=db.contacts.filter(x=>x.id!==id);
    if(kind==='event')db.events=db.events.filter(x=>x.id!==id);
    if(kind==='room'){const p=project(roomProjectId||selectedLayoutProject);if(p){p.rooms=(p.rooms||[]).filter(x=>x.id!==id);p.area=Math.round(p.rooms.reduce((sum,r)=>sum+(Number(r.area)||0),0)*100)/100;}}
    if(!save())return;renderAll();toast('Removed.');
  }
  function deleteInventoryItem(id){const item=db.inventory.find(x=>x.id===id);if(!item)return;if(!confirm(`Remove ${item.name} from inventory and delete its usage history? Saved job lists will show it as untracked.`))return;db.inventory=db.inventory.filter(x=>x.id!==id);if(!save())return;renderAll();if(lastEstimate)renderEstimateResult();toast('Inventory item removed.');}
  function switchView(name){
    $$('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));
    $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
    $('#pageCrumb').textContent=({overview:'Overview',projects:'Projects',contacts:'Clients & leads',partners:'Partners',schedule:'Schedule',estimates:'Estimates',inventory:'Inventory & crew supplies',layouts:'Layouts',mail:'Email desk',pricing:'Pricing & materials'})[name]||name;
    $('#sidebar').classList.remove('open');window.scrollTo({top:0,behavior:'smooth'});
    if(name==='estimates')renderEstimateSelects();if(name==='layouts')renderLayouts();
  }
  function confirmDiscardEstimate(){if(!lastEstimate)return true;const draft=homeDepotDraft.estimateId===lastEstimate.id&&homeDepotDraft.text.trim();const dirty=savedEstimateSnapshot===null||JSON.stringify(lastEstimate)!==savedEstimateSnapshot||draft;return !dirty||confirm('Discard unsaved estimate, crew-list, inventory-link or pasted-list changes? Save to project first to keep them.');}
  function clearEstimateResult(){lastEstimate=null;savedEstimateSnapshot=null;projectCrewSnapshot='null';$('#estimateResult').className='estimate-result empty-result';$('#estimateResult').innerHTML='<div class="empty-illustration">$</div><h2>Your estimate appears here</h2><p>Choose the floor, area, and payer to see material, labor, removal, and trim line items with shopping links.</p>';}
  function goEstimate(projectId){if(!confirmDiscardEstimate())return false;clearEstimateResult();switchView('estimates');if(projectId){$('#estProject').value=projectId;const p=project(projectId);if(p){$('#estArea').value=p.area||500;$('#estPayer').value=p.materialPayer||'Client';$('#estType').value=categoryIdFromName(p.floorType)||'auto';if(p.conditions?.toLowerCase().includes('pet'))$('#estCondition').value='pets';renderMaterialOptions();}}return true;}
  function openSavedEstimate(projectId){const p=project(projectId);const saved=p?.estimates?.[0];if(!saved){goEstimate(projectId);return;}if(!goEstimate(projectId))return;savedEstimateSnapshot=JSON.stringify(saved);projectCrewSnapshot=JSON.stringify(p.crewItems??null);lastEstimate={...structuredClone(saved),projectId};if(Array.isArray(p.crewItems))lastEstimate.crewItems=structuredClone(p.crewItems);if(!Array.isArray(lastEstimate.crewItems))lastEstimate.crewItems=buildCrewItems(lastEstimate.type);$('#estRoom').value=saved.room||'Room';$('#estArea').value=saved.area||'';$('#estPayer').value=saved.payer||'Client';$('#estType').value=saved.type||'auto';renderMaterialOptions();refreshEstimateTotals();renderEstimateResult();}
  function categoryIdFromName(name){const x=String(name||'').toLowerCase();if(x.includes('lvp')||x.includes('vinyl'))return x.includes('sheet')?'sheet-vinyl':'lvp';if(x.includes('laminate'))return 'laminate';if(x.includes('engineered'))return 'engineered';if(x.includes('solid'))return 'solid';if(x.includes('tile'))return 'tile';if(x.includes('carpet'))return 'carpet';return '';}
  function goLayout(projectId){switchView('layouts');selectedLayoutProject=projectId||selectedLayoutProject||db.projects[0]?.id||'';renderLayouts();}
  function recommendation(){const id=chooseType();return id;}
  function estimatePerimeter(area,projectId,roomName){
    const p=project(projectId);const wanted=String(roomName||'').trim().toLowerCase();
    const room=(p?.rooms||[]).find(r=>String(r.name||'').trim().toLowerCase()===wanted)||((p?.rooms||[]).length===1?p.rooms[0]:null);
    if(room&&Number(room.length)>0&&Number(room.width)>0)return {feet:Math.round((2*(Number(room.length)+Number(room.width)))*100)/100,source:'measured room dimensions'};
    return {feet:Math.round(4*Math.sqrt(Math.max(0,area))),source:'rough square-room estimate'};
  }
  function buildCrewItems(type){
    const common=[['Razor knife blades','pack',1],['Dust masks / respirators','pack',1],['Painter’s tape','roll',1],['Knee pads','pair',1],['Shop-vac bags / filters','pack',1]];
    const byType={lvp:[['Tapping block + pull bar set','set',1],['Flooring spacers','set',1],['Oscillating multi-tool blades','pack',1]],laminate:[['Tapping block + pull bar set','set',1],['Flooring spacers','set',1],['Oscillating multi-tool blades','pack',1]],engineered:[['Flooring nailer / stapler','tool',1],['Tapping block','set',1]],solid:[['Flooring nailer / stapler','tool',1],['Tapping block','set',1]],tile:[['Mixing paddle','tool',1],['Grout sponges','each',2],['Diamond blade','each',1]],carpet:[['Knee kicker / stretcher set','tool',1],['Carpet knife blades','pack',1],['Wall trimmer blades','pack',1]],'sheet-vinyl':[['Flooring roller','tool',1],['Hook blades','pack',1],['Seam roller','tool',1]]};
    return [...common,...(byType[type]||[])].map(([name,unit,qty])=>({id:uid(),name,product:'',qty,unit,inventoryId:'',hdUrl:''}));
  }
  function jobConsumableLines(type,area,projectId,roomName,payer){
    const perimeter=estimatePerimeter(area,projectId,roomName);const trimBoxes=Math.max(1,Math.ceil(perimeter.feet/100));const caulkTubes=Math.max(1,Math.ceil(perimeter.feet/40));const fasteners=[];
    if(['lvp','laminate'].includes(type)){
      fasteners.push(accessoryLine('finish-nails','Finish nails / brads for trim','Rough allowance: one box per 100 linear ft of estimated perimeter',trimBoxes,'box',payer,`Planning allowance from ${perimeter.source}; remove if no nail-fastened trim and confirm package count.`));
      fasteners.push(accessoryLine('transition-adhesive','Construction adhesive for transitions / trim','Only for products and transitions that call for adhesive',1,'tube',payer,'One-tube starting allowance; confirm the transition/trim manufacturer and packaging.'));
      fasteners.push(accessoryLine('trim-caulk','Paintable / color-matched caulk','For trim gaps only when the finish detail calls for caulk',caulkTubes,'tube',payer,`Planning allowance: one tube per about 40 linear ft using ${perimeter.source}; confirm color, type, and actual trim footage.`));
    }else if(['engineered','solid'].includes(type)){
      const boxes=Math.max(1,Math.ceil(area/250));
      fasteners.push(accessoryLine('wood-fasteners','Hardwood fasteners / cleats','Fastener pack allowance; installation system and box coverage vary',boxes,'box',payer,`Rough allowance: one box per 250 sq ft; verify floor, nailer, subfloor, and box coverage.`));
      fasteners.push(accessoryLine('wood-adhesive','Approved wood-floor adhesive (if required)','Only for a manufacturer-approved glue-down installation',0,'bucket',payer,'Conditional: confirm installation method, substrate, and manufacturer coverage before adding.'));
      fasteners.push(accessoryLine('trim-caulk','Paintable / color-matched caulk','For trim gaps only when the finish detail calls for caulk',caulkTubes,'tube',payer,`Planning allowance: one tube per about 40 linear ft using ${perimeter.source}; confirm color, type, and actual trim footage.`));
    }else if(type==='tile'){
      fasteners.push(accessoryLine('tile-silicone','Tile silicone caulk','Movement joints and changes of plane; not a grout substitute',Math.max(1,Math.ceil(perimeter.feet/40)),'tube',payer,`Rough allowance based on ${perimeter.source}; use the specified color/type and caulk only required movement joints.`));
      fasteners.push(accessoryLine('tile-fasteners','Backer-board screws / washers (if required)','Only for the selected substrate system',0,'box',payer,'Conditional: add after confirming subfloor and the backer-board or membrane system.'));
    }else if(type==='carpet'){
      fasteners.push(accessoryLine('carpet-fasteners','Carpet installation staples / fasteners','Only if required by the selected installation details',1,'box',payer,'One-box starting allowance; confirm tack-strip and stair installation requirements.'));
      fasteners.push(accessoryLine('carpet-adhesive','Carpet seam adhesive / seam sealer','Only when the carpet and seam method require it',0,'bottle',payer,'Conditional: enter quantity and current price only if seams or transitions need it.'));
    }else if(type==='sheet-vinyl'){
      fasteners.push(accessoryLine('sheet-caulk','Color-matched sealant / seam supplies','Only at specified seams and edges',0,'tube',payer,'Conditional: verify product instructions, seam details, and current package coverage.'));
    }
    return fasteners;
  }
  function accessoryLine(id,name,product,qty,unit,payer,note,price=0){return {id,name,product,qty,unit,price,kind:'material',payer,required:false,note,shop:'homedepot'};}
  function itemStoreUrl(item){const link=safeHomeDepotUrl(item.hdUrl);if(link)return link;const query=item.hdSku||`${item.name} ${item.product||''}`.trim();return `https://www.homedepot.com/s/${encodeURIComponent(query)}`;}
  function renderShoppingPlan(e){
    const rows=e.items.map((item,index)=>{const qty=Number(item.qty)||0;const selected=Boolean(item.selectedFrom==='Home Depot');return `<div class="shopping-plan-row"><div class="shopping-plan-item"><b>${esc(item.name)}</b><small>${qty>0?`${qty} ${esc(item.unit)}`:'Quantity TBD · confirm at site'} · ${Number(item.price)>0?money(qty*Number(item.price)):'unit price TBD'}${item.hdSku?` · Home Depot item #${esc(item.hdSku)}`:''}</small></div><div class="shopping-plan-links"><a class="mini-btn" href="${esc(itemStoreUrl(item))}" target="_blank" rel="noopener">${safeHomeDepotUrl(item.hdUrl)?'Open Home Depot link ↗':'Search Home Depot ↗'}</a>${selected?'<span class="selected-product-tag">Selected in Home Depot</span>':''}</div>${inventoryControls(e,item,index,'material')}</div>`;}).join('');
    const pasted=(e.homeDepotPastes||[]).map((entry,i)=>`<details class="import-original"><summary>View original pasted list ${i+1}</summary><pre>${esc(entry.text)}</pre></details>`).join('');
    return `<section class="store-plan"><div class="store-plan-head"><div><p class="eyebrow">HOME DEPOT · MATERIAL LIST BUILDER</p><h3>Search items, then copy this list into Home Depot</h3></div><div class="store-plan-actions"><button id="copyShoppingList" class="mini-btn" type="button">Copy for Home Depot</button><a class="mini-btn" href="https://www.homedepot.com/list/view/summary" target="_blank" rel="noopener">Open Material List Builder ↗</a><a class="mini-btn" href="https://www.homedepot.com/cart" target="_blank" rel="noopener">Open cart ↗</a></div></div><p class="fine-print">Copy the material list to Home Depot. After selecting products, paste the copied selection below and review the details. This does not sync or submit a cart.</p><div class="shopping-plan-list">${rows}</div><div class="shopping-import"><p class="eyebrow">AFTER YOU PICK PRODUCTS</p><h4>Bring selected Home Depot items back</h4><p>Paste the product names, quantities, item numbers and product links you copied from Home Depot. For best results, put each product and its details on one line. Review and fix the fields before adding them.</p><label for="homeDepotSelectionText">Paste selected Home Depot materials</label><textarea id="homeDepotSelectionText" rows="5" placeholder="Example: Oak vinyl plank | Qty: 5 boxes | Internet # 123456789 | Unit price: $39.00">${esc(homeDepotDraft.estimateId===e.id?homeDepotDraft.text:'')}</textarea><div class="shopping-import-actions"><button id="previewHomeDepotSelection" class="mini-btn" type="button">Review pasted items</button><span>Add keeps existing lines and can duplicate them; Replace removes all existing material lines. Review first.</span></div><div id="homeDepotPreview"></div>${pasted}</div><p class="store-plan-note">Material List Builder is available at no cost to U.S. Pro Xtra members in Home Depot’s Pro workspace and mobile app. <a href="https://corporate.homedepot.com/news/company/home-depot-adds-new-ai-features-material-list-builder-helping-pros-estimate-and-plan" target="_blank" rel="noopener">How Home Depot’s Material List Builder works ↗</a></p></section>`;
  }
  function renderSpecialtyFloorLinks(type){
    const links=[{name:'Skaff Carpet One · Flint',url:'https://flooring.skaff.com/flooring',kinds:['lvp','laminate','engineered','solid','tile','carpet','sheet-vinyl']},{name:'Karen’s Carpetmax · Flint',url:'https://www.flooringamerica-flint.com/flooring',kinds:['lvp','laminate','engineered','solid','carpet']},{name:'Linden Kitchen & Bath · tile showroom',url:'https://www.lindenkitchenandbath.com/gallery',kinds:['tile']}].filter(x=>x.kinds.includes(type));
    return `<section class="specialty-floor-links"><div><p class="eyebrow">CUSTOMER FLOORING OPTIONS</p><b>Want a specialty or more decorative floor?</b><small>These are additional showroom/store links for the flooring selection only. Confirm product, current price, and availability with the store.</small></div><div class="specialty-link-list">${links.map(x=>`<a class="mini-btn" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)} ↗</a>`).join('')}</div></section>`;
  }
  function renderCrewSupplies(e){
    e.crewItems=e.crewItems||buildCrewItems(e.type);
    const rows=e.crewItems.map((item,index)=>`<article class="crew-row"><div class="crew-item-main"><b>${esc(item.name)}</b>${item.product?`<small>${esc(item.product)}</small>`:''}</div><label>Planned need<input class="crew-edit" data-crew-index="${index}" data-crew-key="qty" type="number" min="0" step="any" value="${esc(item.qty)}" aria-label="Quantity needed for ${esc(item.name)}"></label><label>Unit<input class="crew-edit" data-crew-index="${index}" data-crew-key="unit" value="${esc(item.unit||'')}" aria-label="Unit for ${esc(item.name)}"></label><div class="crew-row-actions"><a class="mini-btn" href="${esc(itemStoreUrl({...item,hdUrl:inventoryForItem(item)?.hdUrl||item.hdUrl}))}" target="_blank" rel="noopener">Search Home Depot ↗</a><button class="mini-btn" data-edit-crew="${index}" aria-label="Edit ${esc(item.name)}">Edit</button><button class="mini-btn danger-btn" data-remove-crew="${index}" aria-label="Remove ${esc(item.name)} from this crew list">Remove</button></div>${inventoryControls(e,item,index,'crew')}</article>`).join('');
    return `<section class="crew-supply-panel" id="internalSupplies"><div class="crew-panel-head"><div><p class="eyebrow">OWNER / CREW · NOT CLIENT-BILLABLE</p><h3>My crew supplies for this job</h3></div><div class="crew-panel-actions"><button id="copyCrewList" class="mini-btn" type="button">Copy purchase shortfalls</button><button id="addCrewItem" class="mini-btn" type="button">＋ Add supply</button><button class="mini-btn" data-go-inventory type="button">Manage inventory</button></div></div><p>One crew list is shared by this job’s estimates. Separate tools, PPE and replaceables from customer materials. Link an inventory item with the same unit and save the estimate. Record use only when consumed; reusable tools normally stay on hand.</p><div class="crew-list">${rows}</div><p class="crew-note">Record use deducts from stock and remaining job need. No stock is reserved; each on-screen comparison is individual, so shared stock may appear on multiple lines or jobs. The copied crew list allocates shared stock once in list order and flags unknown amounts. It never changes customer totals or syncs a cart.</p></section>`;
  }
  async function copyCrewList(){
    if(!lastEstimate)return;const available={};const lines=[];for(const item of lastEstimate.crewItems||[]){const st=itemStockState(lastEstimate,item,'crew');let suffix=item.product?` — ${item.product}`:'';if(st.stock?.hdUrl)suffix+=` · ${st.stock.hdUrl}`;if(!st.knownNeed){lines.push(`- Quantity TBD: ${item.name}${suffix}`);continue;}if(!st.comparable){lines.push(`- CHECK STOCK / UNIT: ${st.remaining} ${item.unit||'unit TBD'} remaining: ${item.name}${suffix}`);continue;}if(available[st.stock.id]===undefined)available[st.stock.id]=Number(st.stock.qtyOnHand);const buy=Math.max(0,st.remaining-available[st.stock.id]);available[st.stock.id]=Math.max(0,available[st.stock.id]-st.remaining);if(buy>0)lines.push(`- ${buy} ${item.unit}: ${item.name}${suffix}`);}const text=[`SWORDS OF THE SPIRIT FLOORING · INTERNAL CREW SUPPLIES`,`Project: ${projectName(lastEstimate.projectId)}`,`Room: ${lastEstimate.room}`,'','Separate owner order · not part of the client estimate:',...(lines.length?lines:['No purchase shortfalls against current inventory counts.']),'','Counts are not reserved for this job. Verify stock, units and quantities before ordering.'].join('\n');try{await navigator.clipboard.writeText(text);toast('Crew purchase list copied.');}catch{toast('Copy is unavailable in this browser.');}
  }
  function itemFor(kind,index){return kind==='crew'?lastEstimate?.crewItems?.[index]:kind==='material'?lastEstimate?.items?.[index]:null;}
  function addItemStock(kind,index){const item=itemFor(kind,index);if(!item)return;openDialog('inventory','',{record:{name:item.name,product:item.product||'',qtyOnHand:'',unit:item.unit||'',reorderAt:0,hdUrl:safeHomeDepotUrl(item.hdUrl)},linkItem:item.id,list:kind,estimateId:lastEstimate.id});}
  function updateInventoryLink(input){const item=itemFor(input.dataset.inventoryLink,Number(input.dataset.itemIndex));if(!item)return;item.inventoryId=input.value;renderEstimateResult();toast('Save the estimate to keep this inventory link.');}
  function recordItemUsage(kind,index){const item=itemFor(kind,index);if(!item)return;if(!lastEstimate.projectId||savedEstimateSnapshot===null||JSON.stringify(lastEstimate)!==savedEstimateSnapshot){toast('Save this estimate to its project before recording use.');return;}const job=project(lastEstimate.projectId);const saved=job?.estimates?.find(x=>x.id===lastEstimate.id);if(!saved||JSON.stringify(saved)!==savedEstimateSnapshot||JSON.stringify(job.crewItems??null)!==projectCrewSnapshot){toast('This job or estimate changed in another tab. Reopen it before recording use.');return;}const st=itemStockState(lastEstimate,item,kind);if(!st.comparable||!st.knownNeed){toast('Link a counted inventory item with a matching unit and planned quantity.');return;}const input=$(`[data-use-input="${kind}"][data-item-index="${index}"]`);const qty=Number(input?.value);if(!Number.isFinite(qty)||qty<=0){toast('Enter how much was used.');return;}if(qty>Number(st.stock.qtyOnHand)||qty>st.remaining){toast('Use cannot exceed the on-hand count or remaining job need.');return;}st.stock.qtyOnHand=Math.round((Number(st.stock.qtyOnHand)-qty)*1000000)/1000000;st.stock.usage=st.stock.usage||[];st.stock.usage.push({projectId:lastEstimate.projectId,projectName:projectName(lastEstimate.projectId),estimateId:lastEstimate.id,lineId:item.id,list:kind,itemName:item.name,unit:item.unit,qty,date:todayISO()});if(!save())return;renderAll();renderEstimateResult();toast(`${qty} ${item.unit} recorded as used; stock and remaining job need updated.`);}
  function updateCrewItem(input){const item=lastEstimate?.crewItems?.[Number(input.dataset.crewIndex)];if(!item)return;const key=input.dataset.crewKey;if(key==='qty')item.qty=Math.max(0,Number(input.value)||0);else if(key==='unit'){const next=input.value.trim();if(unitKey(next)!==unitKey(item.unit)&&usedForLine(lastEstimate,item,'crew')>0){toast('This line has recorded use; add a new line for a different unit.');renderEstimateResult();return;}item.unit=next;}renderEstimateResult();}
  function buildEstimate(){
    if(!confirmDiscardEstimate())return;const type=recommendation();const chosenId=$('#estMaterial').value;const main=material(chosenId)||materialForType(type);
    const area=Math.max(0,Number($('#estArea').value)||0);if(!area){toast('Enter an area greater than zero.');return;}
    const waste=Math.max(0,Number($('#estWaste').value)||0)/100;const qty=Math.round(area*(1+waste)*100)/100;
    const unitPrice=Math.max(0,Number($('#estUnitPrice').value)||0);const payer=$('#estPayer').value;const projectId=$('#estProject').value;const roomName=$('#estRoom').value||'Room';const town=project(projectId)?.town||'Linden, MI';
    const items=[{id:'floor',name:main.name,product:main.product,qty,unit:main.unit,price:unitPrice,kind:'material',payer,required:true,shop:'homedepot'}];
    if(['lvp','laminate','engineered'].includes(type))items.push(accessoryLine('underlay','Underlayment (if required)','Foam / moisture-barrier underlayment',qty,'sq ft',payer,'Remove if the selected floor has attached pad or its manufacturer does not require underlayment.',material('underlay').price));
    if(type==='carpet'){
      const edge=estimatePerimeter(area,projectId,roomName);
      items.push(accessoryLine('pad','Carpet pad',material('pad').product,qty,'sq ft',payer,'Confirm pad type, density, moisture barrier, and warranty.',material('pad').price));
      items.push(accessoryLine('tack-strip','Tack strip','Perimeter tack strip',edge.feet,'linear ft',payer,`Perimeter based on ${edge.source}; adjust for doorways, closets, and actual wall runs.`));
      items.push(accessoryLine('carpet-seam','Carpet seam tape / seaming supplies','Only where carpet seams are needed',0,'roll',payer,'Conditional: enter quantity and current price only if the room needs a seam.'));
    }
    if(type==='tile'){
      items.push(accessoryLine('tile-thinset','Thinset mortar','Tile-setting mortar · roughly 1 bag per 50 sq ft',Math.ceil(qty/50),'bag',payer,'Rough allowance only; tile size, trowel notch, substrate, and product coverage change quantity. Enter current price.'));
      items.push(accessoryLine('tile-grout','Grout','Grout · roughly 1 bag per 100 sq ft',Math.ceil(qty/100),'bag',payer,'Rough allowance only; tile size and grout-joint width/depth change quantity. Enter current price.'));
      items.push(accessoryLine('tile-leveling','Tile spacers / leveling clips','Spacing and leveling kit',Math.ceil(qty/100),'kit',payer,'Size and count depend on tile format and joint width. Enter current price.'));
      items.push(accessoryLine('tile-substrate','Backer board or uncoupling membrane','Use the substrate system required for the site and tile',0,'sq ft',payer,'Conditional: confirm subfloor, wet-area needs, and manufacturer instructions; do not add both systems by default.'));
      items.push(accessoryLine('tile-edge','Tile edge trim / profile','Metal or matching edge profile',0,'linear ft',payer,'Conditional: measure exposed tile edges and enter the product/price.'));
    }
    if(type==='sheet-vinyl'){
      items.push(accessoryLine('sheet-adhesive','Sheet-vinyl adhesive','Only if the selected product/install method requires it',0,'gallon',payer,'Conditional: follow the flooring manufacturer’s adhesive and coverage instructions.'));
      items.push(accessoryLine('sheet-seam','Sheet-vinyl seam sealer','Only where seams are present',0,'bottle',payer,'Conditional: enter quantity and current price when the layout needs a seam.'));
    }
    items.push(accessoryLine('floor-prep','Floor patch / leveling compound','Subfloor patch or self-leveler',0,'bag',payer,'Conditional: add only after checking flatness, damage, and product tolerances.'));
    items.push(accessoryLine('moisture-barrier','Moisture barrier / vapor retarder','Use only when required by substrate and flooring system',0,'roll',payer,'Conditional: check concrete/subfloor moisture and manufacturer instructions; do not double-count a combined underlayment.'));
    items.push(accessoryLine('base-shoe','Base shoe / quarter-round','Finish trim at the room perimeter',0,'linear ft',payer,'Conditional: measure actual wall runs and confirm whether existing baseboard is staying.'));
    items.push(...jobConsumableLines(type,area,projectId,roomName,payer));
    const trimFeet=$('#estTrim').checked?Math.max(0,Number($('#estTrimFeet').value)||0):0;
    if(trimFeet>0)items.push(accessoryLine('trim','Trim / transitions',material('trim').product,trimFeet,'linear ft',payer,'Based on the footage entered; confirm each doorway/profile.',material('trim').price));
    const rate=laborInstallFor(type);const laborLow=rate?.low==null?null:Number(rate.low);const laborHigh=rate?.high==null?null:Number(rate.high);
    const existing=$('#estExisting').value;const remove=$('#estTearout').checked?db.labor.removal[existing]:null;
    const itemTotal=items.reduce((s,x)=>s+x.qty*x.price,0);const laborMin=laborLow==null?null:area*laborLow;const laborMax=laborHigh==null?null:area*laborHigh;
    const removeMin=remove?area*Number(remove.low):0;const removeMax=remove?area*Number(remove.high):0;
    const clientMaterials=payer==='Client'?itemTotal:0;const partnerMaterials=payer==='Partner'?itemTotal:0;
    const clientMin=(laborMin??0)+removeMin+clientMaterials;const clientMax=(laborMax??0)+removeMax+clientMaterials;
    savedEstimateSnapshot=null;projectCrewSnapshot=JSON.stringify(project(projectId)?.crewItems??null);lastEstimate={id:uid(),date:todayISO(),label:$('#estLabel').value||'Flooring estimate',projectId,room:roomName,type,area,waste,payer,town,mainMaterialId:main.id,items,crewItems:Array.isArray(project(projectId)?.crewItems)?structuredClone(project(projectId).crewItems):buildCrewItems(type),laborMin,laborMax,removeMin,removeMax,removeName:remove?.name||'',clientMin,clientMax,partnerMaterials};
    renderEstimateResult();
  }
  function renderEstimateResult(){
    const e=lastEstimate;if(!e)return;const rate=laborInstallFor(e.type);const installText=e.laborMin==null?'Labor rate needed':`${money(rate.low)}–${money(rate.high)} / sq ft`;
    const rows=e.items.map((it,idx)=>`<div class="breakdown-row"><div><span>${esc(it.name)}</span><small>${esc(it.product)} · <input class="line-edit" data-line="${idx}" data-key="qty" type="number" min="0" step="0.01" value="${it.qty}" aria-label="Quantity for ${esc(it.name)}"> ${esc(it.unit)} × <input class="line-edit" data-line="${idx}" data-key="price" type="number" min="0" step="0.01" value="${Number(it.price).toFixed(2)}" aria-label="Unit price for ${esc(it.name)}"> / ${esc(it.unit)}</small>${it.note?`<span class="line-note">${esc(it.note)}</span>`:''}${Number(it.price)<=0?'<span class="line-note price-needed">Price not set — enter a current price or remove if not needed.</span>':''}<span class="payer-badge">Material payer: ${esc(it.payer)}</span></div><b>${money(it.qty*it.price)}${it.required?'':` <button class="remove-line" data-remove-line="${idx}" title="Remove material line">×</button>`}</b></div>`).join('');
    const unpriced=e.items.filter(it=>Number(it.price)<=0);const materialReview=unpriced.length?`<p class="estimate-warning">${unpriced.length} suggested supply line${unpriced.length===1?' needs':'s need'} review. Conditional or unpriced lines do not add to the total until you enter the quantity and current price. Remove anything the site or manufacturer does not require.</p>`:'';
    $('#estimateResult').className='estimate-result';
    $('#estimateResult').innerHTML=`<div class="estimate-top"><div><p class="eyebrow">${esc(e.label.toUpperCase())}</p><h2>${esc(e.room)} · ${esc(floorTypeOptions().find(x=>x.value===e.type)?.label||'Flooring')}</h2><p>${esc(projectName(e.projectId))} · ${esc(e.town)} · ${e.area.toLocaleString()} sq ft · ${Math.round(e.waste*100)}% waste included</p></div><span class="tag tag-gold">PLANNING ESTIMATE</span></div><div class="estimate-total"><small>Client labor + client materials</small><strong>${e.laborMin==null?'Rate needed':`${money(e.clientMin)} – ${money(e.clientMax)}`}</strong><span>${e.payer==='Partner'?`Partner material amount shown separately: ${money(e.partnerMaterials)}`:`Materials at cost included in client range`}</span></div><div class="estimate-breakdown"><div class="breakdown-head"><span>LINE ITEM · EDIT QTY / UNIT PRICE</span><span></span><span style="text-align:right">TOTAL</span></div>${rows}<div class="breakdown-row add-line-row"><button class="mini-btn" id="addEstimateLine">＋ Add material line</button></div><div class="breakdown-row"><div><span>Installation labor</span><small>${e.area.toLocaleString()} sq ft × ${esc(installText)} · from uploaded partner price sheet</small></div><b>${e.laborMin==null?'Set labor rate':`${money(e.laborMin)} – ${money(e.laborMax)}`}</b></div>${e.removeName?`<div class="breakdown-row"><div><span>Tear-out · ${esc(e.removeName)}</span><small>${e.area.toLocaleString()} sq ft × ${money(db.labor.removal[$('#estExisting').value].low)}–${money(db.labor.removal[$('#estExisting').value].high)} / sq ft</small></div><b>${money(e.removeMin)} – ${money(e.removeMax)}</b></div>`:''}<div class="breakdown-row"><div><span>Material subtotal · ${esc(e.payer)} pays</span><small>No material markup added. Confirm actual retail price.</small></div><b>${money(e.items.reduce((s,x)=>s+x.qty*x.price,0))}</b></div></div>${renderShoppingPlan(e)}${e.laborMin==null?'<p class="estimate-warning">Sheet vinyl labor is not listed on the uploaded sheet. Add your rate in Pricing & materials before sending a quote.</p>':''}<div class="estimate-actions"><button class="btn btn-gold" id="saveEstimate">Save to project</button><button class="btn btn-outline" id="printEstimate">Print estimate</button></div><p class="estimate-warning">Estimate only; verify measurements, subfloor, trim, stairs, local tax, and current material availability before quoting.</p>`;
    $('#estimateResult .shopping-plan-list')?.insertAdjacentHTML('afterend',renderSpecialtyFloorLinks(e.type));$('#estimateResult .store-plan')?.insertAdjacentHTML('afterend',renderCrewSupplies(e));
    if(materialReview)$('#estimateResult .estimate-actions')?.insertAdjacentHTML('beforebegin',materialReview);
    if(e.type==='tile'){
      const warning=document.createElement('p');warning.className='estimate-warning';warning.textContent='Thinset, grout, spacers, substrate, and edge trim are now listed in the install package. Their quantities and costs depend on tile size, joint, and subfloor; verify the allowance and enter current prices before quoting.';
      $('#estimateResult .estimate-actions').before(warning);
    }
  }
  function refreshEstimateTotals(){
    if(!lastEstimate)return;const itemTotal=lastEstimate.items.reduce((s,x)=>s+(Number(x.qty)||0)*(Number(x.price)||0),0);lastEstimate.clientMin=(lastEstimate.laborMin??0)+lastEstimate.removeMin+(lastEstimate.payer==='Client'?itemTotal:0);lastEstimate.clientMax=(lastEstimate.laborMax??0)+lastEstimate.removeMax+(lastEstimate.payer==='Client'?itemTotal:0);lastEstimate.partnerMaterials=lastEstimate.payer==='Partner'?itemTotal:0;
  }
  function updateEstimateLine(input){
    const idx=Number(input.dataset.line);const key=input.dataset.key;const value=Math.max(0,Number(input.value)||0);
    if(lastEstimate?.items[idx]){lastEstimate.items[idx][key]=value;refreshEstimateTotals();renderEstimateResult();}
  }
  function saveEstimate(){
    if(!lastEstimate)return;const p=project(lastEstimate.projectId);if(!p){toast('Link this estimate to a project before saving.');return;}if(JSON.stringify(p.crewItems??null)!==projectCrewSnapshot){toast('This job’s crew list changed in another tab. Reopen the job before saving.');return;}p.estimates=p.estimates||[];const estimateCopy={...lastEstimate,items:lastEstimate.items.map(x=>({...x})),crewItems:(lastEstimate.crewItems||[]).map(x=>({...x}))};const existing=p.estimates.findIndex(e=>e.id===lastEstimate.id);if(savedEstimateSnapshot!==null&&(existing<0||JSON.stringify(p.estimates[existing])!==savedEstimateSnapshot)){toast('This estimate changed in another tab. Copy your edits, then reopen it.');return;}if(existing>=0)p.estimates.splice(existing,1);p.estimates.unshift(estimateCopy);p.crewItems=structuredClone(estimateCopy.crewItems);p.area=lastEstimate.area;p.floorType=floorTypeOptions().find(x=>x.value===lastEstimate.type)?.label||p.floorType;p.materialPayer=lastEstimate.payer;if(!save())return;savedEstimateSnapshot=JSON.stringify(estimateCopy);projectCrewSnapshot=JSON.stringify(p.crewItems);renderAll();toast('Estimate and shared job crew list saved to project.');
  }
  function applyTemplate(){
    const template=$('#mailTemplate').value;const c=contact($('#mailContact').value);const n=c?.name?.split(' ')[0]||'there';
    const templates={measure:[`Free measure options · Swords of the Spirit Flooring`,`Hi ${n},\n\nThanks for reaching out to Swords of the Spirit Flooring. I’d be glad to stop by, measure the area, and talk through flooring options. What day or time works best for you?\n\nThere’s no pressure, and I’ll follow up with a clear estimate after the measure.\n\nNick\nSwords of the Spirit Flooring\n(810) 525-6790`],estimate:[`Checking in on your flooring estimate`,`Hi ${n},\n\nI’m checking in to see whether you have any questions about the flooring estimate. I’m happy to review the material choices, measurements, or schedule and make adjustments if needed.\n\nThanks,\nNick\nSwords of the Spirit Flooring`],partner:[`Flooring project follow-up · Swords of the Spirit`,`Hi ${n},\n\nI’m checking in about upcoming flooring or turnover work. Send the project details when you have them and I’ll line up the measure, materials, and schedule.\n\nThanks,\nNick\nSwords of the Spirit Flooring`],schedule:[`Flooring visit confirmation`,`Hi ${n},\n\nI’m confirming our flooring visit. Let me know if the arrival window or site access details need an update.\n\nThanks,\nNick\nSwords of the Spirit Flooring`],custom:['','']};
    if(templates[template]){ $('#mailSubject').value=templates[template][0];$('#mailBody').value=templates[template][1]; }
  }
  function sendMailDraft(){
    const c=contact($('#mailContact').value);const to=c?.email||'';const subject=$('#mailSubject').value;const body=$('#mailBody').value;
    if(!subject&&!body){toast('Add a subject or message first.');return;}
    const link=`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;window.location.href=link;toast('Email draft opened. Save a note here after sending.');
  }
  function exportBackup(){
    const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`sots-flooring-office-backup-${todayISO()}.json`;a.click();URL.revokeObjectURL(a.href);toast('Backup downloaded. Keep it somewhere safe.');
  }
  function importBackup(file){
    const reader=new FileReader();reader.onload=()=>{try{const next=JSON.parse(reader.result);if(!Array.isArray(next.projects)||!Array.isArray(next.contacts)||!Array.isArray(next.materials))throw new Error('Not a Swords Flooring Office backup');if(!confirm('Replace this browser workspace with the imported backup?'))return;db=next;if(!Array.isArray(db.inventory))db.inventory=[];if(!save())return;renderAll();toast('Backup imported.');}catch(e){toast(`Could not import backup: ${e.message}`);}};reader.readAsText(file);
  }
  function resetPrices(){if(!confirm('Restore material and labor prices to the current app defaults?'))return;db.materials=structuredClone(materialSeed);db.pricingVersion=pricingVersion;db.labor=structuredClone(laborSeed);if(!save())return;renderAll();toast('Pricing defaults restored.');}

  document.addEventListener('click',ev=>{
    const nav=ev.target.closest('[data-view]');if(nav){switchView(nav.dataset.view);return;}
    const go=ev.target.closest('[data-go]');if(go){switchView(go.dataset.go);return;}
    const action=ev.target.closest('[data-action]');if(action){const a=action.dataset.action;if(a==='new-project')openDialog('project');if(a==='new-contact')openDialog('contact','',{role:action.dataset.role||'Lead'});if(a==='new-event')openDialog('event');if(a==='new-email')switchView('mail');if(a==='new-room')openDialog('room','',{projectId:selectedLayoutProject});return;}
    const ep=ev.target.closest('[data-edit-project]');if(ep){openDialog('project',ep.dataset.editProject);return;}
    const ec=ev.target.closest('[data-edit-contact]');if(ec){openDialog('contact',ec.dataset.editContact);return;}
    const ee=ev.target.closest('[data-edit-event]');if(ee){openDialog('event',ee.dataset.editEvent);return;}
    const de=ev.target.closest('[data-delete-event]');if(de){deleteThing('event',de.dataset.deleteEvent);return;}
    const er=ev.target.closest('[data-delete-room]');if(er){deleteThing('room',er.dataset.deleteRoom,selectedLayoutProject);return;}
    const est=ev.target.closest('[data-est-project]');if(est){goEstimate(est.dataset.estProject);return;}
    const savedEstimate=ev.target.closest('[data-saved-estimate]');if(savedEstimate){openSavedEstimate(savedEstimate.dataset.savedEstimate);return;}
    const crewProject=ev.target.closest('[data-crew-project]');if(crewProject){const p=project(crewProject.dataset.crewProject);if(p?.estimates?.length){openSavedEstimate(p.id);$('#internalSupplies')?.scrollIntoView({behavior:'smooth',block:'start'});}else{goEstimate(p?.id||'');toast('Build and save an estimate to create this job’s crew list.');}return;}
    const lay=ev.target.closest('[data-layout-project]');if(lay){goLayout(lay.dataset.layoutProject);return;}
    const photos=ev.target.closest('[data-project-photos]');if(photos){openProjectPhotos(photos.dataset.projectPhotos);return;}
    const scheduleProject=ev.target.closest('[data-project-schedule]');if(scheduleProject){openDialog('event','',{projectId:scheduleProject.dataset.projectSchedule});return;}
    const addPhoto=ev.target.closest('[data-add-photo-stage]');if(addPhoto){$(`#${addPhoto.dataset.addPhotoStage}PhotoInput`).click();return;}
    const removePhoto=ev.target.closest('[data-remove-photo]');if(removePhoto){removeProjectPhoto(removePhoto.dataset.photoStage,removePhoto.dataset.removePhoto);return;}
    const rm=ev.target.closest('[data-remove-line]');if(rm&&lastEstimate){lastEstimate.items.splice(Number(rm.dataset.removeLine),1);refreshEstimateTotals();renderEstimateResult();return;}
    if(ev.target.id==='copyShoppingList'){copyShoppingList();return;}
    if(ev.target.id==='previewHomeDepotSelection'){previewHomeDepotSelection();return;}
    if(ev.target.closest('[data-remove-import-row]')){ev.target.closest('[data-import-row]')?.remove();return;}
    if(ev.target.id==='addHomeDepotSelection'){importHomeDepotSelection(false);return;}
    if(ev.target.id==='replaceHomeDepotSelection'){importHomeDepotSelection(true);return;}
    if(ev.target.id==='addEstimateLine'){openDialog('line');return;}
    if(ev.target.id==='addCrewItem'){openDialog('crew');return;}
    const editCrew=ev.target.closest('[data-edit-crew]');if(editCrew){const item=lastEstimate?.crewItems?.[Number(editCrew.dataset.editCrew)];if(item)openDialog('crew','',{record:item,editId:item.id});return;}
    if(ev.target.closest('[data-remove-crew]')&&lastEstimate){lastEstimate.crewItems.splice(Number(ev.target.closest('[data-remove-crew]').dataset.removeCrew),1);renderEstimateResult();return;}
    if(ev.target.id==='copyCrewList'){copyCrewList();return;}
    const addStock=ev.target.closest('[data-add-item-stock]');if(addStock){addItemStock(addStock.dataset.addItemStock,Number(addStock.dataset.itemIndex));return;}
    const recordUse=ev.target.closest('[data-record-use]');if(recordUse){recordItemUsage(recordUse.dataset.recordUse,Number(recordUse.dataset.itemIndex));return;}
    if(ev.target.id==='addInventoryItem'){openDialog('inventory');return;}
    const editInventory=ev.target.closest('[data-edit-inventory]');if(editInventory){openDialog('inventory',editInventory.dataset.editInventory);return;}
    const removeInventory=ev.target.closest('[data-delete-inventory]');if(removeInventory){deleteInventoryItem(removeInventory.dataset.deleteInventory);return;}
    if(ev.target.closest('[data-go-inventory]')){switchView('inventory');return;}
    if(ev.target.id==='saveEstimate'){saveEstimate();return;}
    if(ev.target.id==='printEstimate'){window.print();return;}
  });
  $('#dialogForm').addEventListener('submit',saveDialog);
  $('#closeDialog').addEventListener('click',()=>$('#appDialog').close());
  $('#cancelDialog').addEventListener('click',()=>$('#appDialog').close());
  $('#photosDialog').addEventListener('close',()=>{activePhotoProjectId='';});
  $('#closePhotosDialog').addEventListener('click',()=>$('#photosDialog').close());
  $('#closePhotosDone').addEventListener('click',()=>$('#photosDialog').close());
  $('#beforePhotoInput').addEventListener('change',e=>{addProjectPhotos('before',e.target.files);e.target.value='';});
  $('#afterPhotoInput').addEventListener('change',e=>{addProjectPhotos('after',e.target.files);e.target.value='';});
  $('#mobileMenu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  $('#projectSearch').addEventListener('input',renderProjects);$('#projectFilter').addEventListener('change',renderProjects);
  $('#contactSearch').addEventListener('input',renderContacts);$('#contactFilter').addEventListener('change',renderContacts);
  $('#scheduleFrom').value=todayISO();$('#scheduleTo').value=offsetDate(30);
  $('#scheduleFrom').addEventListener('change',renderSchedule);$('#scheduleTo').addEventListener('change',renderSchedule);
  $('#resetScheduleDates').addEventListener('click',()=>{$('#scheduleFrom').value=todayISO();$('#scheduleTo').value=offsetDate(30);renderSchedule();});
  $('#estType').addEventListener('change',renderMaterialOptions);$('#estCondition').addEventListener('change',renderMaterialOptions);
  $('#estMaterial').addEventListener('change',()=>{$('#estUnitPrice').value=Number(material($('#estMaterial').value)?.price||0).toFixed(2);});
  $('#estProject').addEventListener('change',()=>{if(!confirmDiscardEstimate()){$('#estProject').value=lastEstimate?.projectId||'';return;}clearEstimateResult();const p=project($('#estProject').value);if(p){$('#estArea').value=p.area||500;$('#estPayer').value=p.materialPayer||'Client';$('#estRoom').value=p.rooms?.[0]?.name||'Main room';const type=categoryIdFromName(p.floorType);if(type)$('#estType').value=type;renderMaterialOptions();}});
  $('#runEstimate').addEventListener('click',buildEstimate);
  $('#estimateResult').addEventListener('input',e=>{if(e.target.id==='homeDepotSelectionText'&&lastEstimate)homeDepotDraft={estimateId:lastEstimate.id,text:e.target.value};});
  $('#estimateResult').addEventListener('change',e=>{if(e.target.matches('.line-edit'))updateEstimateLine(e.target);if(e.target.matches('.crew-edit'))updateCrewItem(e.target);if(e.target.matches('[data-inventory-link]'))updateInventoryLink(e.target);});
  $('#layoutProject').addEventListener('change',()=>{selectedLayoutProject=$('#layoutProject').value;renderLayouts();});
  $('#printLayout').addEventListener('click',()=>window.print());
  $('#mailTemplate').addEventListener('change',applyTemplate);$('#mailContact').addEventListener('change',()=>{if($('#mailTemplate').value!=='custom')applyTemplate();});
  $('#openMailApp').addEventListener('click',sendMailDraft);
  $('#saveEmailNote').addEventListener('click',()=>{const c=contact($('#mailContact').value);if(!$('#mailSubject').value&&!$('#mailBody').value){toast('Write a note first.');return;}db.mailLog.unshift({id:uid(),date:todayISO(),contact:c?.name||'No contact',subject:$('#mailSubject').value||'Communication note',body:$('#mailBody').value});if(!save())return;renderMail();toast('Note added to communication log.');});
  $('#exportBtn').addEventListener('click',exportBackup);
  $('#importFile').addEventListener('change',e=>{if(e.target.files[0])importBackup(e.target.files[0]);e.target.value='';});
  $('#resetPrices').addEventListener('click',resetPrices);
  $('#laborTable').addEventListener('change',e=>{const x=e.target;if(x.matches('[data-labor-id]')){const r=db.labor.install[x.dataset.laborId];if(r&&r.custom){r[x.dataset.laborBound]=x.value===''?null:Math.max(0,Number(x.value)||0);if(!save())return;toast('Labor rate updated.');}}});
  $('#materialTable').addEventListener('change',e=>{if(e.target.matches('.price-edit')){const m=material(e.target.dataset.priceId);if(m){m.price=Math.max(0,Number(e.target.value)||0);if(!save())return;renderMaterialOptions();toast('Material benchmark updated.');}}});
  $('#clearDemo').addEventListener('click',()=>{if(!db.demo)return;if(!confirm('Clear the sample records and start with a blank workspace?'))return;db={...initialData(),demo:false,contacts:[],projects:[],events:[],mailLog:[]};if(!save())return;renderAll();toast('Blank workspace ready.');});

  window.addEventListener('storage',event=>{
    if(event.key!==STORE_KEY||!event.newValue)return;let incoming;
    let latestRaw;try{latestRaw=localStorage.getItem(STORE_KEY)||event.newValue;incoming=JSON.parse(latestRaw);}catch{return;}
    if(!Array.isArray(incoming.projects)||!Array.isArray(incoming.contacts))return;
    db=incoming;if(!Array.isArray(db.inventory))db.inventory=[];lastPersistedSnapshot=latestRaw;
    if($('#appDialog').open&&currentDialog?.id){const {kind,id,snapshot}=currentDialog;const record=kind==='project'?project(id):kind==='contact'?contact(id):kind==='event'?db.events.find(e=>e.id===id):kind==='inventory'?db.inventory.find(x=>x.id===id):null;if(!record||JSON.stringify(kind==='inventory'?record:fields[kind].map(f=>record[f.name]??''))!==snapshot)currentDialog.conflict=true;}
    if(lastEstimate?.projectId){const linked=project(lastEstimate.projectId);if(linked)lastEstimate.town=linked.town||lastEstimate.town;else lastEstimate.projectId='';}
    renderAll();if(lastEstimate)renderEstimateResult();toast(currentDialog?.conflict&&$('#appDialog').open?'This record changed in another tab. Copy your edits, then reopen it.':'Synced changes from another open app tab.');
  });

  renderAll();
})();
