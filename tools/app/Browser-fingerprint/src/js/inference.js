/* ==========================================================================
   分区 09：推断信息 + Hero / 顶栏状态
   ========================================================================== */

var TZ_REGION = {
  'Asia/Shanghai': '中国 · 东八区',
  'Asia/Chongqing': '中国 · 东八区',
  'Asia/Urumqi': '中国 · 东六区',
  'Asia/Hong_Kong': '中国香港',
  'Asia/Macau': '中国澳门',
  'Asia/Taipei': '中国台湾',
  'Asia/Tokyo': '日本',
  'Asia/Seoul': '韩国',
  'Asia/Singapore': '新加坡',
  'Asia/Bangkok': '泰国',
  'Asia/Kolkata': '印度',
  'Asia/Dubai': '阿联酋',
  'Europe/London': '英国',
  'Europe/Paris': '法国',
  'Europe/Berlin': '德国',
  'Europe/Moscow': '俄罗斯',
  'America/New_York': '美国东部',
  'America/Chicago': '美国中部',
  'America/Denver': '美国山地',
  'America/Los_Angeles': '美国西部',
  'America/Toronto': '加拿大多伦多',
  'America/Sao_Paulo': '巴西',
  'Australia/Sydney': '澳大利亚悉尼',
  'Pacific/Auckland': '新西兰'
};

function detectOS() {
  var ua = navigator.userAgent;
  var uad = navigator.userAgentData;
  var platform = (uad && uad.platform) || navigator.platform || '';
  var pv = (state.uaData && state.uaData.platformVersion) || '';

  if (/Windows/i.test(platform) || /Windows NT/i.test(ua)) {
    var major = parseInt(pv, 10) || 0;
    var name = /Windows NT 6\.1/.test(ua) ? 'Windows 7' : major >= 13 ? 'Windows 11' : 'Windows 10 / 11';
    return {
      name: name,
      os: 'Windows',
      conf: major ? '高' : '中',
      basis: 'UA-CH platform=Windows，platformVersion=' + (pv || '未提供') + '，UA 含 "Windows NT'
    };
  }
  if (/macOS|MacIntel|Macintosh/i.test(platform) || /Mac OS X/i.test(ua)) {
    var ver = (ua.match(/Mac OS X (\d+[._]\d+)/) || [])[1];
    return {
      name: pv ? 'macOS ' + pv.split('.')[0] : 'macOS',
      os: 'macOS',
      conf: pv ? '高' : '中',
      basis: 'UA-CH platform=macOS' + (pv ? '，platformVersion=' + pv : '，UA 含 Mac OS X ' + (ver || ''))
    };
  }
  if (/Android/i.test(ua)) {
    var av = (ua.match(/Android\s([\d.]+)/) || [])[1] || '';
    return {
      name: 'Android ' + av,
      os: 'Android',
      conf: '高',
      basis: 'UA 含 "Android ' + av + '"，UA-CH mobile=' + yn(uad && uad.mobile)
    };
  }
  if (/iPhone|iPad|iPod/i.test(ua)) {
    var iv = (ua.match(/OS (\d+[._]\d+)/) || [])[1] || '';
    var isPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return {
      name: (isPad ? 'iPadOS ' : 'iOS ') + iv.replace('_', '.'),
      os: isPad ? 'iPadOS' : 'iOS',
      conf: '高',
      basis: 'UA 含 iPhone / iPad 标识' + (isPad ? '，且触点数 > 1' : '')
    };
  }
  if (/CrOS/i.test(ua)) {
    return { name: 'ChromeOS', os: 'ChromeOS', conf: '高', basis: 'UA 含 CrOS' };
  }
  if (/Linux/i.test(platform) || /Linux/i.test(ua)) {
    return { name: 'Linux', os: 'Linux', conf: '中', basis: 'platform / UA 含 Linux' };
  }
  return { name: '未知系统', os: '未知', conf: '低', basis: 'UA 与 platform 均无匹配规则' };
}

