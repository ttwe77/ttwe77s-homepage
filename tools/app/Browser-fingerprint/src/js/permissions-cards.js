/* ==========================================================================
   敏感权限卡：麦克风 / 摄像头 / GPS
   ========================================================================== */

function pcState(card, text, kind) {
  var host = card.querySelector('[data-state]');
  if (host) host.innerHTML = tag(text, kind || 'muted');
  var id = card.id.replace('pc-', '');
  state.sensitive[id] = state.sensitive[id] || {};
  state.sensitive[id].status = text;
}

function pcVals(card, list) {
  var host = card.querySelector('[data-vals]');
  if (!host) return;
  host.innerHTML = list
    .map(function (it) {
      return '<div class="sensor__val"><span>' + esc(it.k) + '</span><b title="' +
        esc(it.v) + '">' + esc(it.v) + '</b></div>';
    })
    .join('');
  var id = card.id.replace('pc-', '');
  state.sensitive[id] = state.sensitive[id] || {};
  state.sensitive[id].values = list.reduce(function (acc, it) {
    acc[it.k] = it.v;
    return acc;
  }, {});
}

function pcNote(card, text) {
  var host = card.querySelector('[data-note]');
  if (host) host.textContent = text || '';
  var id = card.id.replace('pc-', '');
  state.sensitive[id] = state.sensitive[id] || {};
  state.sensitive[id].note = text || '';
}

function pcStage(card, on, hintText) {
  var stage = card.querySelector('.pcard__stage');
  if (stage) stage.classList.toggle('is-live', !!on);
  var hint = card.querySelector('[data-hint]');
  if (hint && hintText != null) hint.textContent = hintText;
  if (hint) hint.style.display = on ? 'none' : 'grid';
}

function pcButtons(card, onDisabled, offDisabled) {
  var on = card.querySelector('[data-act="on"]');
  var off = card.querySelector('[data-act="off"]');
  if (on) on.disabled = !!onDisabled;
  if (off) off.disabled = !!offDisabled;
}

function pcLive(card, on) {
  card.classList.toggle('is-live', !!on);
}

/* ---------- 麦克风 ---------- */
async function startMic(card) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('当前环境不支持 getUserMedia');
  }
  pcState(card, '请求中…', 'warn');
  var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  var track = stream.getAudioTracks()[0];
  var settings = track.getSettings ? track.getSettings() : {};

  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = new AC();
  if (ctx.state === 'suspended') {
    try { await ctx.resume(); } catch (e) {}
  }
  var source = ctx.createMediaStreamSource(stream);
  var analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.65;
  source.connect(analyser);

  var buf = new Float32Array(analyser.fftSize);
  var canvas = card.querySelector('canvas');
  var sp = registerSpark(new Spark(canvas, [{ label: 'dB' }], {
    max: 100, auto: false, yMin: -90, yMax: 0
  }));
  sp.reset();

  var meter = card.querySelector('[data-meter]');
  var raf = null;
  var frame = 0;
  var peak = 0;

  function tick() {
    analyser.getFloatTimeDomainData(buf);
    var sum = 0;
    var pk = 0;
    for (var i = 0; i < buf.length; i++) {
      var v = buf[i];
      sum += v * v;
      if (Math.abs(v) > pk) pk = Math.abs(v);
    }
    var rms = Math.sqrt(sum / buf.length);
    var db = 20 * Math.log10(rms || 1e-7);
    var clamp = Math.max(-90, Math.min(0, db));
    peak = Math.max(peak * 0.93, pk);

    sp.push([clamp]);
    if (meter) {
      meter.style.width = Math.max(0, Math.min(100, ((clamp + 60) / 60) * 100)) + '%';
    }

    if (++frame % 7 === 0) {
      pcVals(card, [
        { k: '设备', v: track.label || '默认麦克风' },
        { k: '电平', v: db.toFixed(1) + ' dB' },
        { k: '峰值', v: (20 * Math.log10(peak || 1e-7)).toFixed(1) + ' dB' },
        { k: '采样率', v: (settings.sampleRate || ctx.sampleRate) + ' Hz' },
        { k: '声道', v: String(settings.channelCount || 1) },
        { k: '回声消除', v: settings.echoCancellation ? '开' : '关' }
      ]);
    }
    raf = requestAnimationFrame(tick);
  }

  pcLive(card, true);
  pcStage(card, true);
  pcState(card, '已授权', 'ok');
  pcButtons(card, true, false);
  pcNote(card, '音频仅在本地用 AnalyserNode 计算电平，不录制、不上传。');
  tick();

  state.sensitive.mic = {
    status: '已授权',
    device: track.label || '',
    settings: settings
  };

  return function () {
    if (raf) cancelAnimationFrame(raf);
    stream.getTracks().forEach(function (t) { t.stop(); });
    try { source.disconnect(); } catch (e) {}
    try { ctx.close(); } catch (e) {}
    if (meter) meter.style.width = '0%';
    pcLive(card, false);
    pcStage(card, false, '等待授权');
    pcState(card, '已停止', 'muted');
    pcButtons(card, false, true);
    sp.reset();
  };
}

