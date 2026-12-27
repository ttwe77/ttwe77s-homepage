/* ==========================================================================
   分区 01–06：页面 / 浏览器 / 显示 / 硬件 / 网络 / 存储
   ========================================================================== */

function safe(fn, fallback) {
  try {
    return fn();
  } catch (e) {
    return fallback;
  }
}

function yn(v) {
  return v ? '是' : '否';
}

async function collectAll() {
  try { collectNavigation(); } catch (e) {}
  try { await collectBrowser(); } catch (e) {}
  try { collectDisplay(); } catch (e) {}
  try { await collectHardware(); } catch (e) {}
  try { collectNetwork(); } catch (e) {}
  try { await collectStorage(); } catch (e) {}
  try { await collectPermissionState(); } catch (e) {}
  try { await collectFingerprint(); } catch (e) {}
  try { collectInference(); } catch (e) {}
  try { updateChips(); } catch (e) {}
}

/* ---------- 01 页面与导航 ---------- */
function collectNavigation() {
  var nav = null;
  try {
    nav = performance.getEntriesByType('navigation')[0];
  } catch (e) {}

  var offsetMin = -new Date().getTimezoneOffset();
  var offStr =
    'UTC' + (offsetMin >= 0 ? '+' : '−') +
    Math.floor(Math.abs(offsetMin) / 60) +
    ':' + pad2(Math.abs(offsetMin) % 60);

  var tz = safe(function () {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }, '—');

  var rows = [
    row('完整 URL', location.href),
    row('Origin', location.origin),
    row('协议 Protocol', location.protocol),
    row('主机 Host', location.host || '（本地文件）'),
    row('路径 Path', location.pathname),
    row('查询串 Search', location.search || '（空）'),
    row('哈希 Hash', location.hash || '（空）'),
    row('来源 Referrer', document.referrer || '（无）'),
    row('文档标题', document.title),
    row('字符集', document.characterSet + ' / ' + (document.inputEncoding || '—')),
    row('文档模式', document.compatMode),
    row('就绪状态', document.readyState),
    row('可见性', document.visibilityState + (document.hidden ? '（已隐藏）' : '（前台）')),
    row('导航类型', nav ? nav.type : '—', { note: nav ? '重定向次数 ' + nav.redirectCount : '' }),
    row('历史条目数', String(history.length)),
    row('浏览器语言', navigator.language),
    row('语言偏好', (navigator.languages || []).join(' · ') || '—'),
    row('时区', tz, { note: offStr }),
    row('安全上下文', isSecureContext ? '是（HTTPS / localhost / file）' : '否（明文 HTTP）', {
      tag: isSecureContext ? '安全' : '不安全',
      tagKind: isSecureContext ? 'ok' : 'danger'
    }),
    row('跨源隔离', yn(window.crossOriginIsolated)),
    row('Cookie 启用', yn(navigator.cookieEnabled)),
    row('Do Not Track', navigator.doNotTrack || safe(function () { return navigator.msDoNotTrack; }, null) || '未设置'),
    row('顶层窗口', yn(window.top === window.self)),
    row('文档节点数', String(document.querySelectorAll('*').length)),
    row('最后修改', document.lastModified || '—')
  ];

  renderRows('kv-navigation', rows);
  setBadge('navigation', isSecureContext ? 'SECURE' : 'INSECURE', isSecureContext ? 'ok' : 'danger');
}

