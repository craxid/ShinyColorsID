// ==UserScript==
// @name         ShinyColors Panen Atlas my_page
// @namespace    craxid/ShinyColorsID
// @version      1.1.0
// @description  Menangkap peta frame atlas my_page versi game saat ini untuk patch ShinyColorsID. Versi 1.1: hanya data frame, satu berkas gabungan, unduhan diberi jeda agar tidak tertelan browser.
// @author       craxid
// @match        https://shinycolors.enza.fun/*
// @updateURL    https://hxa.my.id/ShinyColorsID/harvest.user.js
// @downloadURL  https://hxa.my.id/ShinyColorsID/harvest.user.js
// @run-at       document-start
// @grant        unsafeWindow
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  // ---------- tangkap require webpack game (cara yang sama seperti patch EN) ----------
  var _require = null;
  var originFreeze = Object.freeze;
  Object.freeze = new Proxy(originFreeze, {
    apply: function (target, self, args) { return args[0]; }
  });
  var originCall = Function.prototype.call;
  var requireRe = /^function\s\w\((\w)\){var\s(\w)=(\w)\[\1\];if\(void\s0!==\2\)return\s\2\.exports;var\s(\w)=\3\[\1\]={id:\1,loaded:!1,exports:{}};return\s\w\[\1\]\.call\(\4\.exports,\4,\4\.exports,\w\),\4\.loaded=!0,\4\.exports}$/;
  Function.prototype.call = new Proxy(originCall, {
    apply: function (target, self, args) {
      try {
        if (args && args[3] && args[3].toString && requireRe.test(args[3].toString())) {
          _require = args[3];
          Function.prototype.call = originCall;
        }
      } catch (e) {}
      return Reflect.apply(target, self, args);
    }
  });

  var AOBA_ID = 77528;
  function findAoba() {
    if (!_require) return null;
    for (var d = 0; d <= 60; d++) {
      var ids = d === 0 ? [AOBA_ID] : [AOBA_ID + d, AOBA_ID - d];
      for (var k = 0; k < ids.length; k++) {
        try {
          var m = _require(ids[k]);
          if (m && m.loaders && m.Text && m.BLEND_MODES) return m;
        } catch (e) {}
      }
    }
    return null;
  }

  // ---------- antrean unduhan berjeda (satu klik tiap 1,2 detik) ----------
  var dlQueue = [];
  var dlBusy = false;
  function pumpQueue() {
    if (dlBusy || !dlQueue.length) return;
    dlBusy = true;
    var item = dlQueue.shift();
    try {
      var url = URL.createObjectURL(item.blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = item.name;
      document.documentElement.appendChild(a);
      a.click();
      setTimeout(function () {
        try { URL.revokeObjectURL(url); a.remove(); } catch (e) {}
      }, 4000);
    } catch (e) {}
    setTimeout(function () { dlBusy = false; pumpQueue(); }, 1200);
  }
  function queueDownload(name, blob) {
    dlQueue.push({ name: name, blob: blob });
    pumpQueue();
  }

  function badge(text, lama) {
    try {
      var old = document.getElementById('panen-badge');
      if (old) old.remove();
      var d = document.createElement('div');
      d.id = 'panen-badge';
      d.textContent = text;
      d.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:999999;background:#0a7d3b;color:#fff;font-size:15px;padding:8px 14px;border-radius:8px;font-family:sans-serif;';
      document.documentElement.appendChild(d);
      setTimeout(function () { try { d.remove(); } catch (e) {} }, lama || 12000);
    } catch (e) {}
  }

  // ---------- kumpulkan frame semua atlas my_page ----------
  var collected = {};   // key -> {size, frames}
  var lastCount = {};   // key -> jumlah frame terakhir
  var stableTicks = {}; // key -> berapa detik jumlahnya tidak berubah
  var framesSent = false;

  function collect(aoba) {
    var btc = aoba.utils && aoba.utils.BaseTextureCache;
    var tc = aoba.utils && aoba.utils.TextureCache;
    if (!btc || !tc) return;
    Object.keys(btc).forEach(function (key) {
      if (key.indexOf('my_page') < 0) return;
      if (key.indexOf('parts.json') < 0 && key.indexOf('parts_pop') < 0 && key.indexOf('parts_fes') < 0) return;
      var bt = btc[key];
      if (!bt) return;
      var frames = {};
      Object.keys(tc).forEach(function (tk) {
        try {
          var tex = tc[tk];
          if (tex && tex.baseTexture === bt && tex.frame && tk.indexOf('.png') >= 0 && tk.indexOf('/assets/') !== 0) {
            frames[tk] = {
              frame: { x: tex.frame.x, y: tex.frame.y, w: tex.frame.width, h: tex.frame.height },
              orig: tex.orig ? { w: tex.orig.width, h: tex.orig.height } : null,
              trim: tex.trim ? { x: tex.trim.x, y: tex.trim.y, w: tex.trim.width, h: tex.trim.height } : null,
              rotate: tex.rotate || 0
            };
          }
        } catch (e) {}
      });
      var n = Object.keys(frames).length;
      if (!n) return;
      if (lastCount[key] === n) {
        stableTicks[key] = (stableTicks[key] || 0) + 1;
      } else {
        lastCount[key] = n;
        stableTicks[key] = 0;
      }
      if (stableTicks[key] >= 4) {
        collected[key] = {
          size: { w: bt.realWidth || bt.width, h: bt.realHeight || bt.height },
          frames: frames
        };
      }
    });
  }

  function maybeSend() {
    if (framesSent) return;
    var mainKey = Object.keys(collected).filter(function (k) { return k.indexOf('parts.json') >= 0; })[0];
    if (!mainKey) return;
    framesSent = true;
    var payload = { atlases: collected, when: new Date().toISOString() };
    queueDownload('panen_frames.json', new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' }));
    badge('Data frame terunduh: panen_frames.json', 20000);
  }

  // ---------- putaran utama ----------
  var aobaCache = null;
  var ticks = 0;
  var timer = setInterval(function () {
    ticks++;
    if (ticks > 900) { clearInterval(timer); return; }
    try {
      if (!aobaCache) aobaCache = findAoba();
      if (aobaCache) {
        collect(aobaCache);
        maybeSend();
      }
    } catch (e) {}
  }, 1000);
})();
