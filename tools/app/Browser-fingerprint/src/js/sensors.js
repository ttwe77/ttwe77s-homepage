/* ==========================================================================
   传感器框架 + 第 1–10 项（加速度 / 陀螺 / 磁力 / 方向 / 运动 / 光 / 接近 / 振动 / 电池 / 网络）
   ========================================================================== */

var SENSOR_DEFS = [
  {
    id: 'accelerometer',
    name: '加速度计',
    api: 'Accelerometer / devicemotion',
    icon: 'accel',
    desc: '三轴加速度（含重力），单位为 m/s²，可推断设备倾角与运动状态。',
    hint: '等待授权',
    series: [{ label: 'X' }, { label: 'Y' }, { label: 'Z' }],
    support: function () {
      if ('Accelerometer' in window || 'DeviceMotionEvent' in window) return { ok: true };
      return { ok: false, note: '当前浏览器未暴露 Accelerometer / DeviceMotionEvent。' };
    }
  },
  {
    id: 'gyroscope',
    name: '陀螺仪',
    api: 'Gyroscope / rotationRate',
    icon: 'gyro',
    desc: '三轴角速度，单位为 °/s；桌面设备通常没有该传感器。',
    hint: '等待授权',
    series: [{ label: 'α' }, { label: 'β' }, { label: 'γ' }],
    support: function () {
      if ('Gyroscope' in window || 'DeviceMotionEvent' in window) return { ok: true };
      return { ok: false, note: '当前浏览器未暴露 Gyroscope / DeviceMotionEvent。' };
    }
  },
  {
    id: 'magnetometer',
    name: '磁力计',
    api: 'Magnetometer',
    icon: 'magnet',
    desc: '三轴地磁强度（μT），可用于罗盘与方位推断。',
    hint: '等待授权',
    series: [{ label: 'X' }, { label: 'Y' }, { label: 'Z' }],
    support: function () {
      if ('Magnetometer' in window) return { ok: true };
      return { ok: false, note: 'Chrome 桌面未实现 Magnetometer，且需要 Permissions-Policy 与移动端硬件支持。' };
    }
  },
  {
    id: 'orientation',
    name: '设备方向',
    api: 'DeviceOrientationEvent',
    icon: 'compass',
    desc: 'α / β / γ 三个欧拉角（度），反映设备相对地面的朝向。',
    hint: '等待授权',
    series: [{ label: 'α' }, { label: 'β' }, { label: 'γ' }],
    support: function () {
      if ('DeviceOrientationEvent' in window) return { ok: true };
      return { ok: false, note: '当前浏览器未暴露 DeviceOrientationEvent。' };
    }
  },
  {
    id: 'motion',
    name: '设备运动',
    api: 'DeviceMotionEvent',
    icon: 'accel',
    desc: '加速度 + 旋转速率 + 采样间隔，是移动端最常见的运动数据源。',
    hint: '等待授权',
    series: [{ label: 'X' }, { label: 'Y' }, { label: 'Z' }],
    support: function () {
      if ('DeviceMotionEvent' in window) return { ok: true };
      return { ok: false, note: '当前浏览器未暴露 DeviceMotionEvent。' };
    }
  },
  {
    id: 'ambient',
    name: '环境光传感器',
    api: 'AmbientLightSensor',
    icon: 'light',
    desc: '照度值（lux），可判断所处环境明暗。',
    hint: '等待授权',
    series: [{ label: 'lux' }],
    support: function () {
      if ('AmbientLightSensor' in window) return { ok: true };
      return { ok: false, note: 'Chrome 仅在部分平台的 flag 后提供 AmbientLightSensor，桌面默认不可用。' };
    }
  },
  {
    id: 'proximity',
    name: '接近传感器',
    api: 'ProximitySensor',
    icon: 'proximity',
    desc: '距离（cm）与 near 布尔值，多见于手机听筒附近。',
    hint: '等待授权',
    series: [{ label: 'cm' }],
    support: function () {
      if ('ProximitySensor' in window) return { ok: true };
      return { ok: false, note: '桌面浏览器未实现 ProximitySensor，且该接口在多数桌面环境被策略禁用。' };
    }
  },
  {
    id: 'vibration',
    name: '振动',
    api: 'navigator.vibrate()',
    icon: 'vibrate',
    desc: '向设备下发振动节奏，返回是否被接受；桌面无马达时通常返回 false。',
    hint: '点击后触发一次振动',
    actionLabel: '触发振动',
    series: [{ label: '触发' }],
    support: function () {
      if (typeof navigator.vibrate === 'function') return { ok: true };
      return { ok: false, note: '当前浏览器未暴露 navigator.vibrate。' };
    }
  },
  {
    id: 'battery',
    name: '电池状态',
    api: 'navigator.getBattery()',
    icon: 'battery',
    desc: '电量、充电状态与充放电剩余时间，并持续监听变化。',
    hint: '等待授权',
    series: [{ label: '%' }],
    support: function () {
      if (typeof navigator.getBattery === 'function') return { ok: true };
      return { ok: false, note: '当前浏览器未暴露 Battery Status API（Firefox / Safari 已移除）。' };
    }
  },
  {
    id: 'network',
    name: '网络信息',
    api: 'NetworkInformation + 主动测速',
    icon: 'network',
    desc: '连接类型、有效带宽估计，并用同源请求实测往返时延。',
    hint: '等待授权',
    series: [{ label: 'ms' }],
    support: function () {
      if (navigator.connection || navigator.mozConnection || navigator.webkitConnection) return { ok: true };
      return { ok: true, note: '浏览器未暴露 Network Information API，但仍可做同源 RTT 实测。' };
    }
  }
];

