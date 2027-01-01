const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const styles = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, '..', 'ui-overhaul.css'), 'utf8');
const business = fs.readFileSync(path.join(__dirname, '..', 'business-systems.js'), 'utf8');
const assistant = require(path.join(__dirname, '..', 'company-assistant.js'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
const serviceWorker = fs.readFileSync(path.join(__dirname, '..', 'service-worker.js'), 'utf8');

test('projects allow an unset client and payer without deriving a client from a partner', () => {
  const saveDialog = app.slice(app.indexOf('function saveDialog'), app.indexOf('function deleteThing'));
  assert.match(app, /name:'clientName',label:'Client \/ property name \(optional\)'/);
  assert.match(app, /name:'materialPayer'.*empty:'Not set'/);
  assert.match(app, /record=\{status:'Measure scheduled',materialPayer:'',plannedDate:''/);
  assert.doesNotMatch(saveDialog, /if\(obj\.partnerId\)[^\n]*obj\.clientName/);
  assert.doesNotMatch(saveDialog, /p\.partnerId===id[^\n]*p\.clientName=/);
  assert.match(app, /projectClientName\(p\)\|\|'Client not set'/);
  assert.match(app, /materialPayer\|\|'Not set'/);
});

test('unknown project area and new schedule time/location remain blank', () => {
  assert.doesNotMatch(app, /p\.area\|\|500/);
  assert.match(app, /Number\(p\.area\)>0\?p\.area:''/);
  assert.doesNotMatch(html, /id="estArea"[^>]*value="500"/);
  assert.match(html, /id="estArea"[^>]*placeholder="Enter measured area"/);
  assert.match(app, /record=\{kind:'measure',date:todayISO\(\),time:'',projectId:opts\.projectId\|\|'',location:''\}/);
});

test('estimate builds require a known payer and legacy unknown-payer estimates are not presented as complete', () => {
  assert.match(app, /if\(!\['Client','Partner'\]\.includes\(payer\)\)\{toast\('Choose Client or Partner as the material payer before building an estimate\.'/);
  assert.match(app, /if\(!\['Client','Partner'\]\.includes\(lastEstimate\.payer\)\)\{toast\('This estimate has no known material payer/);
  assert.match(app, /Payer unknown · rebuild required/);
  assert.match(app, /Material payer is not recorded\./);
  assert.match(app, /payerLabel=payerUnknown\?'Unknown':e\.payer/);
  assert.match(html, /<option value="Client" selected>Client<\/option><option value="Partner">Partner<\/option><option value="">Not set<\/option>/);
});

test('assistant routes new estimates to the in-place builder and keeps payer choice required', () => {
  assert.deepEqual(assistant.parseActionIntent('Create an estimate for the Oak job'), { operation: 'create', entity: 'estimate', roleHint: '' });
  const createFlow = app.slice(app.indexOf('function assistantCreateRecord'), app.indexOf('function assistantDeleteTarget'));
  assert.match(createFlow, /openDialog\('estimateBuild','',\{record:defaults\}\)/);
  assert.match(createFlow, /Confirm the measured area and choose who pays for materials/);
  assert.match(app, /name:'payer'.*required:true/);
  const builder = app.slice(app.indexOf('function assistantEstimateBuildDefaults'), app.indexOf('function assistantUpdatePhotoRecord'));
  assert.doesNotMatch(builder, /customerContactId:p\?\.clientId\|\|p\?\.partnerId/);
  assert.match(builder, /\$\('#quoteContact'\)\.value=obj\.customerContactId\|\|''/);
  assert.match(app, /\$\('#field-type'\)\.addEventListener\('change',\(\)=>assistantSyncEstimateBuildForm\(true\)\)/);
});

test('linked project context is shown in partners and linked schedule events without merging event records', () => {
  assert.match(app, /linkedProjects=partner\?db\.projects\.filter\(p=>p\.partnerId===c\.id\):\[\]/);
  assert.match(app, /linkedProjects\.map\(linkedProjectMarkup\)/);
  assert.match(app, /const linkedEventProjectMarkup = e =>/);
  assert.match(app, /linkedEventProjectMarkup\(e\)/);
  assert.match(app, /events\.forEach\(e=>\(groups\[e\.date\]/);
  assert.match(app, /events\.push\(\{\.\.\.obj,id:uid\(\),status:'Planned'\}\)/);
});

test('local-only app scripts and static assets are cache-busted', () => {
  assert.match(html, /app\.js\?v=company-os-20270102-assistant-v3/);
  assert.match(html, /styles\.css\?v=company-os-20270102-assistant-v3/);
  assert.match(html, /ui-overhaul\.css\?v=sots-contractor-20261231-v2/);
  assert.match(html, /business-migrations\.js\?v=sots-local-migrations-20261231-v2/);
  assert.match(html, /pricing-data\.js\?v=company-os-20261231-v2/);
  assert.match(html, /business-systems\.js\?v=company-os-20270102-v6/);
  assert.match(html, /company-assistant\.js\?v=company-os-20270102-assistant-v3/);
  assert.match(html, /job-message\.js\?v=office-job-message-20261230-v3/);
  assert.match(serviceWorker, /sots-flooring-company-os-v15/);
  assert.doesNotMatch(html, /drive-sync\.js|gmail-integration\.js|drive-config\.js/);
});

test('Company Assistant can route directly to Team & HR without being intercepted as an office tab click', () => {
  assert.match(html, /data-view="office" data-office-tab="team">Open Team & HR desk/);
  const navigation = app.indexOf("const nav=ev.target.closest('[data-view]')");
  const officeTabHandler = app.indexOf('handleTabClick(ev)', navigation);
  assert.ok(navigation >= 0 && officeTabHandler > navigation);
  assert.match(app, /nav\.dataset\.officeTab\)window\.SotsBusinessSystems\?\.setTab\(nav\.dataset\.officeTab\)/);
});

test('installable offline app manifest and service worker include the local runtime assets', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.short_name, 'SOTS Office');
  assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192', '512x512']);
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  for (const asset of ['index.html', 'styles.css', 'app.js', 'job-message.js', 'business-systems.js', 'company-assistant.js', 'logo.webp']) {
    assert.match(serviceWorker, new RegExp(`\\./${asset.replace('.', '\\\.')}`));
  }
  assert.match(serviceWorker, /new URL\(self\.registration\.scope\)/);
  assert.match(serviceWorker, /STATIC_PATHS\.map\(path => new URL/);
  assert.match(serviceWorker, /request\.mode === 'navigate'/);
  assert.match(serviceWorker, /caches\.match\(INDEX_URL\)/);
  assert.match(serviceWorker, /caches\.match\(request\)/);
  assert.doesNotMatch(serviceWorker, /ignoreSearch:\s*true/);
  assert.ok(html.indexOf("navigator.serviceWorker.register('service-worker.js'") < html.indexOf('<script src="app.js?'));
  assert.match(html, /addEventListener\('controllerchange'/);
  assert.match(html, /if \(!edited\) \{ location\.reload\(\); return; \}/);
  assert.match(html, /save your work, then tap to reload/);
  for (const icon of ['icons/icon-192.png', 'icons/icon-512.png']) assert.ok(fs.existsSync(path.join(__dirname, '..', icon)));
});

test('five business-system panels are integrated in the SPA and old schedule/mail links route to the workflow tab', () => {
  for (const tab of ['bookkeeping', 'payments', 'paperwork', 'growth', 'workflow']) {
    assert.match(html, new RegExp(`data-office-tab="${tab}"`));
    assert.match(html, new RegExp(`data-office-panel="${tab}"`));
  }
  assert.match(app, /if\(name==='schedule'\|\|name==='mail'\)\{name='office';window\.SotsBusinessSystems\?\.setTab\('workflow'\);\}/);
  const importBlock = app.slice(app.indexOf('function importBackup'), app.indexOf('function resetPrices'));
  assert.match(importBlock, /ensureBusinessArrays\(next\)/, 'Imported backups receive empty arrays for legacy records');
  assert.match(importBlock, /removeSampleData\(db\)/, 'Imported backups have seeded samples removed');
  assert.match(importBlock, /applyMikeGrandBlancLead\(db\)/, 'Imported backups restore the Mike referral link');
  assert.match(app, /db=ensureBusinessArrays\(incoming\)/, 'cross-tab updates receive empty arrays for legacy records');
});

test('review and referral follow-ups prepare drafts only and never send outbound messages automatically', () => {
  assert.match(business, /ctx\.switchView\('mail'\)/);
  assert.match(business, /Draft prepared for your review\. Nothing was sent\./);
  assert.doesNotMatch(business, /fetch\s*\(/);
  assert.match(html, /These reminders never send anything automatically/);
});

test('mobile project labels shrink within their grid column', () => {
  assert.match(styles, /\.project-main>span:last-child\{min-width:0;flex:1\}/);
  assert.match(styles, /\.office-panel-heading h2\{font-size:18px\}/);
  assert.doesNotMatch(styles, /\.business-panel-heading h2/);
});

test('delete controls cover every requested record type and preserve cross-page references safely', () => {
  for (const action of ['data-delete-project', 'data-delete-contact', 'data-delete-event', 'data-delete-estimate', 'data-delete-room', 'data-delete-layouts']) assert.match(app, new RegExp(action));
  assert.match(app, /Linked schedule events will stay on the calendar but be unlinked from this project/);
  assert.match(app, /if\(e\.projectId===id\)e\.projectId=''/);
  assert.match(app, /if\(p\.clientId===id\)\{p\.clientId=''/);
  assert.match(app, /if\(p\.partnerId===id\)\{p\.partnerId=''/);
  assert.match(app, /saved\.roomId=keys\.get\(saved\.roomId\)/);
  assert.match(app, /keys\.set\(key,layoutRoomKey\(room,remaining\.length\)\)/);
  assert.match(app, /data-delete-room="\$\{esc\(layoutRoomKey\(r,i\)\)\}"/);
  assert.match(app, /targetProject\.estimates=targetProject\.estimates\.filter\(e=>e!==estimate\)/);
  assert.match(app, /Delete all layouts/);
  assert.match(app, /Delete project/);
  assert.match(app, /Delete saved estimate/);
});

test('workspace saves stay in local browser storage with cross-tab conflict detection', () => {
  assert.match(app, /localStorage\.setItem\(STORE_KEY,snapshot\)/);
  assert.match(app, /Another tab saved first/);
  assert.match(app, /window\.addEventListener\('storage'/);
  assert.doesNotMatch(app, /scheduleDrivePoll|runDriveSync|requestGoogleToken|SotsDriveSync/);
});


test('next actions, actual job costs, estimate approval, and closeout tools are integrated into existing sections', () => {
  assert.match(html, /id="actionQueue"/);
  assert.match(app, /nextActionDate/);
  assert.match(app, /actualMaterialCost/);
  assert.match(app, /actualLaborCost/);
  assert.match(app, /updateSavedEstimateStatus/);
  assert.match(html, /id="quoteProjectTitle"/);
  assert.match(app, /estimatePrintCopy/);
  assert.match(app, /printCloseoutPacket/);
  assert.match(app, /installChecklist/);
  assert.match(app, /projectPhotoStages/);
});

test('partner referral scorecard tracks qualified weekly leads and collected labor share', () => {
  assert.match(app, /qualifiedThisWeek/);
  assert.match(app, /laborCollected/);
  assert.match(app, /laborSharePercent/);
  assert.match(app, /Share due/);
  assert.match(html, /one qualified lead each week/);
});

test('business paperwork stores local record details without upload controls or cloud sync', () => {
  assert.match(html, /Document details stay in this phone’s browser profile/);
  assert.match(html, /Keep original files in your phone’s files/);
  assert.doesNotMatch(html, /paperworkFile|drive-sync\.js|drive-config\.js/);
  assert.match(business, /No file stored in the phone-local workspace/);
  assert.match(business, /Local record only/);
  assert.doesNotMatch(business, /driveFileId|Google Drive|fetch\s*\(/i);
});


test('change orders require explicit customer approval before revised project totals apply', () => {
  assert.match(app, /Add pending change order/);
  assert.match(app, /Record customer approval/);
  assert.match(app, /customer approved this change order/);
  assert.match(app, /p\.contractAmount=Number\(order\.revisedPrice\);p\.plannedDate=order\.revisedTiming/);
  assert.match(app, /Extra work is not approved or included in the project totals yet/);
});

test('warranty callback records and issue photos are attached to existing project records', () => {
  assert.match(app, /WARRANTY & CALLBACKS/);
  assert.match(app, /productDetails,installDate,careInfo,issue,notes,followupStatus/);
  assert.match(app, /data-warranty-photo/);
  assert.match(app, /if\(warrantyId\)item\.warrantyId=warrantyId/);
  assert.match(app, /key:'callback',label:'Warranty \/ callback'/);
  assert.doesNotMatch(app, /driveFileId|syncProjectAttachments|organizeSnapshots/);
});

test('project media supports before/during/after and issue-report albums, multi-file photo/video intake, and phone-local persistence', () => {
  assert.match(html, /Select multiple photos and videos for each stage/);
  assert.match(app, /const albumKeys=\['before','during','issue-report','after'\]/);
  assert.match(app, /data-add-photo-stage/);
  assert.match(app, /accept="image\/\*,video\/\*" multiple hidden/);
  assert.match(app, /IndexedDB|indexedDB\.open\(PROJECT_MEDIA_DB/);
  assert.match(app, /mediaStored:true/);
  assert.match(app, /<video class="\$\{className\}" \$\{source\} playsinline/);
  assert.match(app, /data-enlarge-media/);
  assert.match(app, /item\.controls=true/);
  assert.match(html, /id="mediaViewer"/);
  assert.match(app, /async function addProjectPhotos\(stage,files\)/);
  assert.match(app, /for\(const file of list\)/);
  assert.match(app, /latest\.photos\[stage\]\.push\(item\)/);
  assert.match(app, /data-media-id/);
});

test('during and issue-report stages use the existing timeline, attachment, and local media flow', () => {
  assert.match(app, /\{key:'during',label:'During work'\}/);
  assert.match(app, /\{key:'issue-report',label:'Issue \/ error report'\}/);
  assert.match(app, /const albumKeys=\['before','during','issue-report','after'\]/);
  assert.match(app, /stage:\$\('#photoStageSelect'\)\.value\|\|'measure',kind:'note'/);
  assert.match(app, /Reports are not sent automatically/);
  assert.match(html, /including during work and issue \/ error reports/);
});

test('assistant and project gallery edit photo/video records in place, including stage moves and replacement', () => {
  assert.deepEqual(assistant.parseActionIntent('Edit project photo Kitchen demo'), { operation: 'edit', entity: 'photo', roleHint: '' });
  assert.deepEqual(assistant.parseActionIntent('Delete project video walkthrough'), { operation: 'delete', entity: 'photo', roleHint: '' });
  assert.match(app, /if\(intent\.operation==='edit'&&entity==='photo'\)\{\s*openDialog\('photo',target\.id/);
  assert.match(app, /stage:target\.stage,record:target\.record/);
  assert.match(app, /if\(kind==='photo'\)record=\{\.\.\.\(opts\.record\|\|\{\}\),stage:opts\.stage\|\|'before'\}/);
  assert.match(app, /data-edit-photo="\$\{esc\(media\.id\)\}"/);
  assert.match(app, /openProjectPhotoEditor\(editPhoto\.dataset\.editPhoto,editPhoto\.dataset\.photoStage\)/);
  const record = { id: 'media-1', name: 'Original', type: 'video/mp4', mediaStored: true, size: 64 };
  const projectRecord = { id: 'job-1', photos: { before: [record], during: [], 'issue-report': [], after: [] }, workLog: [{ id: 'log-1', photoId: 'media-1', stage: 'before', text: 'Original media' }] };
  const stages = ['before', 'during', 'issue-report', 'after'].map(key => ({ key }));
  const sandbox = {
    project: id => id === projectRecord.id ? projectRecord : null,
    ensureProjectOps: () => {},
    projectPhotoStages: stages,
    structuredClone,
    save: () => true,
    uid: () => 'media-2'
  };
  const start = app.indexOf('function assistantUpdatePhotoRecord');
  const end = app.indexOf('async function saveDialog', start);
  vm.runInNewContext(`${app.slice(start, end)};globalThis.update=assistantUpdatePhotoRecord;`, sandbox);
  const originalSnapshot = JSON.stringify(record);
  assert.equal(sandbox.update('job-1', 'media-1', 'Renamed walkthrough', 'during', null, originalSnapshot).ok, true);
  assert.equal(projectRecord.photos.before.length, 0);
  assert.equal(projectRecord.photos.during[0].name, 'Renamed walkthrough');
  assert.equal(projectRecord.workLog[0].stage, 'during');
  const movedSnapshot = JSON.stringify(projectRecord.photos.during[0]);
  const replaced = sandbox.update('job-1', 'media-1', 'Replacement video', 'issue-report', { id: 'media-2', type: 'video/webm', size: 128 }, movedSnapshot);
  assert.equal(replaced.ok, true);
  assert.equal(replaced.oldMediaId, 'media-1');
  assert.equal(projectRecord.photos.during.length, 0);
  assert.equal(projectRecord.photos['issue-report'][0].id, 'media-2');
  assert.equal(projectRecord.workLog[0].photoId, 'media-2');
  assert.equal(projectRecord.workLog[0].stage, 'issue-report');
  assert.equal(sandbox.update('job-1', 'media-2', 'Stale attempt', 'after', null, movedSnapshot).ok, false);
});

test('photo/video backups include stored media and restore it into IndexedDB', () => {
  const backup = app.slice(app.indexOf('async function exportBackup'), app.indexOf('function resetPrices'));
  assert.match(backup, /backup\.projectMediaFiles=mediaFiles/);
  assert.match(backup, /dataUrl:await blobToDataUrl/);
  assert.match(backup, /for\(const entry of next\.projectMediaFiles\|\|\[\]\)/);
  assert.match(backup, /await putProjectMedia\(newId,blob\)/);
  assert.match(backup, /Backup is missing/);
  assert.match(backup, /if\(!committed\)for\(const id of staged\)/);
  assert.match(backup, /item\.mediaStored=true/);
  assert.match(backup, /Backup imported with its photos and videos/);
});

test('Overview collections snapshot shows deposits, payments, due dates, balances, and margins', () => {
  assert.match(html, /id="collectionsSnapshot"/);
  assert.match(app, /renderCollectionsSnapshot/);
  assert.match(app, /depositAmount/);
  assert.match(app, /balanceDueDate/);
  assert.match(app, /Actual margin/);
});

test('walkthrough completion creates only manual review and referral reminders', () => {
  assert.match(app, /stepKey==='walkthrough'.*p\.followups\.push/);
  assert.match(app, /Send it manually/);
  assert.match(app, /No messages are sent automatically/);
  assert.match(app, /data-reminder-done/);
});


test('financial and approval guards preserve unknowns and prevent stale customer approval', () => {
  assert.match(app, /balance=contract!==null&&received!==null/);
  assert.match(app, /unknownBalances/);
  assert.match(app, /obj\.depositAmount>obj\.amountPaid/);
  assert.match(app, /p\.changeOrders\.some\(x=>x\.status==='Pending'\)/);
  assert.match(app, /Project price or date changed since this order was prepared/);
  assert.match(app, /order\.approvalEvidence=approvalEvidence/);
  assert.match(app, /createWalkthroughReminders/);
  assert.match(styles, /body\.print-closeout \.project-workflow-section\{display:none!important\}/);
});

test('edit and photo dialogs use accessible tabs, preserve inactive values, validate hidden required fields, and fill mobile screens', () => {
  assert.match(html, /id="dialogTabs" class="dialog-tabs" role="tablist"/);
  assert.match(html, /id="dialogForm" method="dialog" novalidate/);
  assert.match(app, /function buildEditDialogTabs\(kind,record\)/);
  assert.match(app, /label==='Next action'\?'Follow-up'/);
  assert.match(app, /new FormData\(dialogForm\)/, 'All non-disabled controls remain in the single form and its FormData');
  assert.match(app, /querySelector\('input:invalid,select:invalid,textarea:invalid'\)/);
  assert.match(app, /invalid\.reportValidity\(\)/);
  assert.match(app, /tabLabels=\{albums:'Photos & issues',progress:'Progress & timeline',closeout:'Closeout'\}/);
  assert.match(app, /function setPhotoDialogTab\(key\)/);
  assert.match(ui, /height:100dvh;min-height:100dvh;max-width:none;max-height:100dvh/);
  assert.match(ui, /\.photo-dialog-panel\{flex:1;min-height:0;overflow:auto/);
});

test('assistant bubble is global, PIN-gated, responsive, and uses the same quick and full assistant action flow', () => {
  assert.match(html, /id="assistantLauncher"[^>]*data-assistant-toggle/);
  assert.match(html, /id="assistantQuickPanel"[^>]*aria-label="Quick company assistant"/);
  assert.match(html, /id="assistantQuickForm"/);
  assert.match(styles, /body\.pin-locked #assistantLauncher,body\.pin-locked #assistantQuickPanel/);
  assert.match(styles, /\.assistant-quick-panel\[hidden\]/);
  assert.match(app, /function assistantPageContext\(\)/);
  assert.match(app, /function updateAssistantQuickContext\(\)/);
  assert.match(app, /assistantQuickForm/);
  assert.match(app, /data-assistant-choice/);
});

test('assistant edit and delete actions stay in place, clarify targets, and reuse guarded record handlers', () => {
  const actionFlow = app.slice(app.indexOf('function assistantPerformAction'), app.indexOf('function askCompanyAssistant'));
  assert.match(actionFlow, /assistantChoices/);
  assert.match(actionFlow, /openDialog\('project',target\.id\)/);
  assert.match(actionFlow, /openDialog\('estimate','assistant-edit'/);
  assert.match(actionFlow, /openDialog\('line','assistant-edit'/);
  assert.match(actionFlow, /openDialog\('crew','assistant-edit'/);
  assert.match(actionFlow, /deleteThing\('layout',target\.id\)/);
  assert.match(actionFlow, /createPhotoForProject/);
  assert.doesNotMatch(actionFlow, /switchView\('office'\)/, 'edit and delete dispatch should not navigate to a workspace');
  assert.match(app, /dataset\.assistantQuestion/);
  assert.match(app, /normalizeCashAppLink\(cashRaw\)/);
  assert.match(app, /normalizeSquareLink\(squareRaw\)/);
});

test('assistant creates, edits, saves, and deletes business records through in-place dialogs and guarded APIs', () => {
  const createFlow = app.slice(app.indexOf('function assistantOpenBusinessForm'), app.indexOf('function assistantDeleteTarget'));
  const deleteFlow = app.slice(app.indexOf('function assistantDeleteTarget'), app.indexOf('function assistantPerformAction'));
  const actionFlow = app.slice(app.indexOf('function assistantPerformAction'), app.indexOf('function askCompanyAssistant'));
  for (const kind of ['transaction', 'invoice', 'payment', 'paperwork', 'growthTask', 'teamTask']) {
    assert.match(createFlow, new RegExp(`${kind}:\\{`), `${kind} has an assistant create dialog default`);
    assert.match(actionFlow, new RegExp(`\\['transaction','invoice','payment','paperwork','growthTask','teamTask'\\]`));
  }
  assert.match(createFlow, /openDialog\(entity,'',\{projectId,record:defaults\[entity\]\}\)/);
  assert.doesNotMatch(createFlow, /switchView\('office'\)|setTab\(/, 'record creation must not navigate to Back office');
  assert.match(actionFlow, /openDialog\(entity,target\.id,\{record:target\.record,projectId:target\.parentId\}\)/);
  assert.match(app, /assistantSaveRecord\(kind,obj,businessContext\(\),id\|\|'',currentDialog\.recordSnapshot\|\|''\)/);
  assert.match(deleteFlow, /if\(!confirm\(`Delete \$\{label\}/);
  assert.match(deleteFlow, /Linked payment records will be kept but unlinked/);
  assert.match(deleteFlow, /project’s received and deposit totals will be recalculated/);
  assert.match(app, /assistantDeleteRecord\(entity,target\.id,businessContext\(\),JSON\.stringify\(target\.record\)\)/);
});

test('assistant delete handler confirms and passes each business entity and snapshot to its API', () => {
  const deleteFlow = app.slice(app.indexOf('function assistantDeleteTarget'), app.indexOf('function assistantPerformAction'));
  const calls = [], prompts = [];
  const sandbox = { confirm: message => { prompts.push(message); return true; }, businessContext: () => ({ marker: true }), window: { SotsBusinessSystems: { assistantDeleteRecord: (...args) => { calls.push(args); return { ok: true }; } } } };
  vm.runInNewContext(`${deleteFlow};globalThis.run=assistantDeleteTarget;`, sandbox);
  for (const entity of ['transaction', 'invoice', 'payment', 'paperwork', 'growthTask', 'teamTask']) {
    const target = { id: `id-${entity}`, label: 'sample', record: { id: `id-${entity}` } };
    assert.equal(sandbox.run({ entity }, target), true);
    assert.equal(calls.at(-1)[0], entity);
    assert.equal(calls.at(-1)[1], target.id);
    assert.equal(calls.at(-1)[3], JSON.stringify(target.record));
  }
  assert.equal(prompts.length, 6);
  sandbox.confirm = () => false;
  assert.equal(sandbox.run({ entity: 'invoice' }, { id: 'no', label: 'sample', record: {} }), false);
  assert.equal(calls.length, 6);
});

test('saved estimate assistant line changes recalculate stored totals for the material payer', () => {
  const start = app.indexOf('function refreshStoredEstimateTotals');
  const end = app.indexOf('function refreshEstimateTotals', start);
  const sandbox = {};
  vm.runInNewContext(`${app.slice(start, end)};globalThis.recalculate=refreshStoredEstimateTotals;`, sandbox);
  const estimate = { payer: 'Client', laborMin: 50, laborMax: 75, removeMin: 5, removeMax: 8, items: [{ qty: 2, price: 10 }, { qty: 3, price: 0 }] };
  sandbox.recalculate(estimate);
  assert.equal(estimate.clientMin, 75);
  assert.equal(estimate.clientMax, 103);
  assert.equal(estimate.partnerMaterials, 0);
  estimate.payer = 'Partner';
  sandbox.recalculate(estimate);
  assert.equal(estimate.clientMin, 55);
  assert.equal(estimate.clientMax, 83);
  assert.equal(estimate.partnerMaterials, 20);
});

test('assistant saved estimate edits limit metadata to safe fields, preserve active drafts, and return changed estimates to Pending', () => {
  const estimateStart = app.indexOf('    estimate:[');
  const estimateSchema = app.slice(estimateStart, app.indexOf('    paymentSettings:[', estimateStart));
  assert.match(estimateSchema, /name:'label'/);
  assert.match(estimateSchema, /name:'scope'/);
  for (const unsafe of ["name:'area'", "name:'payer'", "name:'type'", "name:'workSurface'"]) assert.doesNotMatch(estimateSchema, new RegExp(unsafe));
  const saveDialog = app.slice(app.indexOf('function saveDialog'), app.indexOf('function deleteThing'));
  assert.match(saveDialog, /assistantActiveEstimateIsDirtyFor\(opts\.projectId,saved\)/);
  assert.match(saveDialog, /refreshStoredEstimateTotals\(saved\)/);
  assert.match(saveDialog, /saved\.approvalStatus='Pending'/);
  const actionFlow = app.slice(app.indexOf('function assistantCreateRecord'), app.indexOf('function assistantPerformAction'));
  assert.match(actionFlow, /explicitSavedTarget/);
  assert.match(actionFlow, /active draft has unsaved changes/);
  assert.match(app, /The saved totals will be recalculated and its approval status will return to Pending/);
});

test('assistant resolves duplicate room and material names by the explicitly named project', () => {
  const data = { projects: [
    { id: 'maple', title: 'Maple Place', rooms: [{ id: 'maple-kitchen', name: 'Kitchen', surfaceType: 'floor' }], estimates: [{ id: 'maple-estimate', label: 'Main estimate', items: [{ id: 'maple-reducer', name: 'Reducer' }] }] },
    { id: 'oak', title: 'Oak Place', rooms: [{ id: 'oak-kitchen', name: 'Kitchen', surfaceType: 'floor' }], estimates: [{ id: 'oak-estimate', label: 'Main estimate', items: [{ id: 'oak-reducer', name: 'Reducer' }] }] }
  ] };
  const sandbox = {
    db: data,
    project: id => data.projects.find(item => item.id === id),
    surfaceTypeOf: room => room?.surfaceType || 'floor',
    surfaceLabel: surface => ({ floor: 'Floor', stairs: 'Stairs' }[surface] || 'Floor'),
    layoutRoomKey: (room, index) => room?.id || `legacy-room-${index}`
  };
  const start = app.indexOf('function assistantNormalize');
  const end = app.indexOf('function assistantParseAssignments');
  vm.runInNewContext(`${app.slice(start, end)};globalThis.resolve=assistantResolveTarget;`, sandbox);
  const room = sandbox.resolve('room', 'Edit room Kitchen for Oak Place').target;
  const item = sandbox.resolve('materialLine', 'Edit material item Reducer for Oak Place').target;
  assert.equal(room?.id, 'oak-kitchen');
  assert.equal(room?.parentId, 'oak');
  assert.equal(item?.id, 'oak-reducer');
  assert.equal(item?.parentId, 'oak');
});

test('assistant applies contact-role and room-surface controllers before their dependent prefills', () => {
  const start = app.indexOf('function assistantEscapeRegex');
  const end = app.indexOf('function assistantApplyDialogValues');
  class FakeEvent { constructor(type, options) { this.type = type; this.bubbles = options?.bubbles; } }
  const sandbox = { Event: FakeEvent, assistantNormalize: value => String(value ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() };
  vm.runInNewContext(`${app.slice(start, end)};globalThis.apply=assistantApplyValuesToForm;`, sandbox);
  const role = { name: 'role', tagName: 'SELECT', value: 'Lead', options: ['Client', 'Lead', 'Partner'].map(value => ({ value, textContent: value })), dispatchEvent(event) { if (event.type === 'change') laborShare.disabled = this.value !== 'Partner'; } };
  const laborShare = { name: 'laborSharePercent', tagName: 'INPUT', value: '', disabled: true, dispatchEvent() {} };
  const contactForm = { elements: [role, laborShare] };
  sandbox.apply(contactForm, [{ name: 'laborSharePercent', label: 'Agreed labor-share rate (%)' }, { name: 'role', label: 'Relationship' }], 'Create partner contact role=Partner laborSharePercent=12.5');
  assert.equal(role.value, 'Partner');
  assert.equal(laborShare.value, '12.5');
  assert.equal(laborShare.disabled, false);

  const surface = { name: 'surfaceType', tagName: 'SELECT', value: 'floor', options: ['floor', 'stairs', 'wall'].map(value => ({ value, textContent: value })), dispatchEvent(event) { if (event.type === 'change') stepCount.disabled = this.value !== 'stairs'; } };
  const stepCount = { name: 'stepCount', tagName: 'INPUT', value: '', disabled: true, dispatchEvent() {} };
  const roomForm = { elements: [surface, stepCount] };
  sandbox.apply(roomForm, [{ name: 'stepCount', label: 'Number of steps' }, { name: 'surfaceType', label: 'Work surface' }], 'Create room Kitchen surfaceType=stairs stepCount=12');
  assert.equal(surface.value, 'stairs');
  assert.equal(stepCount.value, '12');
  assert.equal(stepCount.disabled, false);
});
