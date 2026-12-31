(() => {
  'use strict';
  const EXPECTED_EMAIL = 'swordsofthespiritllc@gmail.com';
  const SCOPE = 'https://www.googleapis.com/auth/gmail.modify';
  const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
  const SETTINGS_KEY = 'sots-gmail-settings-v1';
  const LABELS = [
    { name: 'SOTS — Leads & customers', test: /lead|quote|estimate|floor|carpet|tile|measure|referral|inquiry|customer/i },
    { name: 'SOTS — Project & schedule', test: /project|schedule|install|delivery|measure|crew|site|job|appointment/i },
    { name: 'SOTS — Payments & paperwork', test: /invoice|payment|receipt|tax|w.?9|agreement|contract|insurance|statement/i },
    { name: 'SOTS — Partner & supplier', test: /supplier|vendor|partner|contractor|restoration|material|order|warehouse/i },
    { name: 'SOTS — Other business', test: /.*/ }
  ];
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  let settings = readSettings();
  let accessToken = '';
  let tokenExpiresAt = 0;
  let pendingAuth = null;
  let tokenClient = null;
  let authExpiryTimer = 0;
  let pollTimer = 0;
  let labelsByName = new Map();
  let inbox = [];
  let activeMessageId = '';
  let requestInProgress = false;

  function readSettings() {
    try {
      const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return {
        email: value.email === EXPECTED_EMAIL ? value.email : '',
        connectedAtMs: Number(value.connectedAtMs) || 0,
        autoLabelFuture: value.autoLabelFuture !== false
      };
    } catch { return { email: '', connectedAtMs: 0, autoLabelFuture: true }; }
  }
  function persistSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
    catch { setStatus('Gmail settings could not be saved in this browser. Reconnect and keep this tab open.', 'error'); }
  }
  function setStatus(text, state = '') {
    const host = $('#gmailStatus');
    if (!host) return;
    host.textContent = text;
    host.dataset.state = state;
  }
  function setButtons() {
    const connected = Boolean(accessToken && tokenExpiresAt > Date.now());
    const connect = $('#gmailConnect');
    const disconnect = $('#gmailDisconnect');
    const check = $('#gmailCheckNow');
    if (connect) { connect.hidden = connected; connect.textContent = settings.email ? 'Reconnect Gmail' : 'Connect Gmail'; connect.disabled = requestInProgress; }
    if (disconnect) disconnect.hidden = !connected;
    if (check) check.hidden = !connected;
    const toggle = $('#gmailAutoLabelFuture');
    if (toggle) toggle.checked = settings.autoLabelFuture;
    const account = $('#gmailAccountLabel');
    if (account) account.textContent = connected ? `Connected · ${EXPECTED_EMAIL}` : settings.email ? `Reconnect · ${EXPECTED_EMAIL}` : 'Not connected';
  }
  function apiUrl(path, params = {}) {
    const url = new URL(`${API}/${path}`);
    for (const [key, value] of Object.entries(params)) if (value !== '' && value != null) url.searchParams.set(key, String(value));
    return url.href;
  }
  async function apiRequest(path, { method = 'GET', params = {}, body } = {}) {
    if (!accessToken || tokenExpiresAt <= Date.now()) throw new Error('Gmail access expired. Reconnect the requested account.');
    const response = await fetch(apiUrl(path, params), {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) {
      const message = data?.error?.message || `Gmail API returned ${response.status}.`;
      throw new Error(`${response.status}: ${message}`);
    }
    return data;
  }
  function ensureGoogleIdentity() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let checks = 0;
      const poll = () => {
        if (window.google?.accounts?.oauth2) return resolve();
        if (checks++ >= 80) return reject(new Error('Google sign-in did not load. Check the connection or browser content blocker.'));
        setTimeout(poll, 100);
      };
      poll();
    });
  }
  function requestToken() {
    return ensureGoogleIdentity().then(() => new Promise((resolve, reject) => {
      const clientId = window.SOTS_DRIVE_CONFIG?.clientId || '';
      if (!clientId || clientId.includes('YOUR_GOOGLE_OAUTH')) return reject(new Error('Google OAuth is not configured for this app.'));
      pendingAuth = { resolve, reject };
      try {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: `${SCOPE} openid email`,
          include_granted_scopes: true,
          login_hint: EXPECTED_EMAIL,
          callback: response => {
            const pending = pendingAuth;
            pendingAuth = null;
            if (!pending) return;
            if (response.error || !response.access_token) return pending.reject(new Error(response.error_description || response.error || 'Google did not provide an access token.'));
            accessToken = response.access_token;
            tokenExpiresAt = Date.now() + (Number(response.expires_in) || 3600) * 1000;
            clearTimeout(authExpiryTimer);
            authExpiryTimer = setTimeout(() => {
              accessToken = '';
              tokenExpiresAt = 0;
              labelsByName.clear();
              setButtons();
              setStatus(`Gmail session ended. Reconnect ${EXPECTED_EMAIL} to continue.`, 'reauth');
            }, Math.max(1000, tokenExpiresAt - Date.now()));
            pending.resolve(Date.now());
          },
          error_callback: error => {
            const pending = pendingAuth;
            pendingAuth = null;
            pending?.reject(new Error(error.message || error.type || 'Google sign-in was closed.'));
          }
        });
        tokenClient.requestAccessToken({ prompt: 'consent select_account' });
      } catch (error) { pendingAuth = null; reject(error); }
    }));
  }
  async function connect() {
    if (requestInProgress) return;
    requestInProgress = true;
    setButtons();
    setStatus('Opening Google sign-in for the company Gmail account…', 'connecting');
    try {
      const grantedAt = await requestToken();
      const profile = await apiRequest('profile');
      const email = String(profile.emailAddress || '').trim().toLowerCase();
      if (email !== EXPECTED_EMAIL) {
        accessToken = '';
        tokenExpiresAt = 0;
        throw new Error(`Google signed in as ${email || 'an unverified address'}, not ${EXPECTED_EMAIL}. No Gmail data was loaded.`);
      }
      settings.email = EXPECTED_EMAIL;
      settings.connectedAtMs = settings.connectedAtMs || grantedAt;
      persistSettings();
      setStatus(`Connected to ${EXPECTED_EMAIL}. Checking the inbox; automatic labels apply only to messages received after this connection.`, 'connected');
      await refreshInbox({ organizeFuture: true });
      schedulePoll();
    } catch (error) {
      accessToken = '';
      tokenExpiresAt = 0;
      setStatus(`Gmail connection did not complete: ${error.message}`, 'error');
    } finally { requestInProgress = false; setButtons(); }
  }
  function disconnect() {
    clearTimeout(authExpiryTimer);
    clearTimeout(pollTimer);
    accessToken = '';
    tokenExpiresAt = 0;
    labelsByName.clear();
    inbox = [];
    activeMessageId = '';
    settings.email = '';
    settings.connectedAtMs = 0;
    persistSettings();
    renderInbox();
    $('#gmailMessageReader').innerHTML = '<div class="empty-inline">Connect the company Gmail account to read messages.</div>';
    setButtons();
    setStatus('Disconnected from this tab. Gmail content and access tokens are not saved in the workspace or Drive.', '');
  }
  function header(message, name) {
    return message?.payload?.headers?.find(item => String(item.name).toLowerCase() === name.toLowerCase())?.value || '';
  }
  function queryDate(ms) {
    const date = new Date(Math.max(0, ms - 24 * 60 * 60 * 1000));
    return `${date.getUTCFullYear()}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCDate()).padStart(2, '0')}`;
  }
  async function listMessages(query, maxResults = 50) {
    const response = await apiRequest('messages', { params: { q: query, maxResults } });
    const ids = response.messages || [];
    const items = [];
    for (let index = 0; index < ids.length; index += 10) {
      const batch = ids.slice(index, index + 10);
      const details = await Promise.all(batch.map(item => apiRequest(`messages/${encodeURIComponent(item.id)}`, { params: { format: 'metadata', metadataHeaders: 'From,Subject,Date' } })));
      items.push(...details);
    }
    return items;
  }
  async function ensureLabels() {
    if (labelsByName.size === LABELS.length) return labelsByName;
    const listed = await apiRequest('labels');
    const byName = new Map((listed.labels || []).map(item => [item.name, item.id]));
    for (const definition of LABELS) {
      let id = byName.get(definition.name);
      if (!id) {
        const created = await apiRequest('labels', { method: 'POST', body: { name: definition.name, labelListVisibility: 'labelShow', messageListVisibility: 'show' } });
        id = created.id;
      }
      if (id) labelsByName.set(definition.name, id);
    }
    return labelsByName;
  }
  function categoryFor(message) {
    const text = `${header(message, 'Subject')} ${header(message, 'From')}`;
    return LABELS.find(item => item.test.test(text)) || LABELS[LABELS.length - 1];
  }
  async function organizeFutureMessages() {
    if (!settings.autoLabelFuture || !settings.connectedAtMs || !accessToken) return 0;
    const list = await listMessages(`in:inbox after:${queryDate(settings.connectedAtMs)}`, 100);
    const fresh = list.filter(item => Number(item.internalDate) > settings.connectedAtMs);
    if (!fresh.length) return 0;
    await ensureLabels();
    let changed = 0;
    for (const message of fresh) {
      const definition = categoryFor(message);
      const labelId = labelsByName.get(definition.name);
      if (!labelId || (message.labelIds || []).includes(labelId)) continue;
      await apiRequest(`messages/${encodeURIComponent(message.id)}/modify`, { method: 'POST', body: { addLabelIds: [labelId] } });
      changed += 1;
    }
    return changed;
  }
  async function refreshInbox({ organizeFuture = false } = {}) {
    if (!accessToken || requestInProgress) return;
    requestInProgress = true;
    setButtons();
    try {
      const messages = await listMessages('in:inbox', 50);
      inbox = messages.sort((a, b) => Number(b.internalDate) - Number(a.internalDate));
      renderInbox();
      if (organizeFuture && settings.autoLabelFuture) {
        const changed = await organizeFutureMessages();
        setStatus(changed ? `Checked new mail. Applied SOTS labels to ${changed} new inbox message${changed === 1 ? '' : 's'}. Existing mail was left unchanged.` : 'Inbox checked. No newly received messages needed SOTS labels; existing mail was left unchanged.', 'connected');
      } else {
        setStatus(`Loaded ${inbox.length} recent inbox messages from ${EXPECTED_EMAIL}.`, 'connected');
      }
    } catch (error) {
      setStatus(`Could not refresh Gmail: ${error.message}`, 'error');
    } finally { requestInProgress = false; setButtons(); }
  }
  function renderInbox() {
    const host = $('#gmailInboxList');
    if (!host) return;
    if (!accessToken) {
      host.innerHTML = '<div class="empty-inline">Connect Gmail to load the recent inbox. Messages are not added to workspace backups.</div>';
      return;
    }
    if (!inbox.length) {
      host.innerHTML = '<div class="empty-inline">No inbox messages were returned.</div>';
      return;
    }
    host.innerHTML = inbox.map(message => {
      const subject = header(message, 'Subject') || '(no subject)';
      const sender = header(message, 'From') || 'Sender not provided';
      const received = new Date(Number(message.internalDate) || Date.now()).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
      const isNew = Number(message.internalDate) > settings.connectedAtMs;
      const unread = (message.labelIds || []).includes('UNREAD');
      return `<article class="gmail-message-row ${unread ? 'unread' : ''} ${activeMessageId === message.id ? 'selected' : ''}"><button type="button" class="gmail-message-open" data-gmail-open="${esc(message.id)}"><span class="gmail-message-top"><b>${esc(subject)}</b><time>${esc(received)}</time></span><span class="gmail-message-sender">${esc(sender)}${isNew ? ' · New since connection' : ''}</span><span class="gmail-message-snippet">${esc(message.snippet || '')}</span></button>${isNew ? `<button type="button" class="mini-btn" data-gmail-archive="${esc(message.id)}" aria-label="Archive new message ${esc(subject)}">Archive new</button>` : '<span class="gmail-old-label">Read-only for existing mail</span>'}</article>`;
    }).join('');
  }
  function decodeBase64Url(value) {
    if (!value) return '';
    try {
      const binary = atob(String(value).replace(/-/g, '+').replace(/_/g, '/'));
      return new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
    } catch { return ''; }
  }
  function collectTextParts(part, out) {
    if (!part) return;
    const mime = String(part.mimeType || '').toLowerCase();
    if (mime === 'text/plain' && part.body?.data) out.push(decodeBase64Url(part.body.data));
    if (Array.isArray(part.parts)) part.parts.forEach(child => collectTextParts(child, out));
    if (mime === 'text/html' && part.body?.data && !out.length) {
      const html = decodeBase64Url(part.body.data);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      out.push(doc.body?.textContent || '');
    }
  }
  async function openMessage(id) {
    if (!accessToken) return;
    activeMessageId = id;
    renderInbox();
    const host = $('#gmailMessageReader');
    host.innerHTML = '<div class="empty-inline">Loading message…</div>';
    try {
      const message = await apiRequest(`messages/${encodeURIComponent(id)}`, { params: { format: 'full' } });
      const textParts = [];
      collectTextParts(message.payload, textParts);
      const body = textParts.join('\n').trim() || message.snippet || 'No plain-text message body was provided.';
      const subject = header(message, 'Subject') || '(no subject)';
      const sender = header(message, 'From') || 'Sender not provided';
      const received = new Date(Number(message.internalDate) || Date.now()).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
      const isNew = Number(message.internalDate) > settings.connectedAtMs;
      host.innerHTML = `<div class="gmail-reader-head"><div><span class="eyebrow">${isNew ? 'NEW · AFTER CONNECTION' : 'EXISTING MAIL · READ ONLY FOR ORGANIZATION'}</span><h3>${esc(subject)}</h3><small>From ${esc(sender)} · ${esc(received)}</small></div>${isNew ? `<button type="button" class="mini-btn" data-gmail-archive="${esc(message.id)}">Archive new message</button>` : ''}</div><pre class="gmail-message-body">${esc(body)}</pre>`;
    } catch (error) {
      host.innerHTML = `<div class="empty-inline">Could not open this message: ${esc(error.message)}</div>`;
    }
  }
  async function archiveNewMessage(id) {
    const message = inbox.find(item => item.id === id);
    if (!message || Number(message.internalDate) <= settings.connectedAtMs) {
      setStatus('Only messages received after this Gmail connection can be archived from this app.', 'error');
      return;
    }
    if (!confirm('Archive this new message? It will leave the Inbox but remain in Gmail.')) return;
    try {
      await apiRequest(`messages/${encodeURIComponent(id)}/modify`, { method: 'POST', body: { removeLabelIds: ['INBOX'] } });
      inbox = inbox.filter(item => item.id !== id);
      if (activeMessageId === id) { activeMessageId = ''; $('#gmailMessageReader').innerHTML = '<div class="empty-inline">Message archived. It remains in Gmail under All Mail.</div>'; }
      renderInbox();
      setStatus('Message archived in Gmail. It was not deleted.', 'connected');
    } catch (error) { setStatus(`Could not archive the message: ${error.message}`, 'error'); }
  }
  function base64(bytes) {
    let binary = '';
    for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return btoa(binary);
  }
  function base64Url(value) {
    return base64(new TextEncoder().encode(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function businessSignature() {
    return 'Swords of the Spirit Flooring\n(810) 525-6790\nhttps://sotsflooring.github.io/';
  }
  function composeMime(to, subject, body) {
    const safeTo = String(to || '').replace(/[\r\n]/g, '').trim();
    const safeSubject = String(subject || '').replace(/[\r\n]/g, '').trim();
    const encodedSubject = `=?UTF-8?B?${base64(new TextEncoder().encode(safeSubject))}?=`;
    return `To: ${safeTo}\r\nSubject: ${encodedSubject}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: 8bit\r\n\r\n${String(body || '')}`;
  }
  function draftPayload() {
    const to = String($('#gmailTo')?.value || '').trim();
    const subject = String($('#gmailSubject')?.value || '').trim();
    let body = String($('#gmailBody')?.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error('Enter a valid recipient email address.');
    if (!subject || !body) throw new Error('Enter both a subject and a message.');
    if (!body.includes('(810) 525-6790') || !body.includes('https://sotsflooring.github.io/')) body = `${body}\n\n${businessSignature()}`;
    return { to, subject, body, raw: base64Url(composeMime(to, subject, body)) };
  }
  async function saveDraft() {
    if (!accessToken) { setStatus('Connect Gmail before creating a Gmail draft.', 'error'); return; }
    try {
      const message = draftPayload();
      await apiRequest('drafts', { method: 'POST', body: { message: { raw: message.raw } } });
      $('#gmailBody').value = message.body;
      setStatus(`Draft saved in ${EXPECTED_EMAIL}. Nothing was sent.`, 'connected');
    } catch (error) { setStatus(`Draft was not saved: ${error.message}`, 'error'); }
  }
  function openSendReview() {
    if (!accessToken) { setStatus('Connect Gmail before sending.', 'error'); return; }
    try {
      const message = draftPayload();
      const preview = $('#gmailSendPreview');
      preview.innerHTML = `<div><b>To</b><span>${esc(message.to)}</span></div><div><b>Subject</b><span>${esc(message.subject)}</span></div><div><b>Message</b><pre>${esc(message.body)}</pre></div>`;
      $('#gmailReviewDialog').showModal();
    } catch (error) { setStatus(error.message, 'error'); }
  }
  async function sendReviewedMessage() {
    if (!accessToken) { setStatus('Gmail session ended. Reconnect before sending.', 'error'); $('#gmailReviewDialog').close(); return; }
    try {
      const message = draftPayload();
      await apiRequest('messages/send', { method: 'POST', body: { raw: message.raw } });
      $('#gmailReviewDialog').close();
      $('#gmailBody').value = '';
      setStatus(`Message sent from ${EXPECTED_EMAIL}.`, 'connected');
    } catch (error) { setStatus(`Message was not sent: ${error.message}`, 'error'); }
  }
  function schedulePoll() {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(async () => {
      if (accessToken && document.visibilityState === 'visible') await refreshInbox({ organizeFuture: true });
      schedulePoll();
    }, 180000);
  }
  function handleClick(event) {
    const button = event.target.closest('[data-gmail-action]');
    if (button) {
      event.preventDefault();
      if (button.dataset.gmailAction === 'connect') connect();
      else if (button.dataset.gmailAction === 'disconnect') disconnect();
      else if (button.dataset.gmailAction === 'refresh') refreshInbox({ organizeFuture: true });
      else if (button.dataset.gmailAction === 'save-draft') saveDraft();
      else if (button.dataset.gmailAction === 'send-review') openSendReview();
      else if (button.dataset.gmailAction === 'send-now') sendReviewedMessage();
      else if (button.dataset.gmailAction === 'close-review') $('#gmailReviewDialog').close();
      return;
    }
    const open = event.target.closest('[data-gmail-open]');
    if (open) { event.preventDefault(); openMessage(open.dataset.gmailOpen); return; }
    const archive = event.target.closest('[data-gmail-archive]');
    if (archive) { event.preventDefault(); archiveNewMessage(archive.dataset.gmailArchive); }
  }
  function handleChange(event) {
    if (event.target.id === 'gmailAutoLabelFuture') {
      settings.autoLabelFuture = Boolean(event.target.checked);
      persistSettings();
      setStatus(settings.autoLabelFuture ? 'Future-only auto-labeling is on while this app is open.' : 'Future-only auto-labeling is paused. Existing mail remains unchanged.', 'connected');
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('click', handleClick);
    document.addEventListener('change', handleChange);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && accessToken) refreshInbox({ organizeFuture: true }); });
    window.addEventListener('online', () => { if (accessToken) refreshInbox({ organizeFuture: true }); });
    setButtons();
    renderInbox();
    if (settings.email) setStatus(`Reconnect ${EXPECTED_EMAIL} to load messages. Tokens are not saved between page sessions.`, 'reauth');
  }

  const api = { EXPECTED_EMAIL, LABELS: LABELS.map(item => item.name), getConnectedEmail: () => accessToken ? EXPECTED_EMAIL : '', getFutureOnlyRules: () => ({ autoLabelFuture: settings.autoLabelFuture, connectedAtMs: settings.connectedAtMs }), getBusinessSignature: businessSignature };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SotsGmailIntegration = api;
})();
