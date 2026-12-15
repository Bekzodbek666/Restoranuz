'use strict';
if (window.isSecureContext && /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./offline.js').catch(error => {
    console.warn('Офлайн-режим Restoranuz недоступен:', error);
  });
}
