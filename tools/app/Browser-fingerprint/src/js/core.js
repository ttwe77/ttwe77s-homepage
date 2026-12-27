/* ==========================================================================
   核心：工具函数 / 图标 / 迷你波形 / 主题 / 导航 / 导出
   ========================================================================== */

var $ = function (sel, root) {
  return (root || document).querySelector(sel);
};
var $$ = function (sel, root) {
  return Array.prototype.slice.call((root || document).querySelectorAll(sel));
};

var state = {
  scanAt: null,
  sections: {},
  sensors: {},
  sensitive: {},
  spares: []
};

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function has(obj, key) {
  return !!obj && key in obj;
}

function fmtNum(n, d) {
  var v = Number(n);
  if (!isFinite(v)) return '—';
  return d == null ? String(Math.round(v)) : v.toFixed(d);
}

function fmtBytes(bytes) {
  var b = Number(bytes);
  if (!isFinite(b) || b < 0) return '—';
  if (b < 1024) return b + ' B';
  var units = ['KB', 'MB', 'GB', 'TB'];
  var i = -1;
  do {
    b /= 1024;
    i++;
  } while (b >= 1024 && i < units.length - 1);
  return b.toFixed(b < 10 ? 2 : 1) + ' ' + units[i];
}

function pad2(n) {
  return (n < 10 ? '0' : '') + n;
}

function hhmmss(ms) {
  var s = Math.floor(ms / 1000);
  return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
}

function stamp(d) {
  return (
    d.getFullYear() +
    '-' + pad2(d.getMonth() + 1) +
    '-' + pad2(d.getDate()) +
    ' ' + pad2(d.getHours()) +
    ':' + pad2(d.getMinutes()) +
    ':' + pad2(d.getSeconds())
  );
}

/* FNV-1a 32 位，用于给指纹字符串出摘要 */
function hash32(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
  }
  return ('00000000' + h.toString(16)).slice(-8);
}

function hashOf(value) {
  return hash32(typeof value === 'string' ? value : JSON.stringify(value));
}

/* ---------- 页面片段 ---------- */
function tag(text, kind) {
  return '<span class="tag tag--' + (kind || 'muted') + '">' + esc(text) + '</span>';
}

function stateTag(ok, textOk, textNo) {
  return ok ? tag(textOk || '支持', 'ok') : tag(textNo || '不支持', 'muted');
}

function row(k, v, opts) {
  var o = opts || {};
  // 以标签开头的值由内部生成，直接按 HTML 插入
  var asHtml = o.html || /^<span class="tag/.test(String(v));
  var value = asHtml ? v : esc(v == null || v === '' ? '—' : v);
  var pre = o.tag ? tag(o.tag, o.tagKind) : '';
  var note = o.note ? '<span class="kv__note">' + esc(o.note) + '</span>' : '';
  return (
    '<div class="kv__row"><div class="kv__k">' + esc(k) + '</div>' +
    '<div class="kv__v">' + pre + value + note + '</div></div>'
  );
}

function rowsToPlain(rows) {
  var out = {};
  rows.forEach(function (r) {
    var div = document.createElement('div');
    div.innerHTML = r;
    var k = div.querySelector('.kv__k');
    var v = div.querySelector('.kv__v');
    if (k && v) out[k.textContent.trim()] = v.textContent.trim();
  });
  return out;
}

function renderRows(id, rows) {
  var host = document.getElementById(id);
  if (!host) return;
  host.innerHTML = rows.join('');
  var key = id.replace(/^kv-/, '');
  state.sections[key] = rowsToPlain(rows);
}

function setBadge(name, text, kind) {
  var host = document.querySelector('[data-badge="' + name + '"]');
  if (!host) return;
  host.innerHTML = text ? tag(text, kind || 'muted') : '';
}

function setChip(id, text, kind) {
  var el = document.getElementById(id);
  if (!el) return;
  el.className = 'tag' + (kind ? ' tag--' + kind : '');
  el.textContent = text;
}