/* ---------- 02 浏览器自述 ---------- */
async function collectBrowser() {
  var ua = navigator.userAgent;
  var uad = navigator.userAgentData;
  var rows = [];

  if (uad && uad.brands) {
    var brands = uad.brands
      .map(function (b) {
        return b.brand + ' ' + b.version;
      })
      .join(' · ');
    rows.push(row('UA-CH 品牌', brands || '—'));
    rows.push(row('UA-CH 移动端', yn(uad.mobile)));
    rows.push(row('UA-CH 平台', uad.platform || '—'));
  }

  rows.push(row('User Agent', ua));
  rows.push(row('appName', navigator.appName));
  rows.push(row('appVersion', navigator.appVersion));
  rows.push(row('appCodeName', navigator.appCodeName));
  rows.push(row('product', navigator.product + (navigator.productSub ? ' / ' + navigator.productSub : '')));
  rows.push(row('vendor', navigator.vendor || '—'));
  rows.push(row('platform', navigator.platform || '—'));
  rows.push(row('oscpu / buildID', navigator.oscpu || navigator.buildID || '—（Chromium 系不暴露）'));
  rows.push(row('WebDriver 标记', navigator.webdriver ? 'true（自动化环境）' : 'false', {
    tag: navigator.webdriver ? '自动化' : '常规',
    tagKind: navigator.webdriver ? 'warn' : 'ok'
  }));
  rows.push(row('PDF 查看器', yn(navigator.pdfViewerEnabled)));
  rows.push(row('插件数量', String((navigator.plugins || []).length), {
    note: (navigator.plugins || []).length
      ? Array.prototype.map.call(navigator.plugins, function (p) { return p.name; }).join(' · ')
      : 'Chromium 已把插件列表固定在 PDF 等少数条目'
  }));
  rows.push(row('MIME 类型数', String((navigator.mimeTypes || []).length)));
  rows.push(row('Cookie 启用', yn(navigator.cookieEnabled)));
  rows.push(row('WebDriver / 自动化', navigator.webdriver ? '是' : '否'));
  rows.push(row('已弃用字符集接口', typeof document.charset === 'string' ? document.charset : '—'));

  var he = null;
  if (uad && typeof uad.getHighEntropyValues === 'function') {
    try {
      he = await uad.getHighEntropyValues([
        'architecture', 'bitness', 'model', 'platformVersion',
        'uaFullVersion', 'fullVersionList', 'wow64', 'formFactors'
      ]);
    } catch (e) {}
  }

  state.uaData = he || null;

  if (he) {
    rows.push(row('CPU 架构', (he.architecture || '—') + ' / ' + (he.bitness || '—') + ' 位'));
    rows.push(row('平台版本', he.platformVersion || '—'));
    rows.push(row('完整版本', he.uaFullVersion || '—'));
    rows.push(row('型号 Model', he.model || '（桌面设备通常为空）'));
    rows.push(row('WOW64', yn(he.wow64)));
    if (he.fullVersionList) {
      rows.push(row('版本列表', he.fullVersionList.map(function (b) {
        return b.brand + ' ' + b.version;
      }).join(' · ')));
    }
    if (he.formFactors) rows.push(row('形态因子', he.formFactors.join(' · ')));
  } else {
    rows.push(row('UA-CH 高熵值', '当前浏览器未提供（非 Chromium 或已被禁用）'));
  }

  renderRows('kv-browser', rows);
  var name = safe(function () { return navigator.userAgentData.brands[0].brand; }, '') || 'UA';
  setBadge('browser', has(he || {}, 'uaFullVersion') ? 'UA-CH' : 'UA', 'muted');
}

/* ---------- 03 屏幕与显示 ---------- */
function collectDisplay() {
  var s = screen;
  var vv = window.visualViewport;
  var so = safe(function () { return screen.orientation; }, null);
  var de = document.documentElement;

  var MQ = [
    ['prefers-color-scheme: dark', '深色偏好'],
    ['prefers-reduced-motion: reduce', '减少动效'],
    ['prefers-contrast: more', '高对比度'],
    ['prefers-reduced-transparency: reduce', '减少透明'],
    ['prefers-reduced-data: reduce', '节省流量'],
    ['forced-colors: active', '强制颜色'],
    ['inverted-colors: inverted', '反色显示'],
    ['(pointer: fine)', '精确指针'],
    ['(pointer: coarse)', '粗略指针'],
    ['(any-pointer: fine)', '任一精确指针'],
    ['(hover: hover)', '支持悬停'],
    ['(hover: none)', '无悬停'],
    ['(any-hover: hover)', '任一可悬停'],
    ['(monochrome)', '单色屏'],
    ['(color-gamut: p3)', 'P3 广色域'],
    ['(color-gamut: rec2020)', 'Rec.2020'],
    ['(dynamic-range: high)', 'HDR'],
    ['(display-mode: browser)', '浏览器窗口'],
    ['(display-mode: standalone)', '独立应用'],
    ['(display-mode: fullscreen)', '全屏'],
    ['(orientation: portrait)', '竖屏'],
    ['(scan: interlace)', '隔行扫描'],
    ['(update: fast)', '高刷屏'],
    ['(scripting: enabled)', '脚本启用'],
    ['(spanning: single-fold-vertical)', '折叠屏跨屏']
  ];

  var mqHits = [];
  var mqMiss = [];
  MQ.forEach(function (item) {
    var ok = safe(function () {
      return window.matchMedia(item[0]).matches;
    }, false);
    (ok ? mqHits : mqMiss).push(item[1]);
  });

  var chips =
    mqHits.map(function (t) { return tag(t, 'primary'); }).join('') +
    mqMiss.map(function (t) { return tag(t, 'muted'); }).join('');

  var rows = [
    row('屏幕分辨率', s.width + ' × ' + s.height + ' px'),
    row('可用区域', s.availWidth + ' × ' + s.availHeight + ' px'),
    row('可用区偏移', 'left ' + s.availLeft + ' / top ' + s.availTop),
    row('色深 / 像素深', s.colorDepth + ' bit / ' + s.pixelDepth + ' bit'),
    row('屏幕方向', (so ? so.type + ' / ' + so.angle + '°' : '—'), {
      note: so && typeof so.isPrimary === 'boolean' ? '主屏：' + yn(so.isPrimary) : ''
    }),
    row('扩展屏', safe(function () { return yn(s.isExtended); }, '—')),
    row('设备像素比 DPR', String(window.devicePixelRatio)),
    row('窗口外框', window.outerWidth + ' × ' + window.outerHeight + ' px'),
    row('窗口位置', 'screenX ' + window.screenX + ' / screenY ' + window.screenY),
    row('视口 inner', window.innerWidth + ' × ' + window.innerHeight + ' px'),
    row('布局视口', de.clientWidth + ' × ' + de.clientHeight + ' px'),
    row('文档滚动尺寸', de.scrollWidth + ' × ' + de.scrollHeight + ' px'),
    row('VisualViewport', vv
      ? vv.width.toFixed(1) + ' × ' + vv.height.toFixed(1) + ' px / scale ' + vv.scale.toFixed(3)
      : '—', {
      note: vv ? 'offset ' + vv.offsetLeft.toFixed(1) + ', ' + vv.offsetTop.toFixed(1) : ''
    }),
    row('视口占比', safe(function () {
      return Math.round((window.innerWidth / s.width) * 100) + '% × ' +
        Math.round((window.innerHeight / s.height) * 100) + '%';
    }, '—')),
    row('媒体查询命中', '<div class="kv-chips">' + chips + '</div>', { html: true })
  ];

  renderRows('kv-display', rows);
  setBadge('display', s.width + '×' + s.height, 'muted');
}