var SENSOR_ACTIONS = {};
var sensorRuntime = {};

function defById(id) {
  for (var i = 0; i < SENSOR_DEFS.length; i++) {
    if (SENSOR_DEFS[i].id === id) return SENSOR_DEFS[i];
  }
  return null;
}

function nf(v, d) {
  var n = Number(v);
  return isFinite(n) ? n.toFixed(d == null ? 2 : d) : '—';
}

function sensorCard(id) {
  return document.getElementById('s-' + id);
}

function setState(id, text, kind) {
  var card = sensorCard(id);
  if (!card) return;
  var host = card.querySelector('[data-role="state"]');
  if (host) host.innerHTML = tag(text, kind || 'muted');
  state.sensors[id] = state.sensors[id] || {};
  state.sensors[id].status = text;
}

function setNote(id, text) {
  var card = sensorCard(id);
  if (!card) return;
  var host = card.querySelector('[data-role="note"]');
  if (host) host.textContent = text || '';
  state.sensors[id] = state.sensors[id] || {};
  state.sensors[id].note = text || '';
}

function setVals(id, list) {
  var card = sensorCard(id);
  if (!card) return;
  var host = card.querySelector('[data-role="vals"]');
  if (!host) return;
  host.innerHTML = list
    .map(function (it) {
      return '<div class="sensor__val"><span>' + esc(it.k) + '</span><b>' + esc(it.v) + '</b></div>';
    })
    .join('');
  state.sensors[id] = state.sensors[id] || {};
  state.sensors[id].values = list.reduce(function (acc, it) {
    acc[it.k] = it.v;
    return acc;
  }, {});
}

function setList(id, lines) {
  var card = sensorCard(id);
  if (!card) return;
  var host = card.querySelector('[data-role="list"]');
  if (!host) return;
  host.innerHTML = (lines || []).map(function (l) {
    return '<div>' + esc(l) + '</div>';
  }).join('');
  state.sensors[id] = state.sensors[id] || {};
  state.sensors[id].extra = lines || [];
}

function markLive(id, on) {
  var card = sensorCard(id);
  if (!card) return;
  card.classList.toggle('is-live', !!on);
  var wave = card.querySelector('[data-role="wave"]');
  if (wave) wave.classList.toggle('is-live', !!on);
}

function setButtons(id, onDisabled, offDisabled) {
  var card = sensorCard(id);
  if (!card) return;
  var on = card.querySelector('[data-act="on"]');
  var off = card.querySelector('[data-act="off"]');
  if (on) on.disabled = !!onDisabled;
  if (off) off.disabled = !!offDisabled;
}

