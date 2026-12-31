(() => {
  'use strict';
  const APP_ID = 'sots-flooring-office-v1';
  const FORMAT = 1;
  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const enc = new TextEncoder();
  const canonical = value => {
    if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
    if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
    return JSON.stringify(value);
  };
  const digest = async value => {
    const bytes = await crypto.subtle.digest('SHA-256', enc.encode(canonical(value)));
    return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  };
  const MAX_SNAPSHOT_BYTES = 15 * 1024 * 1024;
  const isRecord = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const hasText = (value, key) => typeof value?.[key] === 'string' && value[key].trim().length > 0;
  const validRecordList = (value, validate = () => true) => Array.isArray(value) && value.length <= 100000 && value.every(item => isRecord(item) && validate(item));
  const validProject = item => hasText(item, 'id') && hasText(item, 'title') &&
    (item.rooms === undefined || validRecordList(item.rooms, room => hasText(room, 'name'))) &&
    (item.estimates === undefined || validRecordList(item.estimates, estimate => hasText(estimate, 'id') && (estimate.items === undefined || validRecordList(estimate.items)))) &&
    (item.photos === undefined || (isRecord(item.photos) && Object.values(item.photos).every(list => validRecordList(list, photo => typeof photo.dataUrl === 'string')))) &&
    (item.installChecklist === undefined || isRecord(item.installChecklist)) &&
    (item.workLog === undefined || validRecordList(item.workLog, entry => hasText(entry, 'id') && hasText(entry, 'stage') && ['note','photo'].includes(entry.kind))) &&
    (item.changeOrders === undefined || validRecordList(item.changeOrders, order => hasText(order, 'id') && hasText(order, 'addedWork') && hasText(order, 'materials') && Number.isFinite(Number(order.revisedPrice)) && Number(order.revisedPrice) >= 0 && hasText(order, 'revisedTiming') && ['Pending','Approved','Declined'].includes(order.status))) &&
    (item.warranties === undefined || validRecordList(item.warranties, record => hasText(record, 'id') && hasText(record, 'productDetails') && hasText(record, 'installDate') && hasText(record, 'careInfo') && hasText(record, 'issue') && ['Open','Scheduled','Waiting on product','Resolved'].includes(record.followupStatus))) &&
    (item.followups === undefined || validRecordList(item.followups, reminder => hasText(reminder, 'id') && ['review','referral'].includes(reminder.kind) && ['pending','done'].includes(reminder.status) && (reminder.dueDate === undefined || typeof reminder.dueDate === 'string')));
  const validContact = item => hasText(item, 'id') && hasText(item, 'name') && hasText(item, 'role');
  const validEvent = item => hasText(item, 'id') && hasText(item, 'title') && hasText(item, 'date');
  const validMailLog = item => hasText(item, 'id') && hasText(item, 'date') && ['contact','subject','body'].every(key => item[key] === undefined || typeof item[key] === 'string');
  const validMaterial = item => hasText(item, 'id') && hasText(item, 'product') && (typeof item.price === 'number' || (typeof item.price === 'string' && item.price.trim() !== '')) && Number.isFinite(Number(item.price)) && Number(item.price) >= 0;
  const validAmount = value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value)) && Number(value) >= 0;
  const validTransaction = item => hasText(item, 'id') && ['income','expense'].includes(item.type) && hasText(item, 'category') && hasText(item, 'date') && validAmount(item.amount) && hasText(item, 'description') && ['payee','projectId','receiptDocumentId'].every(key => item[key] === undefined || typeof item[key] === 'string');
  const validInvoice = item => hasText(item, 'id') && hasText(item, 'projectId') && hasText(item, 'number') && hasText(item, 'date') && validAmount(item.amount) && hasText(item, 'description') && ['dueDate','notes'].every(key => item[key] === undefined || typeof item[key] === 'string');
  const validPayment = item => hasText(item, 'id') && hasText(item, 'projectId') && hasText(item, 'date') && validAmount(item.amount) && ['payment','deposit'].includes(item.kind) && ['invoiceId','method','description'].every(key => item[key] === undefined || typeof item[key] === 'string');
  const validDocument = item => hasText(item, 'id') && hasText(item, 'title') && hasText(item, 'category') && hasText(item, 'date') && ['projectId','contactId','expiresOn','fileName','mimeType','driveFileId','notes'].every(key => item[key] === undefined || typeof item[key] === 'string') && (item.size === undefined || (Number.isFinite(Number(item.size)) && Number(item.size) >= 0)) && (item.previousFileIds === undefined || (Array.isArray(item.previousFileIds) && item.previousFileIds.every(id => typeof id === 'string')));
  const validGrowthTask = item => hasText(item, 'id') && hasText(item, 'title') && ['pending','done'].includes(item.status) && ['kind','dueDate','notes'].every(key => item[key] === undefined || typeof item[key] === 'string');
  const validRate = item => hasText(item, 'name') && ['low','high'].every(key => item[key] === undefined || item[key] === null || (Number.isFinite(Number(item[key])) && Number(item[key]) >= 0));
  const validRates = rates => isRecord(rates) && Object.values(rates).every(item => isRecord(item) && validRate(item));
  const validWorkspace = data => isRecord(data) && typeof data.demo === 'boolean' &&
    validRecordList(data.projects, validProject) && validRecordList(data.contacts, validContact) && validRecordList(data.events, validEvent) &&
    validRecordList(data.mailLog, validMailLog) && validRecordList(data.materials, validMaterial) && validRecordList(data.inventory, item => Object.keys(item).length > 0) &&
    (data.transactions === undefined || validRecordList(data.transactions, validTransaction)) && (data.invoices === undefined || validRecordList(data.invoices, validInvoice)) &&
    (data.payments === undefined || validRecordList(data.payments, validPayment)) && (data.documents === undefined || validRecordList(data.documents, validDocument)) &&
    (data.growthTasks === undefined || validRecordList(data.growthTasks, validGrowthTask)) &&
    isRecord(data.labor) && validRates(data.labor.install) && validRates(data.labor.removal) && isRecord(data.settings) &&
    (data.pricingVersion === undefined || typeof data.pricingVersion === 'string');
  const validSnapshot = item => isRecord(item) && item.format === FORMAT && item.appId === APP_ID &&
    typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 200 && Array.isArray(item.parents) && item.parents.length <= 100 &&
    item.parents.every(x => typeof x === 'string' && x.length > 0 && x.length <= 200 && x !== item.id) && new Set(item.parents).size === item.parents.length &&
    typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt)) && validWorkspace(item.data) &&
    typeof item.dataHash === 'string' && /^[a-f0-9]{64}$/i.test(item.dataHash);
  const graphHeads = snapshots => {
    const parented = new Set(snapshots.flatMap(item => item.parents));
    return snapshots.filter(item => !parented.has(item.id));
  };
  const isAncestor = (snapshots, ancestorId, descendantId) => {
    if (!ancestorId || !descendantId) return false;
    const byId = new Map(snapshots.map(item => [item.id, item]));
    const seen = new Set(), pending = [descendantId];
    while (pending.length) {
      const id = pending.pop();
      if (id === ancestorId) return true;
      if (seen.has(id)) continue;
      seen.add(id);
      pending.push(...(byId.get(id)?.parents || []));
    }
    return false;
  };
  class GoogleDriveApi {
    constructor({ token, fetcher = globalThis.fetch }) {
      this.getToken = token;
      this.fetcher = fetcher;
      this.folderCache = new Map();
    }
    async request(url, options = {}) {
      const token = await this.getToken();
      const response = await this.fetcher.call(globalThis, url, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
      if (!response.ok) {
        let detail = '';
        try { detail = (await response.json()).error?.message || ''; } catch {}
        const error = new Error(detail || `Google Drive request failed (${response.status}).`);
        error.status = response.status;
        throw error;
      }
      return response;
    }
    async listFiles(q, fields = 'nextPageToken,files(id,name,mimeType,appProperties,parents,createdTime,size)') {
      const requestedFields=fields.split(',').map(value=>value.trim());const safeFields=requestedFields.includes('nextPageToken')?fields:`nextPageToken,${fields}`;
      const files=[];let pageToken='';do{const params=new URLSearchParams({q,pageSize:'1000',fields:safeFields});if(pageToken)params.set('pageToken',pageToken);const page=await (await this.request(`https://www.googleapis.com/drive/v3/files?${params}`)).json();files.push(...(page.files||[]));pageToken=page.nextPageToken||'';if(files.length>10000)throw new Error('Drive file listing is too large to safely scan.');}while(pageToken);return files;
    }
    async ensureFolder(name,purpose,parentId='',tags={}) {
      const cacheKey=[purpose,parentId,...Object.entries(tags).flat()].join(':');if(this.folderCache.has(cacheKey))return this.folderCache.get(cacheKey);
      const props={sotsApp:APP_ID,sotsPurpose:purpose,...Object.fromEntries(Object.entries(tags).map(([k,v])=>[k,String(v)]))};const q=`mimeType='application/vnd.google-apps.folder' and appProperties has { key='sotsApp' and value='${APP_ID}' } and appProperties has { key='sotsPurpose' and value='${purpose}' } and trashed=false`;
      const files=await this.listFiles(q,'files(id,name,parents,appProperties)');const folder=files.find(file=>Object.entries(tags).every(([k,v])=>file.appProperties?.[k]===String(v))&&(!parentId||(file.parents||[]).includes(parentId))&&(!parentId||(file.parents||[]).length===1));let id=folder?.id;
      if(!id){const metadata={name,mimeType:'application/vnd.google-apps.folder',appProperties:props,...(parentId?{parents:[parentId]}:{})};const response=await this.request('https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,parents,appProperties',{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify(metadata)});id=(await response.json()).id;}
      if(!id)throw new Error(`Could not create the Drive folder: ${name}`);this.folderCache.set(cacheKey,id);return id;
    }
    async ensureFolderStructure(){const root=await this.ensureFolder('Swords of the Spirit Flooring Office','root-folder');const snapshots=await this.ensureFolder('Workspace Snapshots','snapshot-folder',root);const attachments=await this.ensureFolder('Project Attachments','attachments-folder',root);return {root,snapshots,attachments};}
    async uploadBusinessDocument(file,record){if(!file||!record?.id)throw new Error('Choose a document file and a saved paperwork record.');if(!Number.isFinite(Number(file.size))||Number(file.size)>20*1024*1024)throw new Error('Choose a document no larger than 20 MB.');if(typeof file.arrayBuffer!=='function')throw new Error('This browser cannot read the selected document file.');const folders=await this.ensureFolderStructure(),paperwork=await this.ensureFolder('Business Paperwork','business-paperwork-folder',folders.root),category=String(record.category||'other').replace(/[^a-z0-9-]/gi,'-').slice(0,40)||'other',categoryFolder=await this.ensureFolder(category,'business-paperwork-category',paperwork,{category}),mime=String(file.type||'application/octet-stream'),bytes=new Uint8Array(await file.arrayBuffer()),boundary=`sots_${crypto.randomUUID().replace(/-/g,'')}`,clean=value=>String(value||'').replace(/[\/\\]/g,'-').replace(/[\r\n]/g,' ').slice(0,90),name=`${String(record.date||'undated').slice(0,10)} - ${clean(record.title||'Business document')} - ${clean(file.name||'document')}`.slice(0,180),metadata={name,mimeType:mime,parents:[categoryFolder],appProperties:{sotsApp:APP_ID,sotsPurpose:'business-document',documentId:String(record.id),category,projectId:String(record.projectId||'')}};const body=new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,`--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`,bytes,`\r\n--${boundary}--`],{type:`multipart/related; boundary=${boundary}`});const response=await this.request('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,parents,appProperties',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});const uploaded=await response.json();if(!uploaded?.id)throw new Error('Google Drive did not return a file ID.');return uploaded;}
    async list() {
      const files = [];
      let pageToken = '';
      do {
        const params = new URLSearchParams({
          q: `appProperties has { key='sotsApp' and value='${APP_ID}' } and trashed = false`,
          pageSize: '1000',
          orderBy: 'createdTime',
          fields: 'nextPageToken,files(id,name,mimeType,appProperties,parents,createdTime,size)'
        });
        if (pageToken) params.set('pageToken', pageToken);
        const page = await (await this.request(`https://www.googleapis.com/drive/v3/files?${params}`)).json();
        files.push(...(page.files || []));
        pageToken = page.nextPageToken || '';
        if (files.length > 10000) throw new Error('Drive snapshot history is too large to safely scan. Export a backup and contact support.');
      } while (pageToken);
      const snapshots = [];
      for (const file of files) {
        if (file.appProperties?.sotsApp !== APP_ID) continue;
        if (file.mimeType === 'application/vnd.google-apps.folder' || ['project-attachment','business-document'].includes(file.appProperties?.sotsPurpose)) continue;
        if (file.mimeType !== 'application/json') throw new Error('Drive history contains an app-tagged file with an unexpected type. Sync paused; no files were overwritten.');
        if (Number(file.size) > MAX_SNAPSHOT_BYTES) throw new Error('A Drive snapshot is too large to safely load here. No data was changed.');
        const response = await this.request(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`);
        let snapshot;
        try { snapshot = await response.json(); } catch { throw new Error('A Drive snapshot could not be read; no data was changed.'); }
        if (!validSnapshot(snapshot) || snapshot.id !== file.appProperties?.snapshotId) {
          throw new Error('A Drive snapshot is malformed or does not match its metadata. Sync paused; no files were overwritten.');
        }
        const actualHash = await digest(snapshot.data);
        if (actualHash !== snapshot.dataHash) throw new Error('A Drive snapshot failed its integrity check. Sync paused; no files were overwritten.');
        snapshots.push({ ...snapshot, driveFileId:file.id, driveParents:file.parents||[], driveCreatedTime: file.createdTime || '' });
      }
      return snapshots;
    }
    async create(snapshot) {
      const folders=await this.ensureFolderStructure();const name = `SOTS Flooring Office snapshot ${snapshot.id}.json`;
      const metadata = { name, mimeType: 'application/json', parents:[folders.snapshots], appProperties: { sotsApp: APP_ID, sotsPurpose:'snapshot', snapshotId: snapshot.id } };
      const start = await this.request('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,appProperties,createdTime', {
        method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify(metadata)
      });
      const location = start.headers.get('Location');
      if (!location) throw new Error('Drive did not start a resumable snapshot upload. No sync success was recorded.');
      const uploaded = await this.request(location, { method: 'PUT', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(snapshot) });
      const result = await uploaded.json();
      return { ...snapshot, driveFileId: result.id };
    }
    async organizeSnapshots(){const folders=await this.ensureFolderStructure(),snapshots=await this.list();for(const snapshot of snapshots){const parents=snapshot.driveParents||[];if(parents.includes(folders.snapshots))continue;const params=new URLSearchParams({addParents:folders.snapshots,fields:'id,parents'});if(parents.length)params.set('removeParents',parents.join(','));await this.request(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(snapshot.driveFileId)}?${params}`,{method:'PATCH'});}return snapshots.length;}
    async listProjectAttachments(){return this.listFiles(`appProperties has { key='sotsApp' and value='${APP_ID}' } and appProperties has { key='sotsPurpose' and value='project-attachment' } and trashed=false`,'files(id,name,mimeType,parents,appProperties)');}
    async uploadProjectPhoto(project,stage,photo,parentId){const match=String(photo.dataUrl||'').match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i);if(!match)throw new Error(`Photo ${photo.name||photo.id} has an unsupported data format.`);const binary=atob(match[2]),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);const boundary=`sots_${crypto.randomUUID().replace(/-/g,'')}`,mime=match[1],photoId=String(photo.id||`${photo.addedAt||''}-${photo.name||''}`),fileName=`${String(photo.addedAt||'').slice(0,10)||'undated'} - ${String(photo.name||'project-photo.jpg').replace(/[\/\\]/g,'-').slice(0,100)}`,meta={name:fileName,mimeType:mime,parents:[parentId],appProperties:{sotsApp:APP_ID,sotsPurpose:'project-attachment',projectId:String(project.id),photoId,stage:String(stage)}};const body=new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`,`--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`,bytes,`\r\n--${boundary}--`],{type:`multipart/related; boundary=${boundary}`});const response=await this.request('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,parents,appProperties',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});return response.json();}
    async syncProjectAttachments(data){const folders=await this.ensureFolderStructure(),existing=await this.listProjectAttachments(),seen=new Set(existing.map(file=>`${file.appProperties?.projectId||''}:${file.appProperties?.photoId||''}`)),stageNames={before:'01 - Before work',measure:'02 - Measuring',subfloor:'03 - Subfloor prep',materials:'04 - Materials',install:'05 - Installation',walkthrough:'06 - Walkthrough',callback:'07 - Warranty & callback',after:'08 - After work'};let uploaded=0,failed=0;for(const project of data.projects||[]){const photos=project.photos&&typeof project.photos==='object'?project.photos:{};for(const [stage,list] of Object.entries(photos)){if(!Array.isArray(list)||!list.length)continue;const projectName=String(project.title||'Untitled project').replace(/[\/\\]/g,'-').slice(0,80),projectFolder=await this.ensureFolder(`${projectName} · ${String(project.id).slice(-8)}`,'project-folder',folders.attachments,{projectId:String(project.id)}),stageFolder=await this.ensureFolder(stageNames[stage]||stage,'stage-folder',projectFolder,{projectId:String(project.id),stage:String(stage)});for(const photo of list){const photoId=String(photo.id||`${photo.addedAt||''}-${photo.name||''}`),key=`${project.id}:${photoId}`;if(seen.has(key))continue;try{await this.uploadProjectPhoto(project,stage,photo,stageFolder);seen.add(key);uploaded++;}catch(error){if(error?.name==='REAUTH_REQUIRED'||error?.status===401)throw error;failed++;}}}}if(failed){const error=new Error(`${failed} photo${failed===1?'':'s'} could not be added to project folders; retry sync.`);error.name='ATTACHMENTS_INCOMPLETE';error.failed=failed;error.uploaded=uploaded;throw error;}return uploaded;}
  }

  class SyncEngine {
    constructor({ drive, state = {}, onStatus = () => {}, applyRemote = async () => true, canApplyRemote = () => true, makeId = () => crypto.randomUUID() }) {
      this.drive = drive;
      this.state = { accountId: '', email: '', baseId: '', baseHash: '', ...state };
      this.onStatus = onStatus;
      this.applyRemote = applyRemote;
      this.canApplyRemote = canApplyRemote;
      this.makeId = makeId;
      this.busy = false;
      this.conflict = null;
    }
    status(kind, message, extra = {}) { this.onStatus({ kind, message, ...extra }); }
    async snapshot(data, parents = []) {
      const stableData = structuredClone(data);
      if (!validWorkspace(stableData)) throw new Error('This workspace is missing required app data and cannot be safely synced. Export a JSON backup before repairing it.');
      const id = this.makeId();
      const snapshot = { format: FORMAT, appId: APP_ID, id, parents: [...new Set(parents)].sort(), createdAt: new Date().toISOString(), dataHash: await digest(stableData), data: stableData };
      if (enc.encode(JSON.stringify(snapshot)).byteLength > MAX_SNAPSHOT_BYTES) throw new Error('This workspace is too large for safe Drive sync. Export a backup and remove some photos before trying again.');
      return snapshot;
    }
    async write(data, parents = []) { const snap = await this.snapshot(data, parents); await this.drive.create(snap); return snap; }
    async scan() { const items = await this.drive.list(); return { items, heads: graphHeads(items) }; }
    async commitBase(snapshot) { this.state.baseId = snapshot.id; this.state.baseHash = snapshot.dataHash; this.conflict = null; }
    async sync(localData, { allowRestore = true } = {}) {
      if (this.busy) return { kind: 'busy', message: 'A sync is already in progress.' };
      localData = structuredClone(localData);
      this.busy = true;
      try {
        const localHash = await digest(localData);
        const { items, heads } = await this.scan();
        if (heads.length > 1) return this.raiseConflict('Drive has multiple unmerged snapshot branches. Both device copies are preserved; choose a version to resolve sync.', { items, heads, localData });
        if (!items.length) {
          if (this.state.baseId) return this.raiseConflict('The last synced Drive snapshot is missing or was deleted. This device’s data was not uploaded as a replacement.', { items, heads, localData });
          const first = await this.write(localData, []);
          const after = await this.scan();
          if (after.heads.length !== 1 || after.heads[0].id !== first.id) return this.raiseConflict('Another device created a snapshot at the same time. Both snapshots remain in Drive; choose a version to resolve sync.', { ...after, localData });
          await this.commitBase(first);
          this.status('synced', 'Connected · this device’s workspace is backed up in Drive.');
          return { kind: 'uploaded', head: first };
        }
        if (!this.state.baseId) {
          const remote = heads[0];
          if (localHash !== remote.dataHash) {
            this.conflict = { reason: 'initial-choice', items, heads, localData, remote };
            this.status('choice', 'Choose which workspace to use. Neither copy has been changed.', { choices: true });
            return { kind: 'choice', remote, localData };
          }
          if (localHash === remote.dataHash) {
            await this.commitBase(remote);
            this.status('synced', 'Connected · both copies match.');
            return { kind: 'same', head: remote };
          }
        }
        const base = items.find(item => item.id === this.state.baseId);
        const remote = heads[0];
        if (!base) return this.raiseConflict('The last synced snapshot is missing from Drive. This device’s data was not replaced.', { items, heads, localData });
        if (localHash === remote.dataHash) {
          await this.commitBase(remote);
          this.status('synced', 'This device and the latest Drive snapshot match.');
          return { kind: 'same', head: remote };
        }
        if (remote.id === base.id) {
          if (localHash === base.dataHash) {
            this.status('synced', 'Drive is up to date.');
            return { kind: 'same', head: remote };
          }
          const added = await this.write(localData, [base.id]);
          const after = await this.scan();
          if (after.heads.length !== 1 || after.heads[0].id !== added.id) return this.raiseConflict('A second device saved from the same version. Both snapshots are preserved; resolve the conflict before continuing.', { ...after, localData });
          await this.commitBase(added);
          this.status('synced', 'Changes saved as a new Drive snapshot.');
          return { kind: 'uploaded', head: added };
        }
        if (!isAncestor(items, base.id, remote.id)) return this.raiseConflict('Drive history does not descend from this device’s last synced snapshot. No copy was overwritten.', { items, heads, localData });
        if (localHash === base.dataHash) {
          if (!allowRestore) return { kind: 'remote-ahead', head: remote };
          if (!this.canApplyRemote(localData, localHash)) return this.defer('Drive has newer changes; close or save the current draft before applying them.');
          if (!await this.applyRemote(structuredClone(remote.data))) return this.defer('Drive changes are waiting because this browser workspace changed.');
          await this.commitBase(remote);
          this.status('synced', 'Restored newer Drive changes to this device.');
          return { kind: 'restored', head: remote };
        }
        const alreadySaved = items.find(item => item.dataHash === localHash && item.parents.includes(base.id));
        if (!alreadySaved) await this.write(localData, [base.id]);
        const after = await this.scan();
        return this.raiseConflict('This device has offline changes and Drive has newer changes. Both snapshots are preserved; choose a version to resolve sync.', { ...after, localData });
      } catch (error) {
        if (error?.name === 'REAUTH_REQUIRED') this.status('reauth', 'Reconnect Google Drive to continue syncing. Your local changes remain saved on this device.');
        else this.status('error', `Drive sync did not complete: ${error.message || 'unknown error'}. Local data remains saved.`);
        return { kind: 'error', error };
      } finally { this.busy = false; }
    }
    defer(message) { this.status('waiting', message); return { kind: 'waiting', message }; }
    raiseConflict(message, conflict) {
      this.conflict = conflict;
      this.status('conflict', message, { choices: true });
      return { kind: 'conflict', message };
    }
    async resolve(localData, choice) {
      if (choice !== 'local' && choice !== 'remote') throw new Error('Choose either this device or Drive.');
      if (this.busy) return { kind: 'busy' };
      localData = structuredClone(localData);
      if (choice === 'remote' && !this.canApplyRemote(localData)) return this.defer('Drive version is selected, but the current draft must be saved or closed before applying it.');
      this.busy = true;
      try {
        const { items, heads } = await this.scan();
        if (!heads.length) return this.raiseConflict('Drive no longer has the versions shown. Reload the conflict list.', { items, heads, localData });
        const localHash = await digest(localData);
        let localBranch = items.find(item => item.dataHash === localHash);
        if (!localBranch) {
          const baseId = items.some(item => item.id === this.state.baseId) ? this.state.baseId : '';
          localBranch = await this.write(localData, baseId ? [baseId] : []);
        }
        let current = await this.scan();
        const remoteHeads = current.heads.filter(item => item.id !== localBranch.id);
        const driveCandidates = remoteHeads.length ? remoteHeads : current.heads;
        const selected = choice === 'local' ? localData : [...driveCandidates].sort((a,b) => (b.driveCreatedTime || b.createdAt).localeCompare(a.driveCreatedTime || a.createdAt) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))[0].data;
        const resolution = await this.write(selected, [...current.heads.map(item => item.id), localBranch.id]);
        current = await this.scan();
        if (current.heads.length !== 1 || current.heads[0].id !== resolution.id) return this.raiseConflict('A different device created a snapshot while resolving. Your selected copy and all other snapshots remain saved; resolve again.', { ...current, localData });
        if (choice === 'remote') {
          if (!this.canApplyRemote(localData, localHash)) return this.defer('Drive version is selected, but applying it is waiting until the current draft is saved or closed.');
          if (!await this.applyRemote(structuredClone(selected))) return this.defer('Drive version is selected, but this browser workspace changed. Review it before applying.');
        }
        await this.commitBase(resolution);
        this.status('synced', `Conflict resolved using ${choice === 'local' ? 'this device' : 'Drive'} data. Both previous copies remain in Drive history.`);
        return { kind: 'resolved', choice, head: resolution };
      } catch (error) {
        this.status('error', `Conflict resolution did not complete: ${error.message || 'unknown error'}. No Drive snapshots were deleted.`);
        return { kind: 'error', error };
      } finally { this.busy = false; }
    }
  }

  function restoredUiStatus(savedDriveState = {}) {
    if (!savedDriveState.accountId) return { kind: 'disconnected', message: 'Saved in this browser · Google Drive not connected' };
    const email = savedDriveState.email || 'Google Drive';
    const lastKind = savedDriveState.lastStatus?.kind;
    if (lastKind === 'choice' || lastKind === 'conflict') {
      const pending = lastKind === 'choice' ? 'workspace choice' : 'sync conflict';
      return { kind: 'reauth', message: `A saved ${pending} needs to be reloaded. Reconnect Google Drive to check the current workspace for ${email}. Local data and Drive snapshots remain unchanged.` };
    }
    return { kind: 'reauth', message: `Connected to ${email} · reconnect to check for newer changes.` };
  }

  const api = { APP_ID, DRIVE_SCOPE, GoogleDriveApi, SyncEngine, canonical, digest, graphHeads, isAncestor, restoredUiStatus, validWorkspace, validSnapshot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SotsDriveSync = api;
})();
