'use strict';

const CACHE_NAME = 'sots-flooring-company-os-v6';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './ui-overhaul.css?v=sots-mobile-20261231-v3',
  './access-gate.js',
  './pricing-data.js?v=company-os-20261231-v2',
  './drive-config.js',
  './drive-sync.js',
  './job-message.js?v=office-job-message-20261230-v3',
  './gmail-integration.js?v=sots-gmail-20261231-v4',
  './business-migrations.js',
  './business-systems.js?v=company-os-20261231-v3',
  './company-assistant.js?v=company-os-20261231-v3',
  './app.js?v=company-os-20261231-v4',
  './logo.webp',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
const STATIC_PATHS = [
  '/index.html', '/styles.css', '/ui-overhaul.css', '/access-gate.js', '/pricing-data.js',
  '/drive-config.js', '/drive-sync.js', '/job-message.js', '/gmail-integration.js', '/business-migrations.js', '/business-systems.js',
  '/company-assistant.js', '/app.js', '/logo.webp', '/manifest.webmanifest',
  '/icons/icon-192.png', '/icons/icon-512.png'
];
const SCOPE_URL = new URL(self.registration.scope);
const INDEX_URL = new URL('./index.html', SCOPE_URL).href;
const ROOT_URL = new URL('./', SCOPE_URL).href;
const STATIC_FILES = new Set(STATIC_PATHS.map(path => new URL(`.${path}`, SCOPE_URL).pathname));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('sots-flooring-company-os-') && key !== CACHE_NAME).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(INDEX_URL, copy));
      }
      return response;
    }).catch(async () => (await caches.match(INDEX_URL)) || (await caches.match(ROOT_URL))));
    return;
  }

  if (!STATIC_FILES.has(url.pathname)) return;
  event.respondWith(caches.match(request, { ignoreSearch: true }).then(cached => {
    if (cached) return cached;
    return fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    });
  }));
});