function apiError(err) {
  var name = (err && err.name) || 'Error';
  var map = {
    NotAllowedError: '权限被拒绝，或该接口要求用户手势 / 被 Permissions-Policy 阻止。',
    SecurityError: '被安全策略阻止：需要 HTTPS（或 localhost）并在顶层页面调用。',
    NotFoundError: '没有选择设备（用户取消）。',
    NotSupportedError: '当前环境不支持该功能：需要 HTTPS + 支持的浏览器与硬件。',
    NotReadableError: '设备被占用或系统未授予访问权限。',
    AbortError: '操作被中止。',
    NetworkError: '网络异常，主动测速失败。',
    TypeError: '接口调用参数不被接受，或浏览器未实现该 API。',
    InvalidStateError: '设备处于无效状态（可能已被其他页面占用）。'
  };
  return '错误 ' + name + '：' + (map[name] || (err && err.message) || '未知错误');
}

async function startSensor(id) {
  var rt = sensorRuntime[id];
  var def = defById(id);
  if (!rt || !def) return;
  if (rt.busy) return;
  rt.busy = true;

  try {
    setState(id, '请求中…', 'warn');
    var cleanup = await SENSOR_ACTIONS[id](id);
    rt.stop = typeof cleanup === 'function' ? cleanup : null;
    rt.startedAt = Date.now();
    setButtons(id, true, false);
    if (!state.sensors[id] || !state.sensors[id].status || state.sensors[id].status === '请求中…') {
      setState(id, '监听中', 'warn');
    }
  } catch (err) {
    markLive(id, false);
    setState(id, '失败', 'danger');
    setNote(id, apiError(err));
  } finally {
    rt.busy = false;
  }
}

function stopSensor(id) {
  var rt = sensorRuntime[id];
  var def = defById(id);
  if (!rt) return;
  if (rt.stop) {
    try {
      rt.stop();
    } catch (e) {}
    rt.stop = null;
  }
  markLive(id, false);
  setState(id, '已停止', 'muted');
  var sup = def ? def.support() : { ok: false };
  setButtons(id, !sup.ok, true);
  if (rt.spark) rt.spark.reset();
}

function renderSensors() {
  var grid = document.getElementById('sensor-grid');
  if (!grid) return;

  grid.innerHTML = SENSOR_DEFS.map(function (def) {
    return (
      '<article class="sensor" id="s-' + def.id + '">' +
        '<header class="sensor__head">' +
          '<span class="sensor__icon">' + icon(def.icon, 16) + '</span>' +
          '<div><h3>' + esc(def.name) + '</h3><div class="sensor__api">' + esc(def.api) + '</div></div>' +
          '<span class="sensor__state" data-role="state">' + tag('未授权', 'muted') + '</span>' +
        '</header>' +
        '<p class="sensor__desc">' + esc(def.desc) + '</p>' +
        '<div class="sensor__vals" data-role="vals"></div>' +
        '<div class="sensor__wave" data-role="wave"><canvas></canvas>' +
          '<span class="sensor__wave-hint">' + esc(def.hint || '等待授权') + '</span></div>' +
        '<div class="sensor__foot">' +
          '<button class="btn btn--secondary btn--sm" type="button" data-act="on">' +
            esc(def.actionLabel || '授权并读取') + '</button>' +
          '<button class="btn btn--ghost btn--sm" type="button" data-act="off" disabled>停止</button>' +
        '</div>' +
        '<p class="sensor__note" data-role="note"></p>' +
        '<div class="sensor__list" data-role="list"></div>' +
      '</article>'
    );
  }).join('');

  SENSOR_DEFS.forEach(function (def) {
    var card = sensorCard(def.id);
    if (!card) return;
    state.sensors[def.id] = { status: '未授权', note: '', values: {} };

    var canvas = card.querySelector('canvas');
    var sp = registerSpark(new Spark(canvas, def.series, { max: 120 }));
    sensorRuntime[def.id] = { spark: sp, stop: null, busy: false };

    card.querySelector('[data-act="on"]').addEventListener('click', function () {
      startSensor(def.id);
    });
    card.querySelector('[data-act="off"]').addEventListener('click', function () {
      stopSensor(def.id);
    });

    var sup = def.support();
    if (!sup.ok) {
      setState(def.id, '不支持', 'muted');
      setNote(def.id, sup.note || '当前浏览器未实现该接口。');
      setButtons(def.id, true, true);
    } else if (sup.note) {
      setNote(def.id, sup.note);
    }
  });
}

