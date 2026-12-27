/* ==========================================================================
   分区 07–08：权限状态 / 指纹与能力特征
   ========================================================================== */

var PERM_NAMES = [
  ['geolocation', '地理位置'],
  ['notifications', '通知'],
  ['camera', '摄像头'],
  ['microphone', '麦克风'],
  ['background-sync', '后台同步'],
  ['persistent-storage', '持久化存储'],
  ['clipboard-read', '读取剪贴板'],
  ['clipboard-write', '写入剪贴板'],
  ['midi', 'MIDI'],
  ['payment-handler', '支付处理'],
  ['push', '推送'],
  ['screen-wake-lock', '屏幕常亮'],
  ['storage-access', '第三方存储'],
  ['top-level-storage-access', '顶层存储'],
  ['window-management', '窗口管理'],
  ['local-fonts', '本地字体'],
  ['accelerometer', '加速度计'],
  ['gyroscope', '陀螺仪'],
  ['magnetometer', '磁力计'],
  ['ambient-light-sensor', '环境光'],
  ['display-capture', '屏幕捕获'],
  ['idle-detection', '空闲检测'],
  ['periodic-background-sync', '周期同步'],
  ['speaker-selection', '扬声器选择'],
  ['pointer-lock', '指针锁定'],
  ['fullscreen', '全屏']
];

var PERM_STATE_TEXT = {
  granted: ['已授予', 'ok'],
  denied: ['已拒绝', 'danger'],
  prompt: ['待询问', 'warn']
};

async function collectPermissionState() {
  var grid = document.getElementById('perm-grid');
  var cells = [];
  var plain = {};

  for (var i = 0; i < PERM_NAMES.length; i++) {
    var name = PERM_NAMES[i][0];
    var label = PERM_NAMES[i][1];
    var text = '未实现';
    var kind = 'muted';

    if (navigator.permissions && navigator.permissions.query) {
      try {
        var res = await navigator.permissions.query({ name: name });
        var meta = PERM_STATE_TEXT[res.state] || [res.state, 'muted'];
        text = meta[0];
        kind = meta[1];
      } catch (e) {
        text = '未实现';
      }
    } else {
      text = '无 Permissions API';
    }

    plain[label + '（' + name + '）'] = text;
    cells.push(
      '<div class="perm"><span>' + esc(label) + '</span>' + tag(text, kind) + '</div>'
    );
  }

  if (grid) grid.innerHTML = cells.join('');
  state.sections.permissionStates = plain;

  var features = [
    'geolocation', 'camera', 'microphone', 'accelerometer', 'gyroscope',
    'magnetometer', 'ambient-light-sensor', 'bluetooth', 'usb', 'serial',
    'hid', 'nfc', 'display-capture', 'screen-wake-lock', 'local-fonts', 'gamepad'
  ];
  var policy = document.permissionsPolicy || document.featurePolicy;
  var policyChips = features
    .map(function (f) {
      var allowed = safe(function () {
        return policy ? policy.allowsFeature(f) : null;
      }, null);
      if (allowed == null) return tag(f, 'muted');
      return tag(f, allowed ? 'primary' : 'danger');
    })
    .join('');

  var grantedCount = Object.keys(plain).filter(function (k) {
    return plain[k] === '已授予';
  }).length;

  var rows = [
    row('Permissions API', stateTag(!!(navigator.permissions && navigator.permissions.query), '支持', '不支持')),
    row('已授予项', grantedCount + ' / ' + PERM_NAMES.length, {
      note: '状态来自浏览器自身记录，不代表当前页面已实际调用'
    }),
    row('Permissions-Policy 放行', '<div class="kv-chips">' + policyChips + '</div>', { html: true }),
    row('通知权限 Notification', safe(function () {
      return Notification.permission;
    }, '不支持')),
    row('WebAuthn', stateTag(has(window, 'PublicKeyCredential'), '支持', '不支持')),
    row('平台验证器', stateTag(has(window, 'PublicKeyCredential') && !!PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable, '可检测', '—')),
    row('Credential Management', stateTag(has(navigator, 'credentials'), '支持', '不支持')),
    row('PaymentRequest', stateTag(has(window, 'PaymentRequest'), '支持', '不支持')),
    row('Digital Credentials', stateTag(has(navigator, 'credentials') && 'DigitalCredential' in window, '支持', '不支持')),
    row('PushManager', stateTag(has(window, 'PushManager'), '支持', '不支持')),
    row('IdleDetector', stateTag(has(window, 'IdleDetector'), '支持', '不支持')),
    row('Local Font Access', stateTag(has(window, 'queryLocalFonts'), '支持', '不支持')),
    row('Permission 元素（<permission>）', stateTag(has(window, 'PermissionElement'), '支持', '不支持'))
  ];

  renderRows('kv-permissions', rows);
  setBadge('permissions', grantedCount + ' granted', grantedCount ? 'ok' : 'muted');
}