/* ---------- 图标（3.10 内联 SVG） ---------- */
var ICONS = {
  fingerprint:
    '<path d="M12 3.5a8.5 8.5 0 0 0-8.5 8.5"/><path d="M12 3.5A8.5 8.5 0 0 1 20.5 12"/><path d="M8 20a12 12 0 0 0 .6-3.7 3.4 3.4 0 0 1 6.8 0c0 1.3.2 2.5.6 3.7"/><path d="M12 8.6a3.4 3.4 0 0 0-3.4 3.4c0 2.4-.4 4.6-1.2 6.5"/><path d="M15.4 12a3.4 3.4 0 0 0-3.4-3.4"/><path d="M17.8 18c.3-1.5.4-3 .4-4.5"/>',
  copy:
    '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  download:
    '<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  accel: '<path d="M3 12h4l2-5 3 10 2-5h7"/>',
  gyro:
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V8"/><path d="M20.5 12H16"/><path d="m9 15 3-3 3 3"/>',
  compass:
    '<circle cx="12" cy="12" r="9"/><path d="m15.2 8.8-1.9 4.5-4.5 1.9 1.9-4.5z"/>',
  magnet:
    '<path d="M6 4v7a6 6 0 0 0 12 0V4"/><path d="M6 9h4"/><path d="M14 9h4"/>',
  light:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
  proximity:
    '<path d="M4.5 8.5a10 10 0 0 1 0 7"/><path d="M8 6.5a14 14 0 0 1 0 11"/><circle cx="16.5" cy="12" r="3.2"/>',
  vibrate:
    '<rect x="7.5" y="4" width="9" height="16" rx="2"/><path d="M3.5 9v6M20.5 9v6"/>',
  battery:
    '<rect x="2" y="7.5" width="17" height="9" rx="2"/><path d="M21.5 11v2"/><path d="M5 10.5h7v3H5z" fill="currentColor" stroke="none"/>',
  network:
    '<path d="M4 9a12 12 0 0 1 16 0"/><path d="M7 12.6a8 8 0 0 1 10 0"/><path d="M10 16a4 4 0 0 1 4 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/>',
  gamepad:
    '<rect x="2" y="7" width="20" height="10" rx="5"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="15.5" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="18" cy="13.5" r="1" fill="currentColor" stroke="none"/>',
  bluetooth: '<path d="M7.5 7.5 16.5 16.5 12 20V4l4.5 3.5L7.5 16.5"/>',
  usb:
    '<path d="M12 21V5"/><path d="m9 8 3-3 3 3"/><circle cx="12" cy="21" r="1.3"/><path d="M12 13.5 17 15v2"/><rect x="15.5" y="17" width="3" height="3" rx="1"/><path d="M12 16 7 17.6v1.9"/><rect x="5.5" y="19.5" width="3" height="2.5" rx="1"/>',
  serial:
    '<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 12h.01M11 12h.01M15 12h.01M19 12h.01"/>',
  hid:
    '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  nfc:
    '<path d="M6 8.5a8.5 8.5 0 0 1 0 7"/><path d="M10 6.5a13.5 13.5 0 0 1 0 11"/><rect x="15" y="6" width="5" height="12" rx="1.6"/>',
  mic:
    '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>',
  camera:
    '<path d="M4 7.5h3l2-2h6l2 2h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.4"/>',
  pin:
    '<path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>'
};

function icon(name, size) {
  var p = ICONS[name] || ICONS.fingerprint;
  var s = size || 18;
  return (
    '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' + p + '</svg>'
  );
}

/* ---------- 迷你波形 ---------- */
function Spark(canvas, series, opts) {
  this.canvas = canvas;
  this.ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  this.series = series || [{ label: '值' }];
  this.max = (opts && opts.max) || 110;
  this.data = this.series.map(function () {
    return [];
  });
  this.auto = !opts || opts.auto !== false;
  this.yMin = opts && opts.yMin;
  this.yMax = opts && opts.yMax;
  this.resize();
  var self = this;
  if (window.ResizeObserver) {
    this.ro = new ResizeObserver(function () {
      self.resize();
      self.draw();
    });
    this.ro.observe(canvas);
  }
}