/* ---------- 01 加速度计 ---------- */
SENSOR_ACTIONS.accelerometer = async function (id) {
  var rt = sensorRuntime[id];
  var stops = [];
  var got = false;

  function feed(x, y, z, src) {
    got = true;
    markLive(id, true);
    setState(id, '实时', 'ok');
    rt.spark.push([x, y, z]);
    setVals(id, [
      { k: 'X', v: nf(x, 2) },
      { k: 'Y', v: nf(y, 2) },
      { k: 'Z', v: nf(z, 2) }
    ]);
    setNote(id, '数据源：' + src + ' · 单位 m/s²');
  }

  if ('Accelerometer' in window) {
    try {
      var g = new Accelerometer({ frequency: 20 });
      g.addEventListener('reading', function () {
        feed(g.x, g.y, g.z, 'Generic Sensor API');
      });
      g.addEventListener('error', function (e) {
        setNote(id, 'Generic Sensor 异常：' + ((e.error && e.error.name) || 'unknown'));
      });
      g.start();
      stops.push(function () {
        try { g.stop(); } catch (e) {}
      });
    } catch (e) {
      setNote(id, 'Generic Sensor 不可用：' + e.name + '，回退到 devicemotion。');
    }
  }

  var handler = function (e) {
    var a = e.accelerationIncludingGravity || e.acceleration;
    if (!a || (a.x == null && a.y == null && a.z == null)) return;
    feed(a.x || 0, a.y || 0, a.z || 0, 'devicemotion 事件');
  };
  window.addEventListener('devicemotion', handler);
  stops.push(function () {
    window.removeEventListener('devicemotion', handler);
  });

  var timer = setTimeout(function () {
    if (!got) {
      setState(id, '无数据', 'warn');
      setNote(id, '已监听 2.6 秒，设备未上报加速度。桌面环境通常没有该传感器，移动端才可用。');
    }
  }, 2600);
  stops.push(function () {
    clearTimeout(timer);
  });

  if (!got) setNote(id, '已开始监听，等待设备上报…');
  return function () {
    stops.forEach(function (f) {
      try { f(); } catch (e) {}
    });
  };
};

/* ---------- 02 陀螺仪 ---------- */
SENSOR_ACTIONS.gyroscope = async function (id) {
  var rt = sensorRuntime[id];
  var stops = [];
  var got = false;

  function feed(x, y, z, src) {
    got = true;
    markLive(id, true);
    setState(id, '实时', 'ok');
    rt.spark.push([x, y, z]);
    setVals(id, [
      { k: 'X', v: nf(x, 1) },
      { k: 'Y', v: nf(y, 1) },
      { k: 'Z', v: nf(z, 1) }
    ]);
    setNote(id, '数据源：' + src + ' · 单位 °/s');
  }

  if ('Gyroscope' in window) {
    try {
      var g = new Gyroscope({ frequency: 20 });
      g.addEventListener('reading', function () {
        var k = 180 / Math.PI;
        feed(g.x * k, g.y * k, g.z * k, 'Generic Sensor API');
      });
      g.addEventListener('error', function (e) {
        setNote(id, 'Generic Sensor 异常：' + ((e.error && e.error.name) || 'unknown'));
      });
      g.start();
      stops.push(function () {
        try { g.stop(); } catch (e) {}
      });
    } catch (e) {
      setNote(id, 'Generic Sensor 不可用：' + e.name + '，回退到 devicemotion。');
    }
  }

  var handler = function (e) {
    var r = e.rotationRate;
    if (!r) return;
    feed(r.alpha || 0, r.beta || 0, r.gamma || 0, 'devicemotion.rotationRate');
  };
  window.addEventListener('devicemotion', handler);
  stops.push(function () {
    window.removeEventListener('devicemotion', handler);
  });

  var timer = setTimeout(function () {
    if (!got) {
      setState(id, '无数据', 'warn');
      setNote(id, '设备未上报角速度，桌面端通常没有陀螺仪。');
    }
  }, 2600);
  stops.push(function () {
    clearTimeout(timer);
  });

  return function () {
    stops.forEach(function (f) {
      try { f(); } catch (e) {}
    });
  };
};

/* ---------- 03 磁力计 ---------- */
SENSOR_ACTIONS.magnetometer = async function (id) {
  var rt = sensorRuntime[id];
  var g = new Magnetometer({ frequency: 10 });
  function onReading() {
    markLive(id, true);
    setState(id, '实时', 'ok');
    rt.spark.push([g.x, g.y, g.z]);
    setVals(id, [
      { k: 'X', v: nf(g.x, 1) },
      { k: 'Y', v: nf(g.y, 1) },
      { k: 'Z', v: nf(g.z, 1) }
    ]);
    setNote(id, '单位 μT（微特斯拉）');
  }
  g.addEventListener('reading', onReading);
  g.start();
  return function () {
    g.removeEventListener('reading', onReading);
    try { g.stop(); } catch (e) {}
  };
};

