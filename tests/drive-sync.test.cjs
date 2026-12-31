const test = require('node:test');
const assert = require('node:assert/strict');
const { APP_ID, GoogleDriveApi, SyncEngine, graphHeads, restoredUiStatus, validSnapshot } = require('../drive-sync.js');

let nextId = 1;
const makeEngine = (drive, options = {}) => new SyncEngine({
  drive,
  makeId: () => `snapshot-${nextId++}`,
  ...options
});
const workspace = (name, id) => ({
  demo: false,
  projects: [{ id, title: name, clientId: '', clientName: name, rooms: [], estimates: [] }],
  contacts: [{ id: `contact-${id}`, role: 'Client', name, email: `${id}@example.test` }],
  events: [], mailLog: [], materials: [{ id: `material-${id}`, product: 'Test material', price: 2.64 }], labor: { install: {}, removal: {} }, inventory: [], settings: {}
});

class MockDrive {
  constructor() { this.snapshots = new Map(); this.onCreate = null; this.onList = null; }
  async list() {
    if (this.onList) { const hook = this.onList; this.onList = null; await hook(); }
    return [...this.snapshots.values()].map(item => structuredClone(item));
  }
  async create(snapshot) {
    if (this.snapshots.has(snapshot.id)) throw new Error('duplicate snapshot id');
    this.snapshots.set(snapshot.id, structuredClone(snapshot));
    if (this.onCreate) { const hook = this.onCreate; this.onCreate = null; await hook(snapshot, this); }
    return snapshot;
  }
}

test('a matching Drive workspace connects without creating another snapshot', async () => {
  const drive = new MockDrive();
  const owner = workspace('Owner record', 'owner-project');
  const first = makeEngine(drive);
  assert.equal((await first.sync(owner)).kind, 'uploaded');
  let restored;
  const second = makeEngine(drive, { applyRemote: async data => { restored = data; return true; } });
  const result = await second.sync(structuredClone(owner));
  assert.equal(result.kind, 'same');
  assert.equal(restored, undefined);
  assert.equal(graphHeads(await drive.list()).length, 1);
  assert.equal(drive.snapshots.size, 1);
});

test('different pricing-only workspaces require a choice before first sync', async () => {
  const drive = new MockDrive();
  const remote = { demo: true, projects: [], contacts: [], events: [], mailLog: [], materials: [{ id: 'lvp', product: 'LVP', price: 2.64 }], labor: { install: { stairs: { name: 'Stairs', low: 12, high: 20 } }, removal: {} }, inventory: [], settings: { tax: 6 } };
  const local = structuredClone(remote);
  local.materials[0].price = 3.91;
  local.labor.install.stairs.low = 15;
  local.settings.tax = 7;
  await makeEngine(drive).sync(remote);
  const engine = makeEngine(drive);
  const result = await engine.sync(local);
  assert.equal(result.kind, 'choice');
  assert.equal(drive.snapshots.size, 1, 'no remote or local workspace is silently replaced');
});

test('a saved choice reloads as reconnect-needed and a fresh scan restores live conflict details', async () => {
  const drive = new MockDrive();
  const remote = workspace('Drive record', 'drive-project');
  await makeEngine(drive).sync(remote);
  const local = workspace('Local record', 'local-project');
  const restored = restoredUiStatus({ accountId: 'synthetic-account', email: 'drive@example.test', lastStatus: { kind: 'choice', message: 'Choose which workspace to use.' } });
  assert.equal(restored.kind, 'reauth');
  assert.match(restored.message, /Reconnect Google Drive/);
  assert.match(restored.message, /snapshots remain unchanged/);

  const reloadedEngine = makeEngine(drive);
  assert.equal(reloadedEngine.conflict, null, 'a reload does not invent live conflict details');
  assert.equal(drive.snapshots.size, 1, 'reloading the status does not write snapshots');
  assert.equal((await reloadedEngine.sync(local)).kind, 'choice', 'reconnecting and scanning reconstructs the workspace choice');
  assert.equal(reloadedEngine.conflict.reason, 'initial-choice');
  assert.equal(drive.snapshots.size, 1, 'the fresh scan still waits for an explicit choice');

  assert.equal((await reloadedEngine.resolve(local, 'local')).kind, 'resolved');
  const snapshots = await drive.list();
  assert.equal(snapshots.length, 3, 'the original Drive copy, local preservation branch, and resolution checkpoint remain');
  assert.ok(snapshots.some(item => item.data.projects[0].id === 'drive-project'));
  assert.ok(snapshots.some(item => item.data.projects[0].id === 'local-project'));
});