/* ---------- 摄像头 ---------- */
async function startCamera(card) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('当前环境不支持 getUserMedia');
  }
  pcState(card, '请求中…', 'warn');
  var stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false
  });
  var track = stream.getVideoTracks()[0];
  var settings = track.getSettings ? track.getSettings() : {};
  var video = card.querySelector('video');
  var hint = card.querySelector('[data-hint]');

  if (video) {
    video.hidden = false;
    video.srcObject = stream;
    try { await video.play(); } catch (e) {}
  }
  if (hint) hint.style.display = 'none';

  var resize = function () {
    pcVals(card, [
      { k: '设备', v: track.label || '默认摄像头' },
      { k: '分辨率', v: (video.videoWidth || settings.width || 0) + '×' + (video.videoHeight || settings.height || 0) },
      { k: '帧率', v: (settings.frameRate ? settings.frameRate.toFixed(0) : '—') + ' fps' },
      { k: '朝向', v: settings.facingMode || '—' },
      { k: '设备 ID', v: settings.deviceId ? settings.deviceId.slice(0, 12) + '…' : '—' },
      { k: '状态', v: track.readyState }
    ]);
  };
  resize();
  if (video) video.addEventListener('loadedmetadata', resize);

  pcLive(card, true);
  pcState(card, '已授权', 'ok');
  pcButtons(card, true, false);
  pcNote(card, '画面仅在本机渲染，不截图、不上传；停止后立即释放摄像头。');

  state.sensitive.camera = {
    status: '已授权',
    device: track.label || '',
    settings: settings
  };

  return function () {
    if (video) {
      video.removeEventListener('loadedmetadata', resize);
      video.pause();
      video.srcObject = null;
      video.hidden = true;
    }
    stream.getTracks().forEach(function (t) { t.stop(); });
    if (hint) hint.style.display = 'grid';
    pcLive(card, false);
    pcState(card, '已停止', 'muted');
    pcButtons(card, false, true);
  };
}

/* ---------- GPS ---------- */
function geoErrorText(err) {
  if (!err) return '未知定位错误';
  if (err.code === 1) return '定位权限被拒绝（PERMISSION_DENIED）。';
  if (err.code === 2) return '无法获取位置（POSITION_UNAVAILABLE），可能缺少定位服务或网络。';
  if (err.code === 3) return '定位超时（TIMEOUT），15 秒内没有拿到坐标。';
  return err.message || '定位失败';
}