/* ---------- 04 设备方向 ---------- */
SENSOR_ACTIONS.orientation = async function (id) {
  var rt = sensorRuntime[id];
  if (
    typeof DeviceOrientationEvent !== 'undefined' &&
    typeof DeviceOrientationEvent.requestPermission === 'function'
  ) {
    var res = await DeviceOrientationEvent.requestPermission();
    if (res !== 'granted') throw new Error('用户拒绝了设备方向权限');
  }

  var handler = function (e) {
    markLive(id, true);
    setState(id, '实时', 'ok');
    rt.spark.push([e.alpha || 0, e.beta || 0, e.gamma || 0]);
    setVals(id, [
      { k: 'α', v: nf(e.alpha, 1) + '°' },
      { k: 'β', v: nf(e.beta, 1) + '°' },
      { k: 'γ', v: nf(e.gamma, 1) + '°' }
    ]);
    setNote(id, '绝对朝向：' + (e.absolute ? '是（地磁参考）' : '否（相对参考）'));
  };
  window.addEventListener('deviceorientation', handler);

  var timer = setTimeout(function () {
    if (!state.sensors[id] || state.sensors[id].status !== '实时') {
      setState(id, '无数据', 'warn');
      setNote(id, '未收到 deviceorientation 事件：桌面浏览器通常不上报设备方向。');
    }
  }, 2600);

  return function () {
    clearTimeout(timer);
    window.removeEventListener('deviceorientation', handler);
  };
};

/* ---------- 05 设备运动 ---------- */
SENSOR_ACTIONS.motion = async function (id) {
  var rt = sensorRuntime[id];
  var handler = function (e) {
    var a = e.acceleration || {};
    var r = e.rotationRate || {};
    markLive(id, true);
    setState(id, '实时', 'ok');
    rt.spark.push([a.x || 0, a.y || 0, a.z || 0]);
    setVals(id, [
      { k: 'ax', v: nf(a.x, 2) },
      { k: 'ay', v: nf(a.y, 2) },
      { k: 'az', v: nf(a.z, 2) },
      { k: 'α', v: nf(r.alpha, 0) },
      { k: 'β', v: nf(r.beta, 0) },
      { k: 'γ', v: nf(r.gamma, 0) }
    ]);
    setNote(id, '采样间隔 ' + nf(e.interval, 0) + ' ms · 加速度 m/s² · 角速度 °/s');
  };
  window.addEventListener('devicemotion', handler);

  var timer = setTimeout(function () {
    if (!state.sensors[id] || state.sensors[id].status !== '实时') {
      setState(id, '无数据', 'warn');
      setNote(id, '未收到 devicemotion 事件：该接口主要由移动端提供。');
    }
  }, 2600);

  return function () {
    clearTimeout(timer);
    window.removeEventListener('devicemotion', handler);
  };
};

/* ---------- 06 环境光 ---------- */
SENSOR_ACTIONS.ambient = async function (id) {
  var rt = sensorRuntime[id];
  var s = new AmbientLightSensor({ frequency: 4 });
  function onReading() {
    markLive(id, true);
    setState(id, '实时', 'ok');
    rt.spark.push([s.illuminance]);
    setVals(id, [{ k: '照度', v: nf(s.illuminance, 1) + ' lux' }]);
    setNote(id, '数值越低表示环境越暗');
  }
  s.addEventListener('reading', onReading);
  s.start();
  return function () {
    s.removeEventListener('reading', onReading);
    try { s.stop(); } catch (e) {}
  };
};

/* ---------- 07 接近 ---------- */
SENSOR_ACTIONS.proximity = async function (id) {
  var rt = sensorRuntime[id];
  var s = new ProximitySensor({ frequency: 4 });
  function onReading() {
    markLive(id, true);
    setState(id, '实时', 'ok');
    rt.spark.push([s.distance]);
    setVals(id, [
      { k: '距离', v: nf(s.distance, 1) + ' cm' },
      { k: 'near', v: String(s.near) }
    ]);
    setNote(id, 'max ' + nf(s.max, 1) + ' cm');
  }
  s.addEventListener('reading', onReading);
  s.start();
  return function () {
    s.removeEventListener('reading', onReading);
    try { s.stop(); } catch (e) {}
  };
};