/* ---------- 04 硬件与设备 ---------- */
async function collectHardware() {
  var hc = navigator.hardwareConcurrency;
  var dm = navigator.deviceMemory;
  var media = navigator.mediaDevices;
  var kinds = {};
  var devCount = 0;
  var devNames = [];

  if (media && media.enumerateDevices) {
    try {
      var devices = await media.enumerateDevices();
      devCount = devices.length;
      devices.forEach(function (d) {
        kinds[d.kind] = (kinds[d.kind] || 0) + 1;
        if (d.label) devNames.push(d.kind + ':' + d.label);
      });
    } catch (e) {}
  }

  var voices = [];
  try {
    if (window.speechSynthesis) voices = speechSynthesis.getVoices();
  } catch (e) {}

  var gl = safe(function () {
    var c = document.createElement('canvas');
    return c.getContext('webgl') || c.getContext('experimental-webgl');
  }, null);

  var gpu = '—';
  if (gl) {
    try {
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    } catch (e) {}
  }

  var constraints = [];
  if (media && media.getSupportedConstraints) {
    try {
      constraints = Object.keys(media.getSupportedConstraints());
    } catch (e) {}
  }

  var rows = [
    row('逻辑 CPU 核心', hc == null ? '—' : String(hc) + ' 核（并发线程上限）'),
    row('设备内存 deviceMemory', dm == null ? '—（Safari / Firefox 不暴露）' : '约 ' + dm + ' GB'),
    row('最大触点数', String(navigator.maxTouchPoints || 0)),
    row('触摸事件', has(window, 'ontouchstart') ? '支持（暴露 ontouchstart）' : '不暴露', {
      tag: navigator.maxTouchPoints > 0 ? '触屏' : '非触屏',
      tagKind: navigator.maxTouchPoints > 0 ? 'primary' : 'muted'
    }),
    row('PointerEvent', stateTag(has(window, 'PointerEvent'), '支持', '不支持')),
    row('GPU 渲染器', gpu),
    row('WebGL 2', stateTag(safe(function () {
      return !!document.createElement('canvas').getContext('webgl2');
    }, false), '支持', '不支持')),
    row('WebGPU', stateTag(has(navigator, 'gpu'), '支持', '不支持')),
    row('WebXR', stateTag(has(navigator, 'xr'), '支持', '不支持')),
    row('媒体设备', devCount + ' 个（' + (
      ['audioinput', 'audiooutput', 'videoinput'].map(function (k) {
        return (kinds[k] || 0) + ' ' + ({ audioinput: '麦克风', audiooutput: '扬声器', videoinput: '摄像头' })[k];
      }).join(' / ')
    ) + '）', {
      note: devNames.length
        ? '已授权标签：' + devNames.slice(0, 3).join(' · ')
        : '未授权时 label 为空，授权后可在第 11 节看到设备名'
    }),
    row('媒体约束项', constraints.length ? constraints.join(' · ') : '—'),
    row('音频采样率', safe(function () {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return '—';
      var ctx = new AC();
      var rate = ctx.sampleRate;
      ctx.close();
      return rate + ' Hz';
    }, '—')),
    row('语音合成音色', voices.length ? voices.length + ' 个' : '0 个（或尚未加载）', {
      note: voices.slice(0, 3).map(function (v) { return v.name; }).join(' · ')
    }),
    row('USB', stateTag(has(navigator, 'usb'), '支持', '不支持')),
    row('蓝牙', stateTag(has(navigator, 'bluetooth'), '支持', '不支持')),
    row('串口 Serial', stateTag(has(navigator, 'serial'), '支持', '不支持')),
    row('HID', stateTag(has(navigator, 'hid'), '支持', '不支持')),
    row('NFC', stateTag(has(window, 'NDEFReader'), '支持', '不支持')),
    row('游戏手柄', navigator.getGamepads
      ? stateTag(true, '支持', '不支持') + esc(' 当前 ' + Array.prototype.filter.call(navigator.getGamepads(), Boolean).length + ' 个已连接')
      : stateTag(false, '支持', '不支持'), { html: true }),
    row('振动 vibrate', stateTag(typeof navigator.vibrate === 'function', '支持', '不支持')),
    row('屏幕捕获', stateTag(!!(media && media.getDisplayMedia), '支持', '不支持')),
    row('屏幕常亮 WakeLock', stateTag(has(navigator, 'wakeLock'), '支持', '不支持')),
    row('剪贴板 API', stateTag(!!navigator.clipboard, '支持', '不支持')),
    row('系统分享 share', stateTag(typeof navigator.share === 'function', '支持', '不支持')),
    row('文件系统选择器', stateTag(typeof window.showOpenFilePicker === 'function', '支持', '不支持'))
  ];

  renderRows('kv-hardware', rows);
  setBadge('hardware', (hc || '—') + ' 核 / ' + (dm || '?') + ' GB', 'muted');
}