test('different local and Drive workspaces require an explicit choice and retain both', async () => {
  const drive = new MockDrive();
  const remote = workspace('Drive record', 'drive-project');
  const remoteEngine = makeEngine(drive);
  await remoteEngine.sync(remote);
  const local = workspace('Local record', 'local-project');
  const engine = makeEngine(drive);
  const result = await engine.sync(local);
  assert.equal(result.kind, 'choice');
  assert.equal(drive.snapshots.size, 1, 'no local snapshot is created before the user chooses');
  let applied;
  engine.applyRemote = async data => { applied = data; return true; };
  const resolved = await engine.resolve(local, 'remote');
  assert.equal(resolved.kind, 'resolved');
  assert.equal(applied.projects[0].id, 'drive-project');
  const all = await drive.list();
  assert.equal(all.length, 3, 'remote, local preservation branch, and resolution checkpoint remain');
  assert.ok(all.some(item => item.data.projects[0].id === 'local-project'));
  assert.equal(graphHeads(all).length, 1);
  const finalHead = graphHeads(all)[0];
  assert.equal(finalHead.parents.length, 2, 'resolution checkpoint joins the preserved remote and local versions');
  assert.ok(finalHead.parents.includes(all.find(item => item.data.projects[0].id === 'local-project').id));
  assert.ok(finalHead.parents.includes(all.find(item => item.data.projects[0].id === 'drive-project').id));
});

test('offline edits meeting a newer Drive descendant create two immutable branches and pause', async () => {
  const drive = new MockDrive();
  const baseData = workspace('Base record', 'base-project');
  const deviceA = makeEngine(drive);
  const root = (await deviceA.sync(baseData)).head;
  const stateAtBase = { baseId: root.id, baseHash: root.dataHash };
  const newerRemote = workspace('Remote device edit', 'remote-project');
  const deviceB = makeEngine(drive, { state: stateAtBase });
  const remoteSave = await deviceB.sync(newerRemote);
  assert.equal(remoteSave.kind, 'uploaded');
  const offlineLocal = workspace('Offline local edit', 'offline-project');
  const offlineDevice = makeEngine(drive, { state: stateAtBase });
  const conflict = await offlineDevice.sync(offlineLocal);
  assert.equal(conflict.kind, 'conflict');
  let snapshots = await drive.list();
  assert.equal(snapshots.length, 3, 'root plus both device branches are retained');
  assert.equal(graphHeads(snapshots).length, 2);
  assert.ok(snapshots.some(item => item.data.projects[0].id === 'offline-project'));
  let applied;
  offlineDevice.applyRemote = async data => { applied = data; return true; };
  const resolved = await offlineDevice.resolve(offlineLocal, 'remote');
  assert.equal(resolved.kind, 'resolved');
  assert.equal(applied.projects[0].id, 'remote-project');
  snapshots = await drive.list();
  assert.ok(snapshots.some(item => item.data.projects[0].id === 'offline-project'));
  assert.equal(graphHeads(snapshots).length, 1);
});

test('a same-parent concurrent write is detected after upload; neither snapshot is overwritten', async () => {
  const drive = new MockDrive();
  const rootData = workspace('Root', 'root-project');
  const first = makeEngine(drive);
  const root = (await first.sync(rootData)).head;
  const competing = makeEngine(drive, { state: { baseId: root.id, baseHash: root.dataHash } });
  const local = workspace('Local sibling', 'local-sibling');
  drive.onCreate = async (_snapshot, mock) => {
    const peer = makeEngine(mock);
    const peerSnapshot = await peer.snapshot(workspace('Peer sibling', 'peer-sibling'), [root.id]);
    mock.snapshots.set(peerSnapshot.id, peerSnapshot);
  };
  const result = await competing.sync(local);
  assert.equal(result.kind, 'conflict');
  const all = await drive.list();
  assert.equal(all.length, 3);
  assert.equal(graphHeads(all).length, 2);
  assert.ok(all.some(item => item.data.projects[0].id === 'local-sibling'));
  assert.ok(all.some(item => item.data.projects[0].id === 'peer-sibling'));
});

test('workspace data is frozen before asynchronous scan and snapshot hashing', async () => {
  const drive = new MockDrive();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  drive.onList = async () => gate;
  const local = workspace('Saved at click time', 'stable-project');
  const engine = makeEngine(drive);
  const pending = engine.sync(local);
  local.projects[0].title = 'Edited while network request was pending';
  release();
  const result = await pending;
  assert.equal(result.kind, 'uploaded');
  const snapshot = (await drive.list())[0];
  assert.equal(snapshot.data.projects[0].title, 'Saved at click time');
  assert.equal(snapshot.dataHash, await require('../drive-sync.js').digest(snapshot.data));
});

