// ==UserScript==
// @name         ShinyColors Panen Atlas my_page
// @namespace    craxid/ShinyColorsID
// @version      1.2.1
// @description  Menangkap peta frame + gambar semua atlas parts game untuk patch ShinyColorsID. Versi 1.2.1: tambah lencana status diagnostik di layar (require/aoba/atlas/unduhan) supaya titik macetnya kelihatan. Versi 1.2: filter dibuka ke semua atlas parts (bukan cuma my_page), gambar atlas ikut diunduh sebagai PNG, berkas frame dikirim ulang tiap ada atlas baru yang stabil.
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
    dlTotal++;
    dlQueue.push({ name: name, blob: blob });
    pumpQueue();
  }
  var dlTotal = 0;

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

  function sanitize(s) {
    return s.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120);
  }

  // ---------- ekspor gambar atlas sebagai PNG (sekali per atlas) ----------
  var imagesSent = {};
  function exportImage(key, bt) {
    if (imagesSent[key]) return;
    imagesSent[key] = true;
    try {
      var src = bt.source;
      if (!src) return;
      var w = bt.realWidth || bt.width;
      var h = bt.realHeight || bt.height;
      if (!w || !h) return;
      var cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      var cx = cv.getContext('2d');
      cx.drawImage(src, 0, 0, w, h);
      cv.toBlob(function (b) {
        if (b) queueDownload('panen_atlas_' + sanitize(key) + '.png', b);
      }, 'image/png');
    } catch (e) {}
  }

  // ---------- kumpulkan frame semua atlas parts ----------
  var collected = {};   // key -> {size, frames}
  var lastCount = {};   // key -> jumlah frame terakhir
  var stableTicks = {}; // key -> berapa detik jumlahnya tidak berubah

  function collect(aoba) {
    var btc = aoba.utils && aoba.utils.BaseTextureCache;
    var tc = aoba.utils && aoba.utils.TextureCache;
    if (!btc || !tc) return;
    Object.keys(btc).forEach(function (key) {
      if (key.indexOf('parts') < 0) return;
      if (key.indexOf('.json') < 0) return;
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
        var isNew = !collected[key];
        collected[key] = {
          size: { w: bt.realWidth || bt.width, h: bt.realHeight || bt.height },
          frames: frames
        };
        if (isNew) exportImage(key, bt);
      }
    });
  }

  // ---------- kirim berkas frame; kirim ulang bila ada atlas baru ----------
  var sendCount = 0;
  var sentKeys = 0;
  function maybeSend() {
    var n = Object.keys(collected).length;
    if (!n || n === sentKeys) return;
    sentKeys = n;
    sendCount++;
    var name = sendCount === 1 ? 'panen_frames.json' : 'panen_frames_' + sendCount + '.json';
    var payload = { atlases: collected, when: new Date().toISOString() };
    queueDownload(name, new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' }));
    badge('Data frame terunduh: ' + name + ' (' + n + ' atlas)', 20000);
  }

  // ---------- lencana status diagnostik (selalu tampil selama skrip jalan) ----------
  var lastStatus = '';
  function statusBadge() {
    var n = Object.keys(collected).length;
    var txt = 'Panen v1.2.1 | require: ' + (_require ? 'OK' : 'belum') +
      ' | aoba: ' + (aobaCache ? 'OK' : 'belum') +
      ' | atlas: ' + n + ' | unduhan: ' + dlTotal;
    if (txt === lastStatus) return;
    try {
      var d = document.getElementById('panen-status');
      if (!d) {
        d = document.createElement('div');
        d.id = 'panen-status';
        d.style.cssText = 'position:fixed;bottom:8px;left:50%;transform:translateX(-50%);z-index:999999;background:#222;color:#7dff8a;font-size:13px;padding:6px 10px;border-radius:8px;font-family:monospace;white-space:nowrap;';
        document.documentElement.appendChild(d);
      }
      d.textContent = txt;
      lastStatus = txt;
    } catch (e) {}
  }

  // ---------- putaran utama ----------
  var aobaCache = null;
  var ticks = 0;
  var timer = setInterval(function () {
    ticks++;
    if (ticks > 1800) { clearInterval(timer); return; }
    try {
      if (!aobaCache) aobaCache = findAoba();
      if (aobaCache) {
        collect(aobaCache);
        maybeSend();
      }
      statusBadge();
    } catch (e) {}
  }, 1000);
})();