async function startGeo(card) {
  if (!navigator.geolocation) throw new Error('当前环境不支持 Geolocation');

  var canvas = card.querySelector('canvas');
  var sp = registerSpark(new Spark(canvas, [{ label: '精度 m' }], {
    max: 100, auto: false, yMin: 0, yMax: 200
  }));
  sp.reset();

  // 优先用 Permissions API 提前判断，避免手机端无提示直接超时
  try {
    if (navigator.permissions && navigator.permissions.query) {
      var st = await navigator.permissions.query({ name: 'geolocation' });
      if (st.state === 'denied') {
        throw new Error('定位权限已被此站点拒绝，请在地址栏权限设置中恢复后再试。');
      }
    }
  } catch (e) {
    if (e && e.message && e.message.indexOf('已被此站点拒绝') > -1) throw e;
  }

  var opts = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };
  var watchId = null;
  var updates = 0;

  return await new Promise(function (resolve, reject) {
    var settled = false;

    function onOk(pos) {
      var c = pos.coords;
      updates++;
      sp.push([c.accuracy]);
      pcLive(card, true);
      pcStage(card, true);
      pcState(card, '定位中', 'ok');
      pcVals(card, [
        { k: '纬度', v: c.latitude.toFixed(6) },
        { k: '经度', v: c.longitude.toFixed(6) },
        { k: '精度', v: '±' + Math.round(c.accuracy) + ' m' },
        { k: '海拔', v: c.altitude == null ? '—' : c.altitude.toFixed(1) + ' m' },
        { k: '方向', v: c.heading == null ? '—' : c.heading.toFixed(0) + '°' },
        { k: '速度', v: c.speed == null ? '—' : (c.speed * 3.6).toFixed(1) + ' km/h' }
      ]);
      pcNote(card, '第 ' + updates + ' 次定位 · 时间戳 ' + new Date(pos.timestamp).toLocaleTimeString() +
        ' · 坐标只在本地显示');
      state.sensitive.geo = {
        status: '已定位',
        latitude: c.latitude,
        longitude: c.longitude,
        accuracy: c.accuracy,
        updates: updates
      };

      if (!settled) {
        settled = true;
        pcButtons(card, true, false);
        resolve(function () {
          if (watchId != null) navigator.geolocation.clearWatch(watchId);
          watchId = null;
          pcLive(card, false);
          pcStage(card, false, '等待授权 · 精度随环境变化');
          pcState(card, '已停止', 'muted');
          pcButtons(card, false, true);
          sp.reset();
        });
      }
    }

    function onErr(err) {
      if (!settled) {
        settled = true;
        if (watchId != null) navigator.geolocation.clearWatch(watchId);
        reject(new Error(geoErrorText(err)));
      } else {
        pcState(card, '信号中断', 'warn');
        pcNote(card, geoErrorText(err));
      }
    }

    pcState(card, '请求中…', 'warn');
    pcNote(card, '正在等待浏览器的定位授权与首次坐标…');
    watchId = navigator.geolocation.watchPosition(onOk, onErr, opts);
  });
}

/* ---------- 初始化 ---------- */
function initSensitiveCards() {
  [
    ['pc-mic', startMic],
    ['pc-camera', startCamera],
    ['pc-geo', startGeo]
  ].forEach(function (pair) {
    var card = document.getElementById(pair[0]);
    if (!card) return;
    var starter = pair[1];
    var stopFn = null;

    card.querySelector('[data-act="on"]').addEventListener('click', function () {
      if (card.dataset.busy === '1') return;
      card.dataset.busy = '1';
      pcButtons(card, true, true);
      Promise.resolve()
        .then(function () { return starter(card); })
        .then(function (cleanup) {
          stopFn = cleanup;
          card.dataset.busy = '0';
          pcButtons(card, true, false);
        })
        .catch(function (err) {
          card.dataset.busy = '0';
          pcLive(card, false);
          pcState(card, '失败', 'danger');
          pcNote(card, err && err.message ? err.message : String(err));
          pcButtons(card, false, true);
        });
    });

    card.querySelector('[data-act="off"]').addEventListener('click', function () {
      if (typeof stopFn === 'function') {
        try { stopFn(); } catch (e) {}
      }
      stopFn = null;
      card.dataset.busy = '0';
      pcLive(card, false);
      pcButtons(card, false, true);
    });
  });

  // 同步当前权限状态，让「未授权」更准确
  if (navigator.permissions && navigator.permissions.query) {
    [
      ['pc-mic', 'microphone'],
      ['pc-camera', 'camera'],
      ['pc-geo', 'geolocation']
    ].forEach(function (pair) {
      var card = document.getElementById(pair[0]);
      if (!card) return;
      navigator.permissions.query({ name: pair[1] }).then(function (res) {
        if (card.dataset.busy === '1') return;
        if (res.state === 'granted') pcState(card, '已授权（未启动）', 'primary');
        else if (res.state === 'denied') pcState(card, '已拒绝', 'danger');
        else pcState(card, '未授权', 'muted');
      }).catch(function () {});
    });
  }
}