test('a remote restore waits if the local workspace changes during the network scan', async () => {
  const drive = new MockDrive();
  const base = workspace('Base', 'base-safe');
  const root = (await makeEngine(drive).sync(base)).head;
  const remote = workspace('Remote update', 'remote-safe');
  await makeEngine(drive, { state: { baseId: root.id, baseHash: root.dataHash } }).sync(remote);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  drive.onList = async () => gate;
  let current = structuredClone(base), applied = false;
  const engine = makeEngine(drive, {
    state: { baseId: root.id, baseHash: root.dataHash },
    canApplyRemote: expected => JSON.stringify(current) === JSON.stringify(expected),
    applyRemote: async () => { applied = true; return true; }
  });
  const pending = engine.sync(current);
  current.projects[0].title = 'New local edit';
  release();
  const result = await pending;
  assert.equal(result.kind, 'waiting');
  assert.equal(applied, false);
});

test('a deleted Drive history is reported as conflict and is not silently recreated', async () => {
  const drive = new MockDrive();
  const local = workspace('Local still safe', 'local-safe');
  const engine = makeEngine(drive, { state: { baseId: 'deleted-snapshot', baseHash: 'previous-hash' } });
  const result = await engine.sync(local);
  assert.equal(result.kind, 'conflict');
  assert.equal(drive.snapshots.size, 0);
});

test('a snapshot with an incomplete app workspace is rejected even with a plausible hash field', () => {
  const snapshot = {
    format: 1, appId: APP_ID, id: 'malformed', parents: [], createdAt: new Date().toISOString(), dataHash: 'a'.repeat(64),
    data: { projects: [], contacts: [], events: [], mailLog: [], materials: [], labor: { install: {} } }
  };
  assert.equal(validSnapshot(snapshot), false);
});

test('snapshots cannot omit legacy inventory or include malformed project or inventory records', () => {
  const data = workspace('Valid record', 'valid-project');
  const snapshot = { format: 1, appId: APP_ID, id: 'valid', parents: [], createdAt: new Date().toISOString(), dataHash: 'a'.repeat(64), data };
  assert.equal(validSnapshot(snapshot), true);
  const missingInventory = structuredClone(snapshot);
  delete missingInventory.data.inventory;
  assert.equal(validSnapshot(missingInventory), false);
  const malformedProject = structuredClone(snapshot);
  malformedProject.data.projects = [{}];
  assert.equal(validSnapshot(malformedProject), false);
  const malformedInventory = structuredClone(snapshot);
  malformedInventory.data.inventory = [{}];
  assert.equal(validSnapshot(malformedInventory), false);
});

test('legacy workspaces may omit new business arrays while valid business records are accepted', () => {
  const data = workspace('Business-system job', 'business-job');
  const snapshot = { format: 1, appId: APP_ID, id: 'business-snapshot', parents: [], createdAt: new Date().toISOString(), dataHash: 'a'.repeat(64), data };
  assert.equal(validSnapshot(snapshot), true, 'old snapshots remain restorable without the new arrays');
  data.transactions = [{ id: 'tx-1', type: 'expense', category: 'materials', date: '2026-12-30', amount: 45.5, description: 'Adhesive', projectId: 'business-job' }];
  data.invoices = [{ id: 'inv-1', projectId: 'business-job', number: 'SOTS-1', date: '2026-12-30', amount: 300, description: 'Carpet installation', dueDate: '2027-01-10' }];
  data.payments = [{ id: 'pay-1', projectId: 'business-job', date: '2026-12-30', amount: 100, kind: 'deposit', invoiceId: 'inv-1', method: 'check' }];
  data.documents = [{ id: 'doc-1', title: 'Synthetic agreement', category: 'agreement', date: '2026-12-30', projectId: 'business-job', fileName: 'agreement.pdf', mimeType: 'application/pdf', size: 2500, driveFileId: 'drive-doc-1', previousFileIds: [] }];
  data.growthTasks = [{ id: 'growth-1', title: 'Check local listing', kind: 'Local visibility', dueDate: '2027-01-05', status: 'pending' }];
  assert.equal(validSnapshot(snapshot), true, 'new business-system records are accepted in the same workspace snapshot');
  const malformed = structuredClone(snapshot);
  malformed.data.documents[0].size = -1;
  assert.equal(validSnapshot(malformed), false, 'invalid business-document metadata is rejected');
});