/* ---------- 05 网络 ---------- */
function collectNetwork() {
  var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var nav = null;
  try {
    nav = performance.getEntriesByType('navigation')[0];
  } catch (e) {}

  var rows = [
    row('在线状态', navigator.onLine ? '在线' : '离线', {
      tag: navigator.onLine ? 'online' : 'offline',
      tagKind: navigator.onLine ? 'ok' : 'danger'
    }),
    row('Network Information', stateTag(!!c, '支持', '不支持（Safari / Firefox）')),
    row('连接类型 type', c && c.type ? c.type : '—', {
      note: c && c.type ? '' : 'Chrome 桌面通常为空，移动端才有 wifi / cellular'
    }),
    row('有效类型 effectiveType', c && c.effectiveType ? c.effectiveType : '—', {
      note: c ? '由 RTT 与下行速度估算，非真实制式' : ''
    }),
    row('下行估计 downlink', c && c.downlink != null ? c.downlink + ' Mbps' : '—'),
    row('下行上限 downlinkMax', c && c.downlinkMax != null ? c.downlinkMax + ' Mbps' : '—'),
    row('往返时延 rtt', c && c.rtt != null ? c.rtt + ' ms' : '—'),
    row('省流量模式', c && c.saveData != null ? yn(c.saveData) : '—'),
    row('HTTP 协议', nav && nav.nextHopProtocol ? nav.nextHopProtocol : '—'),
    row('传输体积', nav
      ? fmtBytes(nav.transferSize) + ' / 编码后 ' + fmtBytes(nav.encodedBodySize)
      : '—', {
      note: nav && nav.transferSize === 0 ? '0 B 常见于缓存命中或跨源未暴露' : ''
    }),
    row('服务端响应耗时', nav ? Math.round(nav.responseStart - nav.requestStart) + ' ms' : '—'),
    row('资源条目数', safe(function () {
      return String(performance.getEntriesByType('resource').length);
    }, '—')),
    row('服务端 Timing-Allow-Origin', safe(function () {
      return nav && nav.serverTiming && nav.serverTiming.length ? '已暴露' : '未暴露';
    }, '—')),
    row('公网 IP', '未检测', {
      note: '本页不发起任何第三方请求，如需公网 IP 请自行比对服务端日志'
    })
  ];

  renderRows('kv-network', rows);
  setBadge('network', navigator.onLine ? 'ONLINE' : 'OFFLINE', navigator.onLine ? 'ok' : 'danger');

  if (c && c.addEventListener) {
    c.addEventListener('change', function () {
      try {
        collectNetwork();
      } catch (e) {}
    });
  }
  window.addEventListener('online', function () { safe(collectNetwork); });
  window.addEventListener('offline', function () { safe(collectNetwork); });
}