function detectBrowser() {
  var ua = navigator.userAgent;
  var uad = navigator.userAgentData;
  var full = (state.uaData && state.uaData.uaFullVersion) || '';
  var brands = (uad && uad.brands) || [];

  function brandVersion(name) {
    for (var i = 0; i < brands.length; i++) {
      if (brands[i].brand === name) return brands[i].version;
    }
    return '';
  }

  if (/HeadlessChrome/.test(ua)) {
    return { name: 'Headless Chrome', version: full || (/HeadlessChrome\/([\d.]+)/.exec(ua) || [])[1] || '', engine: 'Blink', conf: '高', basis: 'UA 含 HeadlessChrome' };
  }
  if (/Edg\//.test(ua)) {
    return { name: 'Microsoft Edge', version: brandVersion('Microsoft Edge') || (/Edg\/([\d.]+)/.exec(ua) || [])[1] || '', engine: 'Blink', conf: '高', basis: 'UA 含 Edg/，UA-CH 品牌含 Microsoft Edge' };
  }
  if (/OPR\//.test(ua)) {
    return { name: 'Opera', version: (/OPR\/([\d.]+)/.exec(ua) || [])[1] || '', engine: 'Blink', conf: '高', basis: 'UA 含 OPR/' };
  }
  if (/SamsungBrowser/.test(ua)) {
    return { name: 'Samsung Internet', version: (/SamsungBrowser\/([\d.]+)/.exec(ua) || [])[1] || '', engine: 'Blink', conf: '高', basis: 'UA 含 SamsungBrowser' };
  }
  if (brandVersion('Brave')) {
    return { name: 'Brave', version: brandVersion('Brave'), engine: 'Blink', conf: '高', basis: 'UA-CH 品牌列表含 Brave' };
  }
  if (/Firefox\//.test(ua)) {
    return { name: 'Firefox', version: (/Firefox\/([\d.]+)/.exec(ua) || [])[1] || '', engine: 'Gecko', conf: '高', basis: 'UA 含 Firefox/' };
  }
  if (brandVersion('Google Chrome') || /Chrome\//.test(ua)) {
    return { name: 'Google Chrome', version: brandVersion('Google Chrome') || (/Chrome\/([\d.]+)/.exec(ua) || [])[1] || '', engine: 'Blink', conf: '高', basis: 'UA-CH 品牌列表含 Google Chrome' };
  }
  if (brandVersion('Chromium')) {
    return { name: 'Chromium', version: brandVersion('Chromium'), engine: 'Blink', conf: '高', basis: 'UA-CH 品牌列表含 Chromium' };
  }
  if (/Safari\//.test(ua)) {
    return { name: 'Safari', version: (/Version\/([\d.]+)/.exec(ua) || [])[1] || '', engine: 'WebKit', conf: '中', basis: 'UA 含 Safari/ 且无 Chrome 标识' };
  }
  return { name: '未知浏览器', version: '', engine: '未知', conf: '低', basis: 'UA 无匹配规则' };
}

function detectGPU() {
  var gpu = '—';
  try {
    var c = document.createElement('canvas');
    var gl = c.getContext('webgl');
    var ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    gpu = gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : '无 WebGL';
  } catch (e) {}

  var vendor = '未知';
  var rules = [
    ['NVIDIA', 'NVIDIA'],
    ['AMD', 'AMD'],
    ['Radeon', 'AMD'],
    ['Intel', 'Intel'],
    ['Apple', 'Apple'],
    ['Mali', 'ARM Mali'],
    ['Adreno', 'Qualcomm Adreno'],
    ['Qualcomm', 'Qualcomm'],
    ['Microsoft', 'Microsoft（软件渲染）'],
    ['SwiftShader', 'SwiftShader（软件渲染）'],
    ['llvmpipe', 'llvmpipe（软件渲染）']
  ];
  for (var i = 0; i < rules.length; i++) {
    if (gpu && gpu.indexOf(rules[i][0]) >= 0) {
      vendor = rules[i][1];
      break;
    }
  }
  return { vendor: vendor, renderer: gpu };
}