/* ---------- 08 振动 ---------- */
SENSOR_ACTIONS.vibration = async function (id) {
  var accepted = false;
  try {
    accepted = navigator.vibrate([180, 90, 180]);
  } catch (e) {}
  setVals(id, [{ k: '返回值', v: String(accepted) }]);
  setNote(id, accepted
    ? '浏览器已接受振动指令（是否真的振动取决于硬件）。'
    : '指令被拒绝或设备没有振动马达；桌面 Chrome 一般返回 false。');
  if (accepted) {
    setState(id, '已触发', 'ok');
    markLive(id, true);
    var rt = sensorRuntime[id];
    rt.spark.push([1]);
    setTimeout(function () {
      markLive(id, false);
    }, 700);
  } else {
    setState(id, '无振动', 'warn');
  }
  return null;
};

/* ---------- 09 电池 ---------- */
SENSOR_ACTIONS.battery = async function (id) {
  var rt = sensorRuntime[id];
  if (!navigator.getBattery) throw new Error('Battery API 不可用');
  var b = await navigator.getBattery();

  function render() {
    markLive(id, true);
    setState(id, '已读取', 'ok');
    rt.spark.push([Math.round(b.level * 100)]);
    setVals(id, [
      { k: '电量', v: Math.round(b.level * 100) + '%' },
      { k: '充电中', v: b.charging ? '是' : '否' },
      { k: '充满还需', v: b.chargingTime === Infinity ? '—' : Math.round(b.chargingTime / 60) + ' 分' },
      { k: '可用时间', v: b.dischargingTime === Infinity ? '—' : Math.round(b.dischargingTime / 60) + ' 分' }
    ]);
    setNote(id, '持续监听 level / charging / chargingTime / dischargingTime 变化');
  }

  render();
  b.addEventListener('levelchange', render);
  b.addEventListener('chargingchange', render);
  b.addEventListener('chargingtimechange', render);
  b.addEventListener('dischargingtimechange', render);

  return function () {
    b.removeEventListener('levelchange', render);
    b.removeEventListener('chargingchange', render);
    b.removeEventListener('chargingtimechange', render);
    b.removeEventListener('dischargingtimechange', render);
  };
};

/* ---------- 10 网络信息 ---------- */
SENSOR_ACTIONS.network = async function (id) {
  var rt = sensorRuntime[id];
  var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var cancelled = false;

  function info() {
    var dl = c && c.downlink != null ? c.downlink + ' Mbps' : '—';
    setVals(id, [
      { k: '类型', v: (c && c.type) || '—' },
      { k: '有效类型', v: (c && c.effectiveType) || '—' },
      { k: '下行', v: dl },
      { k: 'rtt', v: c && c.rtt != null ? c.rtt + ' ms' : '—' },
      { k: '省流量', v: c && c.saveData != null ? yn(c.saveData) : '—' },
      { k: '在线', v: navigator.onLine ? '是' : '否' }
    ]);
  }

  async function probe(round) {
    if (cancelled) return;
    var t0 = performance.now();
    try {
      await fetch(location.href + (location.href.indexOf('?') > -1 ? '&' : '?') + 'bf_probe=' + Date.now() + '_' + round, {
        cache: 'no-store',
        credentials: 'same-origin'
      });
      var ms = performance.now() - t0;
      rt.spark.push([ms]);
      markLive(id, true);
      setState(id, '实时', 'ok');
      setNote(id, '同源主动测速 · 第 ' + round + ' 次往返 ' + ms.toFixed(0) + ' ms');
      info();
    } catch (e) {
      setState(id, '测速失败', 'warn');
      setNote(id, apiError(e));
    }
  }

  await probe(1);
  setTimeout(function () { probe(2); }, 900);
  setTimeout(function () { probe(3); }, 1800);

  var onChange = function () {
    info();
    setNote(id, '网络状态发生变化，已刷新连接信息');
  };
  if (c && c.addEventListener) c.addEventListener('change', onChange);

  return function () {
    cancelled = true;
    if (c && c.removeEventListener) c.removeEventListener('change', onChange);
  };
};