/* ---------- 06 存储与 Cookie ---------- */
async function collectStorage() {
  var lsLen = '—';
  var lsBytes = 0;
  var lsKeys = [];
  try {
    lsLen = localStorage.length;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      lsKeys.push(k);
      var v = localStorage.getItem(k) || '';
      lsBytes += (k.length + v.length) * 2;
    }
  } catch (e) {
    lsLen = '不可用（被禁用或沙箱限制）';
  }

  var ssLen = '—';
  try {
    ssLen = sessionStorage.length;
  } catch (e) {
    ssLen = '不可用';
  }

  var cookieNames = [];
  try {
    cookieNames = document.cookie
      ? document.cookie.split(';').map(function (p) {
          return p.split('=')[0].trim();
        })
      : [];
  } catch (e) {}

  var est = null;
  if (navigator.storage && navigator.storage.estimate) {
    try {
      est = await navigator.storage.estimate();
    } catch (e) {}
  }
  var persisted = null;
  if (navigator.storage && navigator.storage.persisted) {
    try {
      persisted = await navigator.storage.persisted();
    } catch (e) {}
  }

  var dbs = [];
  if (window.indexedDB && indexedDB.databases) {
    try {
      dbs = (await indexedDB.databases()).map(function (d) {
        return d.name + (d.version ? ' v' + d.version : '');
      });
    } catch (e) {}
  }

  var cacheKeys = [];
  if (window.caches) {
    try {
      cacheKeys = await caches.keys();
    } catch (e) {}
  }

  var usage = est && est.usage != null ? est.usage : null;
  var quota = est && est.quota != null ? est.quota : null;
  var pct = usage != null && quota ? Math.min(100, (usage / quota) * 100) : 0;

  var usageRow = usage == null
    ? '—'
    : '<div class="progress-bar" style="max-width:340px"><div class="progress-bar__fill" style="width:' +
      pct.toFixed(2) + '%"></div></div><span class="kv__note">已用 ' +
      fmtBytes(usage) + ' / 配额 ' + fmtBytes(quota) + '（' + pct.toFixed(2) + '%）</span>';

  var rows = [
    row('localStorage', lsLen === '—' ? '—' : String(lsLen) + ' 个键', {
      note: lsLen === '—' ? '' : '约 ' + fmtBytes(lsBytes) + '（UTF-16 估算）' + (lsKeys.length ? ' · ' + lsKeys.slice(0, 6).join(' · ') : '')
    }),
    row('sessionStorage', String(ssLen) + ' 个键'),
    row('Cookie 数量', String(cookieNames.length), {
      note: cookieNames.length ? '名称：' + cookieNames.join(' · ') : '当前源未写入任何可读 Cookie（HttpOnly 不可见）'
    }),
    row('StorageManager', stateTag(!!(navigator.storage && navigator.storage.estimate), '支持', '不支持')),
    row('已用 / 配额', usageRow, { html: true }),
    row('持久化存储', persisted == null ? '—' : (persisted ? '已持久化（不会被自动清理）' : '未持久化（可被浏览器回收）'), {
      tag: persisted ? 'persisted' : 'best-effort',
      tagKind: persisted ? 'ok' : 'muted'
    }),
    row('IndexedDB 库', dbs.length ? dbs.join(' · ') : '0 个'),
    row('CacheStorage', cacheKeys.length ? cacheKeys.join(' · ') : '0 个缓存'),
    row('Service Worker', navigator.serviceWorker
      ? (navigator.serviceWorker.controller ? '已接管当前页面' : '已注册 API，未被接管')
      : '不支持'),
    row('跨源存储 access', stateTag(!!document.hasStorageAccess, '可检测', '—')),
    row('文件系统访问', stateTag(typeof window.showOpenFilePicker === 'function', '支持', '不支持')),
    row('配额细节', est && est.usageDetails
      ? Object.keys(est.usageDetails).map(function (k) {
          return k + ' ' + fmtBytes(est.usageDetails[k]);
        }).join(' · ')
      : '—')
  ];

  renderRows('kv-storage', rows);
  setBadge('storage', usage != null ? fmtBytes(usage) : 'local', 'muted');
}