/* ---------- 08 指纹与能力 ---------- */
var CODE_TYPES = [
  ['H.264', 'video/mp4; codecs="avc1.42E01E"'],
  ['HEVC', 'video/mp4; codecs="hvc1.1.6.L93.B0"'],
  ['VP8', 'video/webm; codecs="vp8"'],
  ['VP9', 'video/webm; codecs="vp9"'],
  ['AV1', 'video/mp4; codecs="av01.0.05M.08"'],
  ['AAC', 'audio/mp4; codecs="mp4a.40.2"'],
  ['Opus', 'audio/webm; codecs="opus"'],
  ['FLAC', 'audio/flac'],
  ['MP3', 'audio/mpeg']
];

var CSS_TESTS = [
  ['backdrop-filter', 'backdrop-filter: blur(2px)'],
  ['容器查询', 'container-type: inline-size'],
  ['color-mix()', 'color: color-mix(in srgb, red, blue)'],
  [':has()', 'selector(:has(a))'],
  ['text-wrap: balance', 'text-wrap: balance'],
  ['视图过渡', 'view-transition-name: x'],
  ['锚点定位', 'anchor-name: --a'],
  ['字段自适应', 'field-sizing: content'],
  ['滚动条占位', 'scrollbar-gutter: stable'],
  ['subgrid', 'grid-template-columns: subgrid'],
  ['dialog:modal', 'selector(dialog:modal)']
];

var FONT_CANDIDATES = [
  'Arial', 'Arial Black', 'Calibri', 'Cambria', 'Candara', 'Comic Sans MS',
  'Consolas', 'Courier New', 'Georgia', 'Impact', 'Lucida Console', 'Palatino Linotype',
  'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana',
  'Microsoft YaHei', 'Microsoft JhengHei', 'SimSun', 'SimHei', 'KaiTi', 'FangSong',
  'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Source Han Sans SC',
  'Helvetica Neue', 'Helvetica', 'Menlo', 'Monaco', 'SF Pro Text', 'Roboto',
  'Ubuntu', 'DejaVu Sans', 'Liberation Sans', 'Wingdings', 'Webdings', 'Symbol'
];

function detectFonts() {
  var base = ['monospace', 'sans-serif', 'serif'];
  var span = document.createElement('span');
  span.style.cssText =
    'position:absolute;left:-9999px;top:-9999px;font-size:72px;white-space:nowrap;visibility:hidden';
  span.textContent = 'mmmmmmmmmmlli01WQ@#';
  document.body.appendChild(span);

  var baseSize = {};
  base.forEach(function (b) {
    span.style.fontFamily = b;
    baseSize[b] = span.offsetWidth + 'x' + span.offsetHeight;
  });

  var found = [];
  FONT_CANDIDATES.forEach(function (f) {
    var hit = base.some(function (b) {
      span.style.fontFamily = '"' + f + '", ' + b;
      return span.offsetWidth + 'x' + span.offsetHeight !== baseSize[b];
    });
    if (hit) found.push(f);
  });

  document.body.removeChild(span);
  return found;
}

