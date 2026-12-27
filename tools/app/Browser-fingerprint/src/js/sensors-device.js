/* ==========================================================================
   传感器 第 11–16 项：手柄 / 蓝牙 / USB / 串口 / HID / NFC
   ========================================================================== */

SENSOR_DEFS.push(
  {
    id: 'gamepad',
    name: 'Gamepad API',
    api: 'navigator.getGamepads()',
    icon: 'gamepad',
    desc: '读取已连接手柄的按钮与摇杆；浏览器要求先按一次手柄按键才会暴露设备。',
    hint: '按下手柄任意键',
    actionLabel: '开始监听',
    series: [{ label: '轴 0' }],
    support: function () {
      if (typeof navigator.getGamepads === 'function') return { ok: true };
      return { ok: false, note: '当前浏览器未实现 Gamepad API。' };
    }
  },
  {
    id: 'bluetooth',
    name: 'Web Bluetooth',
    api: 'navigator.bluetooth.requestDevice()',
    icon: 'bluetooth',
    desc: '请求配对蓝牙设备；点击后会弹出浏览器原生的设备选择框。',
    hint: '等待选择设备',
    actionLabel: '选择蓝牙设备',
    series: [{ label: 'RSSI' }],
    support: function () {
      if (navigator.bluetooth) {
        return {
          ok: true,
          note: isSecureContext ? '' : '当前非安全上下文，Chrome 会直接拒绝蓝牙请求。'
        };
      }
      return { ok: false, note: '当前浏览器未暴露 navigator.bluetooth（桌面 Chrome / Edge 才支持）。' };
    }
  },
  {
    id: 'usb',
    name: 'WebUSB',
    api: 'navigator.usb.requestDevice()',
    icon: 'usb',
    desc: '枚举并请求 USB 设备权限，可读取厂商 ID、产品 ID 与序列号。',
    hint: '等待选择设备',
    actionLabel: '选择 USB 设备',
    series: [{ label: '设备' }],
    support: function () {
      if (navigator.usb) {
        return { ok: true, note: isSecureContext ? '' : '非安全上下文下 WebUSB 会被拒绝。' };
      }
      return { ok: false, note: '当前浏览器未暴露 navigator.usb。' };
    }
  },
  {
    id: 'serial',
    name: 'Web Serial',
    api: 'navigator.serial.requestPort()',
    icon: 'serial',
    desc: '请求串口访问权限，常用于 Arduino / 开发板调试。',
    hint: '等待选择串口',
    actionLabel: '选择串口',
    series: [{ label: '端口' }],
    support: function () {
      if (navigator.serial) {
        return { ok: true, note: isSecureContext ? '' : '非安全上下文下 Web Serial 会被拒绝。' };
      }
      return { ok: false, note: '当前浏览器未暴露 navigator.serial。' };
    }
  },
  {
    id: 'hid',
    name: 'WebHID',
    api: 'navigator.hid.requestDevice()',
    icon: 'hid',
    desc: '访问人体学输入设备（键盘、鼠标、手柄等），可读取设备描述符。',
    hint: '等待选择设备',
    actionLabel: '选择 HID 设备',
    series: [{ label: '设备' }],
    support: function () {
      if (navigator.hid) {
        return { ok: true, note: isSecureContext ? '' : '非安全上下文下 WebHID 会被拒绝。' };
      }
      return { ok: false, note: '当前浏览器未暴露 navigator.hid。' };
    }
  },
  {
    id: 'nfc',
    name: 'WebNFC',
    api: 'NDEFReader.scan()',
    icon: 'nfc',
    desc: '扫描 NFC 标签并读取 NDEF 记录；仅在 Android Chrome 且 HTTPS 下可用。',
    hint: '等待贴卡',
    actionLabel: '开始扫描',
    series: [{ label: '标签' }],
    support: function () {
      if ('NDEFReader' in window) return { ok: true };
      return { ok: false, note: '桌面浏览器未实现 WebNFC，需 Android Chrome + HTTPS。' };
    }
  }
);

/* ---------- 11 手柄 ---------- */
SENSOR_ACTIONS.gamepad = async function (id) {
  var rt = sensorRuntime[id];
  var t0 = Date.now();
  var raf = null;
  var stopped = false;

  function tick() {
    if (stopped) return;
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    var list = Array.prototype.filter.call(pads, Boolean);

    if (list.length) {
      var p = list[0];
      markLive(id, true);
      setState(id, '已连接', 'ok');
      setVals(id, [
        { k: '数量', v: String(list.length) },
        { k: '按钮', v: String(p.buttons.length) },
        { k: '轴', v: String(p.axes.length) }
      ]);
      rt.spark.push([p.axes[0] || 0]);
      setNote(id, 'mapping=' + p.mapping + ' · id=' + p.id);
      setList(id, list.map(function (g) {
        return '#' + g.index + ' ' + g.id;
      }));
      state.sensors[id].gamepads = list.map(function (g) {
        return { id: g.id, mapping: g.mapping, buttons: g.buttons.length, axes: g.axes.length };
      });
    } else if (Date.now() - t0 < 6000) {
      setState(id, '等待手柄…', 'warn');
      setNote(id, '请按一下手柄上的任意按键，浏览器才会把设备暴露给页面。');
    } else {
      setState(id, '未检测到', 'warn');
      setNote(id, '6 秒内没有检测到手柄，可再次点击「开始监听」重试。');
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  tick();

  var onConn = function (e) {
    setNote(id, '已连接：' + e.gamepad.id);
  };
  window.addEventListener('gamepadconnected', onConn);

  return function () {
    stopped = true;
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('gamepadconnected', onConn);
  };
};

/* ---------- 12 蓝牙 ---------- */
SENSOR_ACTIONS.bluetooth = async function (id) {
  if (!navigator.bluetooth) throw new Error('Web Bluetooth 不可用');
  var dev = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: ['battery_service', 'device_information']
  });
  markLive(id, true);
  setState(id, '已授权', 'ok');
  setVals(id, [
    { k: '名称', v: dev.name || '（未命名）' },
    { k: 'ID', v: dev.id },
    { k: 'GATT', v: dev.gatt ? '可连接' : '不可用' }
  ]);
  setList(id, ['name: ' + (dev.name || '—'), 'id: ' + dev.id]);
  setNote(id, '设备由浏览器原生选择框返回，页面只拿到脱敏后的 ID 与名称。');
  state.sensors[id].values = { name: dev.name || '', id: dev.id };
  return null;
};