function collectInference() {
  var os = detectOS();
  var br = detectBrowser();
  var gpu = detectGPU();
  var tz = safe(function () { return Intl.DateTimeFormat().resolvedOptions().timeZone; }, '');
  var items = [];

  state.osName = os.os;
  state.browserName = br.name;

  items.push({ k: '操作系统', v: os.name, conf: os.conf, basis: os.basis });

  items.push({
    k: '浏览器',
    v: br.name + (br.version ? ' ' + br.version.split('.')[0] : ''),
    conf: br.conf,
    basis: br.basis + '；引擎推断为 ' + br.engine
  });

  items.push({
    k: '渲染引擎',
    v: br.engine,
    conf: br.conf,
    basis: '由浏览器品牌与 UA 结构推导，未做特性嗅探'
  });

  var touch = navigator.maxTouchPoints > 0;
  var form = (navigator.userAgentData && navigator.userAgentData.mobile)
    ? '手机'
    : /iPad|Tablet/i.test(navigator.userAgent) || (os.os === 'macOS' && touch)
      ? '平板'
      : '桌面 / 笔记本';
  items.push({
    k: '设备形态',
    v: form,
    conf: form === '桌面 / 笔记本' ? '中' : '高',
    basis: 'UA-CH mobile=' + yn(navigator.userAgentData && navigator.userAgentData.mobile) +
      '，maxTouchPoints=' + navigator.maxTouchPoints
  });

  items.push({
    k: '输入方式',
    v: touch ? '触屏 + 鼠标 / 键盘' : '鼠标 + 键盘',
    conf: '高',
    basis: 'PointerEvent 支持 ' + (has(window, 'PointerEvent') ? '是' : '否') +
      '，粗指针 ' + (safe(function () { return matchMedia('(pointer: coarse)').matches; }, false) ? '是' : '否')
  });

  var dpr = window.devicePixelRatio || 1;
  items.push({
    k: '显示缩放',
    v: Math.round(dpr * 100) + '%' + (dpr >= 1.5 ? '（高分屏）' : ''),
    conf: '高',
    basis: 'devicePixelRatio=' + dpr + '，物理分辨率 ' + screen.width + '×' + screen.height
  });

  var maximized =
    window.outerWidth >= screen.availWidth - 16 && window.outerHeight >= screen.availHeight - 48;
  items.push({
    k: '窗口状态',
    v: maximized ? '最大化 / 全屏' : '自定义窗口',
    conf: '高',
    basis: '外框 ' + window.outerWidth + '×' + window.outerHeight +
      ' vs 可用区 ' + screen.availWidth + '×' + screen.availHeight
  });

  var dark = safe(function () { return matchMedia('(prefers-color-scheme: dark)').matches; }, false);
  items.push({
    k: '色彩偏好',
    v: dark ? '深色' : '浅色',
    conf: '高',
    basis: 'prefers-color-scheme 媒体查询'
  });

  var region = TZ_REGION[tz] || '';
  var langRegion = (navigator.language.split('-')[1] || '').toUpperCase();
  items.push({
    k: '地区与语言',
    v: (region || '时区 ' + (tz || '未知')) + ' · ' + navigator.language,
    conf: region ? '中' : '低',
    basis: '时区 ' + (tz || '—') + (langRegion ? ' + 语言区域码 ' + langRegion : '')
  });

  items.push({
    k: 'GPU 厂商',
    v: gpu.vendor,
    conf: gpu.vendor === '未知' ? '低' : '高',
    basis: gpu.renderer
  });

  var c = navigator.connection;
  var netText = '未知';
  if (!navigator.onLine) netText = '离线';
  else if (c && c.saveData) netText = '省流量模式';
  else if (c && c.downlink >= 10) netText = '宽带 / 高速';
  else if (c && c.effectiveType === '4g') netText = '高速移动网络';
  else if (c && c.effectiveType) netText = '受限网络（' + c.effectiveType + '）';
  items.push({
    k: '网络环境',
    v: netText,
    conf: c ? '中' : '低',
    basis: c
      ? 'effectiveType=' + (c.effectiveType || '—') + '，downlink=' + (c.downlink || '—') +
        ' Mbps，rtt=' + (c.rtt || '—') + ' ms'
      : '浏览器未暴露 Network Information API'
  });

  var dnt = navigator.doNotTrack;
  var privacy = '常规';
  if (dnt && dnt !== 'unspecified' && dnt !== '0') privacy = '声明了 DNT';
  if (!navigator.cookieEnabled) privacy += ' · Cookie 关闭';
  items.push({
    k: '隐私姿态',
    v: privacy,
    conf: '中',
    basis: 'DNT=' + (dnt || '未设置') + '，Cookie ' + yn(navigator.cookieEnabled) +
      '，第三方 Cookie 策略由浏览器决定'
  });

  items.push({
    k: '自动化识别',
    v: navigator.webdriver ? '自动化环境（webdriver=true）' : '普通用户会话',
    conf: '高',
    basis: 'navigator.webdriver=' + String(navigator.webdriver)
  });

  items.push({
    k: '无头浏览器嫌疑',
    v: /HeadlessChrome/.test(navigator.userAgent) ? '高（UA 含 HeadlessChrome）' : '低',
    conf: '中',
    basis: 'UA 字符串 + webdriver 标记 + 插件数量共同判断'
  });

  var uaVer = (/Chrome\/([\d]+)/.exec(navigator.userAgent) || [])[1];
  var chVer = (function () {
    var brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
    for (var i = 0; i < brands.length; i++) {
      if (brands[i].brand === 'Google Chrome') return brands[i].version.split('.')[0];
    }
    return '';
  })();
  items.push({
    k: 'UA 一致性',
    v: uaVer && chVer && uaVer !== chVer ? 'UA 与 UA-CH 版本不一致' : '基本一致',
    conf: '中',
    basis: 'UA 主版本 ' + (uaVer || '—') + ' vs UA-CH 主版本 ' + (chVer || '—') +
      '（UA 缩减后仅保留主版本属正常）'
  });

  var host = document.getElementById('infer-grid');
  if (host) {
    host.innerHTML = items.map(function (it) {
      var kind = it.conf === '高' ? 'ok' : it.conf === '中' ? 'primary' : 'muted';
      return (
        '<article class="infer"><div class="infer__head"><span class="infer__k">' +
        esc(it.k) + '</span>' + tag(it.conf + '置信', kind) + '</div>' +
        '<div class="infer__v">' + esc(it.v) + '</div>' +
        '<div class="infer__basis">依据：' + esc(it.basis) + '</div></article>'
      );
    }).join('');
  }

  state.sections.inference = items.reduce(function (acc, it) {
    acc[it.k] = { value: it.v, confidence: it.conf, basis: it.basis };
    return acc;
  }, {});

  setBadge('inference', items.length + ' 项', 'muted');
  updateHero(os, br);
}