function canPlay(type) {
  var el = document.createElement(type.indexOf('audio/') === 0 ? 'audio' : 'video');
  var r = el.canPlayType(type);
  return r === 'probably' ? 'probably' : r === 'maybe' ? 'maybe' : 'no';
}

function cssSupports(prop) {
  return safe(function () {
    return CSS.supports(prop);
  }, false);
}

function drawCanvasFP(canvas) {
  var w = canvas.width;
  var h = canvas.height;
  var ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#f6f7f9';
  ctx.fillRect(0, 0, w, h);

  ctx.textBaseline = 'top';
  ctx.font = '13px "Arial"';
  ctx.fillStyle = '#f60';
  ctx.fillRect(4, 6, 96, 22);
  ctx.fillStyle = '#069';
  ctx.fillText('BA · fingerprint 0123', 6, 10);

  ctx.font = '16px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(33,165,227,.92)';
  ctx.fillText('蔚蓝指纹 Canvas', 8, 36);

  ctx.globalCompositeOperation = 'multiply';
  var grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#21a5e3');
  grad.addColorStop(0.55, '#4454f8');
  grad.addColorStop(1, '#bec0ec');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(w - 62, 34, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(242,27,40,.55)';
  ctx.beginPath();
  ctx.arc(w - 78, 48, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.font = '10px "Courier New", monospace';
  ctx.fillStyle = '#737373';
  for (var i = 0; i < 6; i++) {
    ctx.fillRect(w - 132 + i * 20, 58, 12, 4);
  }
  ctx.fillText(hash32('canvas-seed-' + navigator.language) + ' / ' + navigator.platform, 8, h - 14);

  return canvas.toDataURL();
}

function drawWebGLFP(canvas) {
  var gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (!gl) return { data: '', info: null };

  var vs = 'attribute vec2 p;attribute vec3 c;varying vec3 v;void main(){v=c;gl_Position=vec4(p,0.,1.);}';
  var fs = 'precision mediump float;varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}';

  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-0.9, -0.8, 1, 0.2, 0.1, 0.9, -0.8, 0.1, 0.5, 1, 0.4, 0.9, 0, 0.6, 0.4]),
    gl.STATIC_DRAW
  );

  var lp = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(lp);
  gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 20, 0);
  var lc = gl.getAttribLocation(prog, 'c');
  gl.enableVertexAttribArray(lc);
  gl.vertexAttribPointer(lc, 3, gl.FLOAT, false, 20, 8);

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0.07, 0.09, 0.12, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  var pixels = new Uint8Array(canvas.width * canvas.height * 4);
  gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

  var sig = '';
  for (var i = 0; i < pixels.length; i += 257) sig += pixels[i].toString(16);

  var ext = gl.getExtension('WEBGL_debug_renderer_info');
  var info = {
    vendor: gl.getParameter(gl.VENDOR),
    renderer: gl.getParameter(gl.RENDERER),
    unmaskedVendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : null,
    unmaskedRenderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
    version: gl.getParameter(gl.VERSION),
    glsl: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    maxCube: gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE),
    maxRenderbuffer: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    maxViewport: Array.prototype.join.call(gl.getParameter(gl.MAX_VIEWPORT_DIMS), '×'),
    antialias: gl.getContextAttributes ? gl.getContextAttributes().antialias : null
  };

  return { data: sig, info: info };
}

function audioFingerprint() {
  return new Promise(function (resolve) {
    var AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!AC) {
      resolve(null);
      return;
    }
    var ctx;
    try {
      ctx = new AC(1, 5000, 44100);
      var osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 1000;

      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -50;
      comp.knee.value = 40;
      comp.ratio.value = 12;
      comp.attack.value = 0;
      comp.release.value = 0.25;

      osc.connect(comp);
      comp.connect(ctx.destination);
      osc.start(0);

      ctx.startRendering().then(function (buffer) {
        var data = buffer.getChannelData(0);
        var sum = 0;
        for (var i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
        resolve({
          hash: hash32(sum.toFixed(10)),
          sum: sum,
          curve: Array.prototype.slice.call(data, 0, 420)
        });
      }).catch(function () {
        resolve(null);
      });
    } catch (e) {
      resolve(null);
    }
  });
}