/* ---------- 13 USB ---------- */
SENSOR_ACTIONS.usb = async function (id) {
  if (!navigator.usb) throw new Error('WebUSB 不可用');
  var dev = await navigator.usb.requestDevice({ filters: [] });
  var hex = function (n) {
    return '0x' + ('0000' + Number(n).toString(16)).slice(-4).toUpperCase();
  };
  markLive(id, true);
  setState(id, '已授权', 'ok');
  setVals(id, [
    { k: '厂商 ID', v: hex(dev.vendorId) },
    { k: '产品 ID', v: hex(dev.productId) },
    { k: '设备', v: dev.productName || '（未命名）' }
  ]);
  setList(id, [
    'manufacturer: ' + (dev.manufacturerName || '—'),
    'product: ' + (dev.productName || '—'),
    'serial: ' + (dev.serialNumber || '—')
  ]);
  setNote(id, 'USB 设备描述符可用于跨站点关联同一台硬件。');
  return null;
};

/* ---------- 14 串口 ---------- */
SENSOR_ACTIONS.serial = async function (id) {
  if (!navigator.serial) throw new Error('Web Serial 不可用');
  var port = await navigator.serial.requestPort();
  var info = port.getInfo ? port.getInfo() : {};
  var hex = function (n) {
    return n == null ? '—' : '0x' + ('0000' + Number(n).toString(16)).slice(-4).toUpperCase();
  };
  markLive(id, true);
  setState(id, '已授权', 'ok');
  setVals(id, [
    { k: 'USB 厂商', v: hex(info.usbVendorId) },
    { k: 'USB 产品', v: hex(info.usbProductId) },
    { k: '可读', v: port.readable ? '是' : '否' }
  ]);
  setList(id, [
    'usbVendorId: ' + hex(info.usbVendorId),
    'usbProductId: ' + hex(info.usbProductId)
  ]);
  setNote(id, '串口权限按源持久化，二次访问不再弹窗。');
  return null;
};

/* ---------- 15 HID ---------- */
SENSOR_ACTIONS.hid = async function (id) {
  if (!navigator.hid) throw new Error('WebHID 不可用');
  var devices = await navigator.hid.requestDevice({ filters: [] });
  var list = Array.prototype.slice.call(devices || []);
  if (!list.length) throw new Error('未选择任何 HID 设备');

  markLive(id, true);
  setState(id, '已授权', 'ok');
  var d = list[0];
  var hex = function (n) {
    return '0x' + ('0000' + Number(n).toString(16)).slice(-4).toUpperCase();
  };
  setVals(id, [
    { k: '设备', v: d.productName || '（未命名）' },
    { k: '厂商 ID', v: hex(d.vendorId) },
    { k: '产品 ID', v: hex(d.productId) }
  ]);
  setList(id, list.map(function (x) {
    return (x.productName || 'HID') + ' · ' + hex(x.vendorId) + ':' + hex(x.productId);
  }));
  setNote(id, 'HID 设备通常包含键盘、鼠标、手柄与复合设备。');
  state.sensors[id].extra = list.map(function (x) {
    return { productName: x.productName, vendorId: x.vendorId, productId: x.productId };
  });
  return null;
};

/* ---------- 16 NFC ---------- */
SENSOR_ACTIONS.nfc = async function (id) {
  if (!('NDEFReader' in window)) throw new Error('WebNFC 不可用');
  var reader = new NDEFReader();
  await reader.scan({ signal: undefined });
  setState(id, '扫描中', 'warn');
  setNote(id, '请把 NFC 标签靠近设备背面…');

  reader.addEventListener('reading', function (event) {
    markLive(id, true);
    setState(id, '已读取', 'ok');
    setVals(id, [
      { k: '序列号', v: event.serialNumber || '—' },
      { k: '记录数', v: String((event.message && event.message.records.length) || 0) }
    ]);
    var lines = [];
    if (event.message && event.message.records) {
      event.message.records.forEach(function (r, i) {
        lines.push('#' + i + ' ' + r.recordType);
      });
    }
    setList(id, lines);
    setNote(id, '标签序列号可唯一标识一枚实体卡。');
  });

  reader.addEventListener('readingerror', function () {
    setState(id, '读取失败', 'danger');
    setNote(id, '标签不可读，请重新贴近。');
  });

  var ctrl = new AbortController();
  return function () {
    try {
      ctrl.abort();
    } catch (e) {}
  };
};