Spark.prototype.resize = function () {
  if (!this.ctx) return;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var rect = this.canvas.getBoundingClientRect();
  this.w = Math.max(24, Math.round(rect.width || 240));
  this.h = Math.max(24, Math.round(rect.height || 48));
  this.canvas.width = Math.round(this.w * dpr);
  this.canvas.height = Math.round(this.h * dpr);
  this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
};

Spark.prototype.push = function (values) {
  var self = this;
  values.forEach(function (v, i) {
    var n = Number(v);
    if (!isFinite(n) || !self.data[i]) return;
    self.data[i].push(n);
    if (self.data[i].length > self.max) self.data[i].shift();
  });
  this.draw();
};

Spark.prototype.reset = function () {
  this.data = this.series.map(function () {
    return [];
  });
  this.draw();
};

Spark.prototype.draw = function () {
  var ctx = this.ctx;
  if (!ctx || !this.w) return;
  var w = this.w;
  var h = this.h;
  var css = getComputedStyle(document.documentElement);
  var cBorder = css.getPropertyValue('--color-border').trim() || '#ededed';
  var cmap = [
    css.getPropertyValue('--color-primary').trim() || '#21a5e3',
    css.getPropertyValue('--color-accent').trim() || '#4454f8',
    css.getPropertyValue('--color-success').trim() || '#169b5b'
  ];

  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = cBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h - 0.5);
  ctx.lineTo(w, h - 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, Math.round(h / 2) + 0.5);
  ctx.lineTo(w, Math.round(h / 2) + 0.5);
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.globalAlpha = 1;

  var min = Infinity;
  var max = -Infinity;
  this.data.forEach(function (arr) {
    arr.forEach(function (v) {
      if (v < min) min = v;
      if (v > max) max = v;
    });
  });
  if (!isFinite(min)) return;

  if (this.auto) {
    var span = max - min;
    if (span < 1e-6) {
      span = Math.max(1, Math.abs(max) * 0.2);
      min = max - span / 2;
      max = max + span / 2;
    } else {
      min -= span * 0.12;
      max += span * 0.12;
    }
  } else {
    if (isFinite(this.yMin)) min = this.yMin;
    if (isFinite(this.yMax)) max = this.yMax;
    if (max - min < 1e-6) max = min + 1;
  }

  var pad = 4;
  var self = this;
  this.data.forEach(function (arr, idx) {
    if (arr.length < 2) return;
    var step = w / (self.max - 1);
    var offset = w - (arr.length - 1) * step;
    ctx.beginPath();
    arr.forEach(function (v, i) {
      var x = offset + i * step;
      var y = h - pad - ((v - min) / (max - min)) * (h - pad * 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = cmap[idx % cmap.length];
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  });
};

/* ---------- 轻提示 4.6 ---------- */
var toastTimer = null;
function toast(msg) {
  var el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    el.classList.remove('is-visible');
  }, 1800);
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(function () {
      legacyCopy(text);
    });
  }
  legacyCopy(text);
  return Promise.resolve();
}

function legacyCopy(text) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch (e) {}
  document.body.removeChild(ta);
}

/* ---------- 主题 4.10 ---------- */
function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme, persist) {
  document.documentElement.classList.add('theme-swapping');
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
  if (persist) {
    try {
      localStorage.setItem('bf-theme', theme);
    } catch (e) {}
  }
  var btn = $('#btn-theme');
  if (btn) {
    var label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
  }
  setTimeout(function () {
    document.documentElement.classList.remove('theme-swapping');
    redrawSparks();
  }, 260);
}

var sparkInstances = [];
function registerSpark(sp) {
  sparkInstances.push(sp);
  return sp;
}
function redrawSparks() {
  sparkInstances.forEach(function (sp) {
    try {
      sp.draw();
    } catch (e) {}
  });
}

