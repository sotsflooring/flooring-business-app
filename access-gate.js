(() => {
  'use strict';
  const SESSION_KEY = 'sots-flooring-access-granted-v1';
  const SALT_HEX = '36f32b7b0899ac95bec235922c885cd4';
  const EXPECTED_HEX = 'fa8fa884fea10ac8bdf3a758c0d775a68a513c24d796d0ea169584e7416a4cdc';
  const ITERATIONS = 300000;
  const gate = document.getElementById('pinGate');
  const form = document.getElementById('pinForm');
  const input = document.getElementById('accessPin');
  const status = document.getElementById('pinStatus');
  const submit = document.getElementById('pinSubmit');
  const app = document.querySelector('.app-shell');
  const fromHex = hex => Uint8Array.from(hex.match(/.{2}/g), byte => parseInt(byte, 16));
  const toHex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  const unlock = () => {
    sessionStorage.setItem(SESSION_KEY, '1');
    document.body.classList.remove('pin-locked');
    app.setAttribute('aria-hidden', 'false');
    gate.hidden = true;
  };
  const matches = async pin => {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:fromHex(SALT_HEX),iterations:ITERATIONS}, key, 256);
    return toHex(new Uint8Array(bits)) === EXPECTED_HEX;
  };
  if (sessionStorage.getItem(SESSION_KEY) === '1') unlock();
  else {
    app.setAttribute('aria-hidden', 'true');
    input.focus();
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const pin = input.value.trim();
    if (!/^\d{4}$/.test(pin)) {
      status.textContent = 'Enter the four-digit PIN.';
      input.focus();
      return;
    }
    submit.disabled = true;
    status.textContent = 'Checking…';
    try {
      if (await matches(pin)) unlock();
      else {
        status.textContent = 'That PIN did not match. Try again.';
        input.select();
      }
    } catch {
      status.textContent = 'PIN check is unavailable in this browser.';
    } finally {
      submit.disabled = false;
    }
  });
})();
