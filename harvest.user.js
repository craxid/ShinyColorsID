// ==UserScript==
// @name         ShinyColors Panen Atlas my_page
// @namespace    craxid/ShinyColorsID
// @version      1.0.0
// @description  Menangkap atlas layar utama (my_page) versi game saat ini: gambar asli, peta frame, dan nomor versi. Untuk keperluan patch ShinyColorsID.
// @author       craxid
// @match        https://shinycolors.enza.fun/*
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

  var AOBA_ID = 77528; // dari manifest patch (moduleId AOBA build game saat ini)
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

  // ---------- catat URL asli resource my_page (isinya nomor versi terbaru) ----------
  var seenUrls = {};
  var hooked = false;
  function hookResource(aoba) {
    if (hooked) return;
    hooked = true;
    try {
      aoba.loaders.Resource.prototype = Object.assign({}, aoba.loaders.Resource.prototype);
      var orig = aoba.loaders.Resource.prototype._loadElement;
      aoba.loaders.Resource.prototype._loadElement = function (type) {
        try {
          if (this.name && this.name.indexOf('my_page') >= 0) {
            seenUrls[this.name] = this.url;
          }
        } catch (e) {}
        return orig.call(this, type);
      };
    } catch (e) {}
  }

  // ---------- unduh berkas ----------
  function download(name, blob) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.documentElement.appendChild(a);
      a.click();
      setTimeout(function () {
        try { URL.revokeObjectURL(url); a.remove(); } catch (e) {}
      }, 5000);
    } catch (e) {}
  }

  function safeName(key) {
    var s = String(key).replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    return 'panen_' + s.slice(-64);
  }

  function badge(text) {
    try {
      var old = document.getElementById('panen-badge');
      if (old) old.remove();
      var d = document.createElement('div');
      d.id = 'panen-badge';
      d.textContent = text;
      d.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:999999;background:#0a7d3b;color:#fff;font-size:15px;padding:8px 14px;border-radius:8px;font-family:sans-serif;';
      document.documentElement.appendChild(d);
      setTimeout(function () { try { d.remove(); } catch (e) {} }, 12000);
    } catch (e) {}
  }

  // ---------- panen satu atlas ----------
  var doneMap = {};
  function harvest(key, bt, frames) {
    var src = bt.source;
    var w = (src && (src.naturalWidth || src.width)) || bt.realWidth || bt.width;
    var h = (src && (src.naturalHeight || src.height)) || bt.realHeight || bt.height;
    if (!src || !w || !h) return;
    var base = safeName(key);
    try {
      var cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      var ctx = cv.getContext('2d');
      ctx.drawImage(src, 0, 0);
      if (cv.toBlob) {
        cv.toBlob(function (blob) { if (blob) download(base + '.png', blob); }, 'image/png');
      } else {
        var a = document.createElement('a');
        a.href = cv.toDataURL('image/png');
        a.download = base + '.png';
        document.documentElement.appendChild(a);
        a.click();
        setTimeout(function () { try { a.remove(); } catch (e) {} }, 5000);
      }
    } catch (e) {}
    var data = {
      key: key,
      size: { w: w, h: h },
      urls: seenUrls,
      frames: frames,
      when: new Date().toISOString()
    };
    download(base + '.json', new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    badge('Atlas tertangkap: ' + key);
  }

  function scan(aoba) {
    var btc = aoba.utils && aoba.utils.BaseTextureCache;
    var tc = aoba.utils && aoba.utils.TextureCache;
    if (!btc || !tc) return;
    Object.keys(btc).forEach(function (key) {
      if (key.indexOf('my_page') < 0 || doneMap[key]) return;
      var bt = btc[key];
      if (!bt || !bt.source) return;
      var frames = {};
      Object.keys(tc).forEach(function (tk) {
        try {
          var tex = tc[tk];
          if (tex && tex.baseTexture === bt && tex.frame) {
            frames[tk] = {
              frame: { x: tex.frame.x, y: tex.frame.y, w: tex.frame.width, h: tex.frame.height },
              orig: tex.orig ? { w: tex.orig.width, h: tex.orig.height } : null,
              trim: tex.trim ? { x: tex.trim.x, y: tex.trim.y, w: tex.trim.width, h: tex.trim.height } : null,
              rotate: tex.rotate || 0
            };
          }
        } catch (e) {}
      });
      if (!Object.keys(frames).length) return; // frame belum terdaftar, tunggu putaran berikutnya
      doneMap[key] = true;
      harvest(key, bt, frames);
    });
  }

  // ---------- putaran utama ----------
  var aobaCache = null;
  var ticks = 0;
  var timer = setInterval(function () {
    ticks++;
    if (ticks > 900) { clearInterval(timer); return; } // berhenti sendiri sesudah 15 menit
    try {
      if (!aobaCache) aobaCache = findAoba();
      if (aobaCache) {
        hookResource(aobaCache);
        scan(aobaCache);
      }
    } catch (e) {}
  }, 1000);
})();