async function collectFingerprint() {
  var strip = document.getElementById('fp-strip');
  var rows = [];

  /* --- Canvas --- */
  var cCanvas = document.createElement('canvas');
  cCanvas.width = 320;
  cCanvas.height = 88;
  var cData = '';
  var cHash = '—';
  try {
    if (strip) {
      var fig = document.createElement('figure');
      fig.className = 'fp-thumb';
      fig.innerHTML =
        '<canvas width="320" height="88"></canvas><figcaption>Canvas<span data-h="canvas">—</span></figcaption>';
      strip.appendChild(fig);
      cCanvas = fig.querySelector('canvas');
    }
    cData = drawCanvasFP(cCanvas);
    cHash = cData ? hashOf(cData) : '—';
    var hs = strip && strip.querySelector('[data-h="canvas"]');
    if (hs) hs.textContent = cHash;
  } catch (e) {}

  /* --- WebGL --- */
  var gCanvas = document.createElement('canvas');
  gCanvas.width = 320;
  gCanvas.height = 88;
  var glRes = { data: '', info: null };
  try {
    if (strip) {
      var gfig = document.createElement('figure');
      gfig.className = 'fp-thumb';
      gfig.innerHTML =
        '<canvas width="320" height="88"></canvas><figcaption>WebGL<span data-h="webgl">—</span></figcaption>';
      strip.appendChild(gfig);
      gCanvas = gfig.querySelector('canvas');
    }
    glRes = drawWebGLFP(gCanvas);
    var gh = strip && strip.querySelector('[data-h="webgl"]');
    if (gh) gh.textContent = glRes.data ? hash32(glRes.data) : 'unsupported';
  } catch (e) {}

  /* --- Audio --- */
  var audio = null;
  try {
    audio = await audioFingerprint();
  } catch (e) {}
  var acanvas = document.createElement('canvas');
  acanvas.width = 320;
  acanvas.height = 88;
  if (strip) {
    var afig = document.createElement('figure');
    afig.className = 'fp-thumb';
    afig.innerHTML =
      '<canvas width="320" height="88"></canvas><figcaption>Audio<span data-h="audio">—</span></figcaption>';
    strip.appendChild(afig);
    acanvas = afig.querySelector('canvas');
  }
  if (audio) {
    var actx = acanvas.getContext('2d');
    if (actx) {
      actx.fillStyle = 'rgba(33,165,227,.10)';
      actx.fillRect(0, 0, 320, 88);
      actx.strokeStyle = '#21a5e3';
      actx.lineWidth = 1.4;
      actx.beginPath();
      audio.curve.forEach(function (v, i) {
        var x = (i / 419) * 320;
        var y = 44 - v * 120;
        if (i === 0) actx.moveTo(x, y);
        else actx.lineTo(x, y);
      });
      actx.stroke();
    }
    var ah = strip && strip.querySelector('[data-h="audio"]');
    if (ah) ah.textContent = audio.hash;
  }

  /* --- 字体 --- */
  var fonts = [];
  try {
    fonts = detectFonts();
  } catch (e) {}

  /* --- 编解码 --- */
  var codecTags = CODE_TYPES.map(function (item) {
    var r = canPlay(item[1]);
    return tag(item[0] + (r === 'no' ? '' : ' ' + (r === 'probably' ? '✓' : '≈')), r === 'no' ? 'muted' : 'primary');
  }).join('');

  /* --- CSS 支持 --- */
  var cssTags = CSS_TESTS.map(function (item) {
    var ok = cssSupports(item[1]);
    return tag(item[0] + (ok ? ' ✓' : ''), ok ? 'primary' : 'muted');
  }).join('');

  /* --- Intl --- */
  var ro = safe(function () {
    return Intl.DateTimeFormat().resolvedOptions();
  }, {});
  var week = safe(function () {
    return new Intl.Locale(navigator.language).weekInfo;
  }, null);

  /* --- Math 指纹 --- */
  var mathSig = [
    Math.tan(-1e300), Math.sinh(1), Math.cosh(10), Math.tanh(0.1),
    Math.acosh(1e300), Math.asinh(1e300), Math.atanh(0.5), Math.expm1(1)
  ].map(function (n) {
    return Number(n).toPrecision(17);
  }).join(',');

  var gl = glRes.info;
  rows.push(row('Canvas 摘要', cHash, { note: cData ? 'dataURL 长度 ' + cData.length + ' 字符' : 'Canvas 被禁用或无 2D 上下文' }));
  rows.push(row('WebGL 摘要', glRes.data ? hash32(glRes.data) : '—', {
    note: glRes.data ? '由 readPixels 采样 257 字节步长生成' : '无 WebGL 上下文'
  }));
  rows.push(row('AudioContext 摘要', audio ? audio.hash : '—', {
    note: audio ? 'OfflineAudioContext 44100Hz · 5000 帧 · 末段 ' + audio.sum.toFixed(6) : '离线音频不可用'
  }));
  rows.push(row('GPU 供应商', gl ? (gl.unmaskedVendor || gl.vendor) : '—'));
  rows.push(row('GPU 渲染器', gl ? (gl.unmaskedRenderer || gl.renderer) : '—'));
  rows.push(row('WebGL 版本', gl ? gl.version + ' / ' + gl.glsl : '—'));
  rows.push(row('WebGL 参数', gl
    ? '纹理 ' + gl.maxTexture + ' · Cube ' + gl.maxCube + ' · Renderbuffer ' + gl.maxRenderbuffer +
      ' · 视口 ' + gl.maxViewport + ' · AA ' + (gl.antialias === null ? '—' : yn(gl.antialias))
    : '—'));
  rows.push(row('检测到字体', fonts.length + ' 款', {
    note: fonts.length ? fonts.join(' · ') : '全部回退到系统默认字体'
  }));
  rows.push(row('编解码支持', '<div class="kv-chips">' + codecTags + '</div>', { html: true }));
  rows.push(row('CSS 能力', '<div class="kv-chips">' + cssTags + '</div>', { html: true }));
  rows.push(row('Intl 区域', [
    ro.locale, ro.timeZone, ro.calendar, ro.numberingSystem, ro.hourCycle
  ].filter(Boolean).join(' · ') || '—', {
    note: week ? '每周起始日 ' + week.firstDay + ' · 周末 ' + (week.weekend || []).join(',') : ''
  }));
  rows.push(row('Math 摘要', hash32(mathSig), { note: mathSig.slice(0, 96) + '…' }));
  rows.push(row('语音音色指纹', safe(function () {
    return hash32(speechSynthesis.getVoices().map(function (v) { return v.name + v.lang; }).join('|'));
  }, '—'), {
    note: safe(function () { return speechSynthesis.getVoices().length + ' 个音色'; }, '')
  }));
  rows.push(row('Canvas 2D 上下文', stateTag(!!document.createElement('canvas').getContext('2d'), '可用', '被禁用')));
  rows.push(row('WebAssembly', stateTag(has(window, 'WebAssembly'), '支持', '不支持') + ' ' +
    (safe(function () { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); }, false)
      ? tag('基础校验通过', 'ok')
      : tag('校验失败', 'danger')), { html: true }));

  renderRows('kv-fingerprint', rows);
  setBadge('fingerprint', cHash === '—' ? 'LIMITED' : 'ID ' + cHash.slice(0, 4), cHash === '—' ? 'warn' : 'ok');
}