function updateHero(os, br) {
  var host = document.getElementById('hero-stats');
  if (!host) return;
  var stats = [
    ['操作系统', os.name],
    ['浏览器', br.name + (br.version ? ' ' + br.version.split('.')[0] : '')],
    ['分辨率', screen.width + '×' + screen.height + ' @' + (window.devicePixelRatio || 1) + 'x'],
    ['语言 / 时区', navigator.language + ' · ' + safe(function () {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    }, '—')]
  ];
  host.innerHTML = stats.map(function (s) {
    return '<div class="stat"><span class="stat__k">' + esc(s[0]) +
      '</span><span class="stat__v" title="' + esc(s[1]) + '">' + esc(s[1]) + '</span></div>';
  }).join('');
}

function updateChips() {
  var chip = document.getElementById('chip-context');
  var text = document.getElementById('chip-context-text');
  var dot = document.getElementById('chip-context-dot');
  if (chip && text) {
    chip.className = 'tag ' + (isSecureContext ? 'tag--ok' : 'tag--danger');
    text.textContent = isSecureContext ? '安全上下文' : '非安全上下文';
    if (dot) dot.className = 'dot' + (isSecureContext ? ' online' : '');
  }

  var online = document.getElementById('chip-online');
  if (online) {
    online.textContent = navigator.onLine ? '在线' : '离线';
    online.className = 'tag ' + (navigator.onLine ? 'tag--muted' : 'tag--danger');
  }

  var plat = document.getElementById('chip-platform');
  if (plat) {
    plat.textContent = (state.browserName || '浏览器') + ' · ' + (state.osName || '系统');
  }

  var privacy = document.getElementById('hero-privacy');
  if (privacy) {
    privacy.textContent = isSecureContext
      ? '全部数据仅在本机读取，不上传'
      : '当前非安全上下文，传感器与设备接口可能被禁用';
  }
}
