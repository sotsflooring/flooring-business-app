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
      sheetVinyl:{name:'Sheet vinyl (custom rate)',low:null,high:null,custom:true},
      stairs:{name:'Stairs (custom labor rate)',low:null,high:null,custom:true,miReference:{low:11,high:160,unit:'step',source:'Angi · Detroit flooring costs (2026)',url:'https://www.angi.com/articles/how-much-should-my-new-floor-cost/mi/detroit',note:'Published installed-flooring range; product-dependent and not labor-only.'}},
      wall:{name:'Wall installation (custom labor rate)',low:null,high:null,custom:true,miReference:{low:14.25,high:30.70,unit:'sq ft',source:'Handoff · Grand Rapids wall tile (2026)',url:'https://www.handoff.ai/construction-costs/install-wall-tile/grand-rapids-mi',note:'Wall-tile installed range only; includes material and labor, not a general rate for every flooring finish.'}},
      ceiling:{name:'Ceiling installation (custom labor rate)',low:null,high:null,custom:true,miReference:{low:5.70,high:13.04,unit:'sq ft',source:'Handoff · Grand Rapids ceiling tiles (2026)',url:'https://www.handoff.ai/construction-costs/install-ceiling-tiles/grand-rapids-mi',note:'Ceiling-tile installed range only; not a direct rate for flooring installed overhead.'}},
      subfloorRepair:{name:'Subfloor repair (custom labor rate)',low:null,high:null,custom:true,miReference:{low:6.03,high:11.65,unit:'sq ft',source:'Handoff · Grand Rapids subfloor repair (2026)',url:'https://www.handoff.ai/construction-costs/repair-subfloor/grand-rapids-mi',note:'Published repair range includes materials and labor, so it is not a labor-only rate.'}}
    },
    removal:{carpet:{name:'Carpet & pad',low:0.60,high:0.98},resilient:{name:'LVP / laminate / glue-down / hardwood',low:0.92,high:1.59},tile:{name:'Tile & mortar',low:1.11,high:1.95}}
  };
  const materialSeed = window.SOTS_PRICE_DATA;
  const pricingVersion = window.SOTS_PRICE_DATA_META.checkedOn;
  const initialData=()=>({contacts:[],events:[],projects:[],mailLog:[],materials:structuredClone(materialSeed),pricingVersion,labor:structuredClone(laborSeed),settings:{},inventory:[],teamTasks:[]});
  let db;
  let lastPersistedSnapshot='';
  try { lastPersistedSnapshot=localStorage.getItem(STORE_KEY)||'';db=JSON.parse(lastPersistedSnapshot || 'null'); } catch { db=null; }
  if (!db || !Array.isArray(db.projects) || !Array.isArray(db.contacts)) db=initialData();
  let startupDataChanged=Boolean(window.SotsBusinessMigrations?.removeSampleData(db));
  startupDataChanged=Boolean(window.SotsBusinessMigrations?.applyMikeGrandBlancLead(db))||startupDataChanged;
  const ensureBusinessArrays = workspace => { if (!workspace || typeof workspace !== 'object') return workspace; for (const key of ['transactions','invoices','payments','documents','growthTasks','teamTasks','events','mailLog']) if (!Array.isArray(workspace[key])) workspace[key]=[]; return workspace; };
  ensureBusinessArrays(db);
  if(!Array.isArray(db.inventory))db.inventory=[];
  if(!db.labor||typeof db.labor!=='object')db.labor=structuredClone(laborSeed);
  if(!db.labor.install||typeof db.labor.install!=='object')db.labor.install={};
  Object.entries(laborSeed.install).forEach(([key,rate])=>{if(!db.labor.install[key])db.labor.install[key]=structuredClone(rate);else if(rate.miReference&&!db.labor.install[key].miReference)db.labor.install[key].miReference=structuredClone(rate.miReference);});
  if(!db.labor.removal||typeof db.labor.removal!=='object')db.labor.removal=structuredClone(laborSeed.removal);
  if(db.pricingVersion!==pricingVersion){
    const previousDefaults={lvp:2.35,laminate:2.20,engineered:5.49,solid:5.99,carpet:2.49,'sheet-vinyl':1.79,ceramic:1.79,porcelain:2.79,pad:0.79,underlay:0.49,trim:3.50};
    const previous=db.materials||[];
    db.materials=structuredClone(materialSeed).map(seed=>{
      const old=previous.find(x=>x.id===seed.id);if(!old)return seed;
      const customized=previousDefaults[seed.id]!=null&&Number(old.price)!==previousDefaults[seed.id];
      return customized?{...seed,price:Number(old.price)}:seed;
    });
    db.pricingVersion=pricingVersion;startupDataChanged=true;
  }
  if(startupDataChanged){try{const snapshot=JSON.stringify(db);localStorage.setItem(STORE_KEY,snapshot);lastPersistedSnapshot=snapshot;}catch{}}
  let lastEstimate = null;
  let savedEstimateSnapshot = null;
  let estimateFormDraft = false;
  let projectCrewSnapshot = 'null';
  let currentDialog = null;
  let activePhotoProjectId = '';
  let activePhotoDialogTab = 'albums';
  let activeWarrantyPhotoId = '';
  let projectMediaUploadBusy = false;
  const PROJECT_MEDIA_DB = 'sots-flooring-project-media-v1';
  const PROJECT_MEDIA_STORE = 'files';
  let projectMediaDbPromise = null;
  const projectMediaObjectUrls = new Set();
  let selectedLayoutProject = '';
  let toastTimer;
  const save = () => {try{ensureBusinessArrays(db);const stored=localStorage.getItem(STORE_KEY)||'';if(stored!==lastPersistedSnapshot){if(currentDialog&&$('#appDialog')?.open)currentDialog.conflict=true;try{const latest=JSON.parse(stored);if(latest&&Array.isArray(latest.projects)&&Array.isArray(latest.contacts)){db=ensureBusinessArrays(latest);if(!Array.isArray(db.inventory))db.inventory=[];lastPersistedSnapshot=stored;renderAll();if(lastEstimate)renderEstimateResult();toast('Another tab saved first. Reopen the record and enter your changes again.');return false;}}catch{}toast('Workspace changed in another tab. Reload before saving.');return false;}const snapshot=JSON.stringify(db);localStorage.setItem(STORE_KEY,snapshot);lastPersistedSnapshot=snapshot;return true;}catch{try{db=lastPersistedSnapshot?JSON.parse(lastPersistedSnapshot):initialData();}catch{db=initialData();}ensureBusinessArrays(db);if(!Array.isArray(db.inventory))db.inventory=[];toast('Browser storage is full. The change was not saved. Remove photos or export a backup before adding more.');renderAll();if(lastEstimate)renderEstimateResult();return false;}};
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2600); };
  function filterConfirmedJobCandidates(parsed, confirmedIds) {
    const confirmed = new Set(confirmedIds || []);
    return {...parsed, tasks:(parsed?.tasks || []).filter(task => confirmed.has(task.id))};
  }
  function confirmedJobParse() {
    const parsed = JobMessageEstimator.parseJobDescription($('#jobReviewedScope').value);
    const confirmedIds = $$('[data-job-task-confirm]:checked').map(input => input.dataset.jobTaskConfirm);
    return filterConfirmedJobCandidates(parsed, confirmedIds);
  }
  function updateJobCreateButton(){const button=$('#createJobFromMessage'),panel=$('#jobReviewPanel'),stale=panel?.dataset.reviewedScope!==$('#jobReviewedScope')?.value;if(button)button.disabled=!$('#jobProjectTitle').value.trim()||!$('#jobReviewedScope').value.trim()||stale||!$('#jobDraftApproval').checked;const hint=$('#jobReviewStale');if(hint)hint.hidden=!stale;}
  function workspaceTileLowRate(){const value=db?.labor?.install?.tile?.low;if(value==null||String(value).trim()==='')return null;const rate=Number(value);return Number.isFinite(rate)&&rate>=0?rate:null;}
  function workspaceTileRateReference(){const rate=workspaceTileLowRate();return rate==null?{rate:null,source:''}:{rate,source:`Workspace tile labor low (Ceramic / porcelain tile): $${rate.toFixed(2)}/sq ft; not a Michigan average.`};}
  function jobPlanningInputs(){
    const quantities={},rates={};
    $$('[data-plan-qty]').forEach(input=>{quantities[input.dataset.planQty]=input.value;});
    $$('[data-plan-rate]').forEach(input=>{rates[input.dataset.planRate]=input.value;});
    return {quantities,rates,rateDefaults:{tile:workspaceTileRateReference()}};
  }
  function renderJobMessageReview(){
    const scope=$('#jobReviewedScope').value;$('#jobReviewPanel').dataset.reviewedScope=scope;
    const parsed=JobMessageEstimator.parseJobDescription(scope);
    const taskRows=parsed.tasks.length?parsed.tasks.map(task=>{
      const measurements=[];
      if(task.explicitArea!=null)measurements.push(`${Number(task.explicitArea).toLocaleString()} sq ft explicitly stated`);
      if(task.explicitLength!=null)measurements.push(`${Number(task.explicitLength).toLocaleString()} linear ft explicitly stated`);
      if(task.explicitCount!=null)measurements.push(`${Number(task.explicitCount).toLocaleString()} ${esc(task.explicitCountUnit)} explicitly stated`);
      return `<li class="job-task-candidate"><b>${esc(task.label)}</b>${measurements.length?` · ${measurements.join(' · ')}`:''}<label class="job-candidate-confirm"><input type="checkbox" data-job-task-confirm="${esc(task.id)}"><span>I confirm this is new requested work to include in pricing</span></label><small>Do not confirm completed, removed, canceled, or unrelated work.</small></li>`;
    }).join(''):'<li class="job-empty-note">No supported task candidate was confidently detected. The exact text is still retained as editable scope.</li>';
    const materialRows=parsed.materials.length?parsed.materials.map(item=>`<li><span>${esc(item.label)}${item.supplyStatus?` · ${esc(item.supplyStatus==='on-site'?'on site':item.supplyStatus==='owner-supplied'?'owner-supplied':'supply mentioned')}`:''}</span><b>${item.explicitQty==null?'Quantity not stated':`${esc(item.explicitQty)} ${esc(item.unit)}`}</b></li>`).join(''):'<p class="job-empty-note">No material items identified.</p>';
    const issueRows=parsed.ambiguities.length?`<ul>${parsed.ambiguities.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:'<p class="job-empty-note">No known ambiguity flags. Verify scope and measurements before estimating.</p>';
    $('#jobMessageFindings').innerHTML=`<div class="job-finding-block"><h4>Possible work candidates · not confirmed</h4><p class="job-empty-note">Detected task types are candidates only. Each starts unselected; confirm only new requested work. Leave completed, removed, canceled, or unrelated items unchecked.</p><ul>${taskRows}</ul></div><div class="job-finding-block"><h4>Materials mentioned · not priced</h4><ul class="job-material-list">${materialRows}</ul></div><div class="job-finding-block"><h4>Missing / ambiguous information</h4>${issueRows}</div>`;
    renderJobPlanningRates(parsed);
  }
  function renderJobPlanningRates(parsed){
    const candidates=parsed?.tasks||[],confirmedIds=$$('[data-job-task-confirm]:checked').map(input=>input.dataset.jobTaskConfirm),confirmed=filterConfirmedJobCandidates({...parsed,tasks:candidates},confirmedIds),previous=jobPlanningInputs(),cards=[];
    if(confirmed.tasks.some(task=>task.id==='tile-install')){const task=confirmed.tasks.find(task=>task.id==='tile-install'),tileRate=workspaceTileLowRate(),tileRateBasis=tileRate==null?'Workspace tile labor low unavailable. Enter a reviewed rate; ceramic / porcelain applicability requires confirmation unless the tile type is stated.':workspaceTileRateReference().source;cards.push(`<article class="job-price-card" data-job-price="tile"><h4>Tile installation labor · planning rate</h4><p>Measured area is prefilled only when unambiguous. Tile-piece counts remain separate; do not convert count to area.</p><div class="job-price-inputs"><label>Measured tile area (sq ft)<input type="number" min="0" step="any" data-plan-qty="tile" value="${previous.quantities.tile??task.explicitArea??''}" placeholder="Required · not provided"></label><label>Workspace tile labor low ($ / sq ft)<input type="number" min="0" step="0.01" data-plan-rate="tile" value="${previous.rates.tile??tileRate??''}" placeholder="Enter a reviewed rate"></label></div><div class="job-price-result missing" data-plan-result="tile">Subtotal unavailable.</div><small class="job-price-source">${esc(tileRateBasis)}</small></article>`);}
    if(confirmed.tasks.some(task=>task.id==='carpet-pad-install')){const task=confirmed.tasks.find(task=>task.id==='carpet-pad-install');cards.push(`<article class="job-price-card" data-job-price="pad"><h4>Carpet pad installation labor · planning rate</h4><p>Measured carpet/pad area is prefilled only when unambiguous. Pad and glue material prices are not included.</p><div class="job-price-inputs"><label>Measured carpet / pad area (sq ft)<input type="number" min="0" step="any" data-plan-qty="pad" value="${previous.quantities.pad??task.explicitArea??''}" placeholder="Required · not provided"></label><label>Planning rate ($ / sq ft)<input type="number" min="0" step="0.01" data-plan-rate="pad" value="${previous.rates.pad??'0.50'}"></label></div><div class="job-price-result missing" data-plan-result="pad">Subtotal unavailable.</div><small class="job-price-source">Angi carpet padding installation labor · $0.50/sq ft low published national reference (not a Michigan average). <a href="https://www.angi.com/articles/how-much-is-carpet-padding.htm" target="_blank" rel="noopener">Source & basis ↗</a></small></article>`);}
    if(confirmed.tasks.some(task=>task.id==='carpet-seams')){const task=confirmed.tasks.find(task=>task.id==='carpet-seams');cards.push(`<article class="job-price-card" data-job-price="seam"><h4>Carpet seam labor</h4><p>Enter an unambiguous length if the parser left it blank. No sourced stand-alone hot-iron seam labor rate is available; enter a reviewed rate if applicable.</p><div class="job-price-inputs"><label>Seam length (linear ft)<input type="number" min="0" step="any" data-plan-qty="seam" value="${previous.quantities.seam??task.explicitLength??''}" placeholder="Required · not provided"></label><label>Planning rate ($ / linear ft)<input type="number" min="0" step="0.01" data-plan-rate="seam" value="${previous.rates.seam??''}" placeholder="No sourced rate"></label></div><div class="job-price-result missing" data-plan-result="seam">Subtotal unavailable.</div></article>`);}
    $('#jobPlanningRates').innerHTML=`<div class="job-finding-block"><h4>Editable preliminary labor planning · not a quote</h4><p class="job-empty-note">Only individually confirmed candidates appear as labor lines below. Measurements and rates feed a saved internal breakdown. National published references are not Michigan averages; blank/unknown items remain omitted.</p></div>${cards.length?`<div class="job-price-grid">${cards.join('')}</div>`:'<p class="job-no-total">No work candidate is confirmed. No labor lines or subtotal are included.</p>'}<section id="jobPricingPreview" class="job-pricing-preview" aria-live="polite"></section><p class="job-no-total">Materials, taxes, site conditions and other unknown work are not priced. The saved result is preliminary and partial, not agreed/approved and not recorded as contractAmount.</p>`;
    renderJobPlanningTotals();
  }
  function renderJobPlanningTotals(){
    const parsed=confirmedJobParse(),inputs=jobPlanningInputs(),plan=JobMessageEstimator.buildPreliminaryPlan(parsed,inputs);
    $$('[data-job-price]').forEach(card=>{const id=card.dataset.jobPrice,line=plan.lines.find(item=>item.key===id),output=$(`[data-plan-result="${id}"]`,card);if(!output||!line)return;output.classList.toggle('missing',line.subtotal===null);output.textContent=line.subtotal===null?'Subtotal unavailable · enter a positive quantity and known rate.':`${Number(line.quantity).toLocaleString()} ${line.unit} × ${money(line.rate)} = ${money(line.subtotal)} · preliminary labor line only.`;});
    const preview=$('#jobPricingPreview');if(!preview)return;
    const lines=plan.lines.map(line=>{const amountText=line.subtotal!=null?` × ${money(line.rate)} = ${money(line.subtotal)}`:line.rate==null?' · rate unavailable; omitted':' · quantity unknown; rate entered, subtotal not calculated';const sourceText=line.source?`<small>${esc(line.source)}${line.sourceUrl?` · <a href="${esc(line.sourceUrl)}" target="_blank" rel="noopener">Source ↗</a>`:''}</small>`:'';return `<li><b>${esc(line.label)}</b> · ${line.quantity==null?'quantity unknown':`${Number(line.quantity).toLocaleString()} ${esc(line.unit)}`}${amountText}${sourceText}</li>`;}).join('')||'<li>No confirmed labor candidate is included.</li>';
    const materials=plan.materials.length?`<p><b>Materials noted, not priced:</b> ${plan.materials.map(item=>`${esc(item.label)} (${item.quantity==null?'quantity not stated':`${item.quantity} ${esc(item.unit)}`}${item.supplyStatus?`; ${esc(item.supplyStatus)}`:''})`).join(' · ')}</p>`:'';
    preview.innerHTML=`<h4>Preview · confirmed candidates only · internal preliminary breakdown</h4><p>Items below are planning math only, not an agreed/approved amount.</p><ul>${lines}</ul>${materials}<b>Partial labor subtotal: ${plan.partialSubtotal===null?'unavailable':`${money(plan.partialSubtotal)} · partial; labor only`}</b><p class="job-empty-note">Omitted / unknown: ${plan.omitted.map(esc).join(' ')}</p>`;
  }
  function openJobMessageDialog(){switchView('projects');$('#jobMessageInput').value='';$('#jobProjectTitle').value='';$('#jobMaterialPayer').value='';$('#jobReviewedScope').value='';$('#jobDraftApproval').checked=false;$('#jobReviewPanel').hidden=true;updateJobCreateButton();$('#jobMessageDialog').showModal();$('#jobMessageInput').focus();}
  function reviewJobMessage(){const existing=$('#jobReviewedScope').value,inputText=$('#jobMessageInput').value,text=!$('#jobReviewPanel').hidden&&existing!==inputText?existing:inputText;if(!text.trim()){toast('Enter a job message before reviewing it.');$('#jobMessageInput').focus();return;}$('#jobReviewedScope').value=text;const parsed=JobMessageEstimator.parseJobDescription(text);$('#jobMaterialPayer').value=parsed.materialPayer;$('#jobDraftApproval').checked=false;$('#jobReviewPanel').hidden=false;renderJobMessageReview();updateJobCreateButton();}
  function createProjectFromJobMessage(){
    if($('#jobReviewPanel').hidden||!$('#jobDraftApproval').checked){toast('Review the draft and approve project creation first.');return;}
    const scope=$('#jobReviewedScope').value,parsed=confirmedJobParse();
    let record;try{record=JobMessageEstimator.buildProjectDraft({id:uid(),title:$('#jobProjectTitle').value,scope,materialPayer:$('#jobMaterialPayer').value,parsed,planning:jobPlanningInputs()});}catch(error){toast(error.message);return;}
    ensureProjectOps(record);db.projects.unshift(record);if(!save())return;$('#jobMessageDialog').close();renderAll();switchView('projects');toast('Lead project saved with only confirmed candidates in preliminary labor notes. No agreed price was recorded.');
  }
  const material = id => db.materials.find(x=>x.id===id) || db.materials[0];
  const project = id => db.projects.find(x=>x.id===id);
  const contact = id => db.contacts.find(x=>x.id===id);
  const projectName = id => project(id)?.title || 'Unlinked';
  const projectClientName = p => {
    const linked=p?.clientId&&contact(p.clientId);
    if(linked)return linked.name||p.clientName||'';
    return p?.clientName||'';
  };
  const projectPartnerName = p => {const c=p?.partnerId&&contact(p.partnerId);return c?[c.name,c.company].filter(Boolean).join(' · '):'';};
  const projectLocation = p => [p?.address,p?.town].filter(Boolean).join(' · ') || 'Location not set';
  const projectDetailsText = p => [`Client: ${projectClientName(p)||'Client not set'}`,projectPartnerName(p)?`Partner: ${projectPartnerName(p)}`:'',`Work: ${projectWorkSummary(p)}`,`Address / town: ${projectLocation(p)}`,`Project date: ${p?.plannedDate?dateText(p.plannedDate):'Not scheduled'}`,`Status: ${p?.status||'Not set'}`].filter(Boolean).join(' · ');
  const linkedProjectMarkup = p => `<div class="linked-project-detail"><span><b>${esc(p.title)}</b><small>${esc(projectDetailsText(p))}${p.partnerId==='contact-mike-rutherford-apex-v1'&&p.scope?`<br>Lead scope: ${esc(p.scope)}`:''}</small></span><button type="button" class="mini-btn" data-edit-project="${esc(p.id)}">Open project</button></div>`;
  const linkedEventProjectMarkup = e => {const p=project(e.projectId);return p?`<small class="event-project-detail"><button type="button" class="inline-project-link" data-edit-project="${esc(p.id)}">${esc(p.title)}</button> · ${esc(projectDetailsText(p))}</small>`:'';};
  const optionsHTML = (arr, selected, allLabel='') => `${allLabel?`<option value="">${esc(allLabel)}</option>`:''}${arr.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(selected)?'selected':''}>${esc(o.label)}</option>`).join('')}`;
  const projectStatusClass = s => s==='Complete'?'complete':s==='Estimate sent'?'estimate-sent':s==='Installation'?'install':'';
  const floorTypeOptions = () => [
    ['lvp','LVP / LVT'],['laminate','Laminate'],['engineered','Engineered hardwood'],['solid','Solid hardwood'],['tile','Ceramic / porcelain tile'],['carpet','Carpet'],['sheet-vinyl','Sheet vinyl']
  ].map(([id,label])=>({value:id,label}));
  const surfaceOptions = () => [{value:'floor',label:'Floor'},{value:'stairs',label:'Stairs'},{value:'wall',label:'Wall'},{value:'ceiling',label:'Ceiling'},{value:'subfloor-repair',label:'Subfloor repair'}];
  const surfaceLabel = id => surfaceOptions().find(x=>x.value===id)?.label||'Floor';
  const installStages=[{key:'measure',label:'Measuring'},{key:'subfloor',label:'Subfloor prep'},{key:'materials',label:'Materials'},{key:'install',label:'Installation'},{key:'walkthrough',label:'Walkthrough'}];
  const projectPhotoStages=[{key:'before',label:'Before work'},{key:'during',label:'During work'},...installStages.map(({key,label})=>({key,label})),{key:'issue-report',label:'Issue / error report'},{key:'callback',label:'Warranty / callback'}, {key:'after',label:'After work'}];
  function ensureProjectOps(p){if(!p||typeof p!=='object')return;p.photos=p.photos&&typeof p.photos==='object'&&!Array.isArray(p.photos)?p.photos:{before:[],after:[]};for(const stage of projectPhotoStages)if(!Array.isArray(p.photos[stage.key]))p.photos[stage.key]=[];p.installChecklist=p.installChecklist&&typeof p.installChecklist==='object'&&!Array.isArray(p.installChecklist)?p.installChecklist:{};for(const stage of installStages){const old=p.installChecklist[stage.key];p.installChecklist[stage.key]=old&&typeof old==='object'?{done:!!old.done,date:String(old.date||''),notes:String(old.notes||''),updatedAt:String(old.updatedAt||'')}:{done:false,date:'',notes:'',updatedAt:''};}if(!Array.isArray(p.workLog))p.workLog=[];if(!Array.isArray(p.changeOrders))p.changeOrders=[];if(!Array.isArray(p.warranties))p.warranties=[];if(!Array.isArray(p.followups))p.followups=[];}
  const weekStartISO=()=>{const d=new Date(`${todayISO()}T12:00:00`);d.setDate(d.getDate()-((d.getDay()+6)%7));return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  const surfaceTypeOf = room => room?.surfaceType||'floor';
  const surfaceLaborKey = {'stairs':'stairs','wall':'wall','ceiling':'ceiling','subfloor-repair':'subfloorRepair'};
  const laborInstallFor = id => id==='sheet-vinyl' ? db.labor.install.sheetVinyl : db.labor.install[id];
  const laborForSurface = (surface,type) => surface==='floor' ? laborInstallFor(type) : db.labor.install[surfaceLaborKey[surface]];
  const layoutRoomKey = (room,index) => room?.id||`legacy-room-${index}`;
  const estimateRoomForKey = (p,key) => (p?.rooms||[]).find((room,index)=>layoutRoomKey(room,index)===key);
  const measuredRoomArea = room => {
    if(surfaceTypeOf(room)==='stairs'){
      const steps=Math.max(0,Number(room.stepCount)||0),width=Math.max(0,Number(room.stairWidth)||0),tread=Math.max(0,Number(room.treadDepthIn)||0),rise=Math.max(0,Number(room.riserHeightIn)||0);
      const landing=Math.max(0,Number(room.landingLength)||0)*Math.max(0,Number(room.landingWidth)||0);
      return Math.round((steps*width*(tread+rise)/12+landing)*100)/100;
    }
    return roomArea(room?.length,room?.width,room?.shape,room?.cutoutLength,room?.cutoutWidth);
  };
  const projectFloorArea = p => Math.round((p?.rooms||[]).filter(room=>surfaceTypeOf(room)==='floor').reduce((sum,room)=>sum+measuredRoomArea(room),0)*100)/100;
  const totalMeasuredArea = p => Math.round((p?.rooms||[]).reduce((sum,room)=>sum+measuredRoomArea(room),0)*100)/100;
  const projectWorkSummary = p => {
    const types=[...new Set((p?.rooms||[]).map(surfaceTypeOf))];
    const primary=types.includes('floor')||!types.length?(p?.floorType||'Flooring'):p?.floorType;
    return [primary,...types.filter(x=>x!=='floor').map(surfaceLabel)].filter(Boolean).join(' · ')||'TBD';
  };
  const linkForMap = (q, town='Linden, MI') => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${q} near ${town}`)}`;
  const storeLinks = (query,town='Linden, MI') => [
    {label:'Home Depot online',url:`https://www.homedepot.com/s/${encodeURIComponent(query)}`}
  ];
  const getContactProject = c => db.projects.filter(p=>p.clientId===c.id||p.partnerId===c.id).length;
  function leadRecords(){
    const projects=db.projects.filter(p=>p.status==='Lead');
    const linkedContactIds=new Set(projects.map(p=>p.clientId||p.leadContactId||p.contactId).filter(Boolean));
    const contacts=db.contacts.filter(c=>c.role==='Lead'&&!linkedContactIds.has(c.id)).map(c=>({id:c.id,record:'contact',title:c.name||'Lead',source:c.source||'New lead',town:c.town||'',date:c.followup||'',action:c.nextAction||'Follow up with this lead',referralPartnerId:c.referralPartnerId||'',qualified:c.qualified||'',referralDate:c.referralDate||''}));
    return [...contacts,...projects.map(p=>({id:p.id,record:'project',title:p.title||'Project lead',source:p.source||'Project lead',town:p.town||'',date:p.nextActionDate||'',action:p.nextAction||'Review this project lead',referralPartnerId:p.referralPartnerId||p.partnerId||'',qualified:p.qualified||'',referralDate:p.referralDate||''}))];
  }
  function partnerReferralMetrics(partner){const week=weekStartISO(),leads=leadRecords().filter(item=>item.referralPartnerId===partner.id),qualified=leads.filter(item=>item.qualified==='Yes'),qualifiedThisWeek=qualified.filter(item=>item.referralDate&&item.referralDate>=week&&item.referralDate<=todayISO()).length,jobs=db.projects.filter(p=>p.partnerId===partner.id&&['Approved','Materials ordered','Installation','Complete'].includes(p.status)),laborCollected=jobs.reduce((sum,p)=>sum+(Number(p.laborCollected)||0),0),sharePercent=Number(partner.laborSharePercent)||0,sharePaid=jobs.reduce((sum,p)=>sum+(Number(p.laborSharePaid)||0),0),shareDue=Math.max(0,laborCollected*sharePercent/100-sharePaid);return {leads,qualified,qualifiedThisWeek,jobs,laborCollected,sharePercent,sharePaid,shareDue};}

  function businessContext(){return {db,save,renderAll,toast,uid,todayISO,dateText,money,switchView};}
  function renderAll(){
    $('#navProjectCount').textContent=db.projects.length;
    $('#todayLabel').textContent=new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
    renderOverview(); renderProjects(); renderContacts(); renderPartners(); renderSchedule(); renderEstimateSelects(); renderLayouts(); renderMail(); renderPricing();
    if(activePhotoProjectId)renderPhotoDialog();
    if(window.SotsBusinessSystems)window.SotsBusinessSystems.render(db,businessContext());
  }
  function renderCollectionsSnapshot(){
    const host=$('#collectionsSnapshot');if(!host)return;
    const num=value=>value!==''&&value!=null&&Number.isFinite(Number(value))?Number(value):null,show=value=>value===null?'—':money(value);
    const jobs=db.projects.filter(p=>[p.contractAmount,p.depositAmount,p.amountPaid,p.balanceDueDate].some(v=>v!==undefined&&v!==null&&v!=='')).map(p=>{const contract=num(p.contractAmount),deposit=num(p.depositAmount),received=num(p.amountPaid),balance=contract!==null&&received!==null?Math.max(0,contract-received):null,materials=num(p.actualMaterialCost),labor=num(p.actualLaborCost),margin=contract!==null&&materials!==null&&labor!==null?contract-materials-labor:null;return {p,contract,deposit,received,balance,margin};});
    const deposits=jobs.reduce((sum,x)=>sum+(x.deposit??0),0),received=jobs.reduce((sum,x)=>sum+(x.received??0),0),remaining=jobs.reduce((sum,x)=>sum+(x.balance??0),0),unknownBalances=jobs.filter(x=>x.balance===null).length,due=jobs.filter(x=>x.balance!==null&&x.balance>0&&x.p.balanceDueDate);
    const rows=jobs.slice().sort((a,b)=>(a.p.balanceDueDate||'9999').localeCompare(b.p.balanceDueDate||'9999')).map(x=>`<div class="collection-row"><div class="collection-job"><button type="button" class="inline-project-link" data-edit-project="${esc(x.p.id)}">${esc(x.p.title||'Project')}</button><small>${esc(projectClientName(x.p)||'Client not set')} · ${esc(x.p.status||'Stage not set')}</small></div><span><small>Deposit</small><b>${show(x.deposit)}</b></span><span><small>Received</small><b>${show(x.received)}</b></span><span><small>Balance</small><b>${show(x.balance)}</b></span><span><small>Due</small><b>${x.balance===0?'Paid':x.p.balanceDueDate?dateText(x.p.balanceDueDate):'Date not set'}</b></span><span><small>Actual margin</small><b>${x.margin===null?'Pending':money(x.margin)}</b></span></div>`).join('');
    host.innerHTML=`<div class="collections-totals"><div><small>Deposits recorded</small><b>${money(deposits)}</b></div><div><small>Received · includes deposits</small><b>${money(received)}</b></div><div><small>Known remaining balances</small><b>${money(remaining)}</b></div><div><small>Open balances with due dates</small><b>${due.length}</b></div></div>${rows?`<div class="collections-list">${rows}</div>`:'<div class="empty-inline">Add agreed job prices, deposits, payments, and due dates in each project to see collections here.</div>'}<p class="fine-print">Totals include recorded amounts only${unknownBalances?` · ${unknownBalances} job${unknownBalances===1?' has':'s have'} an unknown balance`:''}. Total received includes the deposit. Actual margin appears when both material and labor costs are recorded.</p>`;
  }
  function renderMikePartnerSpotlight(){
    const host=$('#mikePartnerSpotlight');if(!host)return;
    const lead=db.projects.find(p=>p.id==='project-grand-blanc-carpet-tile-lead-v1'||p.migrationKey==='mike-rutherford-apex-grand-blanc-lead-v1');
    const partner=db.contacts.find(c=>c.id===(lead?.referralPartnerId||lead?.partnerId))||db.contacts.find(c=>c.id==='contact-mike-rutherford-apex-v1');
    if(!partner||!lead){host.innerHTML='<div class="empty-inline">Mike Rutherford’s partner referral is not available in this workspace.</div>';return;}
    const preliminary=lead.preliminaryLaborSubtotal,amount=preliminary?.amount==null?'Not recorded':money(preliminary.amount);
    const breakdown=(preliminary?.lines||[]).map(line=>`${line.description} · ${money(line.amount)}`).join(' + ');
    const exclusions=(preliminary?.exclusions||['Carpet-seam labor','Materials','Taxes','Minimums','Other extras']).map(esc).join(', ');
    host.innerHTML=`<div class="mike-spotlight-top"><span class="mike-spotlight-mark">PARTNER REFERRAL</span><div class="mike-spotlight-person"><p class="eyebrow">APEX RESTORATION</p><h2>${esc(partner.name||'Mike Rutherford')}</h2><p>Referral partner · ${esc(partner.company||'Apex Restoration')}</p><button type="button" class="mini-btn" data-edit-contact="${esc(partner.id)}">Open partner profile</button></div></div><div class="mike-spotlight-lead"><div><p class="eyebrow">LINKED GRAND BLANC LEAD · ${esc(lead.status||'Lead')}</p><h3>${esc(lead.title||'Grand Blanc carpet + tile lead')}</h3><p><b>Reported scope:</b> ${esc(lead.scope||'Scope not recorded.')}</p><p><b>Customer, contact, address, payer:</b> ${lead.clientName||lead.clientId||lead.address||lead.materialPayer?'Review project record':'Not recorded'}</p><div class="mike-preliminary"><b>Preliminary labor-only subtotal · ${amount}</b><small>${breakdown?`${esc(breakdown)}. `:''}Not a final quote. Excludes ${exclusions}.</small></div></div><button type="button" class="btn btn-contractor" data-edit-project="${esc(lead.id)}">Open linked project</button></div>`;
  }
  function renderOverview(){
    const active=db.projects.filter(p=>!['Lead','Complete','Declined'].includes(p.status)).length,leads=leadRecords().length,weekEnd=offsetDate(7),visits=db.events.filter(e=>e.date>=todayISO()&&e.date<=weekEnd).length;
    const metricData=[['ACTIVE PROJECTS',active,'Jobs not yet complete','▦'],['OPEN LEADS',leads,'People to follow up with','◎'],['VISITS THIS WEEK',visits,'Measures, installs & follow-ups','▣'],['MATERIALS AT COST','0%','No markup added in estimates','$']];$('#overviewMetrics').innerHTML=metricData.map(([a,b,c,i])=>`<div class="metric"><div class="metric-top"><span>${a}</span><span class="metric-ico">${i}</span></div><div class="metric-value">${b}</div><div class="metric-foot">${c}</div></div>`).join('');
    renderCollectionsSnapshot();
    renderMikePartnerSpotlight();
    const todays=db.events.filter(e=>e.date===todayISO()).sort((a,b)=>(a.time||'').localeCompare(b.time||''));$('#todaySchedule').innerHTML=todays.length?todays.map(e=>`<div class="agenda-item"><span class="agenda-time">${esc(e.time||'Anytime')}</span><span><b>${esc(e.title)}</b><small>${esc(e.location||'Location not set')}</small>${linkedEventProjectMarkup(e)}</span><i class="agenda-mark ${e.kind==='install'?'install':e.kind==='follow'?'follow':e.kind==='repair'?'repair':''}"></i></div>`).join(''):`<div class="empty-inline">No events on the calendar today. <button class="text-btn" data-action="new-event">Add one →</button></div>`;
    const openLeads=leadRecords().slice(0,4);$('#leadPulse').innerHTML=openLeads.length?openLeads.map(item=>`<div class="lead-row"><span class="avatar">${esc(fmtName(item.title))}</span><div><b>${esc(item.title)}</b><small>${esc(item.source)} · ${esc(item.town||'Town not set')}</small></div><span class="lead-stage">${item.date?`Next action ${dateText(item.date)}`:'No date set'}</span></div>`).join(''):`<div class="empty-inline">No open leads yet. Add a contact or a project at the Lead stage.</div>`;
    const items=[...leadRecords().map(item=>({kind:'Lead',title:item.title,action:item.action,date:item.date,id:item.id,record:item.record})),...db.projects.filter(p=>!['Lead','Complete','Declined'].includes(p.status)).map(p=>({kind:'Job',title:p.title||'Project',action:p.nextAction||'Review this job’s next step',date:p.nextActionDate||'',id:p.id,record:'project'})),...db.projects.flatMap(p=>(p.followups||[]).filter(f=>f.status==='pending').map(f=>({kind:f.kind==='review'?'Review reminder':'Referral reminder',title:p.title||'Project',action:f.kind==='review'?'Consider a review request after the walkthrough. Send it manually.':'Consider a referral request after the walkthrough. Send it manually.',date:f.dueDate||'',id:f.id,projectId:p.id,record:'followup'})))].filter(x=>!x.date||x.date<=offsetDate(14)).sort((a,b)=>!a.date?(b.date?1:0):!b.date?-1:a.date.localeCompare(b.date));
    const overdue=items.filter(x=>x.date&&x.date<todayISO()).length,needsDate=items.filter(x=>!x.date).length;$('#actionQueueCount').textContent=`${overdue} overdue · ${needsDate} need a date`;
    $('#actionQueue').innerHTML=items.length?items.map(x=>`<div class="action-queue-row ${x.date&&x.date<todayISO()?'overdue':''}"><div><span class="action-kind">${esc(x.kind)}</span><b>${esc(x.title)}</b><small>${esc(x.action)}</small></div><span class="action-due">${!x.date?'Set next-action date':x.date<todayISO()?`Overdue · ${dateText(x.date)}`:x.date===todayISO()?'Due today':`Due ${dateText(x.date)}`}</span>${x.record==='followup'?`<span class="action-queue-buttons"><button type="button" class="mini-btn" data-edit-project="${esc(x.projectId)}">Open</button><button type="button" class="mini-btn" data-reminder-done="${esc(x.id)}" data-reminder-project="${esc(x.projectId)}">Done</button></span>`:`<button type="button" class="mini-btn" ${x.record==='contact'?`data-edit-contact="${esc(x.id)}"`:`data-edit-project="${esc(x.id)}"`}>Review</button>`}</div>`).join(''):`<div class="empty-inline">No next actions due in the next two weeks.</div>`;
    const activeProjects=db.projects.filter(p=>!['Lead','Complete','Declined'].includes(p.status)).slice(0,5);$('#overviewProjects').innerHTML=activeProjects.length?activeProjects.map(p=>`<div class="project-row"><div class="project-main"><span class="project-swatch">⌂</span><span><b>${esc(p.title)}</b><small>${esc(projectClientName(p)||'Client not set')}${projectPartnerName(p)?` · Partner: ${esc(projectPartnerName(p))}`:''} · ${esc(projectLocation(p))} · ${p.plannedDate?dateText(p.plannedDate):'Not scheduled'}</small></span></div><span class="project-meta">${esc(projectWorkSummary(p))}</span><span class="project-meta">${p.area?`${Number(p.area).toLocaleString()} sq ft floor area`:'Floor area TBD'}</span><span class="status-pill ${projectStatusClass(p.status)}"><i class="status-dot"></i>${esc(p.status)}</span><button class="row-open" data-edit-project="${esc(p.id)}" title="Edit project">›</button></div>`).join(''):`<div class="empty-inline">No active jobs yet. Lead-stage projects appear in Leads & jobs to move forward.</div>`;
  }
  function renderProjectCostSummary(p){
    const e=p.estimates?.[0],estM=e?(e.items||[]).reduce((n,x)=>n+(Number(x.qty)||0)*(Number(x.price)||0),0):null,estL=e&&e.laborMin!=null&&e.laborMax!=null?(Number(e.laborMin)+Number(e.laborMax)+Number(e.removeMin||0)+Number(e.removeMax||0))/2:null,num=x=>x!==''&&x!=null&&Number.isFinite(Number(x))?Number(x):null,actM=num(p.actualMaterialCost),actL=num(p.actualLaborCost),contract=num(p.contractAmount),paid=num(p.amountPaid),margin=contract!==null&&actM!==null&&actL!==null?contract-actM-actL:null,pct=margin!==null&&contract>0?margin/contract*100:null,balance=contract!==null&&paid!==null?Math.max(0,contract-paid):null,show=x=>x===null?'—':money(x);
    const preliminary=p.preliminaryLaborSubtotal,preliminaryMarkup=preliminary?`<div class="preliminary-labor-note"><b>${esc(preliminary.label||'Preliminary labor-only subtotal · not a final quote')} · ${money(preliminary.amount)}</b><p>${(preliminary.lines||[]).map(line=>`${esc(line.description)} · ${money(line.amount)}`).join(' + ')}. Excludes ${(preliminary.exclusions||[]).map(esc).join(', ')}. Not an agreed price.</p></div>`:'';
    return `<section class="job-cost-summary"><div class="job-cost-head"><b>Job cost & payment</b><span>${esc(p.paymentStatus||'Not recorded')}</span></div><div class="job-cost-row"><span>Materials</span><b>Est ${show(estM)} · Actual ${show(actM)}</b></div><div class="job-cost-row"><span>Labor</span><b>Est ${show(estL)} · Actual ${show(actL)}</b></div><div class="job-cost-foot"><span>Agreed ${show(contract)} · Deposit ${show(num(p.depositAmount))} · Paid ${show(paid)} · Balance ${show(balance)}</span><b>${margin===null?'Actual margin pending':`Margin ${money(margin)}${pct===null?'':` · ${pct.toFixed(1)}%`}`}</b></div>${preliminaryMarkup}</section>`;
  }
  function renderProjects(){const query=($('#projectSearch')?.value||'').trim().toLowerCase(),filter=$('#projectFilter')?.value||'all',arr=db.projects.filter(p=>(filter==='all'||p.status===filter)&&`${p.title} ${p.clientName} ${p.town} ${projectWorkSummary(p)}`.toLowerCase().includes(query));$('#projectsList').innerHTML=arr.length?arr.map(p=>`<article class="project-tile"><div class="project-tile-top"><span class="tag tag-blue"><i class="status-dot"></i>${esc(p.status)}</span><button class="row-open" data-edit-project="${esc(p.id)}" aria-label="Edit ${esc(p.title)}">•••</button></div><h3>${esc(p.title)}</h3><div class="client-line">Client: ${esc(projectClientName(p)||'Client not set')}${projectPartnerName(p)?` · Partner: ${esc(projectPartnerName(p))}`:''} · ${esc(projectLocation(p))}</div>${p.nextActionDate?`<p class="project-next-action"><b>Next action · ${dateText(p.nextActionDate)}</b>${p.nextAction?` · ${esc(p.nextAction)}`:''}</p>`:''}<div class="project-stats"><span>Work<b>${esc(projectWorkSummary(p))}</b></span><span>Floor area<b>${p.area?`${Number(p.area).toLocaleString()} sq ft`:'TBD'}</b></span><span>Install / target<b>${dateText(p.plannedDate)}</b></span></div>${renderProjectCostSummary(p)}<div class="tile-foot"><span class="client-line">Materials: ${esc(p.materialPayer||'Not set')}</span><span class="tile-actions"><button class="mini-btn" data-est-project="${esc(p.id)}">Estimate</button><button class="mini-btn" data-layout-project="${esc(p.id)}">Layout</button><button class="mini-btn" data-edit-project="${esc(p.id)}">Edit</button></span></div></article>`).join(''):`<div class="empty-state"><b>No projects match</b>Try another search, or start a new project.</div>`;$$('.project-tile',$('#projectsList')).forEach((card,i)=>{const p=arr[i],actions=$('.tile-actions',card);if(!p||!actions)return;ensureProjectOps(p);const n=Object.values(p.photos).reduce((sum,list)=>sum+list.length,0);actions.insertAdjacentHTML('beforeend',`<button class="mini-btn" data-project-photos="${esc(p.id)}">Checklist & photos (${n})</button><button class="mini-btn" data-project-schedule="${esc(p.id)}">Schedule</button>${p.estimates?.length?`<button class="mini-btn" data-saved-estimate="${esc(p.id)}" data-estimate-id="${esc(p.estimates[0].id||'')}">Latest estimate</button><button class="mini-btn" data-crew-project="${esc(p.id)}">Crew list</button>`:''}<button class="mini-btn danger-btn" data-delete-project="${esc(p.id)}">Delete project</button>`);if(p.estimates?.length)card.insertAdjacentHTML('beforeend',`<div class="saved-estimate-list" aria-label="Saved estimates">${p.estimates.map((e,j)=>`<div class="saved-estimate-row"><span><b>${esc(e.label||`Estimate ${j+1}`)} <span class="estimate-status-badge ${String(e.approvalStatus||'Pending').toLowerCase()}">${esc(e.approvalStatus||'Pending')}</span></b><small>${e.date?dateText(e.date):'Date not set'}</small></span><span class="estimate-row-actions"><button class="mini-btn" data-saved-estimate="${esc(p.id)}" data-estimate-id="${esc(e.id||'')}">Open</button><button class="mini-btn danger-btn" data-delete-estimate="${esc(p.id)}" data-estimate-id="${esc(e.id||'')}" data-estimate-index="${j}" aria-label="Delete ${esc(e.label||`estimate ${j+1}`)}">Delete</button></span></div>`).join('')}</div>`);});
  }
  function clearProjectMediaObjectUrls(){for(const url of projectMediaObjectUrls)URL.revokeObjectURL(url);projectMediaObjectUrls.clear();}
  function openProjectMediaDb(){
    if(!('indexedDB' in window))return Promise.reject(new Error('This browser does not support local photo and video storage.'));
    if(!projectMediaDbPromise)projectMediaDbPromise=new Promise((resolve,reject)=>{const request=indexedDB.open(PROJECT_MEDIA_DB,1);request.onupgradeneeded=()=>{const database=request.result;if(!database.objectStoreNames.contains(PROJECT_MEDIA_STORE))database.createObjectStore(PROJECT_MEDIA_STORE,{keyPath:'id'});};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('Could not open phone-local media storage.'));request.onblocked=()=>reject(new Error('Media storage is busy in another app tab. Close the other tab and try again.'));});
    return projectMediaDbPromise;
  }
  async function putProjectMedia(id,blob){const database=await openProjectMediaDb();return new Promise((resolve,reject)=>{const tx=database.transaction(PROJECT_MEDIA_STORE,'readwrite');tx.objectStore(PROJECT_MEDIA_STORE).put({id,blob});tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('Could not save this media file on the phone.'));tx.onabort=()=>reject(tx.error||new Error('Saving this media file was interrupted.'));});}
  async function getProjectMedia(id){const database=await openProjectMediaDb();return new Promise((resolve,reject)=>{const tx=database.transaction(PROJECT_MEDIA_STORE,'readonly'),request=tx.objectStore(PROJECT_MEDIA_STORE).get(id);request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error||new Error('Could not read this media file from the phone.'));});}
  async function deleteProjectMedia(id){if(!id)return;const database=await openProjectMediaDb();return new Promise((resolve,reject)=>{const tx=database.transaction(PROJECT_MEDIA_STORE,'readwrite');tx.objectStore(PROJECT_MEDIA_STORE).delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('Could not remove this media file.'));tx.onabort=()=>reject(tx.error||new Error('Removing this media file was interrupted.'));});}
  async function hydrateProjectMedia(root){const nodes=$$('[data-media-id]',root);await Promise.all(nodes.map(async node=>{try{const record=await getProjectMedia(node.dataset.mediaId);if(!node.isConnected)return;if(!record?.blob)throw new Error('Media is missing');const url=URL.createObjectURL(record.blob);projectMediaObjectUrls.add(url);node.src=url;if(node.tagName==='VIDEO')node.load();}catch{if(node.isConnected){const missing=document.createElement('div');missing.className='media-missing';missing.textContent='Media file is unavailable in this phone storage.';node.replaceWith(missing);}}}));}
  function projectMediaElement(media,label,extraClass=''){
    const isVideo=String(media.type||'').startsWith('video/')||media.kind==='video';
    const source=media.dataUrl?`src="${esc(media.dataUrl)}"`:media.mediaStored?`data-media-id="${esc(media.id)}"`:'';
    if(!source)return '<div class="media-missing">Media file is unavailable.</div>';
    const className=`project-media ${extraClass}`.trim();
    const preview=isVideo?`<video class="${className}" ${source} playsinline preload="metadata"></video>`:`<img class="${className}" ${source} alt="">`;
    return `<button type="button" class="media-preview" data-enlarge-media aria-label="View ${esc(label)} ${isVideo?'video':'photo'} larger">${preview}<span>${isVideo?'▶ View video':'⤢ View photo'}</span></button>`;
  }
  function openMediaViewer(button){
    const preview=$('img,video',button),src=preview?.getAttribute('src');if(!src){toast('Media is still loading or unavailable.');return;}
    const viewer=$('#mediaViewer'),host=$('#mediaViewerContent'),item=document.createElement(preview.tagName.toLowerCase());
    item.src=src;if(preview.tagName==='VIDEO'){item.controls=true;item.playsInline=true;item.preload='metadata';item.setAttribute('aria-label','Project video');}else item.alt=button.getAttribute('aria-label')||'Project photo';
    host.replaceChildren(item);viewer.showModal();
  }
  function renderPhotoDialog(){
    const p=project(activePhotoProjectId);if(!p){if($('#photosDialog').open)$('#photosDialog').close();activePhotoProjectId='';return;}
    clearProjectMediaObjectUrls();ensureProjectOps(p);
    $('#photoDialogTitle').textContent=p.title;
    const checklist=installStages.map(stage=>{const x=p.installChecklist[stage.key];return `<article class="checklist-card"><label class="checklist-done"><input type="checkbox" data-checklist-field="done" data-step-key="${stage.key}" ${x.done?'checked':''}><span>${esc(stage.label)}</span></label><label>Target date<input type="date" data-checklist-field="date" data-step-key="${stage.key}" value="${esc(x.date)}"></label><label>Notes<textarea data-checklist-field="notes" data-step-key="${stage.key}" rows="2" placeholder="Add a short note…">${esc(x.notes)}</textarea></label></article>`;}).join('');
    const albumKeys=['before','during','issue-report','after'];
    const albums=albumKeys.map(key=>{const stage=projectPhotoStages.find(x=>x.key===key),items=p.photos[key]||[];const kicker=({before:'STARTING CONDITION',during:'WORK IN PROGRESS','issue-report':'ISSUES TO REPORT',after:'FINISHED WORK'})[key]||'PROJECT STAGE';const emptyText=({before:'No starting-condition media yet.',during:'No during-work media yet.','issue-report':'No issue / error evidence yet.',after:'No finished-work media yet.'})[key]||'No media yet.';const cards=items.map(media=>`<figure class="photo-card">${projectMediaElement(media,`${stage.label} · ${p.title}`)}<figcaption><span title="${esc(media.name||'Project media')}">${esc(media.name||'Project media')}</span><span class="photo-card-actions"><button class="mini-btn" type="button" data-edit-photo="${esc(media.id)}" data-photo-stage="${key}">Edit</button><button class="remove-line" type="button" data-remove-photo="${esc(media.id)}" data-photo-stage="${key}" aria-label="Remove ${esc(media.name||'media')}">×</button></span></figcaption></figure>`).join('');return `<section class="photo-stage"><div class="photo-stage-head"><div><p class="eyebrow">${kicker}</p><b>${esc(stage.label)} · ${items.length}</b></div><button class="mini-btn" type="button" data-add-photo-stage="${key}">＋ Add photos / videos</button></div><div class="photo-grid">${cards||`<div class="photo-empty">${emptyText} Add multiple photos or videos at once.</div>`}</div></section>`;}).join('');
    const notes=p.workLog.filter(x=>x.kind==='note').map(x=>({kind:'note',stage:x.stage,text:x.text||'',at:x.createdAt||'',id:x.id}));
    const media=projectPhotoStages.flatMap(stage=>(p.photos[stage.key]||[]).map(item=>({kind:'media',stage:stage.key,media:item,at:item.addedAt||'',id:item.id})));
    const timeline=[...notes,...media].sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0));
    const timelineHTML=timeline.length?timeline.map(item=>{const warranty=item.kind==='media'&&item.media.warrantyId?p.warranties.find(x=>x.id===item.media.warrantyId):null,label=warranty?`Warranty / callback · ${warranty.productDetails}`:projectPhotoStages.find(x=>x.key===item.stage)?.label||'Project note',date=item.at?dateText(String(item.at).slice(0,10)):'Date not recorded';return item.kind==='media'?`<article class="timeline-entry"><span class="timeline-marker photo-marker">${String(item.media.type||'').startsWith('video/')?'▶':'▧'}</span><div class="timeline-content"><div class="timeline-entry-head"><b>${esc(label)} · ${String(item.media.type||'').startsWith('video/')?'video':'photo'}</b><small>${esc(date)}</small></div>${projectMediaElement(item.media,`${label} for ${p.title}`,'timeline-image')}<div class="timeline-entry-foot"><span title="${esc(item.media.name||'Project media')}">${esc(item.media.name||'Project media')}</span><span class="photo-card-actions"><button class="mini-btn" type="button" data-edit-photo="${esc(item.id)}" data-photo-stage="${esc(item.stage)}">Edit</button><button class="remove-line" data-remove-photo="${esc(item.id)}" data-photo-stage="${esc(item.stage)}" aria-label="Remove media">×</button></span></div></div></article>`:`<article class="timeline-entry"><span class="timeline-marker">✎</span><div class="timeline-content"><div class="timeline-entry-head"><b>${esc(label)} · note</b><small>${esc(date)}</small></div><p>${esc(item.text)}</p></div></article>`;}).join(''):`<div class="photo-empty">No checklist updates, notes, photos, or videos in this timeline yet.</div>`;
    const num=x=>x!==''&&x!=null&&Number.isFinite(Number(x))?Number(x):null,contract=num(p.contractAmount),paid=num(p.amountPaid),balance=contract!==null&&paid!==null?Math.max(0,contract-paid):null;
    $('#projectPhotoGallery').innerHTML=`<section class="install-checklist"><div class="timeline-section-head"><div><p class="eyebrow">INSTALL CHECKLIST</p><h3>Track the work as it moves</h3></div><span>Check each step, add a date, or leave a note.</span></div><div class="checklist-grid">${checklist}</div></section><section class="before-after-gallery"><div class="timeline-section-head"><div><p class="eyebrow">PROJECT PHOTO & VIDEO ALBUMS</p><h3>Project photos & issue evidence</h3></div><span>For errors, add a timeline note, choose Issue / error report, and attach photos.</span></div><div class="photo-albums-grid">${albums}</div></section><section class="timeline-add"><div><p class="eyebrow">PROJECT LOG</p><b>Add to the timeline</b></div><label>Stage<select id="photoStageSelect">${projectPhotoStages.map(x=>`<option value="${x.key}">${esc(x.label)}</option>`).join('')}</select></label><label class="timeline-note-field">Work / issue note<textarea id="projectTimelineNote" rows="2" placeholder="For an issue, describe what needs reporting; then attach evidence in the Issue / error report stage. Reports are not sent automatically."></textarea></label><div class="timeline-add-actions"><button class="mini-btn" id="addTimelineNote" type="button">Add note</button><button class="mini-btn" id="addProjectPhoto" type="button">＋ Add photos / videos</button></div><input id="projectPhotoInput" type="file" accept="image/*,video/*" multiple hidden></section><section class="project-timeline"><div class="timeline-section-head"><div><p class="eyebrow">ONE JOB HISTORY</p><h3>All job photos, videos & notes</h3></div><span>${timeline.length} item${timeline.length===1?'':'s'}</span></div><div class="timeline-list">${timelineHTML}</div></section><section class="closeout-packet"><div><p class="eyebrow">CUSTOMER CLOSEOUT</p><h3>Walkthrough, final photos & balance</h3></div><div class="closeout-balance"><span>Payment · ${esc(p.paymentStatus||'Not recorded')}</span><b>Balance due · ${balance===null?'Not recorded':money(balance)}</b></div><p><b>Care instructions</b><br>${esc(p.careInstructions||'Not recorded. Add product-specific care instructions in Edit project before sharing.')}</p><p><b>Closeout notes</b><br>${esc(p.closeoutNotes||'No closeout note recorded.')}</p><button class="btn btn-outline" id="printCloseoutPacket" type="button">Print closeout packet</button></section>${renderChangeOrders(p)}${renderWarrantyRecords(p)}${renderPostWalkthroughReminders(p)}`;
    const gallery=$('#projectPhotoGallery'),groups={albums:[],progress:[],closeout:[]};
    $$(':scope > section',gallery).forEach(section=>{const key=section.classList.contains('before-after-gallery')?'albums':section.classList.contains('install-checklist')||section.classList.contains('timeline-add')||section.classList.contains('project-timeline')?'progress':'closeout';groups[key].push(section);});
    const tabLabels={albums:'Photos & issues',progress:'Progress & timeline',closeout:'Closeout'};
    const tabs=document.createElement('div');tabs.className='photo-dialog-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Project photo and work sections');
    for(const key of Object.keys(groups)){
      const panel=document.createElement('section');panel.className='photo-dialog-panel';panel.dataset.photoPanel=key;panel.id=`photo-panel-${key}`;panel.setAttribute('role','tabpanel');
      for(const section of groups[key])panel.append(section);
      const button=document.createElement('button');button.type='button';button.id=`photo-tab-${key}`;button.dataset.photoTab=key;button.setAttribute('role','tab');button.setAttribute('aria-controls',panel.id);button.textContent=tabLabels[key];tabs.append(button);panel.setAttribute('aria-labelledby',button.id);gallery.append(panel);
    }
    gallery.prepend(tabs);setPhotoDialogTab(activePhotoDialogTab);
    void hydrateProjectMedia($('#projectPhotoGallery'));
  }
  function renderChangeOrders(p){
    const orders=p.changeOrders||[];
    const rows=orders.length?orders.map(order=>`<article class="change-order-card"><div class="workflow-card-head"><div><b>${esc(order.addedWork)}</b><small>${esc(order.status)} · ${order.createdAt?dateText(order.createdAt.slice(0,10)):'Date not recorded'}</small></div><span class="change-order-price">${money(order.revisedPrice)}</span></div><p><b>Added materials</b><br>${esc(order.materials)}</p><p><b>Revised job date</b><br>${dateText(order.revisedTiming)}</p>${order.status==='Approved'?`<p class="workflow-confirmed">Customer approval recorded${order.approvedAt?` · ${dateText(order.approvedAt.slice(0,10))}`:''}. Project price and target date updated.${order.approvalEvidence?` Approval: ${esc(order.approvalEvidence)}`:''}</p>`:order.status==='Pending'?`<p class="workflow-pending">Extra work is not approved or included in the project totals yet.</p><div class="workflow-actions"><button type="button" class="mini-btn" data-approve-change-order="${esc(order.id)}">Record customer approval</button><button type="button" class="mini-btn danger-btn" data-decline-change-order="${esc(order.id)}">Mark declined</button></div>`:`<p class="workflow-pending">Declined · project totals were not changed.</p>`}</article>`).join(''):'<div class="photo-empty">No change orders recorded for this project.</div>';
    return `<section class="project-workflow-section"><div class="timeline-section-head"><div><p class="eyebrow">CHANGE ORDERS</p><h3>Added work, materials & approval</h3></div><span>${orders.length} record${orders.length===1?'':'s'}</span></div><p class="workflow-note">A change order stays pending until you confirm the customer approved it. Only then are the revised job price and date applied.</p><div class="workflow-record-list">${rows}</div><div class="workflow-form"><label>Added work<textarea id="changeOrderWork" rows="2" placeholder="Describe the additional work" required></textarea></label><label>Added materials / products<textarea id="changeOrderMaterials" rows="2" placeholder="List added materials and product details" required></textarea></label><div class="form-row"><label>Revised total job price ($)<input id="changeOrderPrice" type="number" min="0" step="0.01" placeholder="0.00" required></label><label>Revised job date<input id="changeOrderDate" type="date" required></label></div><button type="button" class="mini-btn" id="addChangeOrder">Add pending change order</button></div></section>`;
  }
  function renderWarrantyRecords(p){
    const records=p.warranties||[];
    const rows=records.length?records.map(item=>`<article class="warranty-card"><div class="workflow-card-head"><div><b>${esc(item.productDetails)}</b><small>Installed ${dateText(item.installDate)} · ${esc(item.followupStatus||'Open')}</small></div></div><p><b>Issue</b><br>${esc(item.issue)}</p><p><b>Care information</b><br>${esc(item.careInfo)}</p>${item.notes?`<p><b>Follow-up notes</b><br>${esc(item.notes)}</p>`:''}<div class="warranty-controls"><label>Follow-up status<select data-warranty-field="followupStatus" data-warranty-id="${esc(item.id)}"><option ${item.followupStatus==='Open'?'selected':''}>Open</option><option ${item.followupStatus==='Scheduled'?'selected':''}>Scheduled</option><option ${item.followupStatus==='Waiting on product'?'selected':''}>Waiting on product</option><option ${item.followupStatus==='Resolved'?'selected':''}>Resolved</option></select></label><label>Follow-up date<input type="date" data-warranty-field="followupDate" data-warranty-id="${esc(item.id)}" value="${esc(item.followupDate||'')}"></label><button type="button" class="mini-btn" data-warranty-photo="${esc(item.id)}">Add issue photo</button></div></article>`).join(''):'<div class="photo-empty">No warranty or callback issues recorded for this finished job.</div>';
    return `<section class="project-workflow-section"><div class="timeline-section-head"><div><p class="eyebrow">WARRANTY & CALLBACKS</p><h3>Product details and follow-up</h3></div><span>${records.length} record${records.length===1?'':'s'}</span></div><p class="workflow-note">Keep one record per issue. Issue photos join the job timeline and stay on this phone.</p><div class="workflow-record-list">${rows}</div><div class="workflow-form"><div class="form-row"><label>Product details / model / lot<input id="warrantyProduct" maxlength="180" placeholder="Product, manufacturer, model, color or lot" required></label><label>Install date<input id="warrantyInstallDate" type="date" required></label></div><label>Care information<textarea id="warrantyCare" rows="2" placeholder="Product-specific care guidance" required></textarea></label><label>Issue / callback description<textarea id="warrantyIssue" rows="2" placeholder="Describe the reported issue" required></textarea></label><label>Follow-up notes (optional)<textarea id="warrantyNotes" rows="2" placeholder="Inspection notes or next steps"></textarea></label><button type="button" class="mini-btn" id="addWarrantyRecord">Add callback record</button></div></section>`;
  }
  function renderPostWalkthroughReminders(p){
    const reminders=p.followups||[];const names={review:'Review request',referral:'Referral request'};
    const rows=reminders.length?reminders.map(item=>`<div class="reminder-record ${item.status==='done'?'reminder-done':''}"><span><b>${esc(names[item.kind]||'Follow-up reminder')}</b><small>${item.status==='done'?'Completed':item.dueDate?`Due ${dateText(item.dueDate)}`:'Date not set'} · manual follow-up only</small></span><input aria-label="${esc(names[item.kind]||'Follow-up')} due date" type="date" data-followup-date="${esc(item.id)}" value="${esc(item.dueDate||'')}" ${item.status==='done'?'disabled':''}><button type="button" class="mini-btn" data-followup-toggle="${esc(item.id)}" ${item.status==='done'?'disabled':''}>${item.status==='done'?'Done':'Mark done'}</button></div>`).join(''):p.installChecklist.walkthrough.done?'<div class="photo-empty">This walkthrough was completed before reminders were added. <button type="button" class="mini-btn" id="createWalkthroughReminders">Create reminders</button></div>':'<div class="photo-empty">Complete the walkthrough checklist to create review and referral reminders. No messages are sent automatically.</div>';
    return `<section class="project-workflow-section"><div class="timeline-section-head"><div><p class="eyebrow">AFTER THE WALKTHROUGH</p><h3>Review & referral reminders</h3></div><span>${reminders.filter(x=>x.status==='pending').length} pending</span></div><p class="workflow-note">These are manual reminders only. Open the project and send any message yourself.</p><div class="reminder-list">${rows}</div></section>`;
  }
  function openProjectPhotos(projectId){const p=project(projectId);if(!p)return;activePhotoProjectId=projectId;ensureProjectOps(p);renderPhotoDialog();$('#photosDialog').showModal();}
  function openProjectPhotoEditor(mediaId,stage){const p=project(activePhotoProjectId),record=p?.photos?.[stage]?.find(item=>item.id===mediaId);if(!p||!record){toast('That photo or video is no longer available.');return;}openDialog('photo',mediaId,{projectId:p.id,stage,record});}
  function saveChecklistField(stepKey,field,value){const p=project(activePhotoProjectId);if(!p)return;ensureProjectOps(p);const step=p.installChecklist[stepKey];if(!step)return;let text='';if(field==='done'){step.done=!!value;text=`Checklist ${value?'completed':'reopened'}.`;}else if(field==='date'){step.date=String(value||'');text=value?`Target date set to ${dateText(value)}.`:'Target date cleared.';}else if(field==='notes'){step.notes=String(value||'');text=step.notes.trim()?`Checklist note: ${step.notes.trim()}`:'';}else return;step.updatedAt=new Date().toISOString();if(text)p.workLog.unshift({id:uid(),stage:stepKey,kind:'note',text,createdAt:step.updatedAt});if(stepKey==='walkthrough'&&field==='done'&&value&&!p.followups.some(x=>x.kind==='review'||x.kind==='referral')){p.followups.push({id:uid(),kind:'review',dueDate:offsetDate(2),status:'pending',createdAt:step.updatedAt},{id:uid(),kind:'referral',dueDate:offsetDate(5),status:'pending',createdAt:step.updatedAt});}if(!save())return;renderAll();}
  function createWalkthroughReminders(){const p=project(activePhotoProjectId);if(!p)return;ensureProjectOps(p);if(!p.installChecklist.walkthrough.done||p.followups.some(x=>x.kind==='review'||x.kind==='referral'))return;const createdAt=new Date().toISOString();p.followups.push({id:uid(),kind:'review',dueDate:offsetDate(2),status:'pending',createdAt},{id:uid(),kind:'referral',dueDate:offsetDate(5),status:'pending',createdAt});if(!save())return;renderAll();toast('Manual review and referral reminders created.');}
  function addChangeOrder(){
    const p=project(activePhotoProjectId);if(!p)return;ensureProjectOps(p);
    const addedWork=$('#changeOrderWork').value.trim(),materials=$('#changeOrderMaterials').value.trim(),price=$('#changeOrderPrice').value,date=$('#changeOrderDate').value;
    if(!addedWork||!materials||price===''||!date){toast('Enter the added work, materials, revised total price, and revised job date.');return;}
    if(p.changeOrders.some(x=>x.status==='Pending')){toast('Resolve the existing pending change order before adding another.');return;}
    p.changeOrders.unshift({id:uid(),addedWork,materials,revisedPrice:Math.max(0,Number(price)||0),revisedTiming:date,basePrice:p.contractAmount??'',baseTiming:p.plannedDate||'',status:'Pending',createdAt:new Date().toISOString(),approvedAt:''});
    if(!save())return;renderAll();toast('Change order saved as pending; project totals are unchanged until customer approval.');
  }
  function updateChangeOrder(id,status){
    const p=project(activePhotoProjectId),order=p?.changeOrders?.find(x=>x.id===id);if(!p||!order||order.status!=='Pending'||!['Approved','Declined'].includes(status))return;
    if(status==='Approved'&&(String(p.contractAmount??'')!==String(order.basePrice??'')||String(p.plannedDate||'')!==String(order.baseTiming||''))){toast('Project price or date changed since this order was prepared. Mark it declined and create a current order.');return;}
    let approvalEvidence='';if(status==='Approved'){approvalEvidence=prompt('Record the customer’s name and how approval was received (for example, signed form or email).')?.trim()||'';if(!approvalEvidence){toast('Record how the customer approved before marking the change order approved.');return;}if(!confirm('Confirm that the customer approved this change order. This will update the project’s agreed price and target date.'))return;}
    if(status==='Declined'&&!confirm('Mark this change order as declined? Project totals will stay unchanged.'))return;
    order.status=status;if(status==='Approved'){order.approvedAt=new Date().toISOString();order.approvalEvidence=approvalEvidence;p.contractAmount=Number(order.revisedPrice);p.plannedDate=order.revisedTiming;}
    if(!save())return;renderAll();toast(status==='Approved'?'Customer approval recorded; project price and date updated.':'Change order marked declined.');
  }
  function addWarrantyRecord(){
    const p=project(activePhotoProjectId);if(!p)return;ensureProjectOps(p);
    const productDetails=$('#warrantyProduct').value.trim(),installDate=$('#warrantyInstallDate').value,careInfo=$('#warrantyCare').value.trim(),issue=$('#warrantyIssue').value.trim(),notes=$('#warrantyNotes').value.trim();
    if(!productDetails||!installDate||!careInfo||!issue){toast('Enter product details, install date, care information, and the issue.');return;}
    p.warranties.unshift({id:uid(),productDetails,installDate,careInfo,issue,notes,followupStatus:'Open',followupDate:'',createdAt:new Date().toISOString()});
    if(!save())return;renderAll();toast('Warranty / callback record added to this project.');
  }
  function updateWarrantyField(id,key,value){
    const p=project(activePhotoProjectId),item=p?.warranties?.find(x=>x.id===id);if(!item||!['followupStatus','followupDate'].includes(key))return;
    item[key]=key==='followupStatus'&&['Open','Scheduled','Waiting on product','Resolved'].includes(value)?value:String(value||'');item.updatedAt=new Date().toISOString();if(!save())return;renderAll();
  }
  function completeProjectReminder(projectId,reminderId){
    const p=project(projectId),item=p?.followups?.find(x=>x.id===reminderId);if(!item||item.status!=='pending')return;item.status='done';item.completedAt=new Date().toISOString();if(!save())return;renderAll();toast('Reminder marked done.');
  }
  function addProjectTimelineNote(){const p=project(activePhotoProjectId);if(!p)return;const text=$('#projectTimelineNote').value.trim();if(!text){toast('Write a note first.');return;}ensureProjectOps(p);p.workLog.unshift({id:uid(),stage:$('#photoStageSelect').value||'measure',kind:'note',text,createdAt:new Date().toISOString()});if(!save())return;renderAll();toast('Note added to the project timeline.');}
  function printCloseoutPacket(){if(!project(activePhotoProjectId))return;document.body.classList.add('print-closeout');window.print();setTimeout(()=>document.body.classList.remove('print-closeout'),500);}
  function blobToDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Could not read this media file for backup.'));reader.readAsDataURL(blob);});}
  async function compressProjectPhoto(file){
    if(!file.type.startsWith('image/'))throw new Error('Choose an image file.');
    const bitmap=await createImageBitmap(file);let longest=1600,quality=.82,blob;
    for(let attempt=0;attempt<5;attempt++){const scale=Math.min(1,longest/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=650*1024)break;longest=Math.round(longest*.84);quality=Math.max(.48,quality-.07);}
    bitmap.close?.();if(!blob||blob.size>650*1024)throw new Error('That image could not be compressed for local storage. Try a smaller photo.');return {blob,type:'image/jpeg'};
  }
  async function addProjectPhotos(stage,files){
    const projectId=activePhotoProjectId,list=Array.from(files||[]),p=project(projectId);if(!p||!list.length)return;ensureProjectOps(p);
    if(!projectPhotoStages.some(x=>x.key===stage)){toast('Choose a valid project stage.');return;}
    if(projectMediaUploadBusy){toast('Wait for the current photo/video selection to finish.');return;}
    projectMediaUploadBusy=true;let added=0,skipped=0;toast(`Saving ${list.length} photo${list.length===1?'':'s'} or video${list.length===1?'':'s'} on this phone…`);
    try{
      for(const file of list){let id='',stored=false;try{
        let prepared;if(file.type.startsWith('image/'))prepared=await compressProjectPhoto(file);else if(file.type.startsWith('video/'))prepared={blob:file,type:file.type};else{skipped++;continue;}
        id=uid();await putProjectMedia(id,prepared.blob);stored=true;const latest=project(projectId);if(!latest){await deleteProjectMedia(id);toast('This project was removed before media could be attached.');return;}ensureProjectOps(latest);
        const warrantyId=stage==='callback'?activeWarrantyPhotoId||'':'';const item={id,name:String(file.name||`Project ${prepared.type.startsWith('video/')?'video':'photo'}`).slice(0,160),type:prepared.type,size:Number(prepared.blob.size)||0,mediaStored:true,addedAt:new Date().toISOString()};if(warrantyId)item.warrantyId=warrantyId;
        latest.photos[stage].push(item);latest.workLog.unshift({id:uid(),stage,kind:'photo',photoId:item.id,text:`Added ${prepared.type.startsWith('video/')?'video':'photo'}: ${item.name}`,createdAt:item.addedAt});
        if(!save()){await deleteProjectMedia(id);return;}added++;
      }catch(error){if(stored&&id)try{await deleteProjectMedia(id);}catch{}skipped++;}}
    }finally{projectMediaUploadBusy=false;activeWarrantyPhotoId='';renderAll();}
    if(added&&skipped)toast(`Added ${added} media file${added===1?'':'s'}; ${skipped} could not be stored. Check available phone storage and file types.`);else if(added)toast(`Added ${added} photo${added===1?'':'s'} / video${added===1?'':'s'} to ${projectPhotoStages.find(x=>x.key===stage)?.label||'the project'}.`);else toast('No files were added. Check the file type and available phone storage.');
  }
  function removeProjectPhoto(stage,id){const p=project(activePhotoProjectId),items=p?.photos?.[stage];if(!items)return;const index=items.findIndex(item=>item.id===id);if(index<0)return;const [removed]=items.splice(index,1);p.workLog=(p.workLog||[]).filter(entry=>entry.photoId!==id);if(!save()){items.splice(index,0,removed);return;}if(removed.mediaStored)deleteProjectMedia(id).catch(()=>{});renderAll();toast('Photo or video removed.');}
  async function copyShoppingList(){
    if(!lastEstimate)return;const floorLabel=floorTypeOptions().find(x=>x.value===lastEstimate.type)?.label||lastEstimate.type;const lines=[`SWORDS OF THE SPIRIT FLOORING · HOME DEPOT MATERIAL LIST`,`Project: ${projectName(lastEstimate.projectId)}`,`Room / area: ${lastEstimate.room}`,`Work surface: ${surfaceLabel(lastEstimate.workSurface||'floor')}`,`Flooring / finish: ${floorLabel}`,`Measured area: ${Number(lastEstimate.area)||0} sq ft`,`Waste allowance: ${Math.round((Number(lastEstimate.waste)||0)*100)}%`,'','Materials to review in Home Depot Material List Builder:',...lastEstimate.items.map(it=>{const qty=Number(it.qty)||0;const quantity=qty>0?`${qty} ${it.unit}`:`Quantity TBD (${it.unit})`;const details=it.product&&it.product!==it.name?` — ${it.product}`:'';const identity=it.hdSku?` · Home Depot item #${it.hdSku}`:'';const url=it.hdUrl?` · ${it.hdUrl}`:'';const note=it.note?` (Note: ${it.note})`:'';return `- ${quantity}: ${it.name}${details}${identity}${url}${note}`;}),'','Please confirm product matches, local availability, current prices, and final quantities before ordering.'];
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
  function renderPartnerReferralScorecard(c){const m=partnerReferralMetrics(c);return `<section class="referral-scorecard"><div class="referral-scorecard-head"><b>Referral scorecard</b><span>Target · 1 qualified lead / week</span></div><div class="referral-scorecard-grid"><span>Qualified this week<strong>${m.qualifiedThisWeek} / 1</strong></span><span>All referred leads<strong>${m.leads.length}</strong></span><span>Jobs won<strong>${m.jobs.length}</strong></span><span>Collected labor<strong>${money(m.laborCollected)}</strong></span></div><div class="referral-share-row"><span>Labor share ${m.sharePercent?`${m.sharePercent}%`:'not set'} · paid ${money(m.sharePaid)}</span><b>Share due · ${m.sharePercent?money(m.shareDue):'Set partner rate'}</b></div></section>`;}
  function personCard(c,partner=false){const count=getContactProject(c),linkedProjects=partner?db.projects.filter(p=>p.partnerId===c.id):[],bits=[];if(c.company)bits.push(`Company · ${esc(c.company)}`);if(c.email)bits.push(`✉ ${esc(c.email)}`);if(c.phone)bits.push(`☎ ${esc(c.phone)}`);if(c.town)bits.push(`⌖ ${esc(c.town)}`);if(c.nextAction)bits.push(`Next step · ${esc(c.nextAction)}`);if(c.referralPartnerId){const ref=contact(c.referralPartnerId);if(ref)bits.push(`Referred by · ${esc(ref.company||ref.name)}`);}if(c.qualified==='Yes')bits.push(`Qualified referral · ${c.referralDate?dateText(c.referralDate):'Date not set'}`);return `<article class="person-card ${partner&&c.id==='contact-mike-rutherford-apex-v1'?'mike-partner-card':''}"><div class="person-top"><span class="avatar">${esc(fmtName(c.name))}</span><div><h3>${esc(c.name)}</h3><small>${esc(c.role)}${c.company?` · ${esc(c.company)}`:''}</small></div><button class="row-open" data-edit-contact="${esc(c.id)}" aria-label="Edit contact">•••</button></div><div class="person-info">${bits.map(x=>`<span>${x}</span>`).join('')||'<span>No contact details</span>'}</div><div class="person-foot"><span class="client-line">${partner?`${linkedProjects.length} linked project${linkedProjects.length===1?'':'s'}`:`${count} linked project${count===1?'':'s'}`}${c.followup?` · Next action ${dateText(c.followup)}`:' · No next-action date'}</span><span class="tile-actions"><button class="mini-btn" data-edit-contact="${esc(c.id)}">Edit</button>${c.email?`<a class="mini-btn" href="mailto:${encodeURIComponent(c.email)}">Email</a>`:''}</span></div>${partner?`${renderPartnerReferralScorecard(c)}<div class="linked-project-list">${linkedProjects.length?linkedProjects.map(linkedProjectMarkup).join(''):'<small class="no-linked-projects">No linked projects.</small>'}</div>`:''}</article>`;}
  function renderContacts(){
    const q=($('#contactSearch')?.value||'').toLowerCase();const f=$('#contactFilter')?.value||'all';
    const people=db.contacts.filter(c=>c.role!=='Partner'&&(f==='all'||c.role===f)&&`${c.name} ${c.company} ${c.town} ${c.email}`.toLowerCase().includes(q));
    $('#contactsList').innerHTML=people.length?people.map(c=>personCard(c)).join(''):`<div class="empty-state"><b>No matching contacts</b>Add a client or lead to start your relationship list.</div>`;
    $$('.person-card', $('#contactsList')).forEach((card,index)=>$('.tile-actions',card)?.insertAdjacentHTML('beforeend',`<button type="button" class="mini-btn danger-btn" data-delete-contact="${esc(people[index].id)}">Delete ${esc(people[index].role.toLowerCase())}</button>`));
  }
  function renderPartners(){
    const partners=db.contacts.filter(c=>c.role==='Partner').sort((a,b)=>(a.id==='contact-mike-rutherford-apex-v1'?-1:0)-(b.id==='contact-mike-rutherford-apex-v1'?-1:0));
    $('#partnersList').innerHTML=partners.length?partners.map(c=>personCard(c,true)).join(''):`<div class="empty-state"><b>No partners yet</b>Save contractor, property-manager, or referral contacts here.</div>`;
    $$('.person-card', $('#partnersList')).forEach((card,index)=>$('.tile-actions',card)?.insertAdjacentHTML('beforeend',`<button type="button" class="mini-btn danger-btn" data-delete-contact="${esc(partners[index].id)}">Delete partner</button>`));
  }
  function renderSchedule(){
    const from=$('#scheduleFrom')?.value||todayISO();const to=$('#scheduleTo')?.value||offsetDate(30);
    const events=db.events.filter(e=>e.date>=from&&e.date<=to).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
    const groups={};events.forEach(e=>(groups[e.date]??=[]).push(e));
    $('#scheduleList').innerHTML=Object.keys(groups).length?Object.entries(groups).map(([d,items])=>`<section class="schedule-day"><div class="day-head"><b>${dateText(d)}</b><small>${items.length} event${items.length===1?'':'s'}</small></div>${items.map(e=>`<div class="schedule-event"><span class="event-time">${esc(e.time||'Anytime')}</span><i class="event-stripe ${e.kind==='install'?'install':e.kind==='follow'?'follow':e.kind==='repair'?'repair':''}"></i><span><b>${esc(e.title)}</b><small>${esc(e.location||'Location not set')}${e.notes?` · ${esc(e.notes)}`:''}</small>${linkedEventProjectMarkup(e)}</span><span class="event-actions"><button class="mini-btn" data-edit-event="${e.id}">Edit</button><button class="mini-btn danger-btn" data-delete-event="${e.id}">×</button></span></div>`).join('')}</section>`).join(''):`<div class="empty-state"><b>No events in this range</b>Schedule a measure, installation, repair, or follow-up.</div>`;
  }
  function renderEstimateLayoutRooms(selected){
    const sel=$('#estLayoutRoom');if(!sel)return;const p=project($('#estProject').value);const rooms=p?.rooms||[];const wanted=selected===undefined?sel.value:selected;
    const options=[{value:'',label:rooms.length?'Enter measurements manually':'No saved layout — enter manually'},...rooms.map((room,index)=>({value:layoutRoomKey(room,index),label:`${room.name||'Area'} · ${surfaceLabel(surfaceTypeOf(room))} · ${measuredRoomArea(room).toLocaleString()} sq ft`}))];
    const valid=rooms.some((room,index)=>layoutRoomKey(room,index)===wanted);sel.innerHTML=optionsHTML(options,valid?wanted:'');
  }
  function updateEstimateSurfaceFields(){
    const surface=$('#estSurface')?.value||'floor',isRepair=surface==='subfloor-repair',isStairs=surface==='stairs';
    $('#estimateFinishFields').hidden=isRepair;$('#estimateRepairFields').hidden=!isRepair;$('#estimateStairFields').hidden=!isStairs;
    $('#estimateExistingFields').hidden=!['floor','stairs'].includes(surface);
    $('#estTearout').closest('label').hidden=surface!=='floor';$('#estTrim').closest('label').hidden=surface!=='floor';
    $('#estAreaLabel').firstChild.textContent=isRepair?'Repair area (sq ft)':'Measured area (sq ft)';
    $('#estUnitPriceLabel').firstChild.textContent=isRepair?'Repair materials ($ / sq ft)':'Material price ($ / sq ft)';
    if(isRepair&&!$('#estRepairMaterial').value)$('#estRepairMaterial').value='Subfloor repair materials';
  }
  function applyEstimateLayoutRoom(key){
    const p=project($('#estProject').value),room=estimateRoomForKey(p,key);if(!room)return;
    $('#estRoom').value=room.name||'Work area';$('#estArea').value=measuredRoomArea(room);$('#estSurface').value=surfaceTypeOf(room);
    const type=categoryIdFromName(room.floorType||p?.floorType);if(type)$('#estType').value=type;
    $('#estStairSteps').value=room.stepCount||'';$('#estStairWidth').value=room.stairWidth||'';
    updateEstimateSurfaceFields();renderMaterialOptions();
  }
  function renderEstimateSelects(){
    const projectSel=$('#estProject');const prior=projectSel.value;
    projectSel.innerHTML=optionsHTML([{value:'',label:'No linked project'},...db.projects.map(p=>({value:p.id,label:`${p.title} · ${p.clientName||p.town||'Project'}`}))],prior||'');
    const contactSel=$('#quoteContact'),contactPrior=contactSel.value;contactSel.innerHTML=optionsHTML([{value:'',label:'Not linked'},...db.contacts.map(c=>({value:c.id,label:`${c.name}${c.company?` · ${c.company}`:''} · ${c.role||'Contact'}`}))],contactPrior||'');
    const typeSel=$('#estType');const typePrior=typeSel.value||'auto';
    typeSel.innerHTML=optionsHTML([{value:'auto',label:'Auto-select from room conditions'},...floorTypeOptions()],typePrior);
    const previousMaterial=$('#estMaterial').value,previousPrice=$('#estUnitPrice').value;renderEstimateLayoutRooms();renderMaterialOptions();
    if($('#estSurface').value!=='subfloor-repair'&&previousMaterial&&previousMaterial===$('#estMaterial').value)$('#estUnitPrice').value=previousPrice;updateEstimateSurfaceFields();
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
    const m=material(sel.value||list[0]?.id);$('#estUnitPrice').value=$('#estSurface').value==='subfloor-repair'?'0.00':Number(m?.price||0).toFixed(2);
    const label=type==='lvp'?'Waterproof LVP is a flexible baseline for durability and moisture resistance.':type==='laminate'?'Laminate is suggested for a budget-first room; confirm moisture exposure.':type==='tile'?'Ceramic and porcelain are both available; choose by durability, size, and budget.':type==='carpet'?'Carpet is a warm option; a separate pad line will be added.':'A product has been suggested from the details. Change the selection any time.';
    $('#recommendationBox').innerHTML=`<b>Auto-pick: ${esc(floorTypeOptions().find(x=>x.value===type)?.label||'LVP / LVT')}</b><span>${label} This is a starting suggestion; you stay in control.</span>`;
  }
  const roomArea=(length,width,shape='rectangle',cutoutLength=0,cutoutWidth=0)=>{
    const l=Number(length)||0,w=Number(width)||0,cl=Number(cutoutLength)||0,cw=Number(cutoutWidth)||0;
    const validL=shape==='l-shape'&&cl>0&&cw>0&&cl<l&&cw<w;
    return Math.round(Math.max(0,l*w-(validL?cl*cw:0))*100)/100;
  };
  function roomPlanSvg(r,index){
    const l=Math.max(.1,Number(r.length)||1),w=Math.max(.1,Number(r.width)||1),shape=r.shape==='l-shape'?'l-shape':'rectangle';
    const cl=shape==='l-shape'?Math.min(l-.1,Math.max(.1,Number(r.cutoutLength)||1)):0,cw=shape==='l-shape'?Math.min(w-.1,Math.max(.1,Number(r.cutoutWidth)||1)):0;
    const outline=shape==='l-shape'?`0,0 ${l-cl},0 ${l-cl},${cw} ${l},${cw} ${l},${w} 0,${w}`:`0,0 ${l},0 ${l},${w} 0,${w}`;
    const a11y=shape==='l-shape'?`${l} by ${w} feet with a ${cl} by ${cw} foot corner cutout`:`${l} by ${w} feet rectangle`;
    return `<svg class="room-plan-svg" viewBox="0 0 ${l} ${w}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(a11y)}"><defs><pattern id="room-wood-${index}" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 3H10M0 8H10" stroke="#96612f" stroke-opacity=".35" stroke-width=".25"/></pattern></defs><polygon points="${outline}" fill="#d7ab72" stroke="#835a2d" stroke-width=".45" vector-effect="non-scaling-stroke"/><polygon points="${outline}" fill="url(#room-wood-${index})" stroke="none"/></svg>`;
  }
  function roomPlanSvg(r,index){
    const surface=surfaceTypeOf(r);
    if(surface==='stairs'){
      const steps=Math.max(2,Math.min(8,Math.round(Number(r.stepCount)||4))),dx=88/steps,dy=24/steps;let x=6,y=36,path=`M${x},${y}`;
      for(let i=0;i<steps;i++){x+=dx;path+=` L${x},${y}`;y-=dy;path+=` L${x},${y}`;}
      path+=` L94,39 L6,39 Z`;const a11y=`${Number(r.stepCount)||0} steps, ${Number(r.stairWidth)||0} feet wide; tread ${Number(r.treadDepthIn)||0} inches and riser ${Number(r.riserHeightIn)||0} inches`;
      return `<svg class="room-plan-svg stair-plan-svg" viewBox="0 0 100 42" role="img" aria-label="${esc(a11y)}"><path d="${path}" fill="#d7ab72" stroke="#835a2d" stroke-width=".7" vector-effect="non-scaling-stroke"/></svg>`;
    }
    const l=Math.max(.1,Number(r.length)||1),w=Math.max(.1,Number(r.width)||1),shape=r.shape==='l-shape'?'l-shape':'rectangle';
    const cl=shape==='l-shape'?Math.min(l-.1,Math.max(.1,Number(r.cutoutLength)||1)):0,cw=shape==='l-shape'?Math.min(w-.1,Math.max(.1,Number(r.cutoutWidth)||1)):0;
    const outline=shape==='l-shape'?`0,0 ${l-cl},0 ${l-cl},${cw} ${l},${cw} ${l},${w} 0,${w}`:`0,0 ${l},0 ${l},${w} 0,${w}`;
    const axis=surface==='wall'?'wall length × height':surface==='ceiling'?'ceiling length × width':surface==='subfloor-repair'?'subfloor repair zone':'floor plan';
    const a11y=shape==='l-shape'?`${l} by ${w} feet with a ${cl} by ${cw} foot corner cutout; ${axis}`:`${l} by ${w} feet rectangle; ${axis}`;
    return `<svg class="room-plan-svg" viewBox="0 0 ${l} ${w}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(a11y)}"><defs><pattern id="room-wood-${index}" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 3H10M0 8H10" stroke="#96612f" stroke-opacity=".35" stroke-width=".25"/></pattern></defs><polygon points="${outline}" fill="#d7ab72" stroke="#835a2d" stroke-width=".45" vector-effect="non-scaling-stroke"/><polygon points="${outline}" fill="url(#room-wood-${index})" stroke="none"/></svg>`;
  }
  function renderLayouts(){
    const sel=$('#layoutProject');if(!sel)return;const old=selectedLayoutProject||sel.value||db.projects[0]?.id||'';
    sel.innerHTML=optionsHTML(db.projects.map(p=>({value:p.id,label:`${p.title} · ${p.clientName||p.town||'Project'}`})),old,'Select a project');selectedLayoutProject=sel.value;
    const p=project(selectedLayoutProject);if(!p){$('#layoutSummary').innerHTML='<div class="empty-state"><b>Add a project first</b>Then measure floors, stairs, walls, ceilings, or subfloor repair areas.</div>';$('#roomsList').innerHTML='';return;}
    p.rooms=p.rooms||[];const total=totalMeasuredArea(p);const bySurface=surfaceOptions().map(option=>({label:option.label,area:p.rooms.filter(r=>surfaceTypeOf(r)===option.value).reduce((sum,r)=>sum+measuredRoomArea(r),0)})).filter(item=>item.area>0);
    const areaCards=bySurface.map(item=>`<div class="layout-stat"><span>${esc(item.label.toUpperCase())} AREA</span><b>${item.area.toLocaleString()} sq ft</b></div>`).join('');
    $('#layoutSummary').innerHTML=`<div class="layout-stat"><span>PROJECT</span><b>${esc(p.title)}</b></div><div class="layout-stat"><span>MEASURED AREAS</span><b>${p.rooms.length}</b></div><div class="layout-stat"><span>TOTAL MEASURED</span><b>${total.toLocaleString()} sq ft</b></div>${areaCards}<div class="layout-stat"><span>CLIENT / PARTNER</span><b>${esc(p.clientName||'Not linked')}</b></div>${p.rooms.length?`<div class="layout-summary-actions"><button type="button" class="mini-btn danger-btn" data-delete-layouts="${esc(p.id)}">Delete all layouts</button></div>`:''}`;
    $('#roomsList').innerHTML=p.rooms.length?p.rooms.map((r,i)=>{
      const surface=surfaceTypeOf(r),area=measuredRoomArea(r),shape=r.shape==='l-shape'?'l-shape':'rectangle';let dims,caption,shapeName;
      if(surface==='stairs'){
        dims=`<div><span>STEPS</span><b>${Number(r.stepCount)||0}</b></div><div><span>STAIR WIDTH</span><b>${Number(r.stairWidth)||0} ft</b></div><div><span>TREAD × RISER</span><b>${Number(r.treadDepthIn)||0} × ${Number(r.riserHeightIn)||0} in</b></div><div><span>LANDING</span><b>${Number(r.landingLength)||0} × ${Number(r.landingWidth)||0} ft</b></div>`;
        caption=`${Number(r.stepCount)||0} steps · ${Number(r.stairWidth)||0}′ wide · landing ${Number(r.landingLength)||0}′ × ${Number(r.landingWidth)||0}′`;shapeName='Stair profile';
      }else if(surface==='wall'){
        dims=`<div><span>WALL LENGTH</span><b>${Number(r.length)||0} ft</b></div><div><span>WALL HEIGHT</span><b>${Number(r.width)||0} ft</b></div><div><span>NET AREA</span><b>${area.toLocaleString()} sq ft</b></div>`;
        caption=`Wall elevation · ${Number(r.length)||0}′ × ${Number(r.width)||0}′`;shapeName='Wall elevation';
      }else{
        const lLabel=surface==='ceiling'?'LENGTH':'LENGTH',wLabel=surface==='subfloor-repair'?'WIDTH':'WIDTH';
        dims=`<div><span>${lLabel}</span><b>${Number(r.length)||0} ft</b></div><div><span>${wLabel}</span><b>${Number(r.width)||0} ft</b></div><div><span>${shape==='l-shape'?'CUTOUT':'SHAPE'}</span><b>${shape==='l-shape'?`${Number(r.cutoutLength)||0} × ${Number(r.cutoutWidth)||0} ft`:'Rectangle'}</b></div><div><span>NET AREA</span><b>${area.toLocaleString()} sq ft</b></div>`;
        caption=`${Number(r.length)||0}′ × ${Number(r.width)||0}′${shape==='l-shape'?` · cutout ${Number(r.cutoutLength)||0}′ × ${Number(r.cutoutWidth)||0}′`:''}`;
        shapeName=surface==='ceiling'?'Ceiling plan':surface==='subfloor-repair'?`Subfloor repair · ${shape==='l-shape'?'L-shaped':'rectangular'}`:shape==='l-shape'?'L-shaped plan':'Rectangular plan';
      }
      const scopeTag=surface==='subfloor-repair'?'Subfloor repair':`${surfaceLabel(surface)} · ${r.floorType||p.floorType||'Flooring'}`;
      return `<article class="room-card"><div class="room-head"><div><h3>${esc(r.name)}</h3><span class="room-shape-label">${esc(shapeName)}</span></div><span class="tag tag-blue">${esc(scopeTag)}</span></div><div class="room-plan">${roomPlanSvg(r,i)}<span class="room-plan-caption">${esc(caption)}</span></div><div class="room-data">${dims}<div><span>NET AREA</span><b>${area.toLocaleString()} sq ft</b></div></div>${r.notes?`<p class="fine-print">${esc(r.notes)}</p>`:''}<div class="room-foot"><span>${surface==='stairs'?'Area = treads + risers + landing.':'Measured surface area; the surface type stays separate from floor totals.'}</span><span class="room-actions"><button class="mini-btn" data-edit-room="${r.id}">Edit</button><button class="mini-btn danger-btn" data-delete-room="${esc(layoutRoomKey(r,i))}">Remove</button></span></div></article>`;
    }).join(''):`<div class="empty-state"><b>No work-area measurements yet</b>Add a floor, stairs, wall, ceiling, or subfloor repair area to the project.</div>`;
  }
  function renderMail(){
    const sel=$('#mailContact');const old=sel.value;
    sel.innerHTML=optionsHTML(db.contacts.map(c=>({value:c.id,label:`${c.name}${c.email?` · ${c.email}`:''}`})),old,'Choose contact (optional)');
    const log=[...db.mailLog].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    $('#mailLog').innerHTML=log.length?log.map(m=>`<div class="mail-log-item"><b>${esc(m.subject||'Communication note')}</b><small>${esc(m.contact||'No contact')} · ${dateText(m.date)}</small><p>${esc(m.body||'No message text saved.')}</p></div>`).join(''):`<div class="empty-inline">No messages logged yet.</div>`;
  }
  function renderPricing(){
    $('#laborTable').innerHTML=Object.entries(db.labor.install).map(([id,r])=>{const reference=r.miReference?`<small>Michigan-area comparison: ${money(r.miReference.low)}–${money(r.miReference.high)} / ${esc(r.miReference.unit)}. ${esc(r.miReference.note)} <a href="${esc(r.miReference.url)}" target="_blank" rel="noopener">${esc(r.miReference.source)} ↗</a></small>`:'';return `<div class="rate-row"><span>${esc(r.name)}${r.custom?`<small>Labor-only rate not in uploaded sheet · enter your own low/high rate</small>${reference}`:''}</span><span class="rate-value">${r.custom?`<input class="price-edit" data-labor-id="${esc(id)}" data-labor-bound="low" type="number" min="0" step="0.01" value="${r.low??''}" placeholder="Low" aria-label="${esc(r.name)} low rate"> – <input class="price-edit" data-labor-id="${esc(id)}" data-labor-bound="high" type="number" min="0" step="0.01" value="${r.high??''}" placeholder="High" aria-label="${esc(r.name)} high rate"> / sq ft`:`${money(r.low)} – ${money(r.high)} / sq ft`}</span></div>`;}).join('');
    $('#removalTable').innerHTML=Object.entries(db.labor.removal).map(([id,r])=>`<div class="rate-row"><span>${esc(r.name)}</span><span class="rate-value">${money(r.low)} – ${money(r.high)} / sq ft</span></div>`).join('');
    $('#materialTable').innerHTML=db.materials.map(m=>{
      const links=storeLinks(m.query||m.name); const supplied=(m.sources||[]).filter(s=>s.url);
      const evidence=supplied.length?supplied.map(s=>`<a href="${esc(s.url)}" title="${esc(`${s.title||''} — ${s.observed_price||''} ${s.access_note||''}`)}" target="_blank" rel="noopener">${esc(s.retailer||s.title||'Source')} ↗</a>`).join(' · '):links.slice(0,3).map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label.replace(' online',''))} ↗</a>`).join(' · ');
      return `<div class="material-row"><span class="material-name"><b>${esc(m.name)}</b><small>${esc(m.product)} · ${money(m.low)}–${money(m.high)} / ${esc(m.unit)} · ${esc(m.basis||'Planning benchmark')}</small></span><span class="material-price">Avg <input class="price-edit" data-price-id="${m.id}" type="number" min="0" step="0.01" value="${Number(m.price).toFixed(2)}" aria-label="Average price for ${esc(m.name)}"> / ${esc(m.unit)}</span><span class="material-sources">${evidence}<a href="${esc(linkForMap(m.query||m.name))}" target="_blank" rel="noopener">Local ↗</a></span><span class="material-source-note">${m.confidence?esc(m.confidence):'Live product search'}${m.notes?` · ${esc(m.notes)}`:''}</span></div>`;
    }).join('');
    renderInstalledBenchmark();
  }
  function renderInstalledBenchmark(){
    const host=$('#installedBenchmarkTable'),meta=window.SOTS_PRICE_DATA_META?.installedBenchmark;if(!host)return;
    if(!meta){host.innerHTML='<div class="empty-inline">The installed-price source set is unavailable.</div>';return;}
    const categories=(meta.categories||[]).map(category=>{
      const result=window.SOTS_PRICE_CALCULATIONS.calculateInstalledBenchmark(category,db.materials.find(item=>item.id===category.materialId)?.price,db.labor.install[category.laborId]);
      const {materialValue,laborMid,publicMid,internalBase,benchmark,ranges,publicReference:reference}=result;
      const publicText=reference?`Reference only · ${esc(reference.region)} · ${money(reference.low)}–${money(reference.high)} / sq ft`:publicMid===null?'No comparable public range':`${money(publicMid)} / sq ft · mean of ${ranges.length} published range midpoints`;
      const sourceItems=[...ranges,...(reference?[reference]:[])];
      const sourceMarkup=sourceItems.length?`<details class="benchmark-source-details"><summary>${sourceItems.length} linked source${sourceItems.length===1?'':'s'} · ranges & scope</summary><ul>${sourceItems.map(item=>`<li><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.source)} ↗</a> · ${esc(item.region)} · ${money(item.low)}–${money(item.high)} / sq ft<small>${esc(item.scope)}</small></li>`).join('')}</ul><p>${esc(category.note||'')}</p></details>`:'<small>No installed-price range included.</small>';
      return `<article class="benchmark-row"><div class="benchmark-finish"><b>${esc(category.name)}</b><small>${esc(category.confidence||'Confidence not rated')}</small></div><div class="benchmark-cell"><span>SOTS material + labor midpoint</span><b>${materialValue===null?'—':`${money(materialValue)} material`}</b><small>${laborMid===null?'Company labor not entered':`${money(laborMid)} labor midpoint`}${internalBase===null?'':` · base ${money(internalBase)}`}</small></div><div class="benchmark-cell"><span>Public installed comparator</span><b>${publicText}</b></div><div class="benchmark-cell benchmark-result"><span>SOTS planning benchmark</span><b>${benchmark===null?'No SOTS composite':`${money(benchmark)} / sq ft`}</b></div>${sourceMarkup}</article>`;
    }).join('');
    host.innerHTML=`<div class="benchmark-columns"><span>Finish</span><span>Company inputs / base</span><span>Public installed comparator</span><span>Planning result</span></div><div class="benchmark-rows">${categories}</div><p class="benchmark-formula">${esc(meta.formula||'')}</p>`;
    const caveats=$('#installedBenchmarkCaveats');if(caveats)caveats.textContent=(meta.limitations||[]).join(' ');
  }
  const fields = {
    project:[
      {name:'title',label:'Project name',required:true,placeholder:'e.g., Linden entry + living room'},
      {name:'clientName',label:'Client / property name (optional)',placeholder:'Person or company'},
      {name:'clientId',label:'Link client / lead contact',type:'select',options:()=>db.contacts.map(c=>[c.id,`${c.name} · ${c.role}`]),empty:'No contact linked'},
      {name:'town',label:'Town',placeholder:'Linden'},
      {name:'address',label:'Job address (optional)',placeholder:'Street address'},
      {name:'status',label:'Project stage',type:'select',options:()=>['Lead','Measure scheduled','Estimate sent','Approved','Materials ordered','Installation','Complete','Declined'].map(x=>[x,x])},
      {name:'floorType',label:'Flooring type',type:'select',options:()=>floorTypeOptions().map(o=>[o.label,o.label]),empty:'Not selected yet'},
      {name:'area',label:'Floor area (sq ft)',type:'number',min:0,placeholder:'Not measured'},
      {name:'plannedDate',label:'Target install / measure date',type:'date'},
      {type:'section',label:'Next action'},
      {name:'nextActionDate',label:'Next action due date',type:'date'},
      {name:'nextAction',label:'Next action',placeholder:'Confirm materials, schedule installation, or call back'},
      {type:'section',label:'Job costs & payment',note:'Enter the cumulative total received including the deposit. Actual margin appears when agreed price and both actual cost fields are recorded.'},
      {name:'contractAmount',label:'Agreed job price ($)',type:'number',min:0,step:0.01,placeholder:'Not recorded'},
      {name:'actualMaterialCost',label:'Actual materials cost ($)',type:'number',min:0,step:0.01,placeholder:'Not recorded'},
      {name:'actualLaborCost',label:'Actual labor cost ($)',type:'number',min:0,step:0.01,placeholder:'Not recorded'},
      {name:'paymentStatus',label:'Payment status',type:'select',options:()=>[['Unpaid','Unpaid'],['Deposit paid','Deposit paid'],['Partially paid','Partially paid'],['Paid','Paid']],empty:'Not recorded'},
      {name:'depositAmount',label:'Deposit received ($)',type:'number',min:0,step:0.01,placeholder:'Not recorded'},
      {name:'amountPaid',label:'Total received to date ($)',type:'number',min:0,step:0.01,placeholder:'Not recorded'},
      {name:'balanceDueDate',label:'Remaining balance due date',type:'date'},
      {type:'section',label:'Partner & closeout'},
      {name:'partnerId',label:'Partner (optional)',type:'select',options:()=>db.contacts.filter(c=>c.role==='Partner').map(c=>[c.id,c.company||c.name]),empty:'No partner selected'},
      {name:'laborCollected',label:'Labor collected from customer ($)',type:'number',min:0,step:0.01,placeholder:'Record only labor actually received'},
      {name:'laborSharePaid',label:'Partner labor share already paid ($)',type:'number',min:0,step:0.01,placeholder:'Not recorded'},
      {name:'careInstructions',label:'Customer care instructions',type:'textarea',placeholder:'Product-specific care instructions'},
      {name:'closeoutNotes',label:'Closeout notes',type:'textarea',placeholder:'Walkthrough, punch-list, or sign-off notes'},
      {name:'materialPayer',label:'Material payer',type:'select',options:()=>[['Client','Client'],['Partner','Partner']],empty:'Not set'},
      {name:'scope',label:'Work scope / inclusions',type:'textarea',placeholder:'Rooms, flooring, prep, trim, removal, and exclusions'},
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
      {name:'followup',label:'Next action date',type:'date'},
      {name:'nextAction',label:'Next action',placeholder:'Call back, confirm room count, or schedule a measure'},
      {name:'referralPartnerId',label:'Referred by partner',type:'select',options:()=>db.contacts.filter(c=>c.role==='Partner').map(c=>[c.id,c.company||c.name]),empty:'No partner linked',whenRole:'Lead'},
      {name:'qualified',label:'Referral qualification',type:'select',options:()=>[['Yes','Qualified'],['No','Not qualified yet']],empty:'Not recorded',whenRole:'Lead'},
      {name:'referralDate',label:'Referral date',type:'date',whenRole:'Lead'},
      {name:'laborSharePercent',label:'Agreed labor-share rate (%)',type:'number',min:0,step:0.01,placeholder:'Not set',whenRole:'Partner'},
      {name:'notes',label:'Notes',type:'textarea',placeholder:'Project needs, next step, preferred time…'}
    ],
    event:[
      {name:'title',label:'Event',required:true,placeholder:'Free measure · entry + living room'},
      {name:'kind',label:'Type',type:'select',options:()=>[['measure','Measure'],['install','Installation'],['repair','Subfloor repair'],['follow','Follow-up'],['other','Other']]},
      {name:'date',label:'Date',type:'date',required:true},
      {name:'time',label:'Time',type:'time'},
      {name:'projectId',label:'Project',type:'select',options:()=>db.projects.map(p=>[p.id,p.title]),empty:'No project linked'},
      {name:'location',label:'Town / location',placeholder:'Linden'},
      {name:'notes',label:'Notes',type:'textarea',placeholder:'Access, materials to bring, callback details…'}
    ],
    room:[
      {name:'surfaceType',label:'Work surface',type:'select',options:()=>surfaceOptions().map(o=>[o.value,o.label])},
      {name:'name',label:'Room / work-area name',required:true,placeholder:'Kitchen, stairs, west wall…'},
      {name:'shape',label:'Layout',type:'select',options:()=>[['rectangle','Rectangle'],['l-shape','L-shape · one rectangular cutout']],whenSurface:'floor,subfloor-repair'},
      {name:'length',label:'Length (feet)',type:'number',min:0.1,step:0.1,required:true,placeholder:'12',whenSurface:'floor,wall,ceiling,subfloor-repair'},
      {name:'width',label:'Width (feet)',type:'number',min:0.1,step:0.1,required:true,placeholder:'10',whenSurface:'floor,wall,ceiling,subfloor-repair'},
      {name:'cutoutLength',label:'Cutout length (feet)',type:'number',min:0.1,step:0.1,placeholder:'4',when:'l-shape'},
      {name:'cutoutWidth',label:'Cutout width (feet)',type:'number',min:0.1,step:0.1,placeholder:'3',when:'l-shape'},
      {name:'stepCount',label:'Number of steps',type:'number',min:1,step:1,required:true,placeholder:'12',whenSurface:'stairs'},
      {name:'stairWidth',label:'Stair width (feet)',type:'number',min:0.1,step:0.1,required:true,placeholder:'3',whenSurface:'stairs'},
      {name:'treadDepthIn',label:'Tread depth (inches)',type:'number',min:0.1,step:0.1,required:true,placeholder:'10',whenSurface:'stairs'},
      {name:'riserHeightIn',label:'Riser height (inches)',type:'number',min:0.1,step:0.1,required:true,placeholder:'7',whenSurface:'stairs'},
      {name:'landingLength',label:'Landing length (feet, optional)',type:'number',min:0,step:0.1,placeholder:'4',whenSurface:'stairs'},
      {name:'landingWidth',label:'Landing width (feet, optional)',type:'number',min:0,step:0.1,placeholder:'3',whenSurface:'stairs'},
      {name:'floorType',label:'Flooring type',type:'select',options:()=>floorTypeOptions().map(o=>[o.label,o.label]),empty:'Use project type',whenSurface:'floor,stairs,wall,ceiling'},
      {name:'notes',label:'Notes',type:'textarea',placeholder:'Doorways, material, repair scope, or measure notes…'}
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
    estimateBuild:[
      {name:'projectId',label:'Project',type:'select',options:()=>db.projects.map(p=>[p.id,`${p.title} · ${p.clientName||p.town||'Project'}`]),empty:'Create a new project from this estimate'},
      {name:'projectTitle',label:'Project / quote name',aliases:['project name','quote name'],placeholder:'Required when no project is selected'},
      {name:'customerContactId',label:'Customer / property contact',type:'select',options:()=>db.contacts.map(c=>[c.id,`${c.name}${c.company?` · ${c.company}`:''} · ${c.role||'Contact'}`]),empty:'Not linked'},
      {name:'room',label:'Room / work area',required:true,placeholder:'Kitchen, stairs, west wall…'},
      {name:'area',label:'Measured area (sq ft)',type:'number',min:1,step:0.01,required:true},
      {name:'surface',label:'Work surface',type:'select',options:()=>surfaceOptions().map(o=>[o.value,o.label])},
      {name:'stepCount',label:'Number of steps',type:'number',min:0,step:1,placeholder:'Optional'},
      {name:'stairWidth',label:'Stair width (feet)',type:'number',min:0,step:0.1,placeholder:'Optional'},
      {name:'type',label:'Flooring requested',type:'select',options:()=>[['auto','Auto-select from room conditions'],...floorTypeOptions().map(o=>[o.value,o.label])]},
      {name:'condition',label:'Room conditions',type:'select',options:()=>[['standard','Standard household'],['pets','Pets / heavy traffic'],['moisture','Moisture-prone'],['budget','Budget-first']]},
      {name:'materialId',label:'Material selection',type:'select',options:()=>db.materials.map(m=>[m.id,m.product||m.name])},
      {name:'repairMaterial',label:'Repair material / scope',placeholder:'Subfloor repair materials'},
      {name:'unitPrice',label:'Material price ($ / sq ft)',type:'number',min:0,step:0.01},
      {name:'waste',label:'Waste allowance',type:'select',options:()=>[['5','5% · simple layout'],['10','10% · standard'],['15','15% · complex / stairs']]},
      {name:'includeRemoval',label:'Include removal',type:'checkbox'},
      {name:'existing',label:'Existing floor',type:'select',options:()=>[['carpet','Carpet & pad'],['resilient','LVP / laminate / hardwood'],['tile','Tile & mortar']]},
      {name:'includeTrim',label:'Include trim / transitions',type:'checkbox'},
      {name:'trimFeet',label:'Trim (linear feet)',type:'number',min:0,step:0.1},
      {name:'payer',label:'Material payer',type:'select',options:()=>[['Client','Client'],['Partner','Partner']],empty:'Choose who pays',required:true},
      {name:'partnerName',label:'Partner / company (optional)',placeholder:'If partner pays, name them'},
      {name:'label',label:'Estimate label',placeholder:'Flooring estimate'},
      {name:'town',label:'Town'},
      {name:'address',label:'Job address'},
      {name:'scope',label:'Scope & inclusions',type:'textarea',placeholder:'Rooms, flooring, preparation, removal, trim, and exclusions'}
    ],
    estimate:[
      {name:'label',label:'Estimate name',required:true},
      {name:'room',label:'Room / work area'},
      {name:'scope',label:'Scope',type:'textarea'},
      {name:'town',label:'Town'},
      {name:'address',label:'Job address'}
    ],
    photo:[
      {name:'name',label:'Display name',required:true,maxlength:160},
      {name:'stage',label:'Project stage',type:'select',options:()=>projectPhotoStages.map(s=>[s.key,s.label])},
      {name:'replacement',label:'Replace photo or video file (optional)',type:'file',accept:'image/*,video/*'}
    ],
    paymentSettings:[
      {name:'cashApp',label:'Cash App $Cashtag or link',placeholder:'$YourCashtag or https://cash.app/$…'},
      {name:'square',label:'Square payment link',type:'url',placeholder:'https://square.link/u/…'}
    ],
    transaction:[
      {name:'type',label:'Record type',type:'select',options:()=>[['expense','Expense'],['income','Income']]},
      {name:'category',label:'Category',type:'select',options:()=>[['materials','Materials'],['subcontractor-labor','Subcontractor labor'],['tools-supplies','Tools & supplies'],['vehicle','Vehicle / travel'],['insurance','Insurance'],['permits','Permits & licenses'],['fees','Fees & services'],['utilities','Utilities'],['other-expense','Other expense'],['other-income','Other business income'],['refund','Refund / reimbursement']]},
      {name:'date',label:'Date',type:'date',required:true},
      {name:'amount',label:'Amount ($)',type:'number',min:0.01,step:0.01,required:true},
      {name:'payee',label:'Payee / source'},
      {name:'description',label:'Description',required:true},
      {name:'projectId',label:'Related project',type:'select',options:()=>db.projects.map(p=>[p.id,p.title]),empty:'No project linked'},
      {name:'receiptDocumentId',label:'Receipt document',type:'select',options:()=>db.documents.map(item=>[item.id,item.title||'Document']),empty:'No receipt linked'}
    ],
    invoice:[
      {name:'projectId',label:'Project',type:'select',options:()=>db.projects.map(p=>[p.id,p.title]),empty:'Choose a project',required:true},
      {name:'number',label:'Invoice number'},
      {name:'date',label:'Invoice date',type:'date',required:true},
      {name:'dueDate',label:'Due date',type:'date'},
      {name:'amount',label:'Amount due ($)',type:'number',min:0.01,step:0.01,required:true},
      {name:'description',label:'Description / scope',required:true},
      {name:'notes',label:'Terms / notes',type:'textarea'},
      {name:'cashApp',label:'Cash App link on this invoice'},
      {name:'square',label:'Square link on this invoice',type:'url'}
    ],
    payment:[
      {name:'projectId',label:'Project',type:'select',options:()=>db.projects.map(p=>[p.id,p.title]),empty:'Choose a project',required:true},
      {name:'invoiceId',label:'Invoice',type:'select',options:()=>db.invoices.map(item=>[item.id,`${item.number||'Invoice'} · ${project(item.projectId)?.title||'Project'}`]),empty:'No invoice linked'},
      {name:'kind',label:'Payment type',type:'select',options:()=>[['payment','Payment'],['deposit','Deposit']]},
      {name:'amount',label:'Amount received ($)',type:'number',min:0.01,step:0.01,required:true},
      {name:'date',label:'Date received',type:'date',required:true},
      {name:'method',label:'Method',type:'select',options:()=>[['Cash','Cash'],['Check','Check'],['Card (record only)','Card (record only)'],['Bank transfer','Bank transfer'],['Other','Other']]},
      {name:'description',label:'Reference / note'}
    ],
    paperwork:[
      {name:'title',label:'Document name',required:true},
      {name:'category',label:'Type',type:'select',options:()=>[['agreement','Customer agreement'],['subcontractor','Subcontractor form'],['insurance','Insurance / certificate'],['permit','Permit / inspection'],['receipt','Receipt'],['warranty','Warranty document'],['tax','Tax / bookkeeping record'],['other','Other business document']]},
      {name:'date',label:'Document date',type:'date',required:true},
      {name:'expiresOn',label:'Expiration / renewal date',type:'date'},
      {name:'projectId',label:'Related project',type:'select',options:()=>db.projects.map(p=>[p.id,p.title]),empty:'Business-wide / no project'},
      {name:'contactId',label:'Related contact',type:'select',options:()=>db.contacts.map(c=>[c.id,`${c.name} · ${c.role}`]),empty:'No contact linked'},
      {name:'notes',label:'Notes',type:'textarea'}
    ],
    growthTask:[
      {name:'title',label:'Action',required:true},
      {name:'kind',label:'Category',type:'select',options:()=>[['Local visibility','Local visibility'],['Partner check-in','Partner check-in'],['Review follow-up','Review follow-up'],['Referral follow-up','Referral follow-up'],['Other','Other']]},
      {name:'dueDate',label:'Due date',type:'date'},
      {name:'notes',label:'Notes',type:'textarea'},
      {name:'status',label:'Status',type:'select',options:()=>[['pending','Open'],['done','Done']]}
    ],
    teamTask:[
      {name:'title',label:'Task',required:true},
      {name:'category',label:'Type',type:'select',options:()=>[['Onboarding','Onboarding'],['Safety & training','Safety & training'],['Job readiness','Job readiness'],['Office process','Office process'],['Other','Other']]},
      {name:'role',label:'Role',type:'select',options:()=>[['Installer','Installer'],['Helper','Helper'],['Office','Office'],['Project lead','Project lead'],['All roles','All roles']]},
      {name:'dueDate',label:'Due date',type:'date'},
      {name:'status',label:'Status',type:'select',options:()=>[['pending','Open'],['done','Done']]}
    ],
  };
  function fieldHTML(f,value=''){
    if(f.type==='section')return `<div class="dialog-section-title"><b>${esc(f.label)}</b>${f.note?`<small>${esc(f.note)}</small>`:''}</div>`;
    const req=f.required?'required':'';const id=`field-${f.name}`;let input='';
    if(f.type==='checkbox')input=`<input id="${id}" name="${f.name}" type="checkbox" value="on" ${value===true||value==='on'||value==='true'?'checked':''}>`;
    else if(f.type==='select'){
      const opts=typeof f.options==='function'?f.options():(f.options||[]);
      input=`<select id="${id}" name="${f.name}" ${req}>${f.empty?`<option value="">${esc(f.empty)}</option>`:''}${opts.map(o=>`<option value="${esc(o[0])}" ${String(value)===String(o[0])?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
    }else if(f.type==='textarea')input=`<textarea id="${id}" name="${f.name}" placeholder="${esc(f.placeholder||'')}" ${req}>${esc(value)}</textarea>`;
    else if(f.type==='file')input=`<input id="${id}" name="${f.name}" type="file" ${f.accept?`accept="${esc(f.accept)}"`:''}>`;
    else input=`<input id="${id}" name="${f.name}" type="${f.type||'text'}" value="${esc(value)}" placeholder="${esc(f.placeholder||'')}" ${f.min!=null?`min="${f.min}"`:''} ${f.step?`step="${f.step}"`:''} ${f.maxlength?`maxlength="${f.maxlength}"`:''} ${req}>`;
    return `<label for="${id}" data-required="${f.required?'true':'false'}"${f.when?` data-when="${f.when}"`:''}${f.whenSurface?` data-when-surface="${f.whenSurface}"`:''}${f.whenRole?` data-when-role="${f.whenRole}"`:''}>${esc(f.label)}${input}</label>`;
  }
  function syncContactRoleFields(){const role=$('#field-role')?.value||'Lead';$$('[data-when-role]',$('#dialogFields')).forEach(label=>{const show=label.dataset.whenRole.split(',').includes(role);label.hidden=!show;const input=$('input,select,textarea',label);if(input)input.disabled=!show;});}
  function syncRoomShapeFields(){
    const shape=$('#field-shape')?.value||'rectangle',surface=$('#field-surfaceType')?.value||'floor';
    $$('[data-when-surface]',$('#dialogFields')).forEach(label=>{const show=label.dataset.whenSurface.split(',').includes(surface);label.hidden=!show;const input=$('input,select,textarea',label);if(input){input.required=show&&label.dataset.required==='true';input.disabled=!show;}});
    $$('[data-when="l-shape"]',$('#dialogFields')).forEach(label=>{const show=shape==='l-shape'&&['floor','subfloor-repair'].includes(surface);label.hidden=!show;const input=$('input',label);if(input){input.required=show&&label.dataset.required==='true';input.disabled=!show;}});
    const length=$('#field-length')?.parentElement,width=$('#field-width')?.parentElement;
    if(length)length.firstChild.textContent=surface==='wall'?'Wall length (feet)':'Length (feet)';
    if(width)width.firstChild.textContent=surface==='wall'?'Wall height (feet)':'Width (feet)';
  }
  function setEditDialogTab(index){
    $$('.edit-tab-panel',$('#dialogFields')).forEach((panel,i)=>panel.hidden=i!==index);
    $$('#dialogTabs [role="tab"]').forEach((button,i)=>{button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;});
    $('#dialogFields').scrollTop=0;
  }
  function setPhotoDialogTab(key){
    const panels=$$('[data-photo-panel]',$('#projectPhotoGallery'));
    if(!panels.some(panel=>panel.dataset.photoPanel===key))key='albums';
    activePhotoDialogTab=key;panels.forEach(panel=>panel.hidden=panel.dataset.photoPanel!==key);
    $$('[data-photo-tab]',$('#projectPhotoGallery')).forEach(button=>{const selected=button.dataset.photoTab===key;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;});
  }
  function buildEditDialogTabs(kind,record){
    const all=fields[kind],groups=[];
    if(kind==='project'){
      let group={label:'Project',fields:[]};groups.push(group);
      for(const field of all){if(field.type==='section'){group={label:field.label==='Next action'?'Follow-up':field.label==='Job costs & payment'?'Costs & payment':'Closeout',fields:[]};groups.push(group);}else group.fields.push(field);}
    }else if(kind==='contact')groups.push({label:'Contact',fields:all.slice(0,6)},{label:'Follow-up',fields:all.slice(6)});
    else if(kind==='room')groups.push({label:'Work area',fields:all.slice(0,2)},{label:'Measurements',fields:all.slice(2)});
    else groups.push({label:'Details',fields:all});
    $('#dialogTabs').innerHTML=groups.map((g,i)=>`<button type="button" id="dialogTab-${i}" role="tab" data-edit-tab="${i}" aria-controls="dialogPanel-${i}" aria-selected="${i===0}" tabindex="${i===0?'0':'-1'}">${esc(g.label)}</button>`).join('');
    $('#dialogTabs').hidden=groups.length<2;
    $('#dialogFields').innerHTML=groups.map((g,i)=>`<section class="edit-tab-panel" id="dialogPanel-${i}" role="tabpanel" aria-labelledby="dialogTab-${i}" data-edit-panel="${i}" ${i?'hidden':''}>${g.fields.map(f=>fieldHTML(f,record[f.name]??(f.name==='shape'?'rectangle':''))).join('')}</section>`).join('');
  }
  function openDialog(kind,id='',opts={}){
    const storedEstimate=opts.projectId?project(opts.projectId)?.estimates?.find((item,index)=>opts.estimateId?item.id===opts.estimateId:index===Number(opts.estimateIndex)):null;
    currentDialog={kind,id,opts,savedEstimateSnapshot:storedEstimate?JSON.stringify(storedEstimate):null,recordSnapshot:opts.record?JSON.stringify(opts.record):null};
    const config={project:['PROJECT','Project details'],contact:['CONTACT','Contact details'],event:['SCHEDULE','Calendar event'],room:['LAYOUT','Room measurements'],email:['EMAIL NOTE','Communication log'],line:['MATERIAL','Estimate material item'],crew:['CREW SUPPLY','Crew-list item'],estimateBuild:['ESTIMATE','Estimate builder'],estimate:['ESTIMATE','Saved estimate details'],photo:['PROJECT MEDIA','Project photo / video'],paymentSettings:['PAYMENT LINKS','Default invoice payment links'],transaction:['BOOKKEEPING','Bookkeeping record'],invoice:['INVOICE','Invoice'],payment:['PAYMENT','Payment record'],paperwork:['DOCUMENT','Document record'],growthTask:['GROWTH','Growth action'],teamTask:['TEAM TASK','Team task']}[kind];
    $('#dialogEyebrow').textContent=config[0];$('#dialogTitle').textContent=id?`Edit ${config[1].toLowerCase()}`:`Add ${config[1].toLowerCase()}`;
    let record={};if(kind==='project')record=project(id)||{};if(kind==='contact')record=contact(id)||{};if(kind==='event')record=db.events.find(e=>e.id===id)||{};
    if(kind==='room')record=opts.record||{surfaceType:'floor',shape:'rectangle'};if(kind==='email')record=opts.record||{};if(kind==='line')record=opts.record||{unit:'sq ft',qty:1,price:0};if(kind==='crew')record=opts.record||{qty:1,unit:'each'};if(kind==='estimate')record=opts.record||{};if(kind==='photo')record={...(opts.record||{}),stage:opts.stage||'before'};if(kind==='paymentSettings')record=opts.record||db.invoicePaymentSettings||{};
    if(kind==='estimateBuild')record=opts.record||assistantEstimateBuildDefaults(opts.projectId||'');
    if(['transaction','invoice','payment','paperwork','growthTask','teamTask'].includes(kind))record=opts.record||{};
    if(kind==='invoice'&&opts.record)record={...opts.record,cashApp:opts.record.paymentLinks?.cashApp||'',square:opts.record.paymentLinks?.square||''};
    if(kind==='project'&&!id){record={status:'Measure scheduled',materialPayer:'',plannedDate:'',floorType:''};}
    if(kind==='contact'&&!id)record={role:opts.role||'Lead',followup:''};
    if(kind==='event'&&!id)record={kind:'measure',date:todayISO(),time:'',projectId:opts.projectId||'',location:''};
    if(kind==='transaction'&&!id)record={type:'expense',category:'other-expense',date:todayISO(),projectId:opts.projectId||'',receiptDocumentId:''};
    if(kind==='invoice'&&!id)record={projectId:opts.projectId||'',date:todayISO(),dueDate:'',cashApp:window.SotsBusinessSystems?.normalizeCashAppLink(db.invoicePaymentSettings?.cashApp)||'',square:window.SotsBusinessSystems?.normalizeSquareLink(db.invoicePaymentSettings?.square)||''};
    if(kind==='payment'&&!id)record={projectId:opts.projectId||'',invoiceId:'',kind:'payment',amount:'',date:todayISO(),method:'Cash'};
    if(kind==='paperwork'&&!id)record={category:'other',date:todayISO(),projectId:opts.projectId||'',contactId:''};
    if(kind==='growthTask'&&!id)record={kind:'Other',dueDate:'',status:'pending'};
    if(kind==='teamTask'&&!id)record={category:'Other',role:'All roles',dueDate:'',status:'pending'};
    currentDialog.snapshot=id?JSON.stringify(fields[kind].map(f=>record[f.name]??'')):'';
    buildEditDialogTabs(kind,record);
    const dlg=$('#appDialog');dlg.showModal();
    if(kind==='room'){syncRoomShapeFields();$('#field-shape').addEventListener('change',syncRoomShapeFields);$('#field-surfaceType').addEventListener('change',syncRoomShapeFields);}
    if(kind==='contact'){syncContactRoleFields();$('#field-role').addEventListener('change',syncContactRoleFields);}
    if(kind==='estimateBuild'){
      $('#field-projectId').addEventListener('change',assistantFillEstimateBuildProject);$('#field-type').addEventListener('change',()=>assistantSyncEstimateBuildForm(true));
      $('#field-condition').addEventListener('change',()=>assistantSyncEstimateBuildForm(true));$('#field-surface').addEventListener('change',()=>assistantSyncEstimateBuildForm(true));
      $('#field-materialId').addEventListener('change',()=>{const selected=material($('#field-materialId').value),inferred=categoryIdFromName(selected?.short||selected?.name||'');if($('#field-type').value==='auto'&&inferred)$('#field-type').value=inferred;assistantSyncEstimateBuildForm(true);});assistantSyncEstimateBuildForm(false);
      if($('#field-projectId').value)assistantFillEstimateBuildProject();
    }
  }
  function assistantEstimateBuildDefaults(projectId=''){
    const p=project(projectId),main=material('lvp');return {projectId:projectId||'',projectTitle:p?.title||'',customerContactId:p?.clientId||'',room:p?.rooms?.[0]?.name||'Main room',area:Number(p?.area)>0?p.area:'',surface:'floor',stepCount:'',stairWidth:'',type:'auto',condition:'standard',materialId:main?.id||db.materials[0]?.id||'',repairMaterial:'Subfloor repair materials',unitPrice:Number(main?.price||0).toFixed(2),waste:'10',includeRemoval:false,existing:'carpet',includeTrim:false,trimFeet:0,payer:['Client','Partner'].includes(p?.materialPayer)?p.materialPayer:'',partnerName:'',label:'Flooring estimate',town:p?.town||'',address:p?.address||'',scope:p?.scope||''};
  }
  function assistantSyncEstimateBuildForm(resetPrice=false){
    const typeField=$('#field-type'),conditionField=$('#field-condition'),surfaceField=$('#field-surface'),materialField=$('#field-materialId'),priceField=$('#field-unitPrice');if(!typeField||!conditionField||!surfaceField||!materialField||!priceField)return;
    let type=typeField.value;if(type==='auto')type=['pets','moisture'].includes(conditionField.value)?'lvp':conditionField.value==='budget'?'laminate':'lvp';
    const list=(type==='tile'?['ceramic','porcelain']:[type]).map(id=>material(id)).filter(Boolean),old=materialField.value;
    materialField.innerHTML=list.map(item=>`<option value="${esc(item.id)}">${esc(item.product||item.name)}</option>`).join('');materialField.value=list.some(item=>item.id===old)?old:list[0]?.id||'';
    if(surfaceField.value==='subfloor-repair')priceField.value='0.00';else if(resetPrice||!materialField.value)priceField.value=Number(material(materialField.value)?.price||0).toFixed(2);
  }
  function assistantFillEstimateBuildProject(){
    const p=project($('#field-projectId')?.value||'');if(!p)return;
    $('#field-projectTitle').value=p.title||'';$('#field-customerContactId').value=p.clientId||'';$('#field-town').value=p.town||'';$('#field-address').value=p.address||'';$('#field-scope').value=p.scope||'';
    if(Number(p.area)>0)$('#field-area').value=p.area;if(p.rooms?.[0]?.name)$('#field-room').value=p.rooms[0].name;
    if(['Client','Partner'].includes(p.materialPayer))$('#field-payer').value=p.materialPayer;
    const type=categoryIdFromName(p.floorType);if(type)$('#field-type').value=type;assistantSyncEstimateBuildForm(true);
  }
  function assistantSaveEstimateBuild(obj){
    const projectId=String(obj.projectId||'').trim(),title=String(obj.projectTitle||'').trim();
    if(projectId&&!project(projectId)){toast('That project is no longer available. Reopen the assistant estimate form and choose it again.');return false;}
    if(!projectId&&!title){toast('Enter a project or quote name before saving a new estimate.');$('#field-projectTitle')?.focus();return false;}
    if(!(Number(obj.area)>0)){toast('Enter a measured area greater than zero.');$('#field-area')?.focus();return false;}
    if(!['Client','Partner'].includes(obj.payer)){toast('Choose Client or Partner as the material payer before building an estimate.');$('#field-payer')?.focus();return false;}
    if(lastEstimate&&!confirmDiscardEstimate())return false;
    if(estimateFormDraft&&!confirm('Replace the unsaved estimate-studio form details with this assistant estimate?'))return false;
    clearEstimateResult();estimateFormDraft=false;renderEstimateSelects();
    const linked=project(projectId);$('#estProject').value=projectId;$('#estLayoutRoom').value='';
    $('#quoteProjectTitle').value=title||linked?.title||'';$('#quoteContact').value=obj.customerContactId||'';
    $('#quoteTown').value=String(obj.town||linked?.town||'');$('#quoteAddress').value=String(obj.address||linked?.address||'');$('#estScope').value=String(obj.scope||linked?.scope||'');
    $('#estRoom').value=String(obj.room||'Work area').trim();$('#estArea').value=String(obj.area);$('#estSurface').value=obj.surface||'floor';
    $('#estStairSteps').value=obj.stepCount||'';$('#estStairWidth').value=obj.stairWidth||'';$('#estType').value=obj.type||'auto';$('#estCondition').value=obj.condition||'standard';
    updateEstimateSurfaceFields();renderMaterialOptions();
    const wanted=String(obj.materialId||'');if(Array.from($('#estMaterial').options).some(option=>option.value===wanted))$('#estMaterial').value=wanted;
    const chosen=material($('#estMaterial').value);$('#estUnitPrice').value=obj.unitPrice!==''&&obj.unitPrice!=null?String(obj.unitPrice):Number(chosen?.price||0).toFixed(2);
    $('#estRepairMaterial').value=String(obj.repairMaterial||'Subfloor repair materials');$('#estWaste').value=String(obj.waste||'10');$('#estTearout').checked=obj.includeRemoval===true||obj.includeRemoval==='on';$('#estExisting').value=obj.existing||'carpet';
    $('#estTrim').checked=obj.includeTrim===true||obj.includeTrim==='on';$('#estTrimFeet').value=String(obj.trimFeet||0);$('#estPayer').value=obj.payer;$('#estPartnerName').value=String(obj.partnerName||'');$('#estLabel').value=String(obj.label||'Flooring estimate');
    const prior=lastEstimate;buildEstimate();if(!lastEstimate||lastEstimate===prior)return false;estimateFormDraft=false;saveEstimate();
    const saved=lastEstimate&&project(lastEstimate.projectId)?.estimates?.some(item=>item.id===lastEstimate.id);if(!saved)return false;estimateFormDraft=false;return true;
  }
  function assistantUpdatePhotoRecord(projectId,id,name,stage,replacement=null,expectedSnapshot=''){
    const p=project(projectId);if(!p)return {ok:false,message:'That project is no longer available.'};ensureProjectOps(p);
    const oldStage=Object.keys(p.photos||{}).find(key=>(p.photos[key]||[]).some(item=>item.id===id));if(!oldStage)return {ok:false,message:'That photo or video is no longer available.'};
    const item=p.photos[oldStage].find(entry=>entry.id===id);if(expectedSnapshot&&JSON.stringify(item)!==expectedSnapshot)return {ok:false,message:'This photo or video changed while the form was open. Reopen it before saving.'};
    if(!projectPhotoStages.some(option=>option.key===stage))return {ok:false,message:'Choose a valid project stage.'};
    const photosBefore=structuredClone(p.photos),logBefore=structuredClone(p.workLog||[]),oldId=item.id,oldWasStored=!!item.mediaStored,now=new Date().toISOString(),nextName=String(name||'').trim();
    if(!nextName)return {ok:false,message:'Enter a display name for this photo or video.'};
    if(oldStage!==stage){p.photos[oldStage]=p.photos[oldStage].filter(entry=>entry!==item);p.photos[stage].push(item);}
    item.name=nextName;
    if(replacement){item.id=replacement.id;item.type=replacement.type;item.size=Number(replacement.size)||0;item.mediaStored=true;item.addedAt=now;delete item.dataUrl;}
    const linked=(p.workLog||[]).filter(entry=>entry.photoId===oldId);
    linked.forEach(entry=>{entry.photoId=item.id;entry.stage=stage;entry.text=`${replacement?'Replaced':'Updated'} ${String(item.type||'').startsWith('video/')?'video':'photo'}: ${item.name}`;});
    if(replacement&&!linked.length)p.workLog.unshift({id:uid(),stage,kind:'photo',photoId:item.id,text:`Replaced ${String(item.type||'').startsWith('video/')?'video':'photo'}: ${item.name}`,createdAt:now});
    if(!save()){p.photos=photosBefore;p.workLog=logBefore;return {ok:false,message:'The project update could not be saved. The original media was kept.'};}
    return {ok:true,oldMediaId:replacement&&oldWasStored?oldId:''};
  }
  async function saveDialog(ev){
    ev.preventDefault();if(!currentDialog)return;const {kind,id,opts}=currentDialog;if(currentDialog.conflict){toast('This record changed in another tab. Copy your edits, then reopen it.');return;}const dialogForm=$('#dialogForm'),invalid=dialogForm.querySelector('input:invalid,select:invalid,textarea:invalid');if(invalid){const panel=invalid.closest('[data-edit-panel]');if(panel)setEditDialogTab(Number(panel.dataset.editPanel));invalid.reportValidity();return;}const form=new FormData(dialogForm);const obj={};for(const f of fields[kind])if(f.name)obj[f.name]=form.get(f.name)||'';
    if(kind==='estimateBuild'){
      if(!assistantSaveEstimateBuild(obj))return;$('#appDialog').close();currentDialog=null;return;
    }
    if(['transaction','invoice','payment','paperwork','growthTask','teamTask'].includes(kind)){
      if(kind==='invoice')obj.paymentLinks={cashApp:String(obj.cashApp||'').trim(),square:String(obj.square||'').trim()};
      const result=window.SotsBusinessSystems?.assistantSaveRecord(kind,obj,businessContext(),id||'',currentDialog.recordSnapshot||'');
      if(!result?.ok){toast(result?.message||'This record could not be saved. Review its fields and try again.');return;}
      $('#appDialog').close();currentDialog=null;renderAll();toast(result.message||'Saved to this browser.');return;
    }
    if(kind==='project'){
      obj.area=Number(obj.area)||0;obj.clientName=obj.clientName.trim();for(const key of ['contractAmount','actualMaterialCost','actualLaborCost','depositAmount','amountPaid','laborCollected','laborSharePaid'])obj[key]=obj[key]===''?'':Math.max(0,Number(obj[key])||0);
      if(obj.depositAmount!==''&&(obj.amountPaid===''||obj.depositAmount>obj.amountPaid)){toast('Enter total received including the deposit; it cannot be less than the deposit.');return;}
      if(id){Object.assign(project(id),obj);ensureProjectOps(project(id));}else{const p={...obj,id:uid(),rooms:[],estimates:[],photos:{before:[],after:[]},workLog:[],installChecklist:{}};ensureProjectOps(p);db.projects.unshift(p);}
    }else if(kind==='contact'){
      if(id){const target=contact(id);Object.assign(target,obj);if(target.role!=='Partner')db.contacts.forEach(c=>{if(c.referralPartnerId===id)c.referralPartnerId='';});if(target.role!=='Lead'){target.referralPartnerId='';target.qualified='';target.referralDate='';}}else db.contacts.unshift({...obj,id:uid()});
    }else if(kind==='event'){
      if(id)Object.assign(db.events.find(e=>e.id===id),obj);else db.events.push({...obj,id:uid(),status:'Planned'});
    }else if(kind==='room'){
      const p=project(opts.projectId||selectedLayoutProject);if(!p){toast('Choose a project first.');return;}p.rooms=p.rooms||[];const priorRoom=opts.id?p.rooms.find(x=>x.id===opts.id):null;const wasFloor=priorRoom&&surfaceTypeOf(priorRoom)==='floor';obj.surfaceType=obj.surfaceType||'floor';obj.shape=obj.shape||'rectangle';
      if(obj.surfaceType==='stairs'){
        obj.stepCount=Number(obj.stepCount)||0;obj.stairWidth=Number(obj.stairWidth)||0;obj.treadDepthIn=Number(obj.treadDepthIn)||0;obj.riserHeightIn=Number(obj.riserHeightIn)||0;obj.landingLength=Number(obj.landingLength)||0;obj.landingWidth=Number(obj.landingWidth)||0;
        if(!Number.isInteger(obj.stepCount)||obj.stepCount<1||obj.stairWidth<=0||obj.treadDepthIn<=0||obj.riserHeightIn<=0){toast('Enter a whole step count and positive stair width, tread depth, and riser height.');return;}
        if((obj.landingLength>0)!==(obj.landingWidth>0)){toast('Enter both landing dimensions, or leave both blank.');return;}
        obj.length=0;obj.width=0;obj.shape='rectangle';obj.cutoutLength=0;obj.cutoutWidth=0;
      }else{
        const len=Number(obj.length)||0,wid=Number(obj.width)||0;obj.length=len;obj.width=wid;
        if(!len||!wid){toast('Enter a length and width greater than zero.');return;}
        if(!['floor','subfloor-repair'].includes(obj.surfaceType))obj.shape='rectangle';
        if(obj.shape==='l-shape'){
          obj.cutoutLength=Number(obj.cutoutLength)||0;obj.cutoutWidth=Number(obj.cutoutWidth)||0;
          if(!(obj.cutoutLength>0&&obj.cutoutWidth>0&&obj.cutoutLength<len&&obj.cutoutWidth<wid)){toast('For an L-shape, both cutout dimensions must be greater than zero and smaller than the outer room dimensions.');return;}
        }else{obj.shape='rectangle';obj.cutoutLength=0;obj.cutoutWidth=0;}
        obj.stepCount=0;obj.stairWidth=0;obj.treadDepthIn=0;obj.riserHeightIn=0;obj.landingLength=0;obj.landingWidth=0;
      }
      obj.area=measuredRoomArea(obj);
      if(opts.id){const r=p.rooms.find(x=>x.id===opts.id);if(!r)return;Object.assign(r,obj);}else p.rooms.push({...obj,id:uid()});if(p.rooms.some(r=>surfaceTypeOf(r)==='floor'))p.area=projectFloorArea(p);else if(obj.surfaceType==='floor'||wasFloor)p.area=0;
    }else if(kind==='email'){
      const c=contact(obj.contactId);db.mailLog.unshift({id:uid(),date:todayISO(),contact:c?.name||'No contact',subject:obj.subject,body:obj.body});
    }else if(kind==='line'){
      const saved=opts.projectId?project(opts.projectId)?.estimates?.find((item,index)=>opts.estimateId?item.id===opts.estimateId:index===Number(opts.estimateIndex)):null;
      if(opts.projectId&&!saved){toast('That saved estimate is no longer available.');return;}
      if(saved&&currentDialog.savedEstimateSnapshot!==null&&JSON.stringify(saved)!==currentDialog.savedEstimateSnapshot){toast('This estimate changed while the form was open. Reopen it before saving.');return;}
      if(saved&&assistantActiveEstimateIsDirtyFor(opts.projectId,saved)){toast('The active estimate has unsaved changes. Save or discard that draft before editing its saved lines.');return;}
      const items=saved?(saved.items||(saved.items=[])):lastEstimate?.items;if(!items){toast('Open or choose an estimate first.');return;}
      const existing=opts.editId?items.find(item=>item.id===opts.editId):opts.itemIndex!=null?items[Number(opts.itemIndex)]:null;
      if((opts.editId||opts.itemIndex!=null)&&!existing){toast('That material line is no longer available. Reopen the estimate and try again.');return;}
      const before=saved?JSON.stringify(saved):'';
      const values={name:obj.name,product:obj.product||obj.name,qty:Math.max(0,Number(obj.qty)||0),unit:obj.unit||'sq ft',price:Math.max(0,Number(obj.price)||0)};
      if(existing)Object.assign(existing,values);else items.push({id:uid(),...values,kind:'material',payer:saved?.payer||lastEstimate?.payer||'',required:false});
      if(saved){refreshStoredEstimateTotals(saved);if(JSON.stringify(saved)!==before)saved.approvalStatus='Pending';if(!save())return;assistantRefreshActiveSavedEstimate(opts.projectId,saved);}else if(lastEstimate)refreshEstimateTotals();
    }else if(kind==='crew'){
      const crewProject=opts.projectId?project(opts.projectId):null;
      const saved=opts.projectId&&!crewProject?null:opts.estimateId?crewProject?.estimates?.find(item=>item.id===opts.estimateId):null;
      const items=crewProject?(crewProject.crewItems||(crewProject.crewItems=[])):lastEstimate?.crewItems;if(!items){toast('Open or choose an estimate first.');return;}
      const existing=opts.editId?items.find(item=>item.id===opts.editId):opts.itemIndex!=null?items[Number(opts.itemIndex)]:null;
      const values={name:obj.name,product:obj.product||'',qty:Math.max(0,Number(obj.qty)||0),unit:String(obj.unit||'').trim()};
      if(existing)Object.assign(existing,values);else items.push({id:uid(),...values,hdUrl:''});
      if(crewProject){for(const estimate of crewProject.estimates||[])if(Array.isArray(estimate.crewItems))estimate.crewItems=structuredClone(items);if(!save())return;}
      else if(saved&&!save())return;
    }else if(kind==='estimate'){
      const p=project(opts.projectId),saved=p?.estimates?.find((item,index)=>opts.estimateId?item.id===opts.estimateId:index===Number(opts.estimateIndex));
      if(!saved){toast('That saved estimate is no longer available.');return;}
      if(currentDialog.savedEstimateSnapshot!==null&&JSON.stringify(saved)!==currentDialog.savedEstimateSnapshot){toast('This estimate changed while the form was open. Reopen it before saving.');return;}
      if(assistantActiveEstimateIsDirtyFor(opts.projectId,saved)){toast('The active estimate has unsaved changes. Save or discard that draft before editing its saved details.');return;}
      const before=JSON.stringify(saved);
      saved.label=String(obj.label||'').trim();saved.room=String(obj.room||'').trim();saved.scope=String(obj.scope||'').trim();saved.town=String(obj.town||'').trim();saved.address=String(obj.address||'').trim();
      if(JSON.stringify(saved)!==before)saved.approvalStatus='Pending';
    }else if(kind==='photo'){
      const file=form.get('replacement');let replacement=null,newId='';
      if(file&&file.size){
        try{
          let prepared;if(file.type.startsWith('image/'))prepared=await compressProjectPhoto(file);else if(file.type.startsWith('video/'))prepared={blob:file,type:file.type};else{toast('Choose an image or video file.');return;}
          newId=uid();await putProjectMedia(newId,prepared.blob);replacement={id:newId,type:prepared.type,size:Number(prepared.blob.size)||0};
        }catch(error){toast(`Replacement was not stored: ${error.message||'check the file and available phone storage.'}`);return;}
      }
      const updated=assistantUpdatePhotoRecord(opts.projectId,id,String(obj.name||''),String(obj.stage||''),replacement,currentDialog.recordSnapshot||'');
      if(!updated.ok){if(newId)deleteProjectMedia(newId).catch(()=>{});toast(updated.message);return;}
      if(updated.oldMediaId)deleteProjectMedia(updated.oldMediaId).catch(()=>{});
      $('#appDialog').close();currentDialog=null;renderAll();if($('#photosDialog').open&&activePhotoProjectId===opts.projectId)renderPhotoDialog();toast(replacement?'Photo or video replaced and updated.':'Photo or video details updated.');return;
    }else if(kind==='paymentSettings'){
      const cashRaw=String(obj.cashApp||'').trim(),squareRaw=String(obj.square||'').trim(),cashApp=window.SotsBusinessSystems?.normalizeCashAppLink(cashRaw),square=window.SotsBusinessSystems?.normalizeSquareLink(squareRaw);
      if(cashRaw&&cashApp===null){toast('Enter a Cash App $Cashtag or a valid cash.app link.');return;}
      if(squareRaw&&square===null){toast('Enter a secure Square link from square.link, square.site, or squareup.com.');return;}
      db.invoicePaymentSettings={cashApp:cashApp||'',square:square||''};
    }
    if(!['line','crew'].includes(kind)&&!save())return;if(kind==='estimate'){const saved=project(opts.projectId)?.estimates?.find((item,index)=>opts.estimateId?item.id===opts.estimateId:index===Number(opts.estimateIndex));if(saved)assistantRefreshActiveSavedEstimate(opts.projectId,saved);}$('#appDialog').close();renderAll();if(['line','crew'].includes(kind))renderEstimateResult();toast(kind==='email'?'Communication note saved.':kind==='line'?`Material line ${opts.projectId?'saved to project.':'updated in the current estimate.'}`:kind==='crew'?`Crew supply ${opts.projectId?'saved to project.':'updated in the current estimate.'}`:'Saved to this browser.');
  }
  function deleteThing(kind,id,contextId='',contextIndex=''){
    const targetProject=kind==='estimate'?project(id):null;
    const estimate=kind==='estimate'?targetProject?.estimates?.find((e,index)=>contextId?e.id===contextId:index===Number(contextIndex)):null;
    if(kind==='estimate'&&!estimate)return false;
    const targetContact=kind==='contact'?contact(id):null;
    const targetEvent=kind==='event'?db.events.find(e=>e.id===id):null;
    const labels={project:'project',contact:targetContact?.role?.toLowerCase()||'contact',event:'schedule event',room:'layout',layout:'all layouts',estimate:'saved estimate'};
    let message=`Delete this ${labels[kind]}?`;
    if(kind==='project')message=`Delete “${project(id)?.title||'this project'}”, including its saved estimates, layouts, photos, and crew details? Linked schedule events will stay on the calendar but be unlinked from this project.`;
    if(kind==='contact')message=`Delete ${targetContact?.name||'this contact'}? Any project links to this contact will be cleared; projects and schedule events will remain.`;
    if(kind==='event')message=`Delete the schedule event “${targetEvent?.title||'this event'}”?`;
    if(kind==='room')message=`Delete the layout “${estimateRoomForKey(project(contextId||selectedLayoutProject),id)?.name||'measurement'}”? Saved estimates will keep their own measured values.`;
    if(kind==='layout')message=`Delete all layouts for “${project(id)?.title||'this project'}”? Saved estimates will keep their own measured values.`;
    if(kind==='estimate')message=`Delete saved estimate “${estimate.label||'Estimate'}”? The project and its other estimates will remain.`;
    const activeEstimateAffected=!!lastEstimate&&(kind==='project'?lastEstimate.projectId===id:kind==='estimate'?lastEstimate.projectId===id&&(estimate.id?lastEstimate.id===estimate.id:savedEstimateSnapshot!==null&&JSON.stringify(estimate)===savedEstimateSnapshot):false);
    const activeEstimateDirty=activeEstimateAffected&&assistantActiveEstimateHasUnsavedChanges();
    if(activeEstimateDirty)message+=' Unsaved changes to the current estimate will also be discarded.';
    if(!confirm(message))return false;
    if(kind==='project'){
      db.projects=db.projects.filter(x=>x.id!==id);db.events.forEach(e=>{if(e.projectId===id)e.projectId='';});
    }
    if(kind==='contact'){
      db.contacts=db.contacts.filter(x=>x.id!==id);db.contacts.forEach(c=>{if(c.referralPartnerId===id)c.referralPartnerId='';});
      db.projects.forEach(p=>{if(p.clientId===id){p.clientId='';if(targetContact&&p.clientName===targetContact.name)p.clientName='';}if(p.partnerId===id){p.partnerId='';if(!p.clientId&&targetContact&&[targetContact.name,targetContact.company].includes(p.clientName))p.clientName='';}});
    }
    if(kind==='event')db.events=db.events.filter(x=>x.id!==id);
    if(kind==='estimate')targetProject.estimates=targetProject.estimates.filter(e=>e!==estimate);
    let layoutKeys=null,layoutProject=null;
    if(kind==='room'||kind==='layout'){
      const p=project(kind==='layout'?id:contextId||selectedLayoutProject);
      if(!p)return false;
      p.rooms=p.rooms||[];const oldRooms=p.rooms;const removed=kind==='layout'?[...oldRooms]:oldRooms.filter((room,index)=>layoutRoomKey(room,index)===id);if(!removed.length)return false;
      const keys=new Map();const remaining=[];oldRooms.forEach((room,index)=>{const key=layoutRoomKey(room,index);if(removed.includes(room))keys.set(key,'');else{keys.set(key,layoutRoomKey(room,remaining.length));remaining.push(room);}});p.rooms=remaining;
      if(p.rooms.some(r=>surfaceTypeOf(r)==='floor'))p.area=projectFloorArea(p);else if(removed.some(r=>surfaceTypeOf(r)==='floor'))p.area=0;
      for(const saved of p.estimates||[])if(saved.roomId&&keys.has(saved.roomId))saved.roomId=keys.get(saved.roomId);
      layoutKeys=keys;layoutProject=p;
    }
    if(!save())return false;
    if(layoutProject&&lastEstimate?.projectId===layoutProject.id){
      if(lastEstimate.roomId&&layoutKeys.has(lastEstimate.roomId))lastEstimate.roomId=layoutKeys.get(lastEstimate.roomId);
      if(savedEstimateSnapshot!==null){const prior=JSON.parse(savedEstimateSnapshot);const saved=(layoutProject.estimates||[]).find(e=>prior.id?e.id===prior.id:JSON.stringify({...e,roomId:prior.roomId})===savedEstimateSnapshot);if(saved)savedEstimateSnapshot=JSON.stringify(saved);}
    }
    if(kind==='project'&&activePhotoProjectId===id){$('#photosDialog').close();activePhotoProjectId='';}
    if(activeEstimateAffected){clearEstimateResult();estimateFormDraft=false;homeDepotDraft={estimateId:'',text:''};}
    if(kind==='layout'&&selectedLayoutProject===id)selectedLayoutProject='';
    renderAll();toast('Deleted.');return true;
  }
  function setSidebarOpen(open){const sidebar=$('#sidebar'),menu=$('#mobileMenu'),backdrop=$('#sidebarBackdrop');sidebar.classList.toggle('open',open);backdrop.hidden=!open;menu.setAttribute('aria-expanded',String(open));document.body.classList.toggle('nav-open',open);}
  function switchView(name){
    if(name==='schedule'||name==='mail'){name='office';window.SotsBusinessSystems?.setTab('workflow');}
    $$('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));
    $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
    $('#pageCrumb').textContent=({overview:'Command center',projects:'Projects',contacts:'Clients & leads',partners:'Partners',office:'Back office',assistant:'Company assistant',schedule:'Schedule',estimates:'Estimates',layouts:'Layouts',mail:'Email desk',pricing:'Pricing & materials'})[name]||name;
    setSidebarOpen(false);window.scrollTo({top:0,behavior:'smooth'});
    if(name==='estimates')renderEstimateSelects();if(name==='layouts')renderLayouts();
    updateAssistantQuickContext();
  }
  function confirmDiscardEstimate(){if(!lastEstimate)return true;const draft=homeDepotDraft.estimateId===lastEstimate.id&&homeDepotDraft.text.trim();const dirty=savedEstimateSnapshot===null||JSON.stringify(lastEstimate)!==savedEstimateSnapshot||draft;return !dirty||confirm('Discard unsaved estimate, crew-list, or pasted-list changes? Save to project first to keep them.');}
  function clearEstimateResult(){lastEstimate=null;savedEstimateSnapshot=null;projectCrewSnapshot='null';$('#estimateResult').className='estimate-result empty-result';$('#estimateResult').innerHTML='<div class="empty-illustration">$</div><h2>Your estimate appears here</h2><p>Choose the floor, area, and payer to see material, labor, removal, and trim line items with shopping links.</p>';}
  function assistantActiveEstimateHasUnsavedChanges(){
    if(!lastEstimate)return false;
    const pastedDraft=homeDepotDraft.estimateId===lastEstimate.id&&homeDepotDraft.text.trim();
    return savedEstimateSnapshot===null||JSON.stringify(lastEstimate)!==savedEstimateSnapshot||!!pastedDraft;
  }
  function assistantEstimateMatchesActive(projectId,estimate){
    if(!lastEstimate||lastEstimate.projectId!==projectId)return false;
    if(estimate?.id)return lastEstimate.id===estimate.id;
    return !lastEstimate.id&&savedEstimateSnapshot!==null&&JSON.stringify(estimate)===savedEstimateSnapshot;
  }
  function assistantActiveEstimateIsDirtyFor(projectId,estimate){return assistantEstimateMatchesActive(projectId,estimate)&&assistantActiveEstimateHasUnsavedChanges();}
  function assistantRefreshActiveSavedEstimate(projectId,estimate){
    if(!assistantEstimateMatchesActive(projectId,estimate))return;
    lastEstimate={...structuredClone(estimate),projectId,workSurface:estimate.workSurface||'floor',approvalStatus:estimate.approvalStatus||'Pending'};
    savedEstimateSnapshot=JSON.stringify(estimate);renderEstimateResult();
  }
  function assistantPageContext(){
    const view=$$('.view.active')[0]?.id.replace(/^view-/,'')||'overview',officeTab=$('[data-office-tab][aria-selected="true"]')?.dataset.officeTab||'';
    const labels={overview:'Command center',projects:'Projects',contacts:'Clients & leads',partners:'Partners',office:'Back office',assistant:'Company assistant',estimates:'Estimates',layouts:'Layouts',pricing:'Pricing & materials'};
    const tabs={bookkeeping:'Bookkeeping & tax',payments:'Getting paid',paperwork:'Business paperwork',growth:'Lead generation',workflow:'Calendar & communications',team:'Team & HR desk'};
    return {view,officeTab,label:view==='office'?(tabs[officeTab]||labels.office):(labels[view]||view)};
  }
  function updateAssistantQuickContext(){const context=$('#assistantQuickContext');if(context)context.textContent=`Current page: ${assistantPageContext().label}`;}
  function assistantNormalize(value){return String(value??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
  function assistantContainsPhrase(text,phrase){const normalized=assistantNormalize(phrase);return !!normalized&&(` ${assistantNormalize(text)} `).includes(` ${normalized} `);}
  function assistantTargetRecords(entity){
    const make=(record,id,label,context='',parentId='',index='',extra={})=>({entity,record,id:String(id??''),label:String(label||''),context:String(context||''),parentId:String(parentId||''),index, ...extra});
    if(entity==='project')return db.projects.map((item,index)=>make(item,item.id,item.title,`${item.town||''} ${item.status||''}`,'',index));
    if(entity==='contact')return db.contacts.map((item,index)=>make(item,item.id,item.name,`${item.company||''} ${item.role||''} ${item.town||''}`,'',index));
    if(entity==='event')return db.events.map((item,index)=>make(item,item.id,item.title,`${item.date||''} ${item.time||''} ${project(item.projectId)?.title||''}`,'',index));
    if(entity==='room')return db.projects.flatMap(p=>(p.rooms||[]).map((item,index)=>make(item,layoutRoomKey(item,index),item.name,`${p.title||''} ${surfaceLabel(surfaceTypeOf(item))}`,p.id,index,{projectLabel:p.title||'',surfaceLabel:surfaceLabel(surfaceTypeOf(item))})));
    if(entity==='estimate')return db.projects.flatMap(p=>(p.estimates||[]).map((item,index)=>make(item,item.id,item.label||'Estimate',p.title||'Project',p.id,index,{projectLabel:p.title||''})));
    if(entity==='paymentSettings')return [make(db.invoicePaymentSettings||{},'default-payment-links','Default invoice payment links','Cash App / Square')];
    if(entity==='materialLine')return db.projects.flatMap(p=>(p.estimates||[]).flatMap((estimate,estimateIndex)=>(estimate.items||[]).map((item,index)=>make(item,item.id,item.name,`${estimate.label||'Estimate'} · ${p.title||'Project'}`,p.id,index,{estimateId:estimate.id||'',estimateIndex,projectLabel:p.title||'',estimateLabel:estimate.label||'Estimate'}))));
    if(entity==='crewSupply')return db.projects.flatMap(p=>(p.crewItems||[]).map((item,index)=>make(item,item.id,item.name,p.title||'Project',p.id,index,{projectLabel:p.title||''})));
    if(entity==='photo')return db.projects.flatMap(p=>Object.entries(p.photos||{}).flatMap(([stage,items])=>(Array.isArray(items)?items:[]).map((item,index)=>make(item,item.id,item.name,`${p.title||'Project'} · ${stage}`,p.id,index,{stage,projectLabel:p.title||''}))));
    if(entity==='transaction')return (db.transactions||[]).filter(item=>item.source==='manual').map((item,index)=>make(item,item.id,item.description||item.payee||'Bookkeeping record',`${item.payee||''} ${item.date||''} ${item.category||''}`,'',index));
    if(entity==='teamTask')return (db.teamTasks||[]).map((item,index)=>make(item,item.id,item.title||'Team task',`${item.role||''} ${item.category||''} ${item.dueDate||''}`,'',index));
    if(entity==='growthTask')return (db.growthTasks||[]).map((item,index)=>make(item,item.id,item.title||'Growth action',`${item.kind||''} ${item.dueDate||''}`,'',index));
    if(entity==='invoice')return (db.invoices||[]).map((item,index)=>make(item,item.id,item.number||'Invoice',project(item.projectId)?.title||'',item.projectId,index));
    if(entity==='payment')return (db.payments||[]).map((item,index)=>make(item,item.id,item.description||'Payment',`${item.date||''} ${project(item.projectId)?.title||''}`,item.projectId,index));
    if(entity==='paperwork')return (db.documents||[]).map((item,index)=>make(item,item.id,item.title||'Document',`${item.category||''} ${project(item.projectId)?.title||''}`,'',index));
    return [];
  }
  function assistantTargetById(entity,id,parentId='',index='',stage=''){
    return assistantTargetRecords(entity).find(item=>(id?item.id===String(id):item.index===Number(index))&&(!parentId||item.parentId===String(parentId))&&(!stage||item.stage===stage))||null;
  }
  function assistantResolveTarget(entity,question,roleHint=''){
    let candidates=assistantTargetRecords(entity);if(entity==='contact'&&roleHint)candidates=candidates.filter(item=>item.record.role===roleHint);
    if(entity==='paymentSettings'&&candidates.length===1)return {target:candidates[0],matches:candidates,candidates};
    const q=assistantNormalize(question),matches=candidates.filter(item=>assistantNormalize(item.label).length>=2&&assistantContainsPhrase(q,item.label));
    if(matches.length>1){const mentionedProjects=[...new Set(candidates.filter(item=>item.parentId&&item.projectLabel&&assistantContainsPhrase(q,item.projectLabel)).map(item=>item.parentId))];if(mentionedProjects.length===1)matches.splice(0,matches.length,...matches.filter(item=>item.parentId===mentionedProjects[0]));}
    if(matches.length>1){const withContext=matches.filter(item=>{const hints=[item.estimateLabel,item.surfaceLabel].filter(Boolean);if(hints.length)return hints.some(hint=>assistantContainsPhrase(q,hint));const context=assistantNormalize(item.context);return context&&assistantContainsPhrase(q,context);});if(withContext.length)matches.splice(0,matches.length,...withContext);}
    if(matches.length>1){const longest=Math.max(...matches.map(item=>assistantNormalize(item.label).length));const best=matches.filter(item=>assistantNormalize(item.label).length===longest);if(best.length<matches.length)matches.splice(0,matches.length,...best);}
    return {target:matches.length===1?matches[0]:null,matches,candidates};
  }
  function assistantEscapeRegex(value){return String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
  function assistantParseAssignments(question,schema){
    const source=String(question||''),values={};
    for(const field of schema||[]){if(!field?.name)continue;const aliases=[field.name,String(field.label||'').replace(/\s*\([^)]*\)/g,'').trim(),...(field.aliases||[])].filter(Boolean);let found=null;
      for(const alias of [...new Set(aliases)].sort((a,b)=>b.length-a.length)){const key=assistantEscapeRegex(alias);
        const pair=source.match(new RegExp(`(?:^|[\\s;,])${key}\\s*[:=]\\s*(?:"([^"]*)"|'([^']*)'|([^;,]+?)(?=\\s+[A-Za-z][A-Za-z0-9 _/-]*\\s*[:=]|[,;]|$))`,'i'));
        const phrase=source.match(new RegExp(`\\b(?:set|change|update|make)\\s+(?:the\\s+)?${key}\\s+(?:to|as)\\s+(?:"([^"]*)"|'([^']*)'|(.+?))(?=\\s+and\\s+(?:set|change|update|make)\\b|[,;]|$)`,'i'));
        const match=pair||phrase;if(match){found=(match[1]??match[2]??match[3]??'').trim();break;}
      }
      if(found!==null)values[field.name]=found;
    }
    return values;
  }
  function assistantApplyValuesToForm(form,schema,question){
    if(!form)return [];
    const values=assistantParseAssignments(question,schema),applied=[],order={projectId:0,role:0,surfaceType:0,surface:1,type:1,condition:2,materialId:3,payer:4},orderedSchema=[...(schema||[])].sort((a,b)=>(order[a?.name]??10)-(order[b?.name]??10));
    for(const field of orderedSchema){if(!field?.name||!Object.prototype.hasOwnProperty.call(values,field.name))continue;const control=Array.from(form.elements).find(item=>item.name===field.name);if(!control)continue;const value=values[field.name];
      if(control.type==='file')continue;
      if(control.type==='checkbox'){control.checked=/^(?:true|yes|on|include|included)$/i.test(value);}
      else if(control.tagName==='SELECT'){const options=Array.from(control.options),exact=options.find(item=>item.value.toLowerCase()===value.toLowerCase()||item.textContent.trim().toLowerCase()===value.toLowerCase()),matches=options.filter(item=>assistantNormalize(item.textContent).startsWith(assistantNormalize(value)));const option=exact|| (matches.length===1?matches[0]:null);if(!option)continue;control.value=option.value;}
      else control.value=value;
      control.dispatchEvent(new Event('input',{bubbles:true}));control.dispatchEvent(new Event('change',{bubbles:true}));applied.push(field.label||field.name);
    }
    return applied;
  }
  function assistantApplyDialogValues(kind,question){return assistantApplyValuesToForm($('#dialogForm'),fields[kind]||[],question);}
  function assistantChoices(intent,question,records,message){
    const choices=(records||[]).slice(0,8).map(item=>({label:`${item.label}${item.context?` · ${item.context}`:''}`,operation:intent.operation,entity:item.entity,id:item.id,parentId:item.parentId,index:item.index,stage:item.stage||'',question}));
    return {text:`${message}${choices.length?' Choose a record below:':''}`,choices};
  }
  function assistantOpenBusinessForm(entity,question,projectId=''){
    const defaults={
      transaction:{type:'expense',category:'other-expense',date:todayISO(),projectId,receiptDocumentId:''},
      invoice:{projectId,date:todayISO(),dueDate:'',cashApp:window.SotsBusinessSystems?.normalizeCashAppLink(db.invoicePaymentSettings?.cashApp)||'',square:window.SotsBusinessSystems?.normalizeSquareLink(db.invoicePaymentSettings?.square)||''},
      payment:{projectId,invoiceId:'',kind:'payment',date:todayISO(),method:'Cash'},
      paperwork:{category:'other',date:todayISO(),projectId,contactId:''},
      growthTask:{kind:'Other',dueDate:'',status:'pending'},
      teamTask:{category:'Other',role:'All roles',dueDate:'',status:'pending'}
    };
    const labels={transaction:'bookkeeping record',invoice:'invoice',payment:'payment record',paperwork:'document record',growthTask:'growth action',teamTask:'team task'};
    if(!defaults[entity])return {text:`I can’t create that record type from the assistant yet.`};
    openDialog(entity,'',{projectId,record:defaults[entity]});
    const applied=assistantApplyDialogValues(entity,question);
    return {text:`The ${labels[entity]} form is open in the assistant. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review and tap Save; the app’s existing checks still apply.`};
  }
  function assistantCreateRecord(intent,question,forcedTarget=null){
    const projectTarget=forcedTarget?.entity==='project'?forcedTarget:assistantResolveTarget('project',question).target;
    if(intent.entity==='project'){openDialog('project');const applied=assistantApplyDialogValues('project',question);return {text:`The new project form is open here. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review the details and tap Save; required fields and project checks still apply.`};}
    if(intent.entity==='contact'){openDialog('contact','',{role:intent.roleHint||'Lead'});const applied=assistantApplyDialogValues('contact',question);return {text:`The new ${intent.roleHint||'contact'} form is open here. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review and tap Save.`};}
    if(intent.entity==='event'){openDialog('event','',{projectId:projectTarget?.id||''});const applied=assistantApplyDialogValues('event',question);return {text:`The schedule-event form is open here. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review the date, time, project, and location before saving.`};}
    if(intent.entity==='room'){
      const chosen=projectTarget?.id||selectedLayoutProject||(db.projects.length===1?db.projects[0].id:'');
      if(!chosen){const projects=assistantTargetRecords('project');return projects.length?assistantChoices({operation:'createRoomForProject',entity:'project'},question,projects,'Choose the project for this layout first.'): {text:'Create a project before adding a layout.'};}
      selectedLayoutProject=chosen;openDialog('room','',{projectId:chosen});const applied=assistantApplyDialogValues('room',question);return {text:`The new layout form for “${project(chosen)?.title||'the selected project'}” is open. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review dimensions and save.`};
    }
    if(intent.entity==='photo'){
      if(!projectTarget)return assistantChoices({operation:'createPhotoForProject',entity:'project'},question,assistantTargetRecords('project'),'Which project should hold the photo or issue evidence?');
      openProjectPhotos(projectTarget.id);const stage=projectPhotoStages.find(item=>assistantContainsPhrase(question,item.key)||assistantContainsPhrase(question,item.label));if(stage)$('#photoStageSelect').value=stage.key;return {text:`The photo log for “${projectTarget.record.title}” is open. Choose the stage and select the photo or video file; it stays in this browser profile.`};
    }
    if(intent.entity==='email'){openDialog('email');const applied=assistantApplyDialogValues('email',question);return {text:`The communication-note form is open. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review and save the note; this does not send a message.`};}
    if(intent.entity==='materialLine'){
      const all=assistantTargetRecords('estimate'),q=assistantNormalize(question),explicitSavedTarget=all.some(item=>{const label=assistantNormalize(item.label),projectLabel=assistantNormalize(item.projectLabel);return (label.length>7&&q.includes(label))||(projectLabel&&assistantContainsPhrase(question,item.projectLabel));});
      if(lastEstimate&&!explicitSavedTarget){openDialog('line');const applied=assistantApplyDialogValues('line',question);return {text:`The material-line form for the current estimate is open here. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review and save the line, then save the estimate to the project.`};}
      let candidates=all.filter(item=>{const label=assistantNormalize(item.label),context=assistantNormalize(item.context);return (label.length>7&&q.includes(label))||(context&&q.includes(context));});
      if(!candidates.length&&projectTarget)candidates=all.filter(item=>item.parentId===projectTarget.id);
      if(!candidates.length&&all.length===1)candidates=all;
      if(candidates.length===1){const target=candidates[0];if(assistantActiveEstimateIsDirtyFor(target.parentId,target.record))return {text:'I left the saved estimate unchanged because its active draft has unsaved changes. Save or discard that draft before adding a saved line.'};openDialog('line','',{projectId:target.parentId,estimateId:target.id,estimateIndex:target.index});const applied=assistantApplyDialogValues('line',question);return {text:`The material-line form for “${target.label}” under “${target.context}” is open. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review and save; saved totals will be recalculated and the estimate will return to Pending.`};}
      if(candidates.length>1)return assistantChoices({operation:'createLineForEstimate',entity:'estimate'},question,candidates,'Choose which saved estimate should receive the material line.');
      return {text:'Build or save an estimate first, then ask me to add a material line to it.'};
    }
    if(intent.entity==='crewSupply'&&lastEstimate){openDialog('crew');const applied=assistantApplyDialogValues('crew',question);return {text:`The crew-supply form for the current estimate is open. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review and save the item, then save the estimate to the project.`};}
    if(intent.entity==='crewSupply'&&projectTarget){openDialog('crew','',{projectId:projectTarget.id});const applied=assistantApplyDialogValues('crew',question);return {text:`The crew-supply form for “${projectTarget.record.title}” is open. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review and save the item.`};}
    if(intent.entity==='crewSupply'&&db.projects.length)return assistantChoices({operation:'createCrewForProject',entity:'project'},question,assistantTargetRecords('project'),'Choose the project that should hold this crew supply.');
    if(intent.entity==='paymentSettings'){openDialog('paymentSettings','settings',{record:db.invoicePaymentSettings||{}});const applied=assistantApplyDialogValues('paymentSettings',question);return {text:`The default invoice payment links form is open in the assistant. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review the links and tap Save; Cash App and Square domains are validated before saving.`};}
    if(intent.entity==='estimate'){
      const defaults=assistantEstimateBuildDefaults(projectTarget?.id||'');openDialog('estimateBuild','',{record:defaults});
      const applied=assistantApplyDialogValues('estimateBuild',question),needsProject=!defaults.projectId&&!assistantParseAssignments(question,fields.estimateBuild).projectId;
      return {text:`The estimate builder is open here; you stay on the current page. ${applied.length?`I filled: ${applied.join(', ')}. `:''}${needsProject?'Choose a project or enter a project / quote name. ':''}Confirm the measured area and choose who pays for materials, then review the product and tap Save.`};
    }
    return assistantOpenBusinessForm(intent.entity,question,projectTarget?.id||'');
  }
  function assistantDeleteTarget(intent,target){
    const entity=intent.entity;
    if(intent.entity==='project')return deleteThing('project',target.id);
    if(intent.entity==='contact')return deleteThing('contact',target.id);
    if(intent.entity==='event')return deleteThing('event',target.id);
    if(intent.entity==='room')return deleteThing('room',target.id,target.parentId);
    if(intent.entity==='estimate')return deleteThing('estimate',target.parentId,target.id,String(target.index));
    if(intent.entity==='paymentSettings'){if(!confirm('Clear the default Cash App and Square links for future invoices? Links already saved on an invoice are not changed.'))return false;db.invoicePaymentSettings={cashApp:'',square:''};if(!save())return false;renderAll();toast('Default invoice payment links cleared.');return true;}
    if(intent.entity==='photo'){
      if(!confirm(`Remove “${target.label}” from ${target.context}? This also removes its timeline link.`))return false;
      activePhotoProjectId=target.parentId;removeProjectPhoto(target.stage,target.id);return !assistantTargetById('photo',target.id,target.parentId,target.index,target.stage);
    }
    if(intent.entity==='materialLine'){
      const p=project(target.parentId),estimate=p?.estimates?.find((item,index)=>target.estimateId?item.id===target.estimateId:index===target.estimateIndex);if(!estimate)return false;
      const item=estimate.items?.find((entry,index)=>target.id?entry.id===target.id:index===target.index);if(!item)return false;
      const dirty=assistantActiveEstimateIsDirtyFor(p.id,estimate);
      if(!confirm(`Remove material line “${item.name}” from “${estimate.label||'Estimate'}”${dirty?'? This also replaces unsaved edits to this estimate.':'?'} The saved totals will be recalculated and its approval status will return to Pending.`))return false;
      const before=JSON.stringify(estimate);estimate.items=estimate.items.filter(entry=>entry!==item);refreshStoredEstimateTotals(estimate);if(JSON.stringify(estimate)!==before)estimate.approvalStatus='Pending';if(!save())return false;
      if(dirty&&assistantEstimateMatchesActive(p.id,estimate)&&homeDepotDraft.estimateId===lastEstimate.id)homeDepotDraft={estimateId:'',text:''};
      assistantRefreshActiveSavedEstimate(p.id,estimate);
      renderAll();toast('Material line removed.');return true;
    }
    if(intent.entity==='crewSupply'){
      const p=project(target.parentId),items=p?.crewItems||[];const item=items.find((entry,index)=>target.id?entry.id===target.id:index===target.index);if(!p||!item)return false;
      if(!confirm(`Remove crew supply “${item.name}” from “${p.title||'this project'}”?`))return false;
      p.crewItems=items.filter(entry=>entry!==item);for(const estimate of p.estimates||[])if(Array.isArray(estimate.crewItems))estimate.crewItems=structuredClone(p.crewItems);
      if(!save())return false;renderAll();toast('Crew supply removed.');return true;
    }
    if(['transaction','invoice','payment','paperwork','growthTask','teamTask'].includes(entity)){
      const label=({transaction:'bookkeeping record',invoice:'invoice',payment:'payment record',paperwork:'document record',growthTask:'growth action',teamTask:'team task'})[entity];
      const consequence=entity==='invoice'?' Linked payment records will be kept but unlinked.':entity==='paperwork'?' Any bookkeeping receipt links to this document will be cleared.':entity==='payment'?' The project’s received and deposit totals will be recalculated.':'';
      if(!confirm(`Delete ${label} “${target.label}”?${consequence}`))return false;
      const result=window.SotsBusinessSystems?.assistantDeleteRecord(entity,target.id,businessContext(),JSON.stringify(target.record));
      return !!result?.ok;
    }
    return false;
  }
  function assistantPerformAction(intent,question,forcedTarget=null){
    if(intent.operation==='create')return assistantCreateRecord(intent,question,forcedTarget);
    if(intent.operation==='createPhotoForProject')return assistantCreateRecord({operation:'create',entity:'photo'},question,forcedTarget);
    if(intent.operation==='createRoomForProject')return assistantCreateRecord({operation:'create',entity:'room'},question,forcedTarget);
    if(intent.operation==='createCrewForProject')return assistantCreateRecord({operation:'create',entity:'crewSupply'},question,forcedTarget);
    if(intent.operation==='createLineForEstimate'){
      if(!forcedTarget)return {text:'That estimate is no longer available.'};
      if(assistantActiveEstimateIsDirtyFor(forcedTarget.parentId,forcedTarget.record))return {text:'I left the saved estimate unchanged because its active draft has unsaved changes. Save or discard that draft before adding a saved line.'};openDialog('line','',{projectId:forcedTarget.parentId,estimateId:forcedTarget.id,estimateIndex:forcedTarget.index});const applied=assistantApplyDialogValues('line',question);return {text:`The material-line form for “${forcedTarget.label}” under “${forcedTarget.context}” is open. ${applied.length?`I filled: ${applied.join(', ')}. `:''}Review and save; the line updates that saved estimate.`};
    }
    if(intent.operation==='delete'&&intent.entity==='room'&&/\b(?:all|every)\s+layouts?\b/i.test(question)){
      const resolution=forcedTarget?{target:forcedTarget,matches:[forcedTarget],candidates:assistantTargetRecords('project')}:assistantResolveTarget('project',question);
      if(!resolution.target){const available=resolution.matches.length?resolution.matches:resolution.candidates;if(!available.length)return {text:'There is no saved project with layouts to clear.'};return assistantChoices({operation:'deleteAllLayouts',entity:'project'},question,available,'Choose the project whose layouts should be removed.');}
      const deleted=deleteThing('layout',resolution.target.id);return {text:deleted?`Removed all layouts from “${resolution.target.label}”.`:'No change was made; the confirmation was canceled or the record changed before it could be saved.'};
    }
    if(intent.operation==='deleteAllLayouts'){
      const target=forcedTarget||assistantTargetById('project',intent.id,intent.parentId,intent.index);if(!target)return {text:'That project is no longer available.'};
      return {text:deleteThing('layout',target.id)?`Removed all layouts from “${target.label}”.`:'No change was made; the confirmation was canceled or the record changed before it could be saved.'};
    }
    const entity=intent.entity;
    const resolution=forcedTarget?{target:forcedTarget,matches:[forcedTarget],candidates:assistantTargetRecords(entity)}:assistantResolveTarget(entity,question,intent.roleHint);
    if(!resolution.target){
      const available=resolution.matches.length?resolution.matches:resolution.candidates;
      if(!available.length)return {text:`There is no saved ${entity} record to ${intent.operation}. Nothing changed.`};
      return assistantChoices({...intent,entity},question,available,`I need the exact ${entity} record before I can ${intent.operation} it.`);
    }
    const target=resolution.target;
    if(intent.operation==='edit'&&entity==='photo'){
      openDialog('photo',target.id,{projectId:target.parentId,stage:target.stage,record:target.record});
      const applied=assistantApplyDialogValues('photo',question);
      return {text:`The photo / video edit form for “${target.label}” is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Change its display name or project stage, or choose a replacement file; saving keeps the media on this project.`};
    }
    if(intent.operation==='delete'){
      const deleted=assistantDeleteTarget({...intent,entity},target);
      return {text:deleted?`Deleted “${target.label}”.`:'No change was made; the confirmation was canceled or the record changed before it could be saved.'};
    }
    if(intent.operation==='complete'){
      const attr=entity==='teamTask'?'data-team-done':entity==='growthTask'?'data-growth-toggle':'';if(!attr)return {text:`The assistant can’t complete ${entity} records.`};
      const button=$$(`[${attr}]`).find(item=>item.dataset[entity==='teamTask'?'teamDone':'growthToggle']===target.id);if(!button)return {text:`“${target.label}” is already complete or no longer available.`};button.click();
      const current=(entity==='teamTask'?db.teamTasks:db.growthTasks).find(item=>item.id===target.id);return {text:current?.status==='done'?`Marked “${target.label}” complete.`:`No change was made to “${target.label}”.`};
    }
    if(intent.operation!=='edit')return {text:'I did not recognize that record action.'};
    if(entity==='project'){openDialog('project',target.id);const applied=assistantApplyDialogValues('project',question);return {text:`The edit form for “${target.label}” is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review and tap Save to apply changes.`};}
    if(entity==='contact'){openDialog('contact',target.id);const applied=assistantApplyDialogValues('contact',question);return {text:`The edit form for “${target.label}” is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review and tap Save.`};}
    if(entity==='event'){openDialog('event',target.id);const applied=assistantApplyDialogValues('event',question);return {text:`The edit form for “${target.label}” is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review the schedule details and tap Save.`};}
    if(entity==='room'){openDialog('room',target.id,{projectId:target.parentId,id:target.id,record:target.record});const applied=assistantApplyDialogValues('room',question);return {text:`The edit form for “${target.label}” under “${target.context.split(' · ')[0]}” is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review measurements and tap Save.`};}
    if(entity==='estimate'){if(assistantActiveEstimateIsDirtyFor(target.parentId,target.record))return {text:'I left the saved estimate unchanged because its active draft has unsaved changes. Save or discard that draft before editing saved details.'};openDialog('estimate','assistant-edit',{projectId:target.parentId,estimateId:target.id,estimateIndex:target.index,record:target.record});const applied=assistantApplyDialogValues('estimate',question);return {text:`The saved-estimate edit form for “${target.label}” is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review and tap Save. Approval-status changes remain in the estimate’s guarded approval flow.`};}
    if(entity==='paymentSettings'){openDialog('paymentSettings','settings',{record:target.record});const applied=assistantApplyDialogValues('paymentSettings',question);return {text:`The default invoice payment links form is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review and tap Save; Cash App and Square domains are validated before saving.`};}
    if(['transaction','invoice','payment','paperwork','growthTask','teamTask'].includes(entity)){
      openDialog(entity,target.id,{record:target.record,projectId:target.parentId});const applied=assistantApplyDialogValues(entity,question);
      return {text:`The edit form for “${target.label}” is open in the assistant. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review and tap Save; linked records and payment totals are checked before applying changes.`};
    }
    if(entity==='materialLine'){const estimate=project(target.parentId)?.estimates?.find((item,index)=>target.estimateId?item.id===target.estimateId:index===target.estimateIndex);if(assistantActiveEstimateIsDirtyFor(target.parentId,estimate))return {text:'I left the saved estimate unchanged because its active draft has unsaved changes. Save or discard that draft before editing saved lines.'};openDialog('line','assistant-edit',{projectId:target.parentId,estimateId:target.estimateId,estimateIndex:target.estimateIndex,itemIndex:target.index,editId:target.id,record:target.record});const applied=assistantApplyDialogValues('line',question);return {text:`The material-line edit form for “${target.label}” is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review and tap Save.`};}
    if(entity==='crewSupply'){openDialog('crew','assistant-edit',{projectId:target.parentId,itemIndex:target.index,editId:target.id,record:target.record});const applied=assistantApplyDialogValues('crew',question);return {text:`The crew-supply edit form for “${target.label}” is open here. ${applied.length?`I staged: ${applied.join(', ')}. `:''}Review and tap Save.`};}
    return {text:`The app currently has no edit form for ${entity} records, so I left the record unchanged.`};
  }
  function askCompanyAssistant(question,host=$('#assistantTranscript'),input=$('#assistantQuestion')){const text=String(question||'').trim();if(!text)return;const intent=window.SotsCompanyAssistant?.parseActionIntent(text);const response=intent?assistantPerformAction(intent,text):window.SotsCompanyAssistant?.reply(text,db,todayISO(),assistantPageContext());if(!response)return;window.SotsCompanyAssistant.appendTurn(host,text,response);if(input)input.value='';}
  function toggleAssistantPanel(open){const panel=$('#assistantQuickPanel'),button=$('#assistantLauncher');if(!panel||!button)return;const next=open===undefined?panel.hidden:!!open;panel.hidden=!next;button.setAttribute('aria-expanded',String(next));updateAssistantQuickContext();if(next)$('#assistantQuickQuestion')?.focus();}
  function goEstimate(projectId){if(!confirmDiscardEstimate())return false;clearEstimateResult();switchView('estimates');if(projectId){$('#estProject').value=projectId;const p=project(projectId);if(p){$('#quoteProjectTitle').value=p.title||'';$('#quoteContact').value=p.clientId||p.partnerId||'';$('#quoteTown').value=p.town||'';$('#quoteAddress').value=p.address||'';$('#estScope').value=p.scope||'';$('#estArea').value=Number(p.area)>0?p.area:'';$('#estPayer').value=['Client','Partner'].includes(p.materialPayer)?p.materialPayer:'';$('#estType').value=categoryIdFromName(p.floorType)||'auto';if(p.conditions?.toLowerCase().includes('pet'))$('#estCondition').value='pets';renderEstimateLayoutRooms('');if(p.rooms?.length){const key=layoutRoomKey(p.rooms[0],0);$('#estLayoutRoom').value=key;applyEstimateLayoutRoom(key);}else{$('#estSurface').value='floor';$('#estRoom').value='Main room';updateEstimateSurfaceFields();renderMaterialOptions();}}}return true;}
  function openSavedEstimate(projectId,estimateId=''){const p=project(projectId),saved=p?.estimates?.find(x=>estimateId&&x.id===estimateId)||p?.estimates?.[0];if(!saved){goEstimate(projectId);return;}if(!goEstimate(projectId))return;savedEstimateSnapshot=JSON.stringify(saved);projectCrewSnapshot=JSON.stringify(p.crewItems??null);lastEstimate={...structuredClone(saved),projectId,workSurface:saved.workSurface||'floor',approvalStatus:saved.approvalStatus||'Pending'};if(Array.isArray(p.crewItems))lastEstimate.crewItems=structuredClone(p.crewItems);if(!Array.isArray(lastEstimate.crewItems))lastEstimate.crewItems=buildCrewItems(lastEstimate.type,lastEstimate.workSurface);$('#estRoom').value=saved.room||'Room';$('#estArea').value=saved.area||'';$('#estPayer').value=['Client','Partner'].includes(saved.payer)?saved.payer:'';$('#estType').value=saved.type||'auto';$('#estSurface').value=saved.workSurface||'floor';$('#estStairSteps').value=saved.stairCount||'';$('#estStairWidth').value=saved.stairWidth||'';$('#estRepairMaterial').value=saved.repairMaterial||'Subfloor repair materials';$('#estScope').value=saved.scope||p.scope||'';$('#quoteProjectTitle').value=p.title||'';$('#quoteContact').value=saved.customerContactId||p.clientId||p.partnerId||'';$('#quoteTown').value=saved.town||p.town||'';$('#quoteAddress').value=saved.address||p.address||'';renderEstimateLayoutRooms(saved.roomId||'');$('#estLayoutRoom').value=saved.roomId||'';updateEstimateSurfaceFields();renderMaterialOptions();refreshEstimateTotals();renderEstimateResult();}
  function categoryIdFromName(name){const x=String(name||'').toLowerCase();if(x.includes('lvp')||x.includes('vinyl'))return x.includes('sheet')?'sheet-vinyl':'lvp';if(x.includes('laminate'))return 'laminate';if(x.includes('engineered'))return 'engineered';if(x.includes('solid'))return 'solid';if(x.includes('tile'))return 'tile';if(x.includes('carpet'))return 'carpet';return '';}
  function goLayout(projectId){switchView('layouts');selectedLayoutProject=projectId||selectedLayoutProject||db.projects[0]?.id||'';renderLayouts();}
  function recommendation(){const id=chooseType();return id;}
  function estimatePerimeter(area,projectId,roomName){
    const p=project(projectId);const wanted=String(roomName||'').trim().toLowerCase();
    const room=(p?.rooms||[]).find(r=>String(r.name||'').trim().toLowerCase()===wanted)||((p?.rooms||[]).length===1?p.rooms[0]:null);
    if(room&&Number(room.length)>0&&Number(room.width)>0)return {feet:Math.round((2*(Number(room.length)+Number(room.width)))*100)/100,source:'measured room dimensions'};
    return {feet:Math.round(4*Math.sqrt(Math.max(0,area))),source:'rough square-room estimate'};
  }
  function buildCrewItems(type,surface='floor'){
    const common=[['Razor knife blades','pack',1],['Dust masks / respirators','pack',1],['Painter’s tape','roll',1],['Knee pads','pair',1],['Shop-vac bags / filters','pack',1]];
    const byType={lvp:[['Tapping block + pull bar set','set',1],['Flooring spacers','set',1],['Oscillating multi-tool blades','pack',1]],laminate:[['Tapping block + pull bar set','set',1],['Flooring spacers','set',1],['Oscillating multi-tool blades','pack',1]],engineered:[['Flooring nailer / stapler','tool',1],['Tapping block','set',1]],solid:[['Flooring nailer / stapler','tool',1],['Tapping block','set',1]],tile:[['Mixing paddle','tool',1],['Grout sponges','each',2],['Diamond blade','each',1]],carpet:[['Knee kicker / stretcher set','tool',1],['Carpet knife blades','pack',1],['Wall trimmer blades','pack',1]],'sheet-vinyl':[['Flooring roller','tool',1],['Hook blades','pack',1],['Seam roller','tool',1]]};
    const bySurface={stairs:[['Stair gauge / tread template','tool',1]],wall:[['Manufacturer-approved adhesive applicator','tool',1]],ceiling:[['Overhead adhesive applicator / support','tool',1]],'subfloor-repair':[['Pry bar / subfloor removal tool','tool',1],['Oscillating tool blades','pack',1],['Screw-gun bits','pack',1]]};
    return [...common,...(byType[type]||[]),...(bySurface[surface]||[])].map(([name,unit,qty])=>({id:uid(),name,product:'',qty,unit,hdUrl:''}));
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
    const rows=e.items.map(item=>{const qty=Number(item.qty)||0;const selected=Boolean(item.selectedFrom==='Home Depot');return `<div class="shopping-plan-row"><div class="shopping-plan-item"><b>${esc(item.name)}</b><small>${qty>0?`${qty} ${esc(item.unit)}`:'Quantity TBD · confirm at site'} · ${Number(item.price)>0?money(qty*Number(item.price)):'unit price TBD'}${item.hdSku?` · Home Depot item #${esc(item.hdSku)}`:''}</small></div><div class="shopping-plan-links"><a class="mini-btn" href="${esc(itemStoreUrl(item))}" target="_blank" rel="noopener">${safeHomeDepotUrl(item.hdUrl)?'Open Home Depot link ↗':'Search Home Depot ↗'}</a>${selected?'<span class="selected-product-tag">Selected in Home Depot</span>':''}</div></div>`;}).join('');
    const pasted=(e.homeDepotPastes||[]).map((entry,i)=>`<details class="import-original"><summary>View original pasted list ${i+1}</summary><pre>${esc(entry.text)}</pre></details>`).join('');
    return `<section class="store-plan"><div class="store-plan-head"><div><p class="eyebrow">HOME DEPOT · MATERIAL LIST BUILDER</p><h3>Search items, then copy this list into Home Depot</h3></div><div class="store-plan-actions"><button id="copyShoppingList" class="mini-btn" type="button">Copy for Home Depot</button><a class="mini-btn" href="https://www.homedepot.com/list/view/summary" target="_blank" rel="noopener">Open Material List Builder ↗</a><a class="mini-btn" href="https://www.homedepot.com/cart" target="_blank" rel="noopener">Open cart ↗</a></div></div><p class="fine-print">Copy the material list to Home Depot. After selecting products, paste the copied selection below and review the details. This does not sync or submit a cart.</p><div class="shopping-plan-list">${rows}</div><div class="shopping-import"><p class="eyebrow">AFTER YOU PICK PRODUCTS</p><h4>Bring selected Home Depot items back</h4><p>Paste the product names, quantities, item numbers and product links you copied from Home Depot. For best results, put each product and its details on one line. Review and fix the fields before adding them.</p><label for="homeDepotSelectionText">Paste selected Home Depot materials</label><textarea id="homeDepotSelectionText" rows="5" placeholder="Example: Oak vinyl plank | Qty: 5 boxes | Internet # 123456789 | Unit price: $39.00">${esc(homeDepotDraft.estimateId===e.id?homeDepotDraft.text:'')}</textarea><div class="shopping-import-actions"><button id="previewHomeDepotSelection" class="mini-btn" type="button">Review pasted items</button><span>Add keeps existing lines and can duplicate them; Replace removes all existing material lines. Review first.</span></div><div id="homeDepotPreview"></div>${pasted}</div><p class="store-plan-note">Material List Builder is available at no cost to U.S. Pro Xtra members in Home Depot’s Pro workspace and mobile app. <a href="https://corporate.homedepot.com/news/company/home-depot-adds-new-ai-features-material-list-builder-helping-pros-estimate-and-plan" target="_blank" rel="noopener">How Home Depot’s Material List Builder works ↗</a></p></section>`;
  }
  function renderSpecialtyFloorLinks(type){
    const links=[{name:'Skaff Carpet One · Flint',url:'https://flooring.skaff.com/flooring',kinds:['lvp','laminate','engineered','solid','tile','carpet','sheet-vinyl']},{name:'Karen’s Carpetmax · Flint',url:'https://www.flooringamerica-flint.com/flooring',kinds:['lvp','laminate','engineered','solid','carpet']},{name:'Linden Kitchen & Bath · tile showroom',url:'https://www.lindenkitchenandbath.com/gallery',kinds:['tile']}].filter(x=>x.kinds.includes(type));
    return `<section class="specialty-floor-links"><div><p class="eyebrow">CUSTOMER FLOORING OPTIONS</p><b>Want a specialty or more decorative floor?</b><small>These are additional showroom/store links for the flooring selection only. Confirm product, current price, and availability with the store.</small></div><div class="specialty-link-list">${links.map(x=>`<a class="mini-btn" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)} ↗</a>`).join('')}</div></section>`;
  }
  function renderCrewSupplies(e){
    e.crewItems=e.crewItems||buildCrewItems(e.type,e.workSurface||'floor');
    const rows=e.crewItems.map((item,index)=>`<article class="crew-row"><div class="crew-item-main"><b>${esc(item.name)}</b>${item.product?`<small>${esc(item.product)}</small>`:''}</div><label>Planned need<input class="crew-edit" data-crew-index="${index}" data-crew-key="qty" type="number" min="0" step="any" value="${esc(item.qty)}" aria-label="Quantity needed for ${esc(item.name)}"></label><label>Unit<input class="crew-edit" data-crew-index="${index}" data-crew-key="unit" value="${esc(item.unit||'')}" aria-label="Unit for ${esc(item.name)}"></label><div class="crew-row-actions"><a class="mini-btn" href="${esc(itemStoreUrl(item))}" target="_blank" rel="noopener">Search Home Depot ↗</a><button class="mini-btn" data-edit-crew="${index}" aria-label="Edit ${esc(item.name)}">Edit</button><button class="mini-btn danger-btn" data-remove-crew="${index}" aria-label="Remove ${esc(item.name)} from this crew list">Remove</button></div></article>`).join('');
    return `<section class="crew-supply-panel" id="internalSupplies"><div class="crew-panel-head"><div><p class="eyebrow">OWNER / CREW · NOT CLIENT-BILLABLE</p><h3>My crew supplies for this job</h3></div><div class="crew-panel-actions"><button id="copyCrewList" class="mini-btn" type="button">Copy crew list for ordering</button><button id="addCrewItem" class="mini-btn" type="button">＋ Add supply</button></div></div><p>One crew list is shared by this job’s estimates. Keep tools, PPE and replaceables separate from customer materials; crew supplies never affect client totals.</p><div class="crew-list">${rows}</div><p class="crew-note">The copied list includes planned quantities and Home Depot search links. Confirm what you need and review the product, price, and availability before ordering. It does not sync a cart.</p></section>`;
  }
  async function copyCrewList(){
    if(!lastEstimate)return;const lines=(lastEstimate.crewItems||[]).map(item=>{const qty=Number(item.qty);const need=Number.isFinite(qty)&&qty>0?`${qty} ${item.unit||'each'}`:'Quantity TBD';const product=item.product?` — ${item.product}`:'';return `- ${need}: ${item.name}${product} · ${itemStoreUrl(item)}`;});const text=[`SWORDS OF THE SPIRIT FLOORING · INTERNAL CREW SUPPLIES`,`Project: ${projectName(lastEstimate.projectId)}`,`Room: ${lastEstimate.room}`,'','Separate owner order · not part of the client estimate:',...(lines.length?lines:['No crew supplies listed yet.']),'','Review actual quantities, products, prices, and availability before ordering.'].join('\n');try{await navigator.clipboard.writeText(text);toast('Crew list copied for separate ordering.');}catch{const field=document.createElement('textarea');field.value=text;document.body.appendChild(field);field.select();const ok=document.execCommand('copy');field.remove();toast(ok?'Crew list copied for separate ordering.':'Copy is unavailable in this browser.');}
  }
  function updateCrewItem(input){const item=lastEstimate?.crewItems?.[Number(input.dataset.crewIndex)];if(!item)return;const key=input.dataset.crewKey;if(key==='qty')item.qty=Math.max(0,Number(input.value)||0);else if(key==='unit')item.unit=input.value.trim();renderEstimateResult();}
  function buildEstimate(){
    if(!confirmDiscardEstimate())return;const type=recommendation(),workSurface=$('#estSurface').value||'floor';const chosenId=$('#estMaterial').value;const main=material(chosenId)||materialForType(type);
    const area=Math.max(0,Number($('#estArea').value)||0);if(!area){toast('Enter an area greater than zero.');return;}const payer=$('#estPayer').value;if(!['Client','Partner'].includes(payer)){toast('Choose Client or Partner as the material payer before building an estimate.');return;}
    const waste=Math.max(0,Number($('#estWaste').value)||0)/100;const qty=Math.round(area*(1+waste)*100)/100;
    const unitPrice=Math.max(0,Number($('#estUnitPrice').value)||0);const projectId=$('#estProject').value;const roomName=$('#estRoom').value||'Work area';const address=$('#quoteAddress').value.trim()||project(projectId)?.address||'';const town=$('#quoteTown').value.trim()||project(projectId)?.town||'';
    const repairMaterial=$('#estRepairMaterial').value.trim()||'Subfloor repair materials';const stepCount=Math.max(0,Number($('#estStairSteps').value)||0),stairWidth=Math.max(0,Number($('#estStairWidth').value)||0);
    const items=workSurface==='subfloor-repair'?[{id:'subfloor-material',name:repairMaterial,product:repairMaterial,qty,unit:'sq ft',price:unitPrice,kind:'material',payer,required:true,shop:'homedepot'}]:[{id:'floor',name:main.name,product:main.product,qty,unit:main.unit,price:unitPrice,kind:'material',payer,required:true,shop:'homedepot'}];
    if(workSurface==='floor'&&['lvp','laminate','engineered'].includes(type))items.push(accessoryLine('underlay','Underlayment (if required)','Foam / moisture-barrier underlayment',qty,'sq ft',payer,'Remove if the selected floor has attached pad or its manufacturer does not require underlayment.',material('underlay').price));
    if(type==='carpet'&&workSurface==='floor'){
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
    if(type==='sheet-vinyl'&&workSurface!=='subfloor-repair'){
      items.push(accessoryLine('sheet-adhesive','Sheet-vinyl adhesive','Only if the selected product/install method requires it',0,'gallon',payer,'Conditional: follow the flooring manufacturer’s adhesive and coverage instructions.'));
      items.push(accessoryLine('sheet-seam','Sheet-vinyl seam sealer','Only where seams are present',0,'bottle',payer,'Conditional: enter quantity and current price when the layout needs a seam.'));
    }
    if(workSurface==='floor'){
      items.push(accessoryLine('floor-prep','Floor patch / leveling compound','Subfloor patch or self-leveler',0,'bag',payer,'Conditional: add only after checking flatness, damage, and product tolerances.'));
      items.push(accessoryLine('moisture-barrier','Moisture barrier / vapor retarder','Use only when required by substrate and flooring system',0,'roll',payer,'Conditional: check concrete/subfloor moisture and manufacturer instructions; do not double-count a combined underlayment.'));
      items.push(accessoryLine('base-shoe','Base shoe / quarter-round','Finish trim at the room perimeter',0,'linear ft',payer,'Conditional: measure actual wall runs and confirm whether existing baseboard is staying.'));
      items.push(...jobConsumableLines(type,area,projectId,roomName,payer));
    }else if(workSurface==='stairs'){
      const nosingFeet=Math.round(stepCount*stairWidth*100)/100;
      items.push(accessoryLine('stair-nosing','Stair nosing / tread edge','Measure each tread and confirm compatible profile',nosingFeet,'linear ft',payer,'Calculated from step count × stair width when those values came from a layout; verify actual nosing runs.'));
      items.push(accessoryLine('stair-adhesive','Manufacturer-approved stair adhesive / fasteners','Use only the product and method approved for the selected flooring',0,'container',payer,'Conditional: verify stair substrate, product instructions, and coverage.'));
    }else if(workSurface==='wall'||workSurface==='ceiling'){
      items.push(accessoryLine('surface-adhesive',`Approved ${surfaceLabel(workSurface).toLowerCase()} adhesive / fasteners`,'Use only a product rated for this surface and finish',0,'container',payer,'Conditional: confirm the flooring manufacturer permits this wall/ceiling application and follow its fastening instructions.'));
    }else if(workSurface==='subfloor-repair'){
      items.push(accessoryLine('subfloor-fasteners','Subfloor screws / fasteners','Confirm panel, joist, and fastening schedule',0,'box',payer,'Conditional: quantity and spacing depend on the repair and applicable installation requirements.'));
      items.push(accessoryLine('subfloor-adhesive','Subfloor adhesive','Use only when the repair method calls for it',0,'tube',payer,'Conditional: confirm compatibility and coverage for the subfloor repair.'));
    }
    const trimFeet=workSurface==='floor'&&$('#estTrim').checked?Math.max(0,Number($('#estTrimFeet').value)||0):0;
    if(trimFeet>0)items.push(accessoryLine('trim','Trim / transitions',material('trim').product,trimFeet,'linear ft',payer,'Based on the footage entered; confirm each doorway/profile.',material('trim').price));
    const rate=laborForSurface(workSurface,type);const laborLow=rate?.low==null?null:Number(rate.low);const laborHigh=rate?.high==null?null:Number(rate.high);
    const existing=$('#estExisting').value;const remove=workSurface==='floor'&&$('#estTearout').checked?db.labor.removal[existing]:null;
    const itemTotal=items.reduce((sum,item)=>sum+item.qty*item.price,0);const laborMin=laborLow==null?null:area*laborLow;const laborMax=laborHigh==null?null:area*laborHigh;
    const removeMin=remove?area*Number(remove.low):0;const removeMax=remove?area*Number(remove.high):0;
    const clientMaterials=payer==='Client'?itemTotal:0;const partnerMaterials=payer==='Partner'?itemTotal:0;
    const clientMin=(laborMin??0)+removeMin+clientMaterials;const clientMax=(laborMax??0)+removeMax+clientMaterials;
    savedEstimateSnapshot=null;projectCrewSnapshot=JSON.stringify(project(projectId)?.crewItems??null);lastEstimate={id:uid(),date:todayISO(),label:$('#estLabel').value||`${surfaceLabel(workSurface)} estimate`,projectId,room:roomName,roomId:$('#estLayoutRoom').value||'',workSurface,type,area,waste,payer,town,address,customerContactId:$('#quoteContact').value||'',scope:$('#estScope').value.trim(),mainMaterialId:workSurface==='subfloor-repair'?'subfloor-repair':main.id,repairMaterial,stairCount:stepCount,stairWidth,items,crewItems:Array.isArray(project(projectId)?.crewItems)?structuredClone(project(projectId).crewItems):buildCrewItems(type,workSurface),laborMin,laborMax,removeMin,removeMax,removeName:remove?.name||'',clientMin,clientMax,partnerMaterials,approvalStatus:'Pending'};
    renderEstimateResult();
  }
  function estimatePrintCopy(e){const p=project(e.projectId),selected=contact(e.customerContactId)||contact($('#quoteContact')?.value),customer=selected?.name||projectClientName(p)||p?.clientName||'Customer name not recorded',address=e.address||p?.address||$('#quoteAddress')?.value.trim()||'',scope=e.scope||p?.scope||'Scope not entered';const rows=e.items.map(x=>`<tr><td>${esc(x.name)}${x.required?'':' · optional / verify'}</td><td>${Number(x.qty)||0} ${esc(x.unit)}</td><td>${Number(x.price)>0?money(x.price):'Price to confirm'}</td><td>${Number(x.price)>0?money((Number(x.qty)||0)*Number(x.price)):'—'}</td></tr>`).join('');return `<section class="estimate-print-copy"><header class="print-business"><p class="eyebrow">SWORDS OF THE SPIRIT FLOORING</p><h1>Flooring estimate & approval</h1><p>Materials at cost · scope and line items for customer review</p></header><div class="print-customer-grid"><span><small>Prepared for</small><b>${esc(customer)}</b></span><span><small>Project</small><b>${esc(p?.title||$('#quoteProjectTitle')?.value.trim()||e.label||'New flooring project')}</b></span><span><small>Location</small><b>${esc([address,e.town].filter(Boolean).join(' · ')||'Not recorded')}</b></span><span><small>Estimate date</small><b>${dateText(e.date||todayISO())}</b></span></div><section class="print-scope"><h2>Included scope</h2><p>${esc(scope)}</p><p class="print-measurement">${esc(e.room)} · ${esc(surfaceLabel(e.workSurface||'floor'))} · ${esc(floorTypeOptions().find(x=>x.value===e.type)?.label||'Flooring')} · ${Number(e.area)||0} sq ft · ${Math.round((Number(e.waste)||0)*100)}% waste</p></section><table class="print-estimate-table"><thead><tr><th>Line item</th><th>Quantity</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>${rows}<tr><td>${esc(surfaceLabel(e.workSurface||'floor'))} labor</td><td>${Number(e.area)||0} sq ft</td><td>${e.laborMin==null?'Rate needed':`${money(e.laborMin/(Number(e.area)||1))}–${money(e.laborMax/(Number(e.area)||1))}`}</td><td>${e.laborMin==null?'Rate needed':`${money(e.laborMin)}–${money(e.laborMax)}`}</td></tr>${e.removeName?`<tr><td>Tear-out · ${esc(e.removeName)}</td><td>${Number(e.area)||0} sq ft</td><td>Planning range</td><td>${money(e.removeMin)}–${money(e.removeMax)}</td></tr>`:''}</tbody></table><div class="print-total"><span>Planning estimate · client total</span><b>${e.laborMin==null?'Labor rate needed':`${money(e.clientMin)}–${money(e.clientMax)}`}</b></div><p class="print-terms">Planning estimate for customer review. Confirm measurements, substrate, selected products, installation method, current prices and availability, taxes, and change-order items before final agreement. Materials are listed at cost with no markup added. Unpriced items require review before acceptance.</p><section class="print-approval"><h2>Customer decision</h2><p>☐ Approved &nbsp; ☐ Declined &nbsp; ☐ Changes requested</p><div class="print-signatures"><span>Customer signature __________________________________</span><span>Date __________________</span><span>Authorized representative ___________________________</span><span>Date __________________</span></div><small>Current saved estimate status: ${esc(e.approvalStatus||'Pending')}</small></section></section>`;}
  function renderEstimateResult(){const e=lastEstimate;if(!e)return;const surface=e.workSurface||'floor',rate=laborForSurface(surface,e.type),unit=rate?.unit||'sq ft',install=rate?.low==null?'Labor rate needed':`${money(rate.low)}–${money(rate.high)} / ${unit}`,payerUnknown=!['Client','Partner'].includes(e.payer),payerLabel=payerUnknown?'Unknown':e.payer,rows=e.items.map((it,i)=>`<div class="breakdown-row"><div><span>${esc(it.name)}</span><small>${esc(it.product)} · <input class="line-edit" data-line="${i}" data-key="qty" type="number" min="0" step="0.01" value="${it.qty}" aria-label="Quantity for ${esc(it.name)}"> ${esc(it.unit)} × <input class="line-edit" data-line="${i}" data-key="price" type="number" min="0" step="0.01" value="${Number(it.price).toFixed(2)}" aria-label="Unit price for ${esc(it.name)}"> / ${esc(it.unit)}</small>${it.note?`<span class="line-note">${esc(it.note)}</span>`:''}${Number(it.price)<=0?'<span class="line-note price-needed">Price not set — review before customer acceptance.</span>':''}<span class="payer-badge">Material payer: ${esc(payerLabel)}</span></div><b>${money(it.qty*it.price)}${it.required?'':` <button class="remove-line" data-remove-line="${i}" title="Remove material line">×</button>`}</b></div>`).join(''),unpriced=e.items.filter(x=>Number(x.price)<=0).length,p=project(e.projectId),customer=contact(e.customerContactId)?.name||contact($('#quoteContact')?.value)?.name||projectClientName(p)||p?.clientName||'Customer not recorded',saved=!!savedEstimateSnapshot&&!!p?.estimates?.some(x=>x.id===e.id),status=e.approvalStatus||'Pending',work=surfaceLabel(surface),floor=floorTypeOptions().find(x=>x.value===e.type)?.label||'Flooring';$('#estimateResult').className='estimate-result';$('#estimateResult').innerHTML=`<div class="estimate-top"><div><p class="eyebrow">${esc((e.label||'Flooring estimate').toUpperCase())}</p><h2>${esc(e.room)} · ${esc(work)} · ${esc(floor)}</h2><p>${esc(p?.title||$('#quoteProjectTitle')?.value.trim()||'New quote')} · ${esc(customer)} · ${esc(e.town)} · ${Number(e.area).toLocaleString()} sq ft · ${Math.round((Number(e.waste)||0)*100)}% waste</p></div><span class="tag tag-gold">CUSTOMER REVIEW · ${esc(status.toUpperCase())}</span></div><div class="estimate-total"><small>${payerUnknown?'Payer unknown · rebuild required':'Client labor + client materials'}</small><strong>${payerUnknown?'Rebuild required':e.laborMin==null?'Rate needed':`${money(e.clientMin)} – ${money(e.clientMax)}`}</strong><span>${payerUnknown?'Material payer is not recorded.':e.payer==='Partner'?`Partner material amount shown separately: ${money(e.partnerMaterials)}`:'Materials at cost included in client range'}</span></div>${e.scope?`<section class="estimate-scope-preview"><b>Included scope</b><p>${esc(e.scope)}</p></section>`:''}<div class="estimate-breakdown"><div class="breakdown-head"><span>LINE ITEM · EDIT QTY / UNIT PRICE</span><span></span><span style="text-align:right">TOTAL</span></div>${rows}<div class="breakdown-row add-line-row"><button class="mini-btn" id="addEstimateLine">＋ Add material line</button></div><div class="breakdown-row"><div><span>${esc(work)} labor</span><small>${Number(e.area).toLocaleString()} sq ft × ${esc(install)}</small></div><b>${e.laborMin==null?'Set labor rate':`${money(e.laborMin)} – ${money(e.laborMax)}`}</b></div>${e.removeName?`<div class="breakdown-row"><div><span>Tear-out · ${esc(e.removeName)}</span><small>Planning labor range</small></div><b>${money(e.removeMin)} – ${money(e.removeMax)}</b></div>`:''}</div>${unpriced?`<p class="estimate-warning">${unpriced} suggested supply line${unpriced===1?' needs':'s need'} price review before customer acceptance.</p>`:''}${renderShoppingPlan(e)}<div class="estimate-actions"><button class="btn btn-gold" id="saveEstimate" ${payerUnknown?'disabled':''}>${payerUnknown?'Rebuild to save':p?'Save to project':'Save estimate & create job'}</button><button class="btn btn-outline" id="printEstimate">Print customer estimate</button></div>${saved?`<div class="estimate-decision"><label>Estimate decision<select id="estimateApprovalStatus"><option value="Pending" ${status==='Pending'?'selected':''}>Pending</option><option value="Approved" ${status==='Approved'?'selected':''}>Approved</option><option value="Declined" ${status==='Declined'?'selected':''}>Declined</option></select></label><button type="button" class="mini-btn" id="updateEstimateStatus">Update decision</button><span>Approved quotes move the linked job to the Approved stage.</span></div>`:''}<p class="estimate-warning">Confirm measurements, substrate, installation method, current prices and availability before final agreement.</p>${estimatePrintCopy(e)}`;if(surface!=='subfloor-repair')$('#estimateResult .shopping-plan-list')?.insertAdjacentHTML('afterend',renderSpecialtyFloorLinks(e.type));$('#estimateResult .store-plan')?.insertAdjacentHTML('afterend',renderCrewSupplies(e));}
  function refreshStoredEstimateTotals(estimate){
    if(!estimate)return estimate;const itemTotal=(estimate.items||[]).reduce((sum,item)=>sum+(Number(item.qty)||0)*(Number(item.price)||0),0),removeMin=Number(estimate.removeMin)||0,removeMax=Number(estimate.removeMax)||0;
    estimate.clientMin=(estimate.laborMin==null?0:Number(estimate.laborMin)||0)+removeMin+(estimate.payer==='Client'?itemTotal:0);estimate.clientMax=(estimate.laborMax==null?0:Number(estimate.laborMax)||0)+removeMax+(estimate.payer==='Client'?itemTotal:0);estimate.partnerMaterials=estimate.payer==='Partner'?itemTotal:0;return estimate;
  }
  function refreshEstimateTotals(){if(lastEstimate)refreshStoredEstimateTotals(lastEstimate);}
  function updateEstimateLine(input){const idx=Number(input.dataset.line),key=input.dataset.key,value=Math.max(0,Number(input.value)||0);if(lastEstimate?.items[idx]){lastEstimate.items[idx][key]=value;refreshEstimateTotals();renderEstimateResult();}}
  function updateSavedEstimateStatus(status){if(!lastEstimate||savedEstimateSnapshot===null||!['Pending','Approved','Declined'].includes(status))return;const p=project(lastEstimate.projectId),e=p?.estimates?.find(x=>x.id===lastEstimate.id);if(!e){toast('This saved estimate is no longer available.');return;}if(JSON.stringify(e)!==savedEstimateSnapshot){toast('This estimate changed in another tab. Reopen it before updating its decision.');return;}e.approvalStatus=status;if(status==='Approved'&&['Lead','Measure scheduled','Estimate sent','Declined'].includes(p.status))p.status='Approved';if(!save())return;lastEstimate.approvalStatus=status;savedEstimateSnapshot=JSON.stringify(e);renderAll();renderEstimateResult();toast(`Estimate marked ${status.toLowerCase()}.`);}
  function saveEstimate(){if(!lastEstimate)return;if(!['Client','Partner'].includes(lastEstimate.payer)){toast('This estimate has no known material payer. Choose a payer and rebuild it before saving.');return;}let p=project(lastEstimate.projectId),created=false;if(lastEstimate.projectId&&!p){toast('The linked project is no longer available. Start a new quote.');return;}if(!p){const title=$('#quoteProjectTitle').value.trim();if(!title){toast('Add a project or quote name before saving this estimate.');$('#quoteProjectTitle').focus();return;}const linked=contact($('#quoteContact').value),isPartner=linked?.role==='Partner';p={id:uid(),title,clientId:linked&&!isPartner?linked.id:'',clientName:linked&&!isPartner?linked.name:'',town:$('#quoteTown').value.trim(),address:$('#quoteAddress').value.trim(),scope:lastEstimate.scope||'',status:'Estimate sent',floorType:floorTypeOptions().find(x=>x.value===lastEstimate.type)?.label||'',area:lastEstimate.workSurface==='floor'?Number(lastEstimate.area)||0:0,plannedDate:'',nextActionDate:'',nextAction:'',partnerId:isPartner?linked.id:'',materialPayer:lastEstimate.payer,conditions:'',rooms:[],estimates:[],photos:{before:[],after:[]},installChecklist:{},workLog:[]};ensureProjectOps(p);db.projects.unshift(p);lastEstimate.projectId=p.id;created=true;}if(JSON.stringify(p.crewItems??null)!==projectCrewSnapshot){if(created){db.projects=db.projects.filter(x=>x.id!==p.id);lastEstimate.projectId='';}toast('This job’s crew list changed in another tab. Reopen the job before saving.');return;}p.estimates=p.estimates||[];const saved={...lastEstimate,projectId:p.id,approvalStatus:lastEstimate.approvalStatus||'Pending',items:lastEstimate.items.map(x=>({...x})),crewItems:(lastEstimate.crewItems||[]).map(x=>({...x}))},index=p.estimates.findIndex(x=>x.id===lastEstimate.id);if(savedEstimateSnapshot!==null&&(index<0||JSON.stringify(p.estimates[index])!==savedEstimateSnapshot)){if(created){db.projects=db.projects.filter(x=>x.id!==p.id);lastEstimate.projectId='';}toast('This estimate changed in another tab. Reopen it before saving.');return;}if(index>=0)p.estimates.splice(index,1);p.estimates.unshift(saved);p.crewItems=structuredClone(saved.crewItems);if((lastEstimate.workSurface||'floor')==='floor')p.area=lastEstimate.area;if(lastEstimate.workSurface!=='subfloor-repair')p.floorType=floorTypeOptions().find(x=>x.value===lastEstimate.type)?.label||p.floorType;p.materialPayer=lastEstimate.payer;if(lastEstimate.scope)p.scope=lastEstimate.scope;if(!save()){if(created){lastEstimate.projectId='';renderEstimateResult();}return;}lastEstimate.projectId=p.id;lastEstimate.approvalStatus=saved.approvalStatus;savedEstimateSnapshot=JSON.stringify(saved);projectCrewSnapshot=JSON.stringify(p.crewItems);$('#estProject').value=p.id;renderAll();$('#estProject').value=p.id;renderEstimateResult();toast(created?'Estimate saved; a linked job was created from the quote.':'Estimate and shared job crew list saved to project.');}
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
  function allStoredProjectMedia(workspace){return (workspace.projects||[]).flatMap(p=>Object.values(p.photos||{}).flatMap(items=>Array.isArray(items)?items.filter(item=>item?.mediaStored).map(item=>({projectId:p.id,item})):[]));}
  async function exportBackup(){
    try{const backup=structuredClone(db),mediaFiles=[];for(const {projectId,item} of allStoredProjectMedia(backup)){const record=await getProjectMedia(item.id);if(!record?.blob)throw new Error(`Could not find “${item.name||'project media'}” for backup. Open the project and verify the file first.`);mediaFiles.push({id:item.id,projectId,name:item.name||'Project media',type:item.type||record.blob.type||'application/octet-stream',dataUrl:await blobToDataUrl(record.blob)});}backup.projectMediaFiles=mediaFiles;const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`sots-flooring-office-backup-${todayISO()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(`Backup downloaded with ${mediaFiles.length} photo/video file${mediaFiles.length===1?'':'s'}. Keep it somewhere safe.`);}catch(error){toast(`Backup not created: ${error.message||'could not read the saved media.'}`);}
  }
  function importBackup(file){
    const reader=new FileReader();reader.onload=async()=>{const staged=[],originalWorkspace=db;let committed=false,next;try{next=JSON.parse(reader.result);if(!Array.isArray(next.projects)||!Array.isArray(next.contacts)||!Array.isArray(next.materials))throw new Error('Not a Swords Flooring Office backup');if(next.projectMediaFiles!==undefined&&!Array.isArray(next.projectMediaFiles))throw new Error('Backup media list is invalid');if(!confirm('Replace this browser workspace with the imported backup?'))return;
      const oldMedia=allStoredProjectMedia(db).map(x=>x.item.id),files=new Map();
      for(const entry of next.projectMediaFiles||[]){if(!entry?.id||typeof entry.dataUrl!=='string'||!entry.dataUrl.startsWith('data:')||files.has(entry.id))throw new Error('A photo/video entry in this backup is incomplete or duplicated');files.set(entry.id,entry);}
      delete next.projectMediaFiles;
      for(const p of next.projects)for(const items of Object.values(p.photos||{}))if(Array.isArray(items))for(const item of items){if(!item)continue;const oldId=item.id,source=item.dataUrl||(item.mediaStored?files.get(oldId)?.dataUrl:'');if(item.mediaStored&&!source)throw new Error(`Backup is missing ${item.name||'a photo/video file'}`);if(source){if(!source.startsWith('data:'))throw new Error('Backup media must be embedded in the backup file');const response=await fetch(source);if(!response.ok)throw new Error('Could not read media from the selected backup');const blob=await response.blob(),newId=uid();await putProjectMedia(newId,blob);staged.push(newId);item.id=newId;item.type=item.type||blob.type||'image/jpeg';item.size=blob.size;item.mediaStored=true;delete item.dataUrl;for(const log of p.workLog||[])if(log.photoId===oldId)log.photoId=newId;}}
      const legacyInventory=Array.isArray(db.inventory)?db.inventory:[];db=ensureBusinessArrays(next);if(!Array.isArray(db.inventory))db.inventory=legacyInventory;window.SotsBusinessMigrations?.removeSampleData(db);window.SotsBusinessMigrations?.applyMikeGrandBlancLead(db);if(!save())return;committed=true;for(const id of oldMedia)deleteProjectMedia(id).catch(()=>{});renderAll();toast('Backup imported with its photos and videos into this phone profile.');
    }catch(e){if(db===next)db=originalWorkspace;toast(`Could not import backup: ${e.message}`);}finally{if(!committed)for(const id of staged)try{await deleteProjectMedia(id);}catch{}}};reader.onerror=()=>toast('Could not read the selected backup.');reader.readAsText(file);
  }
  function resetPrices(){if(!confirm('Restore material and labor prices to the current app defaults?'))return;db.materials=structuredClone(materialSeed);db.pricingVersion=pricingVersion;db.labor=structuredClone(laborSeed);if(!save())return;renderAll();toast('Pricing defaults restored.');}

  document.addEventListener('click',ev=>{
    const assistantToggle=ev.target.closest('[data-assistant-toggle]');if(assistantToggle){toggleAssistantPanel();return;}
    const assistantClose=ev.target.closest('[data-assistant-close]');if(assistantClose){toggleAssistantPanel(false);return;}
    const assistantChoice=ev.target.closest('[data-assistant-choice]');if(assistantChoice){const intent={operation:assistantChoice.dataset.assistantOperation,entity:assistantChoice.dataset.assistantEntity},target=assistantTargetById(intent.entity,assistantChoice.dataset.assistantId,assistantChoice.dataset.assistantParentId,assistantChoice.dataset.assistantIndex,assistantChoice.dataset.assistantStage),question=assistantChoice.dataset.assistantQuestion||'';const response=target?assistantPerformAction(intent,question,target):{text:'That record is no longer available. Ask again to get a fresh list.'};const host=assistantChoice.closest('#assistantQuickPanel')?$('#assistantQuickTranscript'):$('#assistantTranscript');window.SotsCompanyAssistant.appendTurn(host,`Selected: ${target?.label||'record'}`,response);return;}
    const nav=ev.target.closest('[data-view]');if(nav){if(nav.dataset.officeTab)window.SotsBusinessSystems?.setTab(nav.dataset.officeTab);switchView(nav.dataset.view);return;}
    if(window.SotsBusinessSystems?.handleTabClick(ev)){updateAssistantQuickContext();return;}
    const assistantPrompt=ev.target.closest('[data-assistant-prompt]');if(assistantPrompt){const quick=assistantPrompt.closest('#assistantQuickPanel');askCompanyAssistant(assistantPrompt.dataset.assistantPrompt,quick?$('#assistantQuickTranscript'):$('#assistantTranscript'),quick?$('#assistantQuickQuestion'):$('#assistantQuestion'));return;}
    const assistantRoute=ev.target.closest('[data-assistant-route]');if(assistantRoute){if(assistantRoute.dataset.assistantTab)window.SotsBusinessSystems?.setTab(assistantRoute.dataset.assistantTab);switchView(assistantRoute.dataset.assistantRoute);return;}
    const openTeamDesk=ev.target.closest('[data-open-team-desk]');if(openTeamDesk){window.SotsBusinessSystems?.setTab('team');switchView('office');return;}
    const go=ev.target.closest('[data-go]');if(go){switchView(go.dataset.go);return;}
    const action=ev.target.closest('[data-action]');if(action){const a=action.dataset.action;if(a==='new-project')openDialog('project');if(a==='describe-job')openJobMessageDialog();if(a==='new-contact')openDialog('contact','',{role:action.dataset.role||'Lead'});if(a==='new-event')openDialog('event');if(a==='new-email')switchView('mail');if(a==='new-room')openDialog('room','',{projectId:selectedLayoutProject});return;}
    if(window.SotsBusinessSystems?.handleClick(ev,businessContext()))return;
    const dp=ev.target.closest('[data-delete-project]');if(dp){deleteThing('project',dp.dataset.deleteProject);return;}
    const ep=ev.target.closest('[data-edit-project]');if(ep){openDialog('project',ep.dataset.editProject);return;}
    const dc=ev.target.closest('[data-delete-contact]');if(dc){deleteThing('contact',dc.dataset.deleteContact);return;}
    const ec=ev.target.closest('[data-edit-contact]');if(ec){openDialog('contact',ec.dataset.editContact);return;}
    const ee=ev.target.closest('[data-edit-event]');if(ee){openDialog('event',ee.dataset.editEvent);return;}
    const de=ev.target.closest('[data-delete-event]');if(de){deleteThing('event',de.dataset.deleteEvent);return;}
    const editRoom=ev.target.closest('[data-edit-room]');if(editRoom){const p=project(selectedLayoutProject);const room=p?.rooms?.find(r=>r.id===editRoom.dataset.editRoom);if(room)openDialog('room',room.id,{projectId:selectedLayoutProject,id:room.id,record:room});return;}
    const er=ev.target.closest('[data-delete-room]');if(er){deleteThing('room',er.dataset.deleteRoom,selectedLayoutProject);return;}
    const dl=ev.target.closest('[data-delete-layouts]');if(dl){deleteThing('layout',dl.dataset.deleteLayouts);return;}
    const deEstimate=ev.target.closest('[data-delete-estimate]');if(deEstimate){deleteThing('estimate',deEstimate.dataset.deleteEstimate,deEstimate.dataset.estimateId,deEstimate.dataset.estimateIndex);return;}
    const est=ev.target.closest('[data-est-project]');if(est){goEstimate(est.dataset.estProject);return;}
    const savedEstimate=ev.target.closest('[data-saved-estimate]');if(savedEstimate){openSavedEstimate(savedEstimate.dataset.savedEstimate,savedEstimate.dataset.estimateId||'');return;}
    const crewProject=ev.target.closest('[data-crew-project]');if(crewProject){const p=project(crewProject.dataset.crewProject);if(p?.estimates?.length){openSavedEstimate(p.id);$('#internalSupplies')?.scrollIntoView({behavior:'smooth',block:'start'});}else{goEstimate(p?.id||'');toast('Build and save an estimate to create this job’s crew list.');}return;}
    const lay=ev.target.closest('[data-layout-project]');if(lay){goLayout(lay.dataset.layoutProject);return;}
    const photos=ev.target.closest('[data-project-photos]');if(photos){openProjectPhotos(photos.dataset.projectPhotos);return;}
    const enlarge=ev.target.closest('[data-enlarge-media]');if(enlarge){openMediaViewer(enlarge);return;}
    const scheduleProject=ev.target.closest('[data-project-schedule]');if(scheduleProject){openDialog('event','',{projectId:scheduleProject.dataset.projectSchedule});return;}
    const addPhoto=ev.target.closest('[data-add-photo-stage]');if(addPhoto){$('#photoStageSelect').value=addPhoto.dataset.addPhotoStage;activeWarrantyPhotoId='';$('#projectPhotoInput').click();return;}
    const editPhoto=ev.target.closest('[data-edit-photo]');if(editPhoto){openProjectPhotoEditor(editPhoto.dataset.editPhoto,editPhoto.dataset.photoStage);return;}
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
    if(ev.target.id==='saveEstimate'){saveEstimate();return;}
    if(ev.target.id==='updateEstimateStatus'){updateSavedEstimateStatus($('#estimateApprovalStatus').value);return;}
    if(ev.target.id==='addTimelineNote'){addProjectTimelineNote();return;}
    if(ev.target.id==='addChangeOrder'){addChangeOrder();return;}
    if(ev.target.id==='createWalkthroughReminders'){createWalkthroughReminders();return;}
    if(ev.target.id==='addWarrantyRecord'){addWarrantyRecord();return;}
    const approveOrder=ev.target.closest('[data-approve-change-order]');if(approveOrder){updateChangeOrder(approveOrder.dataset.approveChangeOrder,'Approved');return;}
    const declineOrder=ev.target.closest('[data-decline-change-order]');if(declineOrder){updateChangeOrder(declineOrder.dataset.declineChangeOrder,'Declined');return;}
    const reminderDone=ev.target.closest('[data-reminder-done]');if(reminderDone){completeProjectReminder(reminderDone.dataset.reminderProject,reminderDone.dataset.reminderDone);return;}
    const reminderToggle=ev.target.closest('[data-followup-toggle]');if(reminderToggle){const p=project(activePhotoProjectId),item=p?.followups?.find(x=>x.id===reminderToggle.dataset.followupToggle);if(item)completeProjectReminder(p.id,item.id);return;}
    const warrantyPhoto=ev.target.closest('[data-warranty-photo]');if(warrantyPhoto){activeWarrantyPhotoId=warrantyPhoto.dataset.warrantyPhoto;$('#photoStageSelect').value='callback';$('#projectPhotoInput').click();return;}
    if(ev.target.id==='addProjectPhoto'){activeWarrantyPhotoId='';if($('#photoStageSelect').value)$('#projectPhotoInput').click();return;}
    if(ev.target.id==='printCloseoutPacket'){printCloseoutPacket();return;}
    if(ev.target.id==='printEstimate'){document.body.classList.add('print-estimate');window.print();setTimeout(()=>document.body.classList.remove('print-estimate'),500);return;}
  });
  document.addEventListener('submit',ev=>{if(window.SotsBusinessSystems?.handleSubmit(ev,businessContext()))return;});
  $('#assistantForm').addEventListener('submit',ev=>{ev.preventDefault();askCompanyAssistant($('#assistantQuestion').value);});
  $('#assistantQuickForm').addEventListener('submit',ev=>{ev.preventDefault();askCompanyAssistant($('#assistantQuickQuestion').value,$('#assistantQuickTranscript'),$('#assistantQuickQuestion'));});
  document.addEventListener('change',ev=>{window.SotsBusinessSystems?.handleChange(ev,businessContext());});
  $('#dialogForm').addEventListener('submit',saveDialog);
  $('#dialogTabs').addEventListener('click',e=>{const button=e.target.closest('[data-edit-tab]');if(button)setEditDialogTab(Number(button.dataset.editTab));});
  $('#dialogTabs').addEventListener('keydown',e=>{const buttons=$$('#dialogTabs [role="tab"]'),current=buttons.indexOf(e.target);if(current<0)return;let next=current;if(e.key==='ArrowRight')next=(current+1)%buttons.length;else if(e.key==='ArrowLeft')next=(current+buttons.length-1)%buttons.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=buttons.length-1;else return;e.preventDefault();setEditDialogTab(next);buttons[next].focus();});
  $('#projectPhotoGallery').addEventListener('click',e=>{const button=e.target.closest('[data-photo-tab]');if(button)setPhotoDialogTab(button.dataset.photoTab);});
  $('#projectPhotoGallery').addEventListener('keydown',e=>{const buttons=$$('[data-photo-tab]',$('#projectPhotoGallery')),current=buttons.indexOf(e.target);if(current<0)return;let next=current;if(e.key==='ArrowRight')next=(current+1)%buttons.length;else if(e.key==='ArrowLeft')next=(current+buttons.length-1)%buttons.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=buttons.length-1;else return;e.preventDefault();setPhotoDialogTab(buttons[next].dataset.photoTab);buttons[next].focus();});
  $('#closeDialog').addEventListener('click',()=>$('#appDialog').close());
  $('#cancelDialog').addEventListener('click',()=>$('#appDialog').close());
  $('#closeJobMessage').addEventListener('click',()=>$('#jobMessageDialog').close());
  $('#cancelJobMessage').addEventListener('click',()=>$('#jobMessageDialog').close());
  $('#reviewJobMessage').addEventListener('click',reviewJobMessage);
  $('#createJobFromMessage').addEventListener('click',createProjectFromJobMessage);
  $('#jobMessageInput').addEventListener('input',()=>{$('#jobReviewPanel').hidden=true;$('#jobReviewedScope').value='';$('#jobProjectTitle').value='';$('#jobDraftApproval').checked=false;updateJobCreateButton();});
  $('#jobProjectTitle').addEventListener('input',updateJobCreateButton);
  $('#jobMaterialPayer').addEventListener('change',()=>{$('#jobDraftApproval').checked=false;updateJobCreateButton();});
  $('#jobReviewedScope').addEventListener('input',()=>{$('#jobDraftApproval').checked=false;$$('[data-job-task-confirm]').forEach(input=>input.checked=false);renderJobPlanningRates(JobMessageEstimator.parseJobDescription($('#jobReviewedScope').value));updateJobCreateButton();});
  $('#jobMessageFindings').addEventListener('change',event=>{if(!event.target.matches('[data-job-task-confirm]'))return;$('#jobDraftApproval').checked=false;renderJobPlanningRates(JobMessageEstimator.parseJobDescription($('#jobReviewedScope').value));updateJobCreateButton();});
  $('#jobPlanningRates').addEventListener('input',event=>{if(event.target.matches('[data-plan-qty],[data-plan-rate]')){$('#jobDraftApproval').checked=false;renderJobPlanningTotals();updateJobCreateButton();}});
  $('#jobDraftApproval').addEventListener('change',updateJobCreateButton);
  $('#closeMediaViewer').addEventListener('click',()=>$('#mediaViewer').close());
  $('#mediaViewer').addEventListener('close',()=>$('#mediaViewerContent').replaceChildren());
  $('#photosDialog').addEventListener('close',()=>{activePhotoProjectId='';activeWarrantyPhotoId='';clearProjectMediaObjectUrls();});
  $('#closePhotosDialog').addEventListener('click',()=>$('#photosDialog').close());
  $('#closePhotosDone').addEventListener('click',()=>$('#photosDialog').close());
  $('#photosDialog').addEventListener('change',e=>{const field=e.target.closest('[data-checklist-field]');if(field){saveChecklistField(field.dataset.stepKey,field.dataset.checklistField,field.type==='checkbox'?field.checked:field.value);return;}const warrantyField=e.target.closest('[data-warranty-field]');if(warrantyField){updateWarrantyField(warrantyField.dataset.warrantyId,warrantyField.dataset.warrantyField,warrantyField.value);return;}const reminderDate=e.target.closest('[data-followup-date]');if(reminderDate){const p=project(activePhotoProjectId),item=p?.followups?.find(x=>x.id===reminderDate.dataset.followupDate);if(item&&item.status==='pending'){item.dueDate=reminderDate.value;if(save())renderAll();}return;}if(e.target.id==='projectPhotoInput'){addProjectPhotos($('#photoStageSelect').value,e.target.files);e.target.value='';}});
  $('#mobileMenu').addEventListener('click',()=>setSidebarOpen(!$('#sidebar').classList.contains('open')));
  $('#sidebarBackdrop').addEventListener('click',()=>setSidebarOpen(false));
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&$('#sidebar').classList.contains('open'))setSidebarOpen(false);window.SotsBusinessSystems?.handleTabKeydown(ev);});
  $('#projectSearch').addEventListener('input',renderProjects);$('#projectFilter').addEventListener('change',renderProjects);
  $('#contactSearch').addEventListener('input',renderContacts);$('#contactFilter').addEventListener('change',renderContacts);
  $('#scheduleFrom').value=todayISO();$('#scheduleTo').value=offsetDate(30);
  $('#scheduleFrom').addEventListener('change',renderSchedule);$('#scheduleTo').addEventListener('change',renderSchedule);
  $('#resetScheduleDates').addEventListener('click',()=>{$('#scheduleFrom').value=todayISO();$('#scheduleTo').value=offsetDate(30);renderSchedule();});
  $('#estType').addEventListener('change',renderMaterialOptions);$('#estCondition').addEventListener('change',renderMaterialOptions);
  $('#estMaterial').addEventListener('change',()=>{$('#estUnitPrice').value=$('#estSurface').value==='subfloor-repair'?'0.00':Number(material($('#estMaterial').value)?.price||0).toFixed(2);});
  $('#estProject').addEventListener('change',()=>{if(!confirmDiscardEstimate()){$('#estProject').value=lastEstimate?.projectId||'';return;}clearEstimateResult();const p=project($('#estProject').value);renderEstimateLayoutRooms('');if(p){$('#quoteProjectTitle').value=p.title||'';$('#quoteContact').value=p.clientId||p.partnerId||'';$('#quoteTown').value=p.town||'';$('#quoteAddress').value=p.address||'';$('#estScope').value=p.scope||'';$('#estArea').value=Number(p.area)>0?p.area:'';$('#estPayer').value=['Client','Partner'].includes(p.materialPayer)?p.materialPayer:'';$('#estRoom').value=p.rooms?.[0]?.name||'Main room';const type=categoryIdFromName(p.floorType);if(type)$('#estType').value=type;if(p.rooms?.length){const key=layoutRoomKey(p.rooms[0],0);$('#estLayoutRoom').value=key;applyEstimateLayoutRoom(key);}else{updateEstimateSurfaceFields();renderMaterialOptions();}}});
  $('#estLayoutRoom').addEventListener('change',()=>{const key=$('#estLayoutRoom').value;if(key)applyEstimateLayoutRoom(key);});
  $('#estSurface').addEventListener('change',()=>{const surface=$('#estSurface').value;$('#estLayoutRoom').value='';updateEstimateSurfaceFields();if(surface==='subfloor-repair')$('#estUnitPrice').value='0.00';else renderMaterialOptions();if($('#estLabel').value==='Flooring estimate')$('#estLabel').value=`${surfaceLabel(surface)} estimate`;});
  $('.estimate-form').addEventListener('input',()=>{estimateFormDraft=true;});$('.estimate-form').addEventListener('change',()=>{estimateFormDraft=true;});
  $('#runEstimate').addEventListener('click',()=>{const prior=lastEstimate;buildEstimate();if(lastEstimate&&lastEstimate!==prior)estimateFormDraft=false;});
  $('#estimateResult').addEventListener('input',e=>{if(e.target.id==='homeDepotSelectionText'&&lastEstimate)homeDepotDraft={estimateId:lastEstimate.id,text:e.target.value};});
  $('#estimateResult').addEventListener('change',e=>{if(e.target.matches('.line-edit'))updateEstimateLine(e.target);if(e.target.matches('.crew-edit'))updateCrewItem(e.target);});
  $('#layoutProject').addEventListener('change',()=>{selectedLayoutProject=$('#layoutProject').value;renderLayouts();});
  $('#printLayout').addEventListener('click',()=>window.print());
  $('#mailTemplate').addEventListener('change',applyTemplate);$('#mailContact').addEventListener('change',()=>{if($('#mailTemplate').value!=='custom')applyTemplate();});
  $('#openMailApp').addEventListener('click',sendMailDraft);
  $('#saveEmailNote').addEventListener('click',()=>{const c=contact($('#mailContact').value);if(!$('#mailSubject').value&&!$('#mailBody').value){toast('Write a note first.');return;}db.mailLog.unshift({id:uid(),date:todayISO(),contact:c?.name||'No contact',subject:$('#mailSubject').value||'Communication note',body:$('#mailBody').value});if(!save())return;renderMail();toast('Note added to communication log.');});
  $('#exportBtn').addEventListener('click',exportBackup);
  $('#importFile').addEventListener('change',e=>{if(e.target.files[0])importBackup(e.target.files[0]);e.target.value='';});
  $('#resetPrices').addEventListener('click',resetPrices);
  $('#laborTable').addEventListener('change',e=>{const x=e.target;if(x.matches('[data-labor-id]')){const r=db.labor.install[x.dataset.laborId];if(r&&r.custom){r[x.dataset.laborBound]=x.value===''?null:Math.max(0,Number(x.value)||0);if(!save())return;renderPricing();toast('Labor rate updated.');}}});
  $('#materialTable').addEventListener('change',e=>{if(e.target.matches('.price-edit')){const m=material(e.target.dataset.priceId);if(m){m.price=Math.max(0,Number(e.target.value)||0);if(!save())return;renderMaterialOptions();renderPricing();toast('Material benchmark updated.');}}});

  window.addEventListener('storage',event=>{
    if(event.key!==STORE_KEY||!event.newValue)return;let incoming;
    let latestRaw;try{latestRaw=localStorage.getItem(STORE_KEY)||event.newValue;incoming=JSON.parse(latestRaw);}catch{return;}
    if(!Array.isArray(incoming.projects)||!Array.isArray(incoming.contacts))return;
    const legacyInventory=Array.isArray(db.inventory)?db.inventory:[];db=ensureBusinessArrays(incoming);if(!Array.isArray(db.inventory))db.inventory=legacyInventory;lastPersistedSnapshot=latestRaw;
    if($('#appDialog').open&&currentDialog?.id){const {kind,id,snapshot,opts}=currentDialog;const record=kind==='project'?project(id):kind==='contact'?contact(id):kind==='event'?db.events.find(e=>e.id===id):kind==='room'?project(opts.projectId)?.rooms?.find(r=>r.id===id):null;if(!record||JSON.stringify(fields[kind].map(f=>record[f.name]??''))!==snapshot)currentDialog.conflict=true;}
    if(lastEstimate?.projectId){const linked=project(lastEstimate.projectId);if(linked)lastEstimate.town=linked.town||lastEstimate.town;else lastEstimate.projectId='';}
    renderAll();if(lastEstimate)renderEstimateResult();toast(currentDialog?.conflict&&$('#appDialog').open?'This record changed in another tab. Copy your edits, then reopen it.':'Workspace updated from another open tab.');
  });

  renderAll();
})();