test('app-tagged Drive files with unexpected MIME types stop the scan as an integrity error', async () => {
  let requests = 0;
  const drive = new GoogleDriveApi({
    token: async () => 'test-token',
    fetcher: async () => {
      requests++;
      return { ok: true, json: async () => ({ files: [{ id: 'unexpected-type', mimeType: 'text/plain', appProperties: { sotsApp: APP_ID, snapshotId: 'unexpected' } }] }) };
    }
  });
  await assert.rejects(drive.list(), /unexpected type/);
  assert.equal(requests, 1, 'the invalid history file is rejected before any content fetch');
});

test('the default browser fetch is called with the global receiver', async () => {
  const originalFetch = globalThis.fetch;
  let receiver;
  try {
    globalThis.fetch = function (_url, options) {
      receiver = this;
      assert.equal(options.headers.Authorization, 'Bearer test-token');
      return Promise.resolve({ ok: true, json: async () => ({ files: [] }) });
    };
    const drive = new GoogleDriveApi({ token: async () => 'test-token' });
    assert.deepEqual(await drive.list(), []);
    assert.equal(receiver, globalThis, 'native fetch must receive window/globalThis rather than the Drive wrapper instance');
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('Drive creates app-only folders and stores each project photo under its job and stage', async () => {
  const created=[];let uploads=0;
  const drive=new GoogleDriveApi({token:async()=>'test-token',fetcher:async(url,options={})=>{
    if(String(url).includes('/upload/drive/v3/files')){uploads++;const body=await options.body.text();assert.match(body,/sotsPurpose.*project-attachment/);assert.match(body,/photo-1/);assert.match(body,/stage.*before/);return {ok:true,json:async()=>({id:`photo-file-${uploads}`})};}
    if(String(url).includes('/drive/v3/files?')&&options.method==='POST'){const metadata=JSON.parse(options.body);const file={...metadata,id:`folder-${created.length+1}`};created.push(file);return {ok:true,json:async()=>file};}
    if(String(url).includes('/drive/v3/files?'))return {ok:true,json:async()=>({files:[]})};
    throw new Error(`Unexpected request ${url}`);
  }});
  const photo={id:'photo-1',name:'before.jpg',addedAt:'2026-12-30T12:00:00.000Z',dataUrl:`data:image/jpeg;base64,${Buffer.from('synthetic image').toString('base64')}`};
  const count=await drive.syncProjectAttachments({projects:[{id:'job-1',title:'Synthetic job',photos:{before:[photo]}}]});
  assert.equal(count,1);assert.equal(uploads,1);
  assert.deepEqual(created.map(x=>x.name),['Swords of the Spirit Flooring Office','Workspace Snapshots','Project Attachments','Synthetic job · job-1','01 - Before work']);
  assert.equal(created[1].parents[0],created[0].id);assert.equal(created[2].parents[0],created[0].id);assert.equal(created[3].parents[0],created[2].id);assert.equal(created[4].parents[0],created[3].id);
});

test('app-owned folders, project attachments, and business paperwork do not enter snapshot history scans', async () => {
  const drive=new GoogleDriveApi({token:async()=>'test-token',fetcher:async()=>({ok:true,json:async()=>({files:[{id:'folder',mimeType:'application/vnd.google-apps.folder',appProperties:{sotsApp:APP_ID,sotsPurpose:'root-folder'}},{id:'photo',mimeType:'image/jpeg',appProperties:{sotsApp:APP_ID,sotsPurpose:'project-attachment'}},{id:'document',mimeType:'application/pdf',appProperties:{sotsApp:APP_ID,sotsPurpose:'business-document',documentId:'doc-1'}}]})})});
  assert.deepEqual(await drive.list(),[]);
});

test('business paperwork uploads into its app-owned Drive category folder with metadata only returned to the workspace', async () => {
  const created = [], uploads = [];
  const drive = new GoogleDriveApi({ token: async () => 'test-token', fetcher: async (url, options = {}) => {
    if (String(url).includes('/upload/drive/v3/files')) {
      uploads.push(await options.body.text());
      return { ok: true, json: async () => ({ id: 'paperwork-file-1', name: 'agreement.pdf' }) };
    }
    if (String(url).includes('/drive/v3/files?') && options.method === 'POST') {
      const metadata = JSON.parse(options.body), file = { ...metadata, id: `folder-${created.length + 1}` };
      created.push(file); return { ok: true, json: async () => file };
    }
    if (String(url).includes('/drive/v3/files?')) return { ok: true, json: async () => ({ files: [] }) };
    throw new Error(`Unexpected request ${url}`);
  } });
  const file = { size: 7, type: 'application/pdf', name: 'agreement.pdf', arrayBuffer: async () => Uint8Array.from([37, 80, 68, 70, 45, 49, 46]).buffer };
  const record = { id: 'doc-1', category: 'agreement', date: '2026-12-30', title: 'Synthetic agreement', projectId: 'job-1' };
  const uploaded = await drive.uploadBusinessDocument(file, record);
  assert.equal(uploaded.id, 'paperwork-file-1');
  assert.deepEqual(created.map(item => item.name), ['Swords of the Spirit Flooring Office', 'Workspace Snapshots', 'Project Attachments', 'Business Paperwork', 'agreement']);
  assert.equal(created[3].parents[0], created[0].id, 'paperwork folder is inside the app-owned root');
  assert.equal(created[4].parents[0], created[3].id, 'document category folder is inside Business Paperwork');
  assert.equal(created[4].appProperties.sotsPurpose, 'business-paperwork-category');
  assert.equal(uploads.length, 1);
  assert.match(uploads[0], /sotsPurpose.*business-document/);
  assert.match(uploads[0], /documentId.*doc-1/);
  assert.match(uploads[0], /projectId.*job-1/);
  assert.match(uploads[0], /Synthetic agreement/);
});

test('custom Drive file fields include nextPageToken and continue to later pages', async () => {
  const requests=[];
  const drive=new GoogleDriveApi({token:async()=>'test-token',fetcher:async url=>{
    const parsed=new URL(url);requests.push(parsed);
    if(requests.length===1)return {ok:true,json:async()=>({files:[{id:'first'}],nextPageToken:'page-2'})};
    return {ok:true,json:async()=>({files:[{id:'second'}]})};
  }});
  const files=await drive.listFiles("name contains 'owned'",'files(id,name)');
  assert.deepEqual(files.map(file=>file.id),['first','second']);
  assert.match(requests[0].searchParams.get('fields'),/^nextPageToken,files\(id,name\)$/);
  assert.equal(requests[1].searchParams.get('pageToken'),'page-2');
});

test('a malformed photo reports incomplete attachments while later valid photos still upload', async () => {
  let uploaded=0;
  const drive=new GoogleDriveApi({token:async()=>'test-token',fetcher:async(url,options={})=>{
    if(String(url).includes('/upload/drive/v3/files')){uploaded++;return {ok:true,json:async()=>({id:'valid-photo'})};}
    if(options.method==='POST')return {ok:true,json:async()=>({id:`folder-${Math.random()}`})};
    return {ok:true,json:async()=>({files:[]})};
  }});
  const photos=[{id:'bad',name:'bad.jpg',dataUrl:'not-an-image'},{id:'good',name:'good.jpg',dataUrl:`data:image/jpeg;base64,${Buffer.from('synthetic').toString('base64')}`}];
  await assert.rejects(drive.syncProjectAttachments({projects:[{id:'job-1',title:'Test',photos:{before:photos}}]}),error=>error.name==='ATTACHMENTS_INCOMPLETE'&&error.failed===1&&error.uploaded===1);
  assert.equal(uploaded,1);
});


test('project-linked change orders, warranties, reminders, and callback photos validate for Drive snapshots', () => {
  const data = workspace('Workflow job', 'workflow-job');
  data.projects[0].changeOrders = [{ id: 'co-1', addedWork: 'Extra stair trim', materials: 'Oak reducer', revisedPrice: 240, revisedTiming: '2026-12-31', status: 'Pending' }];
  data.projects[0].warranties = [{ id: 'w-1', productDetails: 'LVP · model A', installDate: '2026-12-20', careInfo: 'Dry mop', issue: 'Loose plank', followupStatus: 'Open' }];
  data.projects[0].followups = [{ id: 'f-1', kind: 'review', dueDate: '2027-01-02', status: 'pending' }];
  data.projects[0].photos = { callback: [{ id: 'issue-photo', dataUrl: 'data:image/jpeg;base64,c3ludGhldGlj' }] };
  const snapshot = { format: 1, appId: APP_ID, id: 'workflow-snapshot', parents: [], createdAt: new Date().toISOString(), dataHash: 'a'.repeat(64), data };
  assert.equal(validSnapshot(snapshot), true);
  const malformed = structuredClone(snapshot);
  malformed.data.projects[0].changeOrders[0].status = 'Approved without approval';
  assert.equal(validSnapshot(malformed), false);
});