/* ---------- 导航与滚动 ---------- */
function initNav() {
  var links = $$('#side-nav .side__link');
  var sections = links
    .map(function (a) {
      return document.querySelector(a.getAttribute('href'));
    })
    .filter(Boolean);

  function setActive(id) {
    links.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('href') === '#' + id);
    });
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(
      function (entries) {
        var best = null;
        entries.forEach(function (en) {
          if (en.isIntersecting && (!best || en.intersectionRatio > best.intersectionRatio)) best = en;
        });
        if (best) setActive(best.target.id);
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: [0.05, 0.3, 0.6] }
    );
    sections.forEach(function (s) {
      io.observe(s);
    });
  }

  links.forEach(function (a) {
    a.addEventListener('click', function (e) {
      var target = document.querySelector(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActive(target.id);
      history.replaceState(null, '', a.getAttribute('href'));
    });
  });

  var toTop = $('#to-top');
  var onScroll = function () {
    toTop.classList.toggle('is-visible', window.scrollY > 420);
    $('#topbar').classList.toggle('is-compact', window.scrollY > 120);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ---------- 导出 ---------- */
function buildReport() {
  return {
    meta: {
      tool: 'Browser Fingerprint',
      generatedAt: new Date().toISOString(),
      url: location.href,
      userAgent: navigator.userAgent,
      origin: location.origin
    },
    sections: state.sections,
    sensors: state.sensors,
    sensitivePermissions: state.sensitive
  };
}

function initExport() {
  $('#btn-copy-json').addEventListener('click', function () {
    var text = JSON.stringify(buildReport(), null, 2);
    copyText(text).then(function () {
      toast('完整报告已复制到剪贴板');
    });
  });

  $('#btn-export').addEventListener('click', function () {
    var now = new Date();
    var name =
      'browser-fingerprint-' +
      now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '-' +
      pad2(now.getHours()) + pad2(now.getMinutes()) + '.json';
    var blob = new Blob([JSON.stringify(buildReport(), null, 2)], {
      type: 'application/json'
    });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 400);
    toast('已导出 ' + name);
  });
}

/* ---------- 运行时长 4.18 ---------- */
function initClock() {
  var t0 = Date.now();
  var tick = function () {
    var text = hhmmss(Date.now() - t0);
    var a = $('#run-time');
    var b = $('#foot-run');
    if (a) a.textContent = text;
    if (b) b.textContent = text;
  };
  tick();
  setInterval(tick, 1000);
}

/* ---------- 启动 ---------- */
function boot() {
  state.scanAt = new Date();

  $$('[data-icon]').forEach(function (node) {
    node.innerHTML = icon(node.getAttribute('data-icon'), 16);
  });

  initNav();
  initExport();
  initClock();

  $('#btn-theme').addEventListener('click', function () {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
    toast(currentTheme() === 'dark' ? '已切换到深色模式' : '已切换到浅色模式');
  });
  applyTheme(currentTheme(), false);

  // 系统主题跟随（用户未手动选择时）
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function (e) {
      var saved = null;
      try {
        saved = localStorage.getItem('bf-theme');
      } catch (err) {}
      if (!saved) applyTheme(e.matches ? 'dark' : 'light', false);
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  var scanEl = $('#scan-time');
  if (scanEl) scanEl.textContent = stamp(state.scanAt);

  // 任一 kv 值点击即可复制
  document.addEventListener('click', function (e) {
    var v = e.target.closest ? e.target.closest('.kv__v') : null;
    if (!v || v.querySelector('canvas, img, button, a')) return;
    var text = v.textContent.trim();
    if (!text || text === '—') return;
    copyText(text).then(function () {
      toast('已复制：' + (text.length > 26 ? text.slice(0, 26) + '…' : text));
    });
  });

  // 小屏收起顶栏装饰
  var compactOnLoad = function () {
    $('#topbar').classList.toggle('is-compact', window.scrollY > 120 || window.innerWidth < 760);
  };
  compactOnLoad();
  window.addEventListener('resize', compactOnLoad);

  collectAll();
  renderSensors();
  initSensitiveCards();
}

document.addEventListener('DOMContentLoaded', boot);
