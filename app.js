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
  const initialData = () => {
    const now = new Date();
    const day = todayISO();
    const t = (date, time, title, kind, projectId, location) => ({id:uid(),date,time,title,kind,projectId,location,status:'Planned'});
    const c1 = {id:'c-sample-1',role:'Client',name:'Sample · Morgan Reed',company:'',email:'morgan.sample@example.com',phone:'(810) 555-0101',town:'Fenton',source:'Website',followup:offsetDate(2),notes:'Sample contact only. Replace with your client information.'};
    const c2 = {id:'c-sample-2',role:'Lead',name:'Sample · Taylor Brooks',company:'',email:'taylor.sample@example.com',phone:'(810) 555-0102',town:'Linden',source:'Referral',followup:day,notes:'Sample lead; confirm room count and measure date.'};
    const c3 = {id:'c-sample-3',role:'Partner',name:'Sample · Casey Jordan',company:'North Star Property Group',email:'casey.sample@example.com',phone:'(810) 555-0103',town:'Grand Blanc',source:'Partner network',followup:offsetDate(5),notes:'Sample partner contact.'};
    const p1 = {id:'p-sample-1',title:'Sample · Fenton living room',clientId:c1.id,clientName:c1.name,town:'Fenton',address:'Sample address',status:'Measure scheduled',floorType:'LVP / LVT',area:520,plannedDate:day,partnerId:'',materialPayer:'Client',conditions:'pets',notes:'Demo record only — sample project details.',rooms:[{id:uid(),name:'Living room',length:20,width:26,area:520,floorType:'LVP / LVT',notes:'Sample dimensions'}],estimates:[]};
    const p2 = {id:'p-sample-2',title:'Sample · Grand Blanc turnover',clientId:c3.id,clientName:'North Star Property Group',town:'Grand Blanc',address:'Sample unit',status:'Estimate sent',floorType:'Laminate',area:760,plannedDate:offsetDate(3),partnerId:c3.id,materialPayer:'Partner',conditions:'budget',notes:'Sample partner turnover.',rooms:[],estimates:[]};
    return {demo:true,contacts:[c1,c2,c3],events:[t(day,'10:00','Free measure · Fenton living room','measure',p1.id,'Fenton'),t(offsetDate(1),'09:30','Review sample turnover scope','follow',p2.id,'Grand Blanc'),t(offsetDate(3),'08:30','Install · Grand Blanc turnover','install',p2.id,'Grand Blanc')],projects:[p1,p2],mailLog:[{id:uid(),date:day,contact:'Sample · Taylor Brooks',subject:'Free measure options',body:'Sample note only — use Compose to draft a message.'}],materials:structuredClone(materialSeed),pricingVersion,labor:structuredClone(laborSeed),settings:{},inventory:[],teamTasks:[]};
  };
  let db;
  let lastPersistedSnapshot='';
  try { lastPersistedSnapshot=localStorage.getItem(STORE_KEY)||'';db=JSON.parse(lastPersistedSnapshot || 'null'); } catch { db=null; }
  if (!db || !Array.isArray(db.projects) || !Array.isArray(db.contacts)) db=initialData();
  const startupLeadMigrationApplied=Boolean(window.SotsBusinessMigrations?.applyMikeGrandBlancLead(db));
  const ensureBusinessArrays = workspace => { if (!workspace || typeof workspace !== 'object') return workspace; for (const key of ['transactions','invoices','payments','documents','growthTasks','teamTasks']) if (!Array.isArray(workspace[key])) workspace[key]=[]; return workspace; };
  ensureBusinessArrays(db);
  if(!Array.isArray(db.inventory))db.inventory=[];
  if(!db.labor||typeof db.labor!=='object')db.labor=structuredClone(laborSeed);
  if(!db.labor.install||typeof db.labor.install!=='object')db.labor.install={};
  Object.entries(laborSeed.install).forEach(([key,rate])=>{if(!db.labor.install[key])db.labor.install[key]=structuredClone(rate);else if(rate.miReference&&!db.labor.install[key].miReference)db.labor.install[key].miReference=structuredClone(rate.miReference);});
  if(!db.labor.removal||typeof db.labor.removal!=='object')db.labor.removal=structuredClone(laborSeed.removal);
  let startupDataChanged=startupLeadMigrationApplied;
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
  let activeWarrantyPhotoId = '';
  let selectedLayoutProject = '';
  let toastTimer;
  const save = () => {try{ensureBusinessArrays(db);const stored=localStorage.getItem(STORE_KEY)||'';if(stored!==lastPersistedSnapshot){if(currentDialog&&$('#appDialog')?.open)currentDialog.conflict=true;try{const latest=JSON.parse(stored);if(latest&&Array.isArray(latest.projects)&&Array.isArray(latest.contacts)){db=ensureBusinessArrays(latest);if(!Array.isArray(db.inventory))db.inventory=[];lastPersistedSnapshot=stored;renderAll();if(lastEstimate)renderEstimateResult();toast('Another tab saved first. Reopen the record and enter your changes again.');return false;}}catch{}toast('Workspace changed in another tab. Reload before saving.');return false;}const snapshot=JSON.stringify(db);localStorage.setItem(STORE_KEY,snapshot);lastPersistedSnapshot=snapshot;scheduleDrivePoll(250);return true;}catch{try{db=lastPersistedSnapshot?JSON.parse(lastPersistedSnapshot):initialData();}catch{db=initialData();}ensureBusinessArrays(db);if(!Array.isArray(db.inventory))db.inventory=[];toast('Browser storage is full. The change was not saved. Remove photos or export a backup before adding more.');renderAll();if(lastEstimate)renderEstimateResult();return false;}};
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
  const projectPartnerName = p => {const c=p?.partnerId&&contact(p.partnerId);return c?(c.company||c.name):'';};
  const projectLocation = p => [p?.address,p?.town].filter(Boolean).join(' · ') || 'Location not set';
  const projectDetailsText = p => [`Client: ${projectClientName(p)||'Client not set'}`,projectPartnerName(p)?`Partner: ${projectPartnerName(p)}`:'',`Work: ${projectWorkSummary(p)}`,`Address / town: ${projectLocation(p)}`,`Project date: ${p?.plannedDate?dateText(p.plannedDate):'Not scheduled'}`,`Status: ${p?.status||'Not set'}`].filter(Boolean).join(' · ');
  const linkedProjectMarkup = p => `<div class="linked-project-detail"><span><b>${esc(p.title)}</b><small>${esc(projectDetailsText(p))}</small></span><button type="button" class="mini-btn" data-edit-project="${esc(p.id)}">Open project</button></div>`;
  const linkedEventProjectMarkup = e => {const p=project(e.projectId);return p?`<small class="event-project-detail"><button type="button" class="inline-project-link" data-edit-project="${esc(p.id)}">${esc(p.title)}</button> · ${esc(projectDetailsText(p))}</small>`:'';};
  const optionsHTML = (arr, selected, allLabel='') => `${allLabel?`<option value="">${esc(allLabel)}</option>`:''}${arr.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(selected)?'selected':''}>${esc(o.label)}</option>`).join('')}`;
  const projectStatusClass = s => s==='Complete'?'complete':s==='Estimate sent'?'estimate-sent':s==='Installation'?'install':'';
  const floorTypeOptions = () => [
    ['lvp','LVP / LVT'],['laminate','Laminate'],['engineered','Engineered hardwood'],['solid','Solid hardwood'],['tile','Ceramic / porcelain tile'],['carpet','Carpet'],['sheet-vinyl','Sheet vinyl']
  ].map(([id,label])=>({value:id,label}));
  const surfaceOptions = () => [{value:'floor',label:'Floor'},{value:'stairs',label:'Stairs'},{value:'wall',label:'Wall'},{value:'ceiling',label:'Ceiling'},{value:'subfloor-repair',label:'Subfloor repair'}];
  const surfaceLabel = id => surfaceOptions().find(x=>x.value===id)?.label||'Floor';
  const installStages=[{key:'measure',label:'Measuring'},{key:'subfloor',label:'Subfloor prep'},{key:'materials',label:'Materials'},{key:'install',label:'Installation'},{key:'walkthrough',label:'Walkthrough'}];
  const projectPhotoStages=[{key:'before',label:'Before work'},...installStages.map(({key,label})=>({key,label})),{key:'callback',label:'Warranty / callback'}, {key:'after',label:'After work'}];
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

  function businessContext(){return {db,save,renderAll,toast,uid,todayISO,dateText,money,switchView,isBusinessDriveReady:()=>!!savedDriveState?.accountId,uploadBusinessDocument};}
  function renderAll(){
    $('#navProjectCount').textContent=db.projects.length;
    $('#todayLabel').textContent=new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
    $('#demoBanner').style.display=db.demo?'flex':'none';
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
  function renderOverview(){
    const active=db.projects.filter(p=>!['Lead','Complete','Declined'].includes(p.status)).length,leads=leadRecords().length,weekEnd=offsetDate(7),visits=db.events.filter(e=>e.date>=todayISO()&&e.date<=weekEnd).length;
    const metricData=[['ACTIVE PROJECTS',active,'Jobs not yet complete','▦'],['OPEN LEADS',leads,'People to follow up with','◎'],['VISITS THIS WEEK',visits,'Measures, installs & follow-ups','▣'],['MATERIALS AT COST','0%','No markup added in estimates','$']];$('#overviewMetrics').innerHTML=metricData.map(([a,b,c,i])=>`<div class="metric"><div class="metric-top"><span>${a}</span><span class="metric-ico">${i}</span></div><div class="metric-value">${b}</div><div class="metric-foot">${c}</div></div>`).join('');
    renderCollectionsSnapshot();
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
  function renderPhotoDialog(){const p=project(activePhotoProjectId);if(!p){if($('#photosDialog').open)$('#photosDialog').close();activePhotoProjectId='';return;}ensureProjectOps(p);$('#photoDialogTitle').textContent=p.title;const checklist=installStages.map(stage=>{const x=p.installChecklist[stage.key];return `<article class="checklist-card"><label class="checklist-done"><input type="checkbox" data-checklist-field="done" data-step-key="${stage.key}" ${x.done?'checked':''}><span>${esc(stage.label)}</span></label><label>Target date<input type="date" data-checklist-field="date" data-step-key="${stage.key}" value="${esc(x.date)}"></label><label>Notes<textarea data-checklist-field="notes" data-step-key="${stage.key}" rows="2" placeholder="Add a short note…">${esc(x.notes)}</textarea></label></article>`;}).join('');const notes=p.workLog.filter(x=>x.kind==='note').map(x=>({kind:'note',stage:x.stage,text:x.text||'',at:x.createdAt||'',id:x.id})),photos=projectPhotoStages.flatMap(stage=>p.photos[stage.key].map(photo=>({kind:'photo',stage:stage.key,photo,at:photo.addedAt||'',id:photo.id}))),timeline=[...notes,...photos].sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0));const timelineHTML=timeline.length?timeline.map(item=>{const warranty=item.kind==='photo'&&item.photo.warrantyId?p.warranties.find(x=>x.id===item.photo.warrantyId):null,label=warranty?`Warranty / callback · ${warranty.productDetails}`:projectPhotoStages.find(x=>x.key===item.stage)?.label||'Project note',date=item.at?dateText(String(item.at).slice(0,10)):'Date not recorded';return item.kind==='photo'?`<article class="timeline-entry"><span class="timeline-marker photo-marker">▧</span><div class="timeline-content"><div class="timeline-entry-head"><b>${esc(label)} · photo</b><small>${esc(date)}</small></div><img class="timeline-image" src="${esc(item.photo.dataUrl)}" alt="${esc(label)} photo for ${esc(p.title)}"><div class="timeline-entry-foot"><span>${esc(item.photo.name||'Project photo')}</span><button class="remove-line" data-remove-photo="${esc(item.id)}" data-photo-stage="${esc(item.stage)}" aria-label="Remove photo">×</button></div></div></article>`:`<article class="timeline-entry"><span class="timeline-marker">✎</span><div class="timeline-content"><div class="timeline-entry-head"><b>${esc(label)} · note</b><small>${esc(date)}</small></div><p>${esc(item.text)}</p></div></article>`;}).join(''):`<div class="photo-empty">No checklist updates, notes, or photos in this timeline yet.</div>`;const num=x=>x!==''&&x!=null&&Number.isFinite(Number(x))?Number(x):null,contract=num(p.contractAmount),paid=num(p.amountPaid),balance=contract!==null&&paid!==null?Math.max(0,contract-paid):null;$('#projectPhotoGallery').innerHTML=`<section class="install-checklist"><div class="timeline-section-head"><div><p class="eyebrow">INSTALL CHECKLIST</p><h3>Track the work as it moves</h3></div><span>Check each step, add a date, or leave a note.</span></div><div class="checklist-grid">${checklist}</div></section><section class="timeline-add"><div><p class="eyebrow">PROJECT LOG</p><b>Add to the timeline</b></div><label>Stage<select id="photoStageSelect">${projectPhotoStages.map(x=>`<option value="${x.key}">${esc(x.label)}</option>`).join('')}</select></label><label class="timeline-note-field">Note<textarea id="projectTimelineNote" rows="2" placeholder="What changed or needs follow-up?"></textarea></label><div class="timeline-add-actions"><button class="mini-btn" id="addTimelineNote" type="button">Add note</button><button class="mini-btn" id="addProjectPhoto" type="button">Add photo</button></div><input id="projectPhotoInput" type="file" accept="image/*" multiple hidden></section><section class="project-timeline"><div class="timeline-section-head"><div><p class="eyebrow">ONE JOB HISTORY</p><h3>Checklist, notes & photos</h3></div><span>${timeline.length} item${timeline.length===1?'':'s'}</span></div><div class="timeline-list">${timelineHTML}</div></section><section class="closeout-packet"><div><p class="eyebrow">CUSTOMER CLOSEOUT</p><h3>Walkthrough, final photos & balance</h3></div><div class="closeout-balance"><span>Payment · ${esc(p.paymentStatus||'Not recorded')}</span><b>Balance due · ${balance===null?'Not recorded':money(balance)}</b></div><p><b>Care instructions</b><br>${esc(p.careInstructions||'Not recorded. Add product-specific care instructions in Edit project before sharing.')}</p><p><b>Closeout notes</b><br>${esc(p.closeoutNotes||'No closeout note recorded.')}</p><button class="btn btn-outline" id="printCloseoutPacket" type="button">Print closeout packet</button></section>${renderChangeOrders(p)}${renderWarrantyRecords(p)}${renderPostWalkthroughReminders(p)}`;
  }
  function renderChangeOrders(p){
    const orders=p.changeOrders||[];
    const rows=orders.length?orders.map(order=>`<article class="change-order-card"><div class="workflow-card-head"><div><b>${esc(order.addedWork)}</b><small>${esc(order.status)} · ${order.createdAt?dateText(order.createdAt.slice(0,10)):'Date not recorded'}</small></div><span class="change-order-price">${money(order.revisedPrice)}</span></div><p><b>Added materials</b><br>${esc(order.materials)}</p><p><b>Revised job date</b><br>${dateText(order.revisedTiming)}</p>${order.status==='Approved'?`<p class="workflow-confirmed">Customer approval recorded${order.approvedAt?` · ${dateText(order.approvedAt.slice(0,10))}`:''}. Project price and target date updated.${order.approvalEvidence?` Approval: ${esc(order.approvalEvidence)}`:''}</p>`:order.status==='Pending'?`<p class="workflow-pending">Extra work is not approved or included in the project totals yet.</p><div class="workflow-actions"><button type="button" class="mini-btn" data-approve-change-order="${esc(order.id)}">Record customer approval</button><button type="button" class="mini-btn danger-btn" data-decline-change-order="${esc(order.id)}">Mark declined</button></div>`:`<p class="workflow-pending">Declined · project totals were not changed.</p>`}</article>`).join(''):'<div class="photo-empty">No change orders recorded for this project.</div>';
    return `<section class="project-workflow-section"><div class="timeline-section-head"><div><p class="eyebrow">CHANGE ORDERS</p><h3>Added work, materials & approval</h3></div><span>${orders.length} record${orders.length===1?'':'s'}</span></div><p class="workflow-note">A change order stays pending until you confirm the customer approved it. Only then are the revised job price and date applied.</p><div class="workflow-record-list">${rows}</div><div class="workflow-form"><label>Added work<textarea id="changeOrderWork" rows="2" placeholder="Describe the additional work" required></textarea></label><label>Added materials / products<textarea id="changeOrderMaterials" rows="2" placeholder="List added materials and product details" required></textarea></label><div class="form-row"><label>Revised total job price ($)<input id="changeOrderPrice" type="number" min="0" step="0.01" placeholder="0.00" required></label><label>Revised job date<input id="changeOrderDate" type="date" required></label></div><button type="button" class="mini-btn" id="addChangeOrder">Add pending change order</button></div></section>`;
  }
  function renderWarrantyRecords(p){
    const records=p.warranties||[];
    const rows=records.length?records.map(item=>`<article class="warranty-card"><div class="workflow-card-head"><div><b>${esc(item.productDetails)}</b><small>Installed ${dateText(item.installDate)} · ${esc(item.followupStatus||'Open')}</small></div></div><p><b>Issue</b><br>${esc(item.issue)}</p><p><b>Care information</b><br>${esc(item.careInfo)}</p>${item.notes?`<p><b>Follow-up notes</b><br>${esc(item.notes)}</p>`:''}<div class="warranty-controls"><label>Follow-up status<select data-warranty-field="followupStatus" data-warranty-id="${esc(item.id)}"><option ${item.followupStatus==='Open'?'selected':''}>Open</option><option ${item.followupStatus==='Scheduled'?'selected':''}>Scheduled</option><option ${item.followupStatus==='Waiting on product'?'selected':''}>Waiting on product</option><option ${item.followupStatus==='Resolved'?'selected':''}>Resolved</option></select></label><label>Follow-up date<input type="date" data-warranty-field="followupDate" data-warranty-id="${esc(item.id)}" value="${esc(item.followupDate||'')}"></label><button type="button" class="mini-btn" data-warranty-photo="${esc(item.id)}">Add issue photo</button></div></article>`).join(''):'<div class="photo-empty">No warranty or callback issues recorded for this finished job.</div>';
    return `<section class="project-workflow-section"><div class="timeline-section-head"><div><p class="eyebrow">WARRANTY & CALLBACKS</p><h3>Product details and follow-up</h3></div><span>${records.length} record${records.length===1?'':'s'}</span></div><p class="workflow-note">Keep one record per issue. Issue photos join the job timeline and sync to this project’s app-owned attachment folder.</p><div class="workflow-record-list">${rows}</div><div class="workflow-form"><div class="form-row"><label>Product details / model / lot<input id="warrantyProduct" maxlength="180" placeholder="Product, manufacturer, model, color or lot" required></label><label>Install date<input id="warrantyInstallDate" type="date" required></label></div><label>Care information<textarea id="warrantyCare" rows="2" placeholder="Product-specific care guidance" required></textarea></label><label>Issue / callback description<textarea id="warrantyIssue" rows="2" placeholder="Describe the reported issue" required></textarea></label><label>Follow-up notes (optional)<textarea id="warrantyNotes" rows="2" placeholder="Inspection notes or next steps"></textarea></label><button type="button" class="mini-btn" id="addWarrantyRecord">Add callback record</button></div></section>`;
  }
  function renderPostWalkthroughReminders(p){
    const reminders=p.followups||[];const names={review:'Review request',referral:'Referral request'};
    const rows=reminders.length?reminders.map(item=>`<div class="reminder-record ${item.status==='done'?'reminder-done':''}"><span><b>${esc(names[item.kind]||'Follow-up reminder')}</b><small>${item.status==='done'?'Completed':item.dueDate?`Due ${dateText(item.dueDate)}`:'Date not set'} · manual follow-up only</small></span><input aria-label="${esc(names[item.kind]||'Follow-up')} due date" type="date" data-followup-date="${esc(item.id)}" value="${esc(item.dueDate||'')}" ${item.status==='done'?'disabled':''}><button type="button" class="mini-btn" data-followup-toggle="${esc(item.id)}" ${item.status==='done'?'disabled':''}>${item.status==='done'?'Done':'Mark done'}</button></div>`).join(''):p.installChecklist.walkthrough.done?'<div class="photo-empty">This walkthrough was completed before reminders were added. <button type="button" class="mini-btn" id="createWalkthroughReminders">Create reminders</button></div>':'<div class="photo-empty">Complete the walkthrough checklist to create review and referral reminders. No messages are sent automatically.</div>';
    return `<section class="project-workflow-section"><div class="timeline-section-head"><div><p class="eyebrow">AFTER THE WALKTHROUGH</p><h3>Review & referral reminders</h3></div><span>${reminders.filter(x=>x.status==='pending').length} pending</span></div><p class="workflow-note">These are manual reminders only. Open the project and send any message yourself.</p><div class="reminder-list">${rows}</div></section>`;
  }
  function openProjectPhotos(projectId){const p=project(projectId);if(!p)return;activePhotoProjectId=projectId;ensureProjectOps(p);renderPhotoDialog();$('#photosDialog').showModal();}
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
  async function addProjectPhotos(stage,files){const projectId=activePhotoProjectId,p=project(projectId),warrantyId=stage==='callback'?activeWarrantyPhotoId||'':'';activeWarrantyPhotoId='';if(!p)return;ensureProjectOps(p);if(!projectPhotoStages.some(x=>x.key===stage)){toast('Choose a valid project stage.');return;}const count=job=>stage==='callback'?job.photos[stage].filter(photo=>(photo.warrantyId||'')===warrantyId).length:job.photos[stage].length;const list=[...files],room=Math.max(0,4-count(p));if(!room){toast('Keep up to four photos per work stage or callback issue.');return;}for(const file of list.slice(0,room)){try{const photo=await compressProjectPhoto(file);if(stage==='callback')photo.warrantyId=warrantyId;const latest=project(projectId);if(!latest){toast('This project was removed in another tab.');return;}ensureProjectOps(latest);if(count(latest)>=4){toast('Keep up to four photos per work stage or callback issue.');return;}latest.photos[stage].push(photo);latest.workLog.unshift({id:uid(),stage,kind:'photo',photoId:photo.id,text:`Added photo: ${photo.name}`,createdAt:photo.addedAt});if(!save())return;}catch(err){toast(err.message||'Could not add that photo.');}}if(list.length>room)toast('Added up to four photos; remove one to add another.');renderAll();}
  function removeProjectPhoto(stage,id){const p=project(activePhotoProjectId),photos=p?.photos?.[stage];if(!photos)return;const index=photos.findIndex(photo=>photo.id===id);if(index<0)return;const [removed]=photos.splice(index,1);p.workLog=(p.workLog||[]).filter(entry=>entry.photoId!==id);if(!save()){photos.splice(index,0,removed);return;}renderAll();toast('Photo removed.');}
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
  function personCard(c,partner=false){const count=getContactProject(c),linkedProjects=partner?db.projects.filter(p=>p.partnerId===c.id):[],bits=[];if(c.company)bits.push(`Company · ${esc(c.company)}`);if(c.email)bits.push(`✉ ${esc(c.email)}`);if(c.phone)bits.push(`☎ ${esc(c.phone)}`);if(c.town)bits.push(`⌖ ${esc(c.town)}`);if(c.nextAction)bits.push(`Next step · ${esc(c.nextAction)}`);if(c.referralPartnerId){const ref=contact(c.referralPartnerId);if(ref)bits.push(`Referred by · ${esc(ref.company||ref.name)}`);}if(c.qualified==='Yes')bits.push(`Qualified referral · ${c.referralDate?dateText(c.referralDate):'Date not set'}`);return `<article class="person-card"><div class="person-top"><span class="avatar">${esc(fmtName(c.name))}</span><div><h3>${esc(c.name)}</h3><small>${esc(c.role)}${c.company?` · ${esc(c.company)}`:''}</small></div><button class="row-open" data-edit-contact="${esc(c.id)}" aria-label="Edit contact">•••</button></div><div class="person-info">${bits.map(x=>`<span>${x}</span>`).join('')||'<span>No contact details</span>'}</div><div class="person-foot"><span class="client-line">${partner?`${linkedProjects.length} linked project${linkedProjects.length===1?'':'s'}`:`${count} linked project${count===1?'':'s'}`}${c.followup?` · Next action ${dateText(c.followup)}`:' · No next-action date'}</span><span class="tile-actions"><button class="mini-btn" data-edit-contact="${esc(c.id)}">Edit</button>${c.email?`<a class="mini-btn" href="mailto:${encodeURIComponent(c.email)}">Email</a>`:''}</span></div>${partner?`${renderPartnerReferralScorecard(c)}<div class="linked-project-list">${linkedProjects.length?linkedProjects.map(linkedProjectMarkup).join(''):'<small class="no-linked-projects">No linked projects.</small>'}</div>`:''}</article>`;}
  function renderContacts(){
    const q=($('#contactSearch')?.value||'').toLowerCase();const f=$('#contactFilter')?.value||'all';
    const people=db.contacts.filter(c=>c.role!=='Partner'&&(f==='all'||c.role===f)&&`${c.name} ${c.company} ${c.town} ${c.email}`.toLowerCase().includes(q));
    $('#contactsList').innerHTML=people.length?people.map(c=>personCard(c)).join(''):`<div class="empty-state"><b>No matching contacts</b>Add a client or lead to start your relationship list.</div>`;
    $$('.person-card', $('#contactsList')).forEach((card,index)=>$('.tile-actions',card)?.insertAdjacentHTML('beforeend',`<button type="button" class="mini-btn danger-btn" data-delete-contact="${esc(people[index].id)}">Delete ${esc(people[index].role.toLowerCase())}</button>`));
  }
  function renderPartners(){
    const partners=db.contacts.filter(c=>c.role==='Partner');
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
  };
  function fieldHTML(f,value=''){
    if(f.type==='section')return `<div class="dialog-section-title"><b>${esc(f.label)}</b>${f.note?`<small>${esc(f.note)}</small>`:''}</div>`;
    const req=f.required?'required':'';const id=`field-${f.name}`;let input='';
    if(f.type==='select'){
      const opts=typeof f.options==='function'?f.options():(f.options||[]);
      input=`<select id="${id}" name="${f.name}" ${req}>${f.empty?`<option value="">${esc(f.empty)}</option>`:''}${opts.map(o=>`<option value="${esc(o[0])}" ${String(value)===String(o[0])?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
    }else if(f.type==='textarea')input=`<textarea id="${id}" name="${f.name}" placeholder="${esc(f.placeholder||'')}" ${req}>${esc(value)}</textarea>`;
    else input=`<input id="${id}" name="${f.name}" type="${f.type||'text'}" value="${esc(value)}" placeholder="${esc(f.placeholder||'')}" ${f.min!=null?`min="${f.min}"`:''} ${f.step?`step="${f.step}"`:''} ${req}>`;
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
  function openDialog(kind,id='',opts={}){
    currentDialog={kind,id,opts};const config={project:['PROJECT','Project details'],contact:['CONTACT','Contact details'],event:['SCHEDULE','Calendar event'],room:['LAYOUT','Room measurements'],email:['EMAIL NOTE','Communication log'],line:['MATERIAL','Estimate material item'],crew:['CREW SUPPLY','Crew-list item']}[kind];
    $('#dialogEyebrow').textContent=config[0];$('#dialogTitle').textContent=id?`Edit ${config[1].toLowerCase()}`:`Add ${config[1].toLowerCase()}`;
    let record={};if(kind==='project')record=project(id)||{};if(kind==='contact')record=contact(id)||{};if(kind==='event')record=db.events.find(e=>e.id===id)||{};
    if(kind==='room')record=opts.record||{surfaceType:'floor',shape:'rectangle'};if(kind==='email')record=opts.record||{};if(kind==='line')record=opts.record||{unit:'sq ft',qty:1,price:0};if(kind==='crew')record=opts.record||{qty:1,unit:'each'};
    if(kind==='project'&&!id){record={status:'Measure scheduled',materialPayer:'',plannedDate:'',floorType:''};}
    if(kind==='contact'&&!id)record={role:opts.role||'Lead',followup:''};
    if(kind==='event'&&!id)record={kind:'measure',date:todayISO(),time:'',projectId:opts.projectId||'',location:''};
    currentDialog.snapshot=id?JSON.stringify(fields[kind].map(f=>record[f.name]??'')):'';
    $('#dialogFields').innerHTML=fields[kind].map(f=>fieldHTML(f,record[f.name]??(f.name==='shape'?'rectangle':''))).join('');
    const dlg=$('#appDialog');dlg.showModal();
    if(kind==='room'){syncRoomShapeFields();$('#field-shape').addEventListener('change',syncRoomShapeFields);$('#field-surfaceType').addEventListener('change',syncRoomShapeFields);}
    if(kind==='contact'){syncContactRoleFields();$('#field-role').addEventListener('change',syncContactRoleFields);}
  }
  function saveDialog(ev){
    ev.preventDefault();if(!currentDialog)return;const {kind,id,opts}=currentDialog;if(currentDialog.conflict){toast('This record changed in another tab. Copy your edits, then reopen it.');return;}const form=new FormData($('#dialogForm'));const obj={};for(const f of fields[kind])if(f.name)obj[f.name]=form.get(f.name)||'';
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
      if(!lastEstimate){toast('Build an estimate first.');return;}lastEstimate.items.push({id:uid(),name:obj.name,product:obj.product||obj.name,qty:Math.max(0,Number(obj.qty)||0),unit:obj.unit||'sq ft',price:Math.max(0,Number(obj.price)||0),kind:'material',payer:lastEstimate.payer,required:false});refreshEstimateTotals();
    }else if(kind==='crew'){
      if(!lastEstimate){toast('Build an estimate first.');return;}lastEstimate.crewItems=lastEstimate.crewItems||[];const existing=opts.editId?lastEstimate.crewItems.find(x=>x.id===opts.editId):null;if(existing)Object.assign(existing,{name:obj.name,product:obj.product||'',qty:Math.max(0,Number(obj.qty)||0),unit:obj.unit.trim()});else lastEstimate.crewItems.push({id:uid(),name:obj.name,product:obj.product||'',qty:Math.max(0,Number(obj.qty)||0),unit:obj.unit.trim(),hdUrl:''});
    }
    if(!['line','crew'].includes(kind)&&!save())return;$('#appDialog').close();renderAll();if(['line','crew'].includes(kind))renderEstimateResult();toast(kind==='email'?'Communication note saved.':kind==='line'?'Material line added.':kind==='crew'?'Crew supply updated. Save to project to keep it.':'Saved to this browser.');
  }
  function deleteThing(kind,id,contextId='',contextIndex=''){
    const targetProject=kind==='estimate'?project(id):null;
    const estimate=kind==='estimate'?targetProject?.estimates?.find((e,index)=>contextId?e.id===contextId:index===Number(contextIndex)):null;
    if(kind==='estimate'&&!estimate)return;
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
    const activeEstimateDirty=activeEstimateAffected&&(savedEstimateSnapshot===null||JSON.stringify(lastEstimate)!==savedEstimateSnapshot||(homeDepotDraft.estimateId===lastEstimate.id&&homeDepotDraft.text.trim()));
    if(activeEstimateDirty)message+=' Unsaved changes to the current estimate will also be discarded.';
    if(!confirm(message))return;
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
      if(!p)return;
      p.rooms=p.rooms||[];const oldRooms=p.rooms;const removed=kind==='layout'?[...oldRooms]:oldRooms.filter((room,index)=>layoutRoomKey(room,index)===id);if(!removed.length)return;
      const keys=new Map();const remaining=[];oldRooms.forEach((room,index)=>{const key=layoutRoomKey(room,index);if(removed.includes(room))keys.set(key,'');else{keys.set(key,layoutRoomKey(room,remaining.length));remaining.push(room);}});p.rooms=remaining;
      if(p.rooms.some(r=>surfaceTypeOf(r)==='floor'))p.area=projectFloorArea(p);else if(removed.some(r=>surfaceTypeOf(r)==='floor'))p.area=0;
      for(const saved of p.estimates||[])if(saved.roomId&&keys.has(saved.roomId))saved.roomId=keys.get(saved.roomId);
      layoutKeys=keys;layoutProject=p;
    }
    if(!save())return;
    if(layoutProject&&lastEstimate?.projectId===layoutProject.id){
      if(lastEstimate.roomId&&layoutKeys.has(lastEstimate.roomId))lastEstimate.roomId=layoutKeys.get(lastEstimate.roomId);
      if(savedEstimateSnapshot!==null){const prior=JSON.parse(savedEstimateSnapshot);const saved=(layoutProject.estimates||[]).find(e=>prior.id?e.id===prior.id:JSON.stringify({...e,roomId:prior.roomId})===savedEstimateSnapshot);if(saved)savedEstimateSnapshot=JSON.stringify(saved);}
    }
    if(kind==='project'&&activePhotoProjectId===id){$('#photosDialog').close();activePhotoProjectId='';}
    if(activeEstimateAffected){clearEstimateResult();estimateFormDraft=false;homeDepotDraft={estimateId:'',text:''};}
    if(kind==='layout'&&selectedLayoutProject===id)selectedLayoutProject='';
    renderAll();toast('Deleted.');
  }
  function setSidebarOpen(open){const sidebar=$('#sidebar'),menu=$('#mobileMenu'),backdrop=$('#sidebarBackdrop');sidebar.classList.toggle('open',open);backdrop.hidden=!open;menu.setAttribute('aria-expanded',String(open));document.body.classList.toggle('nav-open',open);}
  function switchView(name){
    if(name==='schedule'||name==='mail'){name='office';window.SotsBusinessSystems?.setTab('workflow');}
    $$('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));
    $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
    $('#pageCrumb').textContent=({overview:'Command center',projects:'Projects',contacts:'Clients & leads',partners:'Partners',office:'Back office',assistant:'Company assistant',schedule:'Schedule',estimates:'Estimates',layouts:'Layouts',mail:'Email desk',pricing:'Pricing & materials'})[name]||name;
    setSidebarOpen(false);window.scrollTo({top:0,behavior:'smooth'});
    if(name==='estimates')renderEstimateSelects();if(name==='layouts')renderLayouts();
  }
  function confirmDiscardEstimate(){if(!lastEstimate)return true;const draft=homeDepotDraft.estimateId===lastEstimate.id&&homeDepotDraft.text.trim();const dirty=savedEstimateSnapshot===null||JSON.stringify(lastEstimate)!==savedEstimateSnapshot||draft;return !dirty||confirm('Discard unsaved estimate, crew-list, or pasted-list changes? Save to project first to keep them.');}
  function clearEstimateResult(){lastEstimate=null;savedEstimateSnapshot=null;projectCrewSnapshot='null';$('#estimateResult').className='estimate-result empty-result';$('#estimateResult').innerHTML='<div class="empty-illustration">$</div><h2>Your estimate appears here</h2><p>Choose the floor, area, and payer to see material, labor, removal, and trim line items with shopping links.</p>';}
  function askCompanyAssistant(question){const text=String(question||'').trim();if(!text)return;const response=window.SotsCompanyAssistant?.reply(text,db,todayISO());if(!response)return;window.SotsCompanyAssistant.appendTurn($('#assistantTranscript'),text,response);$('#assistantQuestion').value='';}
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
  function refreshEstimateTotals(){
    if(!lastEstimate)return;const itemTotal=lastEstimate.items.reduce((s,x)=>s+(Number(x.qty)||0)*(Number(x.price)||0),0);lastEstimate.clientMin=(lastEstimate.laborMin??0)+lastEstimate.removeMin+(lastEstimate.payer==='Client'?itemTotal:0);lastEstimate.clientMax=(lastEstimate.laborMax??0)+lastEstimate.removeMax+(lastEstimate.payer==='Client'?itemTotal:0);lastEstimate.partnerMaterials=lastEstimate.payer==='Partner'?itemTotal:0;
  }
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
  function exportBackup(){
    const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`sots-flooring-office-backup-${todayISO()}.json`;a.click();URL.revokeObjectURL(a.href);toast('Backup downloaded. Keep it somewhere safe.');
  }
  function importBackup(file){
    const reader=new FileReader();reader.onload=()=>{try{const next=JSON.parse(reader.result);if(!Array.isArray(next.projects)||!Array.isArray(next.contacts)||!Array.isArray(next.materials))throw new Error('Not a Swords Flooring Office backup');if(!confirm('Replace this browser workspace with the imported backup?'))return;const legacyInventory=Array.isArray(db.inventory)?db.inventory:[];db=ensureBusinessArrays(next);if(!Array.isArray(db.inventory))db.inventory=legacyInventory;if(!save())return;renderAll();toast('Backup imported.');}catch(e){toast(`Could not import backup: ${e.message}`);}};reader.readAsText(file);
  }
  function resetPrices(){if(!confirm('Restore material and labor prices to the current app defaults?'))return;db.materials=structuredClone(materialSeed);db.pricingVersion=pricingVersion;db.labor=structuredClone(laborSeed);if(!save())return;renderAll();toast('Pricing defaults restored.');}

  document.addEventListener('click',ev=>{
    const nav=ev.target.closest('[data-view]');if(nav){if(nav.dataset.officeTab)window.SotsBusinessSystems?.setTab(nav.dataset.officeTab);switchView(nav.dataset.view);return;}
    if(window.SotsBusinessSystems?.handleTabClick(ev))return;
    const assistantPrompt=ev.target.closest('[data-assistant-prompt]');if(assistantPrompt){askCompanyAssistant(assistantPrompt.dataset.assistantPrompt);return;}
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
  document.addEventListener('change',ev=>{window.SotsBusinessSystems?.handleChange(ev,businessContext());});
  $('#dialogForm').addEventListener('submit',saveDialog);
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
  $('#photosDialog').addEventListener('close',()=>{activePhotoProjectId='';activeWarrantyPhotoId='';});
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
  $('#clearDemo').addEventListener('click',()=>{if(!db.demo)return;if(!confirm('Clear the sample records and start with a blank workspace?'))return;db={...initialData(),demo:false,contacts:[],projects:[],events:[],mailLog:[]};if(!save())return;renderAll();toast('Blank workspace ready.');});
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('service-worker.js').catch(()=>{});

  const DRIVE_STATE_KEY='sots-flooring-drive-sync-v1';
  let savedDriveState={};try{savedDriveState=JSON.parse(localStorage.getItem(DRIVE_STATE_KEY)||'{}')||{};}catch{}
  let driveEngine=null,driveToken='',driveTokenExpires=0,driveTokenClient=null,driveTokenPending=null,driveScriptPromise=null,driveObservedSnapshot=localStorage.getItem(STORE_KEY)||'',drivePollTimer=0,driveSyncPromise=null,driveSyncRequested=false,driveExpiryTimer=0,driveSilentAuthAttemptAt=0;
  function persistDriveState(){try{localStorage.setItem(DRIVE_STATE_KEY,JSON.stringify(savedDriveState));}catch{}}
  function paintDriveStatus(kind,message){
    if(kind==='synced')message=`${message} Auto-sync is on.`;
    const box=$('.drive-storage-note');box.dataset.state=kind;$('#driveStatusTitle').textContent=kind==='synced'?'Google Drive connected':kind==='syncing'?'Syncing to Drive…':kind==='connecting'?'Connecting to Google…':kind==='loading'?'Loading Google sign-in…':kind==='offline'?'Offline · local only':kind==='conflict'?'Sync needs your choice':kind==='choice'?'Choose a workspace':kind==='error'?'Drive sync paused':kind==='reauth'?'Reconnect Google Drive':kind==='waiting'?'Drive changes waiting':kind==='disconnected'?'Local workspace':'Workspace status';
    $('#driveStatus').textContent=message;const connected=!!savedDriveState.accountId;$('#driveConnect').hidden=false;$('#driveConnect').textContent=connected?'Reconnect Google Drive':'Connect Google Drive';$('#driveSyncNow').hidden=!connected;$('#driveDisconnect').hidden=!connected;$('#driveResolve').hidden=!['conflict','choice'].includes(kind);
    savedDriveState.lastStatus={kind,message,at:new Date().toISOString()};persistDriveState();
  }
  function dirtyWorkspaceUi(){
    if($('#appDialog')?.open||$('#photosDialog')?.open||$('#jobMessageDialog')?.open||estimateFormDraft)return true;
    if(lastEstimate){const dirty=savedEstimateSnapshot===null||JSON.stringify(lastEstimate)!==savedEstimateSnapshot||(homeDepotDraft.estimateId===lastEstimate.id&&homeDepotDraft.text.trim());if(dirty)return true;}
    return false;
  }
  function applyDriveWorkspace(incoming,expectedLocal){
    if(dirtyWorkspaceUi()||(localStorage.getItem(STORE_KEY)||'')!==lastPersistedSnapshot||(expectedLocal&&JSON.stringify(db)!==JSON.stringify(expectedLocal)))return false;
    if(!SotsDriveSync.validWorkspace(incoming))return false;
    const restored=ensureBusinessArrays(structuredClone(incoming)),migrationApplied=Boolean(window.SotsBusinessMigrations?.applyMikeGrandBlancLead(restored)),remoteSnapshot=migrationApplied?JSON.stringify(incoming):'',raw=JSON.stringify(restored);try{localStorage.setItem(STORE_KEY,raw);}catch{toast('Drive data could not fit in this browser storage. The Drive copy remains safe; export a backup or free browser storage first.');return false;}
    db=restored;if(!Array.isArray(db.inventory))db.inventory=[];lastPersistedSnapshot=raw;driveObservedSnapshot=migrationApplied?remoteSnapshot:raw;renderAll();if(lastEstimate)renderEstimateResult();if(migrationApplied)scheduleDrivePoll(1500);return true;
  }
  function ensureGoogleScript(){
    if(window.google?.accounts?.oauth2)return Promise.resolve();if(driveScriptPromise)return driveScriptPromise;
    const attempt=new Promise((resolve,reject)=>{const existing=document.querySelector('script[data-google-identity]');const script=existing||document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true;script.dataset.googleIdentity='1';if(!existing)document.head.appendChild(script);let checks=0;const poll=()=>{if(window.google?.accounts?.oauth2){resolve();return;}if(checks++>80){reject(new Error('Google sign-in did not load. Check your connection or browser content blockers.'));return;}setTimeout(poll,100);};script.addEventListener('error',()=>reject(new Error('Google sign-in could not load.')),{once:true});poll();});
    driveScriptPromise=attempt.catch(error=>{if(!window.google?.accounts?.oauth2)document.querySelector('script[data-google-identity]')?.remove();driveScriptPromise=null;throw error;});return driveScriptPromise;
  }
  function requestGoogleToken(prompt){
    if(!window.google?.accounts?.oauth2)throw new Error('Google sign-in is still loading. Tap Connect Google Drive again when it is ready.');const clientId=window.SOTS_DRIVE_CONFIG?.clientId||'';if(!clientId||clientId.includes('YOUR_GOOGLE_OAUTH'))throw new Error('Google OAuth is not configured yet. Add the public Web client ID in drive-config.js.');
    return new Promise((resolve,reject)=>{driveTokenPending={resolve,reject};try{driveTokenClient=window.google.accounts.oauth2.initTokenClient({client_id:clientId,scope:`${SotsDriveSync.DRIVE_SCOPE} openid email`,callback:response=>{const pending=driveTokenPending;driveTokenPending=null;if(!pending)return;if(response.error){pending.reject(new Error(response.error_description||response.error));return;}const granted=String(response.scope||'').split(/\s+/);if(!granted.includes(SotsDriveSync.DRIVE_SCOPE)){pending.reject(new Error('Google did not grant the required drive.file permission.'));return;}driveToken=response.access_token;driveTokenExpires=Date.now()+(Number(response.expires_in)||3600)*1000;clearTimeout(driveExpiryTimer);driveExpiryTimer=setTimeout(()=>{if(Date.now()<driveTokenExpires)return;driveToken='';driveTokenExpires=0;if(savedDriveState.accountId&&!['conflict','choice'].includes(savedDriveState.lastStatus?.kind))paintDriveStatus('reauth',`Reconnect Google Drive to sync ${savedDriveState.email||'your account'}. Local changes remain saved.`);},Math.max(0,driveTokenExpires-Date.now()));pending.resolve(driveToken);},error_callback:error=>{const pending=driveTokenPending;driveTokenPending=null;pending?.reject(new Error(error.message||error.type||'Google sign-in was closed.'));}});driveTokenClient.requestAccessToken({prompt});}catch(error){if(driveTokenPending?.resolve===resolve)driveTokenPending=null;reject(error);}});
  }
  async function identifyGoogleAccount(){
    const response=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:`Bearer ${driveToken}`}});if(!response.ok)throw new Error('Google could not verify the signed-in account.');const identity=await response.json();if(!identity.sub||!identity.email||identity.email_verified!==true)throw new Error('Google did not provide a verified account identity.');return {accountId:identity.sub,email:identity.email};
  }
  function createDriveEngine(identity){
    const state={accountId:identity.accountId,email:identity.email,baseId:savedDriveState.baseId||'',baseHash:savedDriveState.baseHash||''};
    const drive=new SotsDriveSync.GoogleDriveApi({token:async()=>{if(driveToken&&driveTokenExpires>Date.now()+30000)return driveToken;const error=new Error('OAuth access token expired. Reconnect Google Drive to continue.');error.name='REAUTH_REQUIRED';throw error;}});
    driveEngine=new SotsDriveSync.SyncEngine({drive,state,canApplyRemote:expectedLocal=>!dirtyWorkspaceUi()&&(localStorage.getItem(STORE_KEY)||'')===lastPersistedSnapshot&&JSON.stringify(db)===JSON.stringify(expectedLocal),applyRemote:applyDriveWorkspace,onStatus:status=>{savedDriveState={...savedDriveState,accountId:state.accountId,email:state.email,baseId:state.baseId,baseHash:state.baseHash};if(status.kind==='synced'&&state.baseId){savedDriveState.baseId=state.baseId;savedDriveState.baseHash=state.baseHash;}paintDriveStatus(status.kind,`${status.message}${savedDriveState.email?` · ${savedDriveState.email}`:''}`);}});
    return driveEngine;
  }
  async function uploadBusinessDocument(file,record){
    if(!savedDriveState.accountId)throw new Error('Connect Google Drive before attaching business paperwork.');
    if(!navigator.onLine)throw new Error('Connect to the internet before attaching a document file.');
    if(driveSyncPromise)throw new Error('Wait for the current Drive sync to finish, then attach the document again.');
    if(!driveToken||driveTokenExpires<Date.now()+30000)await requestGoogleToken('');
    const identity=await identifyGoogleAccount();
    if(identity.accountId!==savedDriveState.accountId){driveToken='';driveTokenExpires=0;throw new Error(`Google account mismatch. Reconnect the account already linked to ${savedDriveState.email||'this workspace'}.`);}
    const engine=createDriveEngine(identity);
    return engine.drive.uploadBusinessDocument(file,record);
  }
  async function runDriveSyncOnce({interactive=false}={}){
    if(!navigator.onLine){paintDriveStatus('offline','No internet connection. Your workspace remains saved in this browser.');return;}
    if(!savedDriveState.accountId){paintDriveStatus('disconnected','Saved in this browser · Google Drive not connected');return;}
    if(interactive){try{await requestGoogleToken('');driveSilentAuthAttemptAt=0;}catch(error){paintDriveStatus('reauth',`${error.message} Your local changes remain saved.`);return;}}
    else if(!driveToken||driveTokenExpires<Date.now()+30000){if(Date.now()-driveSilentAuthAttemptAt<45000){paintDriveStatus('reauth',`Reconnect Google Drive to sync ${savedDriveState.email||'your account'}. Local changes remain saved.`);return;}driveSilentAuthAttemptAt=Date.now();try{await requestGoogleToken('none');driveSilentAuthAttemptAt=0;}catch(error){paintDriveStatus('reauth',`Reconnect Google Drive to sync ${savedDriveState.email||'your account'}. Local changes remain saved.`);return;}}
    if(!driveToken||driveTokenExpires<Date.now()+30000){paintDriveStatus('reauth',`Reconnect Google Drive to sync ${savedDriveState.email||'your account'}. Local changes remain saved.`);return;}
    try{
      const identity=await identifyGoogleAccount();if(identity.accountId!==savedDriveState.accountId){driveToken='';driveTokenExpires=0;paintDriveStatus('error',`Signed-in Google account does not match the connected account (${savedDriveState.email}). No Drive data was read or changed. Disconnect first to switch accounts.`);return;}
      const engine=createDriveEngine(identity);paintDriveStatus('syncing',`Checking Drive for ${identity.email}…`);const result=await engine.sync(structuredClone(db));savedDriveState={...savedDriveState,accountId:identity.accountId,email:identity.email,baseId:engine.state.baseId,baseHash:engine.state.baseHash};persistDriveState();if(['uploaded','same','restored'].includes(result.kind)){await engine.drive.organizeSnapshots();await engine.drive.syncProjectAttachments(db);}if(result.kind==='choice'&&!$('#driveChoiceDialog').open)$('#driveChoiceDialog').showModal();return result;
    }catch(error){if(error.name==='ATTACHMENTS_INCOMPLETE')paintDriveStatus('error',`Workspace snapshot synced. ${error.message}`);else paintDriveStatus('error',`Drive sync did not complete: ${error.message}. Local data remains saved.`);}
  }
  async function runDriveSync(options={}){
    if(driveSyncPromise){driveSyncRequested=true;return driveSyncPromise;}
    const current=(async()=>{let nextOptions=options,result;do{driveSyncRequested=false;result=await runDriveSyncOnce(nextOptions);nextOptions={};}while(driveSyncRequested&&navigator.onLine&&savedDriveState.accountId&&driveToken&&driveTokenExpires>Date.now()+30000&&!['choice','conflict'].includes(result?.kind));return result;})();
    driveSyncPromise=current;try{return await current;}finally{if(driveSyncPromise===current)driveSyncPromise=null;}
  }
  async function connectGoogleDrive(){
    if(!navigator.onLine){paintDriveStatus('offline','Connect when online. Your current workspace remains saved in this browser.');return;}
    if(!window.google?.accounts?.oauth2){paintDriveStatus('loading','Loading Google sign-in… Your current workspace remains saved in this browser.');ensureGoogleScript().then(()=>paintDriveStatus(savedDriveState.accountId?'reauth':'disconnected','Google sign-in is ready. Tap Connect Google Drive again to continue.')).catch(error=>paintDriveStatus('error',`Google sign-in could not load: ${error.message} Tap Connect Google Drive to retry. Your local data remains saved.`));return;}
    paintDriveStatus('connecting','Opening secure Google sign-in… Your current workspace remains saved in this browser.');$('#driveConnect').textContent='Opening Google sign-in…';$('#driveConnect').disabled=true;
    try{
      if(!window.SOTS_DRIVE_CONFIG?.clientId||window.SOTS_DRIVE_CONFIG.clientId.includes('YOUR_GOOGLE_OAUTH')){paintDriveStatus('disconnected','Google OAuth setup is pending. Add the public Web client ID in drive-config.js; local data is unchanged.');return;}
      await requestGoogleToken(savedDriveState.accountId?'':'select_account');const identity=await identifyGoogleAccount();
      if(savedDriveState.accountId&&identity.accountId!==savedDriveState.accountId){driveToken='';driveTokenExpires=0;paintDriveStatus('error',`Google account mismatch. This app is bound to ${savedDriveState.email}; no Drive data was accessed. Disconnect first if you intentionally want to switch accounts.`);return;}
      savedDriveState={...savedDriveState,accountId:identity.accountId,email:identity.email};persistDriveState();createDriveEngine(identity);await runDriveSync();
    }catch(error){paintDriveStatus('error',`Google Drive connection did not complete: ${error.message}. Your local data remains saved.`);}finally{$('#driveConnect').disabled=false;}
  }
  function scheduleDrivePoll(delay=1100){clearTimeout(drivePollTimer);drivePollTimer=setTimeout(()=>{const latest=localStorage.getItem(STORE_KEY)||'';if(latest&&latest!==driveObservedSnapshot){driveObservedSnapshot=latest;if(savedDriveState.accountId)runDriveSync();}},delay);}
  $('#driveConnect').addEventListener('click',connectGoogleDrive);
  $('#driveSyncNow').addEventListener('click',()=>{if(driveSyncPromise){toast('Drive is already syncing. Try again when it finishes.');return;}runDriveSync({interactive:true});});
  $('#driveResolve').addEventListener('click',()=>{if(!driveEngine?.conflict){paintDriveStatus('error','Conflict details are not loaded. Reconnect and check Drive again.');return;}if(driveEngine.conflict.reason==='initial-choice')$('#driveChoiceDialog').showModal();else $('#driveConflictDialog').showModal();});
  document.querySelectorAll('[data-close-drive-dialog]').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
  document.querySelectorAll('[data-drive-choice]').forEach(button=>button.addEventListener('click',async()=>{const choice=button.dataset.driveChoice;$('#driveChoiceDialog').close();$('#driveConflictDialog').close();if(!driveEngine){paintDriveStatus('error','Reconnect Google Drive before resolving. Your local workspace is unchanged.');return;}try{if(!driveToken||driveTokenExpires<Date.now()+30000)await requestGoogleToken('');const identity=await identifyGoogleAccount();if(identity.accountId!==savedDriveState.accountId)throw new Error('Google account mismatch.');paintDriveStatus('syncing','Saving the chosen version as a new Drive snapshot…');const result=await driveEngine.resolve(db,choice);savedDriveState={...savedDriveState,baseId:driveEngine.state.baseId,baseHash:driveEngine.state.baseHash};persistDriveState();if(result.kind==='resolved'){await driveEngine.drive.organizeSnapshots();await driveEngine.drive.syncProjectAttachments(db);}if(result.kind==='error')toast(result.error.message);}catch(error){paintDriveStatus('error',`Conflict resolution did not complete: ${error.message}. No Drive snapshots were deleted.`);}}));
  $('#driveDisconnect').addEventListener('click',()=>{if(driveSyncPromise){toast('Wait for the current Drive sync to finish before disconnecting.');return;}if(!confirm('Disconnect this browser from Google Drive? Local records and existing Drive snapshots will not be deleted.'))return;clearTimeout(driveExpiryTimer);driveToken='';driveTokenExpires=0;driveEngine=null;savedDriveState={lastStatus:{kind:'disconnected',message:'Saved in this browser · Google Drive not connected'}};persistDriveState();paintDriveStatus('disconnected',savedDriveState.lastStatus.message);});
  window.addEventListener('online',()=>{if(savedDriveState.accountId)runDriveSync();});
  window.addEventListener('offline',()=>{if(savedDriveState.accountId)paintDriveStatus('offline','Offline. Local changes remain saved and will be checked after reconnecting.');});
  const startupDriveStatus=SotsDriveSync.restoredUiStatus(savedDriveState);paintDriveStatus(startupDriveStatus.kind,startupDriveStatus.message);
  ensureGoogleScript().then(()=>{if(savedDriveState.accountId)runDriveSync();}).catch(()=>{});
  setInterval(scheduleDrivePoll,1200);
  setInterval(()=>{if(savedDriveState.accountId&&document.visibilityState==='visible'&&!['choice','conflict'].includes(savedDriveState.lastStatus?.kind))runDriveSync();},60000);

  window.addEventListener('storage',event=>{
    if(event.key===DRIVE_STATE_KEY&&event.newValue){try{const shared=JSON.parse(event.newValue);if(shared?.accountId){savedDriveState={...savedDriveState,...shared};if(driveEngine?.state.accountId===shared.accountId){driveEngine.state.baseId=shared.baseId||'';driveEngine.state.baseHash=shared.baseHash||'';}}}catch{}return;}
    if(event.key!==STORE_KEY||!event.newValue)return;let incoming;
    let latestRaw;try{latestRaw=localStorage.getItem(STORE_KEY)||event.newValue;incoming=JSON.parse(latestRaw);}catch{return;}
    if(!Array.isArray(incoming.projects)||!Array.isArray(incoming.contacts))return;
    const legacyInventory=Array.isArray(db.inventory)?db.inventory:[];db=ensureBusinessArrays(incoming);if(!Array.isArray(db.inventory))db.inventory=legacyInventory;lastPersistedSnapshot=latestRaw;
    if($('#appDialog').open&&currentDialog?.id){const {kind,id,snapshot,opts}=currentDialog;const record=kind==='project'?project(id):kind==='contact'?contact(id):kind==='event'?db.events.find(e=>e.id===id):kind==='room'?project(opts.projectId)?.rooms?.find(r=>r.id===id):null;if(!record||JSON.stringify(fields[kind].map(f=>record[f.name]??''))!==snapshot)currentDialog.conflict=true;}
    if(lastEstimate?.projectId){const linked=project(lastEstimate.projectId);if(linked)lastEstimate.town=linked.town||lastEstimate.town;else lastEstimate.projectId='';}
    renderAll();if(lastEstimate)renderEstimateResult();toast(currentDialog?.conflict&&$('#appDialog').open?'This record changed in another tab. Copy your edits, then reopen it.':'Synced changes from another open app tab.');scheduleDrivePoll(1500);
  });

  renderAll();
})();
