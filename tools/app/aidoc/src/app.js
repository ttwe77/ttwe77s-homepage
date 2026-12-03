/* =========================================================================
   Inkwell · OpenAI 兼容接口驱动的 Markdown 编辑器
   - 文档库：多篇文稿存在 localStorage，可新建 / 切换 / 重命名 / 删除 / 搜索
   - 停笔 2 秒 → 光标处灰字建议（流式），Tab 收下 / Esc 丢弃
   - 方向键位 → 输入方向（"更具体""换个角度"），按方向流式生成建议
   - 续写 / 改写 / 接受 / 忽略等所有键位都可在设置里重新录制
   - 左右边栏都能收起，编辑器随宽度平滑伸展
   ========================================================================= */
(function () {
  'use strict';

  const {
    EditorState, StateField, StateEffect, Prec, Transaction,
    EditorView, keymap, Decoration, WidgetType, placeholder,
    drawSelection, dropCursor, Compartment,
    history, historyKeymap, defaultKeymap, indentMore, indentLess,
    HighlightStyle, syntaxHighlighting, indentOnInput,
    markdown, searchKeymap, highlightSelectionMatches, tags,
  } = CM;

  /* ---------------------------------------------------------------- 配置 */

  const DEFAULTS = {
    baseUrl: 'http://127.0.0.1:9931',
    provider: 'local',
    apiKeys: {},          // 按服务商分别记住 Key，切换预设不会串味
    modelId: '',          // 留空则取 /v1/models 返回的第一个
    thinking: false,
    autoSuggest: true,
    debounce: 2000,
    contextChars: 1500,
    ghostTokens: 80,
    ghostTemp: 0.25,
    longTokens: 900,
    longTemp: 0.75,
    // 云同步（可选）：不填地址就是纯本地，一个请求都不会发
    syncEnabled: false,
    syncUrl: '',
    syncToken: '',
  };

  // 预设只负责填地址和默认模型；用户可以随意改，保存时不会被预设覆盖
  const PROVIDERS = {
    local:    { label: '本地模型', base: 'http://127.0.0.1:9931', model: '' },
    openai:   { label: 'OpenAI', base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    deepseek: { label: 'DeepSeek', base: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    moonshot: { label: 'Kimi', base: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
    qwen:     { label: '通义千问', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
    custom:   { label: '自定义', base: '', model: '' },
  };

  // 动作 id → CodeMirror 键位串。global 表示走 window 级监听。
  const ACTIONS = [
    { id: 'accept',    label: '接受灰字建议',       def: 'Tab' },
    { id: 'ignore',    label: '忽略 / 停止',        def: 'Escape' },
    { id: 'continue',  label: '长程续写',           def: 'Mod-Enter' },
    { id: 'rewrite',   label: '改写选区',           def: 'Mod-Shift-Enter' },
    { id: 'direction', label: '方向输入',           def: 'Alt-\\' },
    { id: 'stop',      label: '停止续写 / 撤销',    def: 'Mod-z' },
    { id: 'save',      label: '导出 Markdown',      def: 'Mod-s' },
    { id: 'newDoc',    label: '新建文档',           def: 'Mod-Alt-n', global: true },
    { id: 'toggleRail',label: '切换文档库',         def: 'Mod-Alt-d', global: true },
    { id: 'togglePanel',label:'切换 AI 助手',       def: 'Mod-Alt-p', global: true },
  ];
  const DEFAULT_KEYS = Object.fromEntries(ACTIONS.map((a) => [a.id, a.def]));

  const NS = 'inkwell.v1';
  const load = (k, fb) => {
    try {
      const raw = localStorage.getItem(NS + '.' + k);
      return raw == null ? fb : JSON.parse(raw);
    } catch (_) { return fb; }
  };
  const store = (k, v) => {
    try { localStorage.setItem(NS + '.' + k, JSON.stringify(v)); } catch (_) {}
  };

  const S = Object.assign({}, DEFAULTS, load('settings', {}));
  S.keys = Object.assign({}, DEFAULT_KEYS, load('keys', {}) || {});
  if (!S.apiKeys || typeof S.apiKeys !== 'object' || Array.isArray(S.apiKeys)) S.apiKeys = {};
  if (!PROVIDERS[S.provider]) S.provider = 'local';
  const clamp = (v, lo, hi, fb) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.min(hi, Math.max(lo, n));
  };

  /* ------------------------------------------------------------------ DOM */

  const $ = (id) => document.getElementById(id);
  const editorHost = $('editor');
  const titleInput = $('doc-title');
  const modelStatus = $('model-status');
  const panelEl = $('panel');
  const btnPanel = $('btn-panel');
  const panelTag = $('panel-tag');
  const keyHint = $('key-hint');
  const badgeContinue = $('badge-continue');
  const autoToggle = $('auto-toggle');
  const autoBtn = $('auto-btn');
  const statWords = $('stat-words');
  const statPos = $('stat-pos');
  const statSuggest = $('stat-suggest');
  const banner = $('banner');
  const bannerMsg = $('banner-msg');
  const bannerClose = $('banner-close');
  const aiFloat = $('ai-float');
  const floatText = $('ai-float-text');
  const floatSpin = $('ai-float-spin');
  const floatStop = $('ai-float-stop');
  const floatUndo = $('ai-float-undo');
  const promptBar = $('prompt-bar');
  const promptInput = $('prompt-input');
  const docList = $('doc-list');
  const docFilter = $('doc-filter');
  const railStat = $('rail-stat');
  const rewriteInstr = $('rewrite-instr');
  const rewriteTarget = $('rewrite-target');
  const resultCard = $('result-card');
  const resultText = $('result-text');
  const resultMeta = $('result-meta');
  const btnApply = $('btn-apply');
  const btnInsert = $('btn-insert');
  const btnCopy = $('btn-copy');
  const toastEl = $('toast');
  const dlg = $('settings');
  const sProvider = $('s-provider');
  const sBase = $('s-base');
  const sKey = $('s-key');
  const sModel = $('s-model');
  const sModelList = $('s-model-list');
  const sConn = $('s-conn');
  const keyList = $('key-list');
  const sThinking = $('s-thinking');
  const sAuto = $('s-auto');
  const sDebounce = $('s-debounce');
  const sContext = $('s-context');
  const sGhostTokens = $('s-ghost-tokens');
  const sTemp = $('s-temp');
  const sLong = $('s-long');
  const sSyncOn = $('s-sync-on');
  const sSyncUrl = $('s-sync-url');
  const sSyncToken = $('s-sync-token');
  const sSyncState = $('s-sync-state');
  const btnSync = $('btn-sync');
  const askDrawer = $('ask-drawer');
  const askThinkBtn = $('ask-think');
  const askModel = $('ask-model');
  const askSessionList = $('ask-session-list');
  const askThread = $('ask-thread');
  const askInput = $('ask-input');
  const askRange = $('ask-context-range');
  const askAllCheck = $('ask-context-all');
  const askValue = $('ask-context-value');
  const askSend = $('ask-send');
  const askStop = $('ask-stop');
  const askChips = document.querySelectorAll('#ask-chips .ask-chip');

  /* --------------------------------------------------------------- 示例文 */

  const SAMPLE = [
    '# 先在这里坐一会儿',
    '',
    '这是 Inkwell——一个把本地模型焊进写作流程的 Markdown 编辑器。推理全在你自己机器上跑，稿子也只存在这块硬盘的浏览器里。',
    '',
    '## 它会怎么插嘴',
    '',
    '停笔两秒，光标处会浮出一行灰字，那是模型顺着你上一句想出来的下半句。收下按 `Tab`，忘掉按 `Esc`。',
    '',
    '嫌它猜得不对，按 `Alt + \\` 直接给方向：「换个角度」「加个具体例子」「写得再冷一点」。它会照着你的方向、一边吐字一边显示。',
    '',
    '想让它干重活，看右边：`Ctrl + Enter` 接着写几段（写完 `Ctrl + Z` 一次撤回），`Ctrl + Shift + Enter` 改写选中的段落。',
    '',
    '顶栏那个气泡按钮是「提问 AI」：起标题、理结构、挑毛病、往下写，都能跟它商量，问题也可以留空。聊出来的东西只待在抽屉里，不会动你一个字。',
    '',
    '左边是文档库。所有稿子都躺在浏览器本地，新建、切换、改名、删除都在那儿，不会上传到任何地方。',
    '',
    '## 轮到你了',
    '',
    '把光标放到最后一行末尾，停两秒，或者按 `Alt + \\` 直接催它。',
    '',
    '写作这件事最诡异的地方在于，',
    '',
  ].join('\n');

  /* ------------------------------------------------------------ 文档库数据 */

  let DB = { docs: [], activeId: null };
  let renamingId = null;
  let pendingDeleteId = null;
  let railPinned = null;     // 用户手动设过就记住，不再跟着窗口宽度自动改
  let railOpen = true;
  let panelPinned = null;
  let panelOpen = true;
  let persistTimer = 0;

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function currentDoc() {
    return DB.docs.find((d) => d.id === DB.activeId) || null;
  }

  function loadDB() {
    const raw = load('docs', null);
    if (raw && Array.isArray(raw.docs) && raw.docs.length) {
      const docs = raw.docs.filter((d) => d && typeof d.id === 'string' && typeof d.text === 'string');
      if (docs.length) {
        DB.docs = docs;
        DB.activeId = raw.activeId && docs.some((d) => d.id === raw.activeId)
          ? raw.activeId
          : docs[0].id;
        try { localStorage.removeItem(NS + '.doc'); } catch (_) {}
        return;
      }
    }
    // 老版本只有一篇草稿，迁移成第一篇文档
    const legacy = load('doc', null);
    const id = uid();
    const now = Date.now();
    DB.docs = [{
      id,
      title: (legacy && legacy.title) || '未命名文档',
      text: legacy && typeof legacy.text === 'string' ? legacy.text : SAMPLE,
      createdAt: (legacy && legacy.at) || now,
      updatedAt: (legacy && legacy.at) || now,
    }];
    DB.activeId = id;
    writeStore();
    try { localStorage.removeItem(NS + '.doc'); } catch (_) {}
  }

  function writeStore() {
    try {
      localStorage.setItem(NS + '.docs', JSON.stringify({ v: 1, docs: DB.docs, activeId: DB.activeId }));
    } catch (e) {
      railStat.textContent = '存储已满';
      toast('浏览器本地存储满了，删几篇旧文档再写吧');
    }
  }

  function saveActiveDoc(touch) {
    const d = currentDoc();
    if (!d) return;
    if (editorView) {
      d.text = editorView.state.doc.toString();
      d.title = (titleInput.value || '').trim() || '未命名文档';
    }
    if (touch !== false) d.updatedAt = Date.now();
    writeStore();
  }

  function schedulePersist() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistTimer = 0;
      saveActiveDoc(true);
      patchActiveRow();
      scheduleSync(2500);
    }, 600);
  }

  function relTime(ts) {
    const diff = Date.now() - (ts || 0);
    if (diff < 60e3) return '刚刚';
    if (diff < 3600e3) return Math.floor(diff / 60e3) + ' 分钟前';
    if (diff < 86400e3) return Math.floor(diff / 3600e3) + ' 小时前';
    if (diff < 2 * 86400e3) return '昨天';
    const d = new Date(ts || Date.now());
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  const ICON_PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  const ICON_TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2L17.5 7"/></svg>';

  function renderDocs() {
    const q = (docFilter.value || '').trim().toLowerCase();
    let list = DB.docs.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    if (q) {
      list = list.filter((d) =>
        d.title.toLowerCase().includes(q) || d.text.toLowerCase().includes(q));
    }

    docList.textContent = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'doc-empty';
      empty.textContent = q ? '没有匹配的文稿' : '还没有文档，点右上角「＋ 新建」';
      docList.appendChild(empty);
    } else {
      for (const d of list) docList.appendChild(docRow(d));
    }
    railStat.textContent = DB.docs.length + ' 篇 · 存在浏览器本地';
    renderRailStat();
  }

  function docRow(d) {
    const row = document.createElement('div');
    row.className = 'doc-item' + (d.id === DB.activeId ? ' active' : '');
    row.dataset.id = d.id;

    if (renamingId === d.id) {
      const input = document.createElement('input');
      input.className = 'doc-rename';
      input.value = d.title;
      input.spellcheck = false;
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); commitRename(d.id, input.value); }
        else if (e.key === 'Escape') { renamingId = null; renderDocs(); }
      });
      input.addEventListener('blur', () => {
        if (renamingId === d.id) commitRename(d.id, input.value);
      });
      row.appendChild(input);
      setTimeout(() => { input.focus(); input.select(); }, 10);
      return row;
    }

    const t = document.createElement('div');
    t.className = 'doc-item-title';
    t.textContent = d.title;

    const m = document.createElement('div');
    m.className = 'doc-item-meta';
    m.textContent = relTime(d.updatedAt) + ' · ' + countWords(d.text).toLocaleString('en-US') + ' 字';

    // 待确认删除：单独一行，别压在标题上
    if (pendingDeleteId === d.id) {
      t.style.paddingRight = '0';
      const bar = document.createElement('div');
      bar.className = 'doc-confirm';
      const label = document.createElement('span');
      label.textContent = '删掉这篇？';
      const yes = document.createElement('button');
      yes.dataset.act = 'del-yes';
      yes.className = 'danger';
      yes.textContent = '删除';
      const no = document.createElement('button');
      no.dataset.act = 'del-no';
      no.textContent = '取消';
      bar.append(label, yes, no);
      row.append(t, bar);
      return row;
    }

    const acts = document.createElement('div');
    acts.className = 'doc-item-actions';

    const ren = document.createElement('button');
    ren.className = 'doc-act';
    ren.dataset.act = 'rename';
    ren.title = '重命名';
    ren.innerHTML = ICON_PEN;
    const del = document.createElement('button');
    del.className = 'doc-act';
    del.dataset.act = 'del';
    del.title = '删除';
    del.innerHTML = ICON_TRASH;
    acts.append(ren, del);

    row.append(t, m, acts);
    return row;
  }

  function patchActiveRow() {
    const d = currentDoc();
    if (!d) return;
    const row = docList.querySelector('.doc-item[data-id="' + d.id + '"]');
    if (!row) return;
    const t = row.querySelector('.doc-item-title');
    const m = row.querySelector('.doc-item-meta');
    if (t) t.textContent = d.title;
    if (m) m.textContent = relTime(d.updatedAt) + ' · ' + countWords(d.text).toLocaleString('en-US') + ' 字';
  }

  function commitRename(id, value) {
    const d = DB.docs.find((x) => x.id === id);
    const title = (value || '').trim();
    renamingId = null;
    if (d && title && title !== d.title) {
      d.title = title;
      d.updatedAt = Date.now();
      if (d.id === DB.activeId) {
        titleInput.value = title;
        document.title = title + ' · Inkwell';
      }
      writeStore();
      scheduleSync(1200);
    }
    renderDocs();
  }

  function uniqueTitle(base) {
    if (!DB.docs.some((d) => d.title === base)) return base;
    let n = 2;
    while (DB.docs.some((d) => d.title === base + ' ' + n)) n++;
    return base + ' ' + n;
  }

  function openDoc(id) {
    if (!id || id === DB.activeId) return;
    const d = DB.docs.find((x) => x.id === id);
    if (!d) return;
    saveActiveDoc(true);
    DB.activeId = id;
    loadIntoEditor(d);
    writeStore();
    renderDocs();
  }

  function newDoc(text, title) {
    saveActiveDoc(true);
    const now = Date.now();
    const d = {
      id: uid(),
      title: title || uniqueTitle('未命名文档'),
      text: text == null ? '' : text,
      createdAt: now,
      updatedAt: now,
    };
    DB.docs.unshift(d);
    DB.activeId = d.id;
    docFilter.value = '';
    loadIntoEditor(d);
    writeStore();
    renderDocs();
    scheduleSync(1200);
    toast('新建文档');
  }

  function deleteDoc(id) {
    const i = DB.docs.findIndex((d) => d.id === id);
    if (i < 0) return;

    // 记一笔待删除：真删了不告诉服务器，下次同步它就带着全文回来了
    if (syncOn()) {
      SYNC.deletes[id] = Date.now();
      persistSync();
      scheduleSync(400);
    }

    const wasActive = DB.activeId === id;
    DB.docs.splice(i, 1);
    pendingDeleteId = null;

    if (!DB.docs.length) {
      const now = Date.now();
      const d = { id: uid(), title: '未命名文档', text: '', createdAt: now, updatedAt: now };
      DB.docs.push(d);
      DB.activeId = d.id;
      loadIntoEditor(d);
      writeStore();
      renderDocs();
      toast('已删除，留了一篇空白文档');
      return;
    }

    if (wasActive) {
      DB.activeId = DB.docs[0].id;
      loadIntoEditor(DB.docs[0]);
    }
    writeStore();
    renderDocs();
    toast('已删除');
  }

  function applyRail() {
    document.body.classList.toggle('rail-hidden', !railOpen);
    document.body.classList.toggle('rail-open', railOpen);
    $('btn-rail').classList.toggle('on', railOpen);
  }

  function toggleRail(force) {
    railOpen = force == null ? !railOpen : !!force;
    railPinned = railOpen;
    applyRail();
    store('railOpen', railOpen);
  }

  // 窄屏下侧栏是盖在正文上的抽屉，选完文档该自己让开。
  // 这里不写 store：这不是「我不要侧栏了」，只是这一下用完先收起来，
  // 窗口拉宽时该自动回来还得回来。
  function closeRailSoft() {
    if (!railOpen) return;
    railOpen = false;
    applyRail();
  }

  const railIsOverlay = () => window.innerWidth <= 1120;

  function applyPanel() {
    document.body.classList.toggle('panel-hidden', !panelOpen);
    document.body.classList.toggle('panel-open', panelOpen);
    btnPanel.classList.toggle('on', panelOpen);
    $('btn-panel').title = (panelOpen ? '收起' : '展开') + ' AI 助手（Ctrl+Alt+P）';
  }

  function togglePanel(force) {
    const want = force == null ? !panelOpen : !!force;
    if (want && askOpen) closeAsk(true);   // 想开右栏，就得先让 AI 抽屉退位
    panelOpen = want;
    panelPinned = panelOpen;
    applyPanel();
    store('panelOpen', panelOpen);
  }

  /* ---------------------------------------------------------------- 云同步 */
  // 纯可选：没开开关就一个网络请求都不发，文档还是只在 localStorage 里。
  //
  // 合并策略（宁可多一份副本，也不静默丢字）：
  //   1. 先拉：服务器 updatedAt 更新的文档覆盖本地；本地自上次同步后也改过，
  //      就把本地旧内容另存一篇「冲突副本」，再采用服务器的。
  //   2. 再推：本地比服务器新的推上去，带 baseRev；被 409 挡住就看谁的时间新。
  //   3. 删除写墓碑：真删了的话，别的设备一同步就会把它复活。

  const SYNC = (() => {
    const raw = load('sync', null);
    const st = (raw && typeof raw === 'object') ? raw : {};
    return {
      rev: Number(st.rev) || 0,                                        // 服务器版本水位
      seen: (st.seen && typeof st.seen === 'object') ? st.seen : {},   // id → {u, r}
      deletes: (st.deletes && typeof st.deletes === 'object') ? st.deletes : {}, // 待推送的删除
      at: Number(st.at) || 0,
      error: '',
    };
  })();
  let syncBusy = false;
  let syncTimer = 0;

  function persistSync() {
    store('sync', { rev: SYNC.rev, seen: SYNC.seen, deletes: SYNC.deletes, at: SYNC.at });
  }

  function syncBase() {
    let u = (S.syncUrl || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;   // 只填域名也认
    return u;
  }

  function syncOn() {
    return !!S.syncEnabled && !!syncBase();
  }

  function syncClock(ts) {
    const d = new Date(ts || Date.now());
    return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function seenOf(id) {
    const v = SYNC.seen[id];
    return (v && typeof v === 'object') ? v : null;
  }

  function markSeen(id, doc) {
    SYNC.seen[id] = { u: (doc && doc.updatedAt) || 0, r: (doc && doc.rev) || 0 };
  }

  async function syncApi(method, path, body, override) {
    const base = (override && override.url ? override.url : syncBase()) || '';
    if (!base) throw new Error('没填同步服务器地址');
    const tok = ((override && override.token != null ? override.token : S.syncToken) || '').trim();
    const headers = {};
    if (tok) headers['X-API-Key'] = tok;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });

    let data = null;
    try { data = await res.json(); } catch (_) { /* 非 JSON，下面按状态码报错 */ }

    if (res.status === 409 && data && data.doc) {
      const err = new Error('conflict');
      err.conflict = data.doc;
      throw err;
    }
    if (!res.ok) throw new Error((data && data.error) || ('HTTP ' + res.status));
    return data || {};
  }

  function setSyncState(cls, text) {
    if (!sSyncState) return;
    const dot = sSyncState.querySelector('.dot');
    if (dot) dot.className = 'dot' + (cls ? ' ' + cls : '');
    const label = sSyncState.querySelector('span:last-child');
    if (label) label.textContent = text;
  }

  function renderSyncState() {
    if (!sSyncState) return;
    if (!S.syncEnabled) { setSyncState('', '未开启 · 文档只存在本地'); return; }
    if (!syncBase()) { setSyncState('err', '还没填服务器地址'); return; }
    if (syncBusy) { setSyncState('busy', '同步中…'); return; }
    if (SYNC.error) { setSyncState('err', SYNC.error); return; }
    if (SYNC.at) { setSyncState('ok', '已同步 ' + syncClock(SYNC.at) + ' · 服务器 rev ' + SYNC.rev); return; }
    setSyncState('', '已就绪，点保存后自动同步');
  }

  function renderRailStat() {
    let tail;
    if (!syncOn()) tail = ' · 存在浏览器本地';
    else if (syncBusy) tail = ' · 同步中…';
    else if (SYNC.error) tail = ' · 同步失败';
    else if (SYNC.at) tail = ' · 已同步 ' + syncClock(SYNC.at);
    else tail = ' · 等首次同步';
    railStat.textContent = DB.docs.length + ' 篇' + tail;
    railStat.title = syncOn() ? '点一下立即同步' : '文档只存在这台设备的浏览器里';
    railStat.style.cursor = syncOn() ? 'pointer' : 'default';
    if (btnSync) btnSync.classList.toggle('hidden', !S.syncEnabled);
    if (btnSync) btnSync.classList.toggle('on', !!S.syncEnabled && !SYNC.error);
  }

  // 冲突时把本地那份留成副本，正文一个字都不扔
  function conflictCopy(d) {
    const now = Date.now();
    const copy = {
      id: uid(),
      title: uniqueTitle((d.title || '未命名文档') + ' · 冲突副本'),
      text: d.text || '',
      createdAt: d.createdAt || now,
      updatedAt: now,
    };
    DB.docs.unshift(copy);
    toast('「' + (d.title || '未命名文档') + '」在别处也改过，旧内容已存成副本');
    return copy;
  }

  function ensureActiveDoc() {
    if (!DB.docs.length) {
      const now = Date.now();
      DB.docs.push({ id: uid(), title: '未命名文档', text: '', createdAt: now, updatedAt: now });
    }
    if (!currentDoc()) DB.activeId = DB.docs[0].id;
    return currentDoc();
  }

  function mergeServerDoc(sd, ctx) {
    if (!sd || typeof sd.id !== 'string') return;

    // 墓碑：确认删除，别让它在本地复活
    if (sd.deleted) {
      const i = DB.docs.findIndex((d) => d.id === sd.id);
      if (i >= 0) {
        if (DB.activeId === sd.id) ctx.needActive = true;
        DB.docs.splice(i, 1);
        delete SYNC.seen[sd.id];
        ctx.changed = true;
      }
      return;
    }

    const i = DB.docs.findIndex((d) => d.id === sd.id);
    if (i < 0) {
      DB.docs.push({
        id: sd.id,
        title: sd.title || '未命名文档',
        text: typeof sd.text === 'string' ? sd.text : '',
        createdAt: sd.createdAt || sd.updatedAt || Date.now(),
        updatedAt: sd.updatedAt || 0,
      });
      markSeen(sd.id, sd);
      ctx.changed = true;
      ctx.pulled++;
      return;
    }

    const d = DB.docs[i];
    const seen = seenOf(d.id);
    if ((sd.updatedAt || 0) > (d.updatedAt || 0)) {
      // 本地自上次同步后也动过，两边都改了 → 留副本
      if (seen && seen.u !== d.updatedAt && (sd.text || '') !== (d.text || '')) {
        conflictCopy(d);
        ctx.conflicts++;
      }
      d.title = sd.title || d.title;
      d.text = typeof sd.text === 'string' ? sd.text : d.text;
      d.createdAt = sd.createdAt || d.createdAt;
      d.updatedAt = sd.updatedAt;
      if (d.id === DB.activeId) ctx.needActive = true;
      ctx.changed = true;
      ctx.pulled++;
    }
    markSeen(sd.id, sd);
  }

  async function pushDoc(d, ctx) {
    const seen = seenOf(d.id);
    const body = {
      title: d.title || '未命名文档',
      text: d.text || '',
      createdAt: d.createdAt || 0,
      updatedAt: d.updatedAt || Date.now(),
    };
    if (seen && seen.r) body.baseRev = seen.r;

    try {
      const r = await syncApi('PUT', '/api/docs/' + encodeURIComponent(d.id), body);
      markSeen(d.id, r.doc);
      ctx.pushed++;
      return;
    } catch (e) {
      if (!e.conflict) throw e;
      const s = e.conflict;

      if ((s.updatedAt || 0) > (d.updatedAt || 0)) {
        // 服务器那份更新：本地这份存副本，然后采用服务器的
        conflictCopy(d);
        ctx.conflicts++;
        d.title = s.title || d.title;
        d.text = typeof s.text === 'string' ? s.text : d.text;
        d.createdAt = s.createdAt || d.createdAt;
        d.updatedAt = s.updatedAt;
        if (d.id === DB.activeId) ctx.needActive = true;
        markSeen(d.id, s);
      } else {
        // 本地更新：拿服务器 rev 当底再推一次（这次一定过得去）
        body.baseRev = s.rev;
        const r2 = await syncApi('PUT', '/api/docs/' + encodeURIComponent(d.id), body);
        markSeen(d.id, r2.doc);
        ctx.pushed++;
      }
    }
  }

  async function syncNow(manual) {
    if (!S.syncEnabled) {
      if (manual) toast('先去设置里打开云同步');
      return false;
    }
    if (!syncBase()) {
      if (manual) toast('还差一个同步服务器地址');
      return false;
    }
    if (syncBusy) return false;

    syncBusy = true;
    SYNC.error = '';
    renderRailStat();
    renderSyncState();

    const ctx = { changed: false, needActive: false, pulled: 0, pushed: 0, conflicts: 0 };
    try {
      // 删除要最先推：否则下面一拉，服务器上还活着的那篇又被塞回列表里
      for (const id of Object.keys(SYNC.deletes)) {
        try {
          await syncApi('DELETE', '/api/docs/' + encodeURIComponent(id) +
                        '?updatedAt=' + (SYNC.deletes[id] || Date.now()));
          delete SYNC.deletes[id];
          delete SYNC.seen[id];
        } catch (_) { /* 留着下次再试 */ }
      }

      const firstRun = !SYNC.at;
      let snap = await syncApi('GET', '/api/docs' + (SYNC.rev > 0 ? '?since=' + SYNC.rev : ''));

      // 服务器 rev 比本地水位还小 → 数据文件被重置过，只能全量重来
      if (SYNC.rev > 0 && !((snap.rev || 0) >= SYNC.rev)) {
        SYNC.rev = 0;
        SYNC.seen = {};
        snap = await syncApi('GET', '/api/docs');
      }

      // 第一次连上，本地只有一篇 untouched 示例文 → 让服务器当准，别把示例推上去
      const alive = (snap.docs || []).filter((d) => d && !d.deleted);
      if (firstRun && alive.length && DB.docs.length === 1 &&
          DB.docs[0].text === SAMPLE && DB.docs[0].title === '未命名文档') {
        DB.docs = [];
        DB.activeId = null;
        ctx.needActive = true;
      }

      for (const sd of (snap.docs || [])) mergeServerDoc(sd, ctx);
      SYNC.rev = snap.rev || SYNC.rev;

      // 先把编辑器的实时内容刷进 DB（不刷新时间戳），再接下面推
      if (ctx.needActive) loadIntoEditor(ensureActiveDoc());
      saveActiveDoc(false);

      for (const d of DB.docs.slice()) {
        const seen = seenOf(d.id);
        if (seen && seen.u === d.updatedAt) continue;   // 上次同步后没动过
        await pushDoc(d, ctx);
      }

      SYNC.at = Date.now();
      persistSync();
      if (ctx.changed) writeStore();

      renderDocs();
      renderRailStat();
      renderSyncState();

      if (ctx.needActive) toast('这篇在别的设备上更新了，已载入最新版本');
      else if (manual) {
        const bits = [];
        if (ctx.pulled) bits.push('收下 ' + ctx.pulled);
        if (ctx.pushed) bits.push('送出 ' + ctx.pushed);
        if (ctx.conflicts) bits.push('冲突副本 ' + ctx.conflicts);
        toast(bits.length ? '同步完成 · ' + bits.join(' / ') : '已是最新');
      }
      return true;
    } catch (e) {
      SYNC.error = (e && e.message) || '同步失败';
      if (/Failed to fetch|NetworkError|timed out|aborted/i.test(SYNC.error))
        SYNC.error = '连不上服务器（地址或证书不对？）';
      else if (/401/.test(SYNC.error)) SYNC.error = 'Token 不对';
      persistSync();
      renderRailStat();
      renderSyncState();
      if (manual) toast('同步失败：' + SYNC.error);
      return false;
    } finally {
      syncBusy = false;
      renderRailStat();
      renderSyncState();
    }
  }

  function scheduleSync(delay) {
    if (!syncOn()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = 0;
      syncNow(false);
    }, delay == null ? 2500 : delay);
  }

  async function syncTest() {
    const url = (sSyncUrl.value || '').trim().replace(/\/+$/, '');
    if (!url) { setSyncState('err', '先填服务器地址'); return; }
    const override = {
      url: /^https?:\/\//i.test(url) ? url : 'https://' + url,
      token: sSyncToken.value,
    };
    setSyncState('busy', '连接中…');
    try {
      await syncApi('GET', '/api/health', undefined, override);
      // since 给个天文数字，只验鉴权、不真拉一堆正文
      const snap = await syncApi('GET', '/api/docs?since=999999999999', undefined, override);
      setSyncState('ok', '连通 · 服务器 rev ' + (snap.rev || 0) + '，共 ' + (snap.total || 0) + ' 篇');
    } catch (e) {
      const msg = (e && e.message) || '未知错误';
      if (/401/.test(msg)) setSyncState('err', 'Token 不对');
      else if (/Failed to fetch|NetworkError/i.test(msg)) setSyncState('err', '连不上（地址 / 证书 / 服务没起？）');
      else setSyncState('err', msg);
    }
  }

  /* ------------------------------------------------------------ 编辑器状态 */

  const setGhost = StateEffect.define();
  const setAiRange = StateEffect.define();

  let ghost = null;          // { pos, text }  已生成的灰字
  let pendingGhost = null;   // { pos }        还在等第一个 token
  let editorView = null;
  let suppress = false;
  let suggestTimer = 0;
  let suggestAc = null;
  let statsRaf = 0;
  let toastTimer = 0;
  let floatTimer = 0;
  let floatUndoRange = null;

  // 触屏设备没有 Tab 键，灰字建议原本只能看不能收。这里判断一次，之后
  // 灰字尾巴上的提示改成「轻点接受」，点本体就等于按 Tab。
  const coarse = () => window.matchMedia('(pointer:coarse)').matches;

  class GhostWidget extends WidgetType {
    constructor(text, fresh, done) {
      super();
      this.text = text;
      this.fresh = !!fresh;    // 只有第一次冒出来时播入场动画，别每个 token 都闪一下
      this.done = !!done;      // 收尾后摘掉打字光标
    }
    eq(other) { return other.text === this.text && other.done === this.done; }
    toDOM() {
      const wrap = document.createElement('span');
      wrap.className = 'iw-ghost' + (this.fresh ? ' fresh' : '') + (this.done ? '' : ' typing');
      wrap.setAttribute('aria-hidden', 'true');
      const txt = document.createElement('span');
      txt.className = 'iw-ghost-text';
      txt.textContent = this.text;
      const hint = document.createElement('span');
      hint.className = 'iw-ghost-hint';
      hint.textContent = coarse() ? '轻点接受' : 'Tab';
      wrap.append(txt, hint);
      // ignoreEvent() 只是让 CodeMirror 别管这里，DOM 事件照样能收到；
      // preventDefault 是为了点的时候别把光标挪走、也别丢焦点（丢了键盘就收起来）。
      wrap.addEventListener('pointerdown', (e) => {
        if (!coarse() || !ghost) return;
        e.preventDefault();
        e.stopPropagation();
        acceptGhost(editorView);
      });
      return wrap;
    }
    ignoreEvent() { return true; }
  }

  class PendingWidget extends WidgetType {
    eq(other) { return other instanceof PendingWidget; }
    toDOM() {
      const el = document.createElement('span');
      el.className = 'iw-pending';
      el.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 3; i++) el.appendChild(document.createElement('i'));
      return el;
    }
    ignoreEvent() { return true; }
  }

  const ghostField = StateField.define({
    create() { return Decoration.none; },
    update(deco, tr) {
      for (const e of tr.effects) {
        if (e.is(setGhost)) {
          const v = e.value;
          if (!v) return Decoration.none;
          const w = v.pending
            ? new PendingWidget()
            : new GhostWidget(v.text, v.fresh, v.done);
          return Decoration.set([
            Decoration.widget({ widget: w, side: 1 }).range(v.pos),
          ]);
        }
      }
      // 任何编辑或光标移动，灰字立刻消失（不需要额外 dispatch）
      if (tr.docChanged || tr.selection) return Decoration.none;
      return deco.map(tr.changes);
    },
    provide: (f) => EditorView.decorations.from(f),
  });

  const aiMark = Decoration.mark({ class: 'iw-ai-range' });
  const aiRangeField = StateField.define({
    create() { return Decoration.none; },
    update(deco, tr) {
      for (const e of tr.effects) {
        if (e.is(setAiRange)) {
          return e.value
            ? Decoration.set([aiMark.range(e.value.from, e.value.to)])
            : Decoration.none;
        }
      }
      return deco.map(tr.changes);
    },
    provide: (f) => EditorView.decorations.from(f),
  });

  const editorTheme = EditorView.theme({
    // 板心留白走 CSS 变量：桌面上 48px 的左右留白，在 375 宽的屏上等于把正文挤成一条。
    // 变量由 shell.html 的移动端断点负责改，这里只给桌面默认值。
    '&': { height: '100%', backgroundColor: 'transparent', color: 'var(--ink)', fontSize: 'var(--cm-font,16.5px)' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': {
      fontFamily: 'var(--ui)',
      lineHeight: '1.95',
      padding: 'var(--cm-pad-top,36px) 0 var(--cm-pad-bottom,46vh)',
      overflowY: 'auto',
    },
    '.cm-content': { maxWidth: '820px', margin: '0 auto', padding: '0 var(--cm-pad-x,48px)', caretColor: 'var(--accent)' },
    '.cm-line': { padding: '0' },
    '.cm-cursor, .cm-dropCursor': { borderLeft: '2px solid var(--accent)' },
    '.cm-selectionBackground, .cm-content ::selection': { backgroundColor: 'rgba(106,86,212,.15)' },
    '&.cm-focused .cm-selectionBackground': { backgroundColor: 'rgba(106,86,212,.15)' },
    '.cm-placeholder': { color: '#bdb4a5' },
    '.cm-panels': { backgroundColor: '#fffdf9', color: 'var(--ink)', borderColor: 'var(--line)' },
    '.cm-panels button, .cm-panels input': { fontFamily: 'var(--ui)', fontSize: '12px' },
    '.cm-searchMatch': { backgroundColor: 'rgba(255,205,90,.42)' },
    '.cm-selectionMatch': { backgroundColor: 'rgba(106,86,212,.09)' },
  }, { dark: false });

  const mdHighlight = HighlightStyle.define([
    { tag: tags.heading1, fontSize: '1.6em', fontWeight: '700', lineHeight: '1.5', letterSpacing: '-0.015em' },
    { tag: tags.heading2, fontSize: '1.3em', fontWeight: '680', lineHeight: '1.55', letterSpacing: '-0.01em' },
    { tag: tags.heading3, fontSize: '1.12em', fontWeight: '650' },
    { tag: tags.heading4, fontSize: '1.02em', fontWeight: '650' },
    { tag: [tags.heading5, tags.heading6], fontWeight: '650' },
    { tag: tags.strong, fontWeight: '700' },
    { tag: tags.emphasis, fontStyle: 'italic' },
    { tag: tags.strikethrough, textDecoration: 'line-through', color: 'var(--muted)' },
    {
      tag: tags.link, color: 'var(--accent)', textDecoration: 'underline',
      textDecorationThickness: '1px', textUnderlineOffset: '2px',
    },
    { tag: tags.url, color: 'var(--muted)' },
    {
      tag: tags.monospace, fontFamily: 'var(--mono)', fontSize: '0.88em',
      background: '#f4efe6', borderRadius: '3px',
    },
    { tag: tags.quote, color: '#6f675c', fontStyle: 'italic' },
    { tag: tags.contentSeparator, color: '#cbc2b2' },
    { tag: tags.processingInstruction, color: '#c4baaa' },
    { tag: tags.meta, color: '#b6ab99' },
    { tag: tags.comment, color: '#a99f8f', fontStyle: 'italic' },
    { tag: tags.string, color: '#4a7c59' },
    { tag: tags.number, color: '#b4661e' },
    { tag: tags.keyword, color: '#8250bf' },
    { tag: tags.typeName, color: '#8250bf' },
  ]);

  /* ------------------------------------------------------------ 小工具函数 */

  function countWords(text) {
    const cjk = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
    const latin = (text.replace(/[\u3400-\u4dbf\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ')
      .match(/[A-Za-z0-9_'’-]+/g) || []).length;
    return cjk + latin;
  }

  function prettyModel(id) {
    if (!id) return '本地模型';
    return id.replace(/\.gguf$/i, '').replace(/^.*[\\/]/, '');
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2400);
  }

  function setSuggestState(label, cls) {
    statSuggest.textContent = label.indexOf('·') >= 0 ? label : '建议 · ' + label;
    statSuggest.className = cls || '';
  }

  // 顶栏那颗星芒只换形状、不换颜色，所以「开还是关」得让 title 说清楚，
  // 否则用户只能盯着有没有那道斜杠猜。
  function syncAutoTip() {
    if (!autoBtn) return;
    autoBtn.title = S.autoSuggest
      ? '自动建议：开 · 停笔两秒，光标处浮出灰字'
      : '自动建议：关 · 不再自动浮出灰字';
  }

  // 顶栏那颗芯片本身就是连接状态：绿=通、黄闪=正在连、红=断了。
  // 模型名不再占顶栏的地方，压进 title —— 想知道具体是哪一版模型，鼠标停一下就有了。
  function setModelStatus(state, tip) {
    modelStatus.className = 'model-btn' + (state ? ' ' + state : '');
    if (tip) modelStatus.title = tip;
  }

  // 被「×」按掉的提示记在这儿：同一句话不再反复弹（比如每次探活都报同一句），
  // 换了一条内容才重新出现。连接成功、或用户主动重试成功时清空。
  let bannerDismissed = '';

  function showBanner(msg) {
    if (msg === bannerDismissed) return;
    bannerMsg.textContent = msg;
    banner.classList.remove('hidden');
  }
  function hideBanner() {
    banner.classList.add('hidden');
    bannerDismissed = '';
  }
  function dismissBanner() {
    bannerDismissed = bannerMsg.textContent;
    banner.classList.add('hidden');
    toast('已忽略，状态栏仍显示未连接');
  }

  function needsSpace(before, text) {
    if (!before || !text) return false;
    return /[A-Za-z0-9]/.test(before[before.length - 1]) && /[A-Za-z0-9]/.test(text[0]);
  }

  // 上文没标点就替它补：句子起始词前补句号，其余补逗号。
  // 但「直到/想到/因为」这类正等着下半句的结尾不插手，否则会把一句话劈成两半。
  const SENTENCE_START = /^(?:若是|如果是|如果|要是|假如|倘若|但是|不过|然而|所以|因此|于是|然后|接着|随后|后来|结果|同时|另外|此外|其实|事实上|这时|此时|比如|例如|总之|相反|尤其是|可以说|换句话说|一方面|另一方面|与此同时|正因为|其次|最后|首先|只是|反之)/;
  const SINGLE_VERB_TAIL = /(?:拿|试|看|听|想|走|跑|坐|站|放|穿|脱|开|关|拆|摸|闻|咬|喝|吃|笑|哭|等|找|买|卖|洗|擦|推|拉|提|抱|扔|捡|挂|收|装|倒|盛|端|夹|切|煮|炖|炒|煎|烤|蒸|泡|冲|拧|按|敲|拍|踢|踩|蹲|躺|靠|扶|抓|握|捏|揉|搓|挠|换|塞|递|接|叠|摆|舀|尝|咽|嚼)$/u;
  const OPEN_TAIL = /(?:很容易|很容易就|很|太|最|非常|更加|比较|有点|有些|挺|蛮|越来越|逐渐|慢慢|微微|稍稍|略|颇|就|才|都|也|又|还|便|却|直到|想到|想到了|知道|发现|觉得|认为|看到|听见|听说|记得|明白|清楚|确定|相信|希望|感觉|意识到|注意到|了解|因为|虽然|尽管|如果|要是|假如|当|在|把|被|让|使|为了|通过|随着|自从|而且|并且|以及|或者|还是|不是|就是|没有|并非)$/u;
  const QUOTE_TAIL = /(?:写着|写道|说|说道|告诉|如下|即|包括|例如|比如|问|答|喊|念|读)$/u;

  // 光标把词劈成两半时（「吃完早」+「饭的时候」、「我迷迷糊」+「糊地」），
  // 接缝处一个标点都不能加，否则就是「吃完早，饭的时候」这种事故。
  function continuesWord(before, text) {
    const last = before.slice(-1);
    const first = text[0];
    if (!last || !first) return false;
    if (last === first) return true;   // 叠字被切断：迷迷糊 + 糊地
    return /^[\u4e00-\u9fa5](?:的时候|时候|时|之后|以后|之前|以前|前|后|中|里|上|下|着|了|过|地|得|的|们|子|儿|头|面|边)/.test(text);
  }

  function addBoundaryPunct(before, text) {
    if (!before || !text) return text;
    const last = before[before.length - 1];
    if (!/[\u4e00-\u9fa5A-Za-z0-9]/.test(last)) return text;   // 已经有标点/空白，不插手
    if (/[，。、；：！？…\s]/.test(text[0])) return text;      // 模型自己带了标点
    if (continuesWord(before, text)) return text;             // 在补同一个词，别断
    if (QUOTE_TAIL.test(before)) return '：' + text;           // 「信上写着」后面该是内容
    if (SINGLE_VERB_TAIL.test(before) || OPEN_TAIL.test(before)) return text; // 半截句，别替它断
    return (SENTENCE_START.test(text) ? '。' : '，') + text;
  }

  // 规则拿不准时（默认想补逗号），让模型只回答一个标点。
  // 多一次调用换一个不丢人的接缝，比「吃完早，饭桌上」划算。
  async function judgeSeam(prefix, text) {
    const sys = [
      '你是中文写作的接缝校对器。判断「上文结尾」和「续写开头」直接拼接时，接缝处要不要加标点。',
      '第一步：看续写开头的第一个字，是不是在补完上文最后一个词。',
      '示例：',
      '1. 上文「……吃完早」+ 续写「饭桌上摆着包子」→「早饭」是一个词，接缝处不加，输出：无',
      '2. 上文「……我迷迷糊」+ 续写「糊地坐起来」→「迷迷糊糊」是一个词，输出：无',
      '3. 上文「……很容易腿麻」+ 续写「站起来时…」→「腿麻」已经完整，是同一句的顺承，输出：，',
      '4. 上文「……很容易腿麻」+ 续写「若是坐便器…」→ 另起一句，输出：。',
      '5. 上文「……信上写着」+ 续写「明日黄昏…」→ 引出内容，输出：：',
      '只输出「无」「，」「。」「：」中的一个字符，不要解释。',
    ].join('\n');
    const user = '【上文结尾】\n' + prefix.slice(-40) + '\n【续写开头】\n' + text.slice(0, 24);
    let out = '';
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 4000);
    try {
      await streamChat([
        { role: 'system', content: sys },
        { role: 'user', content: user },
      ], {
        maxTokens: 8,
        temperature: 0.05,
        signal: ac.signal,
        onDelta: (piece) => { out += piece; },
      });
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
    const raw = out.trim();
    if (!raw) return null;
    if (raw.includes('无')) return '';
    if (raw.includes('：') || raw.includes(':')) return '：';
    if (raw.includes('。')) return '。';
    if (raw.includes('，')) return '，';
    return null;
  }

  async function resolveSeam(prefix, text) {
    const det = addBoundaryPunct(prefix, text);
    if (!det || det === text) return text;       // 规则已经判断不该加
    if (det[0] !== '，') return det;              // 句号/冒号很确定，不浪费调用
    const judged = await judgeSeam(prefix, text);
    if (judged === '') return text;
    if (judged) return judged + text;
    return det;                                   // 裁判失败就退回逗号
  }

  function tailInFence(text) {
    const fences = text.match(/^```/gm);
    return !!fences && fences.length % 2 === 1;
  }

  // 模型爱把上文末尾的半截词再吐一遍：「…炖直到」+「直到汤汁…」→ 两个直到。
  // 重叠两个汉字以上就剪，但得留够后续内容，免得把刚冒头的第一个字掐死。
  function stripEcho(text, prefix) {
    // 「想到了」+「的滋味…」会叠出「想到了的」，把多余的「的」吃掉
    if (/(?:想到|记得|看到|听见|发现|知道|明白)了$/.test(prefix) && /^的/.test(text)) {
      text = text.slice(1);
    }
    const tail = prefix.slice(-120);
    const max = Math.min(text.length, 48);
    for (let n = max; n >= 2; n--) {
      const seg = text.slice(0, n);
      if (!tail.endsWith(seg)) continue;
      const rest = text.slice(n).replace(/^[\s，,、。.；;：:！!？?]+/, '');
      if (rest.length < 2) continue;
      return rest;
    }
    return text;
  }

  // 提示词管不住的模型，就用代码兜底：行内接话只留普通话标点和文字。
  // 括号、引号、书名号、Markdown 标记等一律剃掉，别让「接话」变成符号展览。
  function cleanGhost(raw) {
    let t = raw.replace(/\r/g, '');
    // 有些模型会把提示词里的「直接给出接下来的 N 句」也背出来，先剃掉
    for (let i = 0; i < 3; i++) {
      const before = t;
      t = t.replace(/^[\s，,、。.；;：:！!？?]*(?:直接|请)?(?:给出|输出|生成)(?:接下来|下面|后续)?(?:的)?\s*\d+\s*[-~至]?\s*\d*\s*句[:：]?\s*/u, '');
      t = t.replace(/^[\s，,、。.；;：:！!？?]*(?:续写|补全|建议|接下来|继续写)[：:]\s*/u, '');
      if (t === before) break;
    }
    t = t.replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|>\s*)/, '');
    t = t.replace(/[（）()\[\]【】「」『』“”‘’《》〈〉<>{}`*_#~^|\\/@$%+=&·—\-\r\n"'.,;:!?]/g, '');
    t = t.replace(/^[\s，,、。.；;：:！!？?…]+/, '');   // 模型爱用逗号起头，接缝交给下面统一补
    t = t.replace(/\s+/g, ' ');
    t = t.trim();
    if (/^```/.test(t)) return '';
    return t;
  }

  // 改写模型特别爱交作业：先抄「## 原文」，再写「## 修改后」。
  // 这里只要正文，标签、标题、列表符号一律剥掉；原文是纯句子时，输出也不许长出新标题。
  function cleanRewrite(raw, original) {
    let t = String(raw || '').replace(/\r/g, '').trim();
    t = t.replace(/^```[a-zA-Z]*\s*\n?/, '').replace(/\n?```$/, '');
    let lines = t.split('\n');
    const sectionRe = /^\s*(?:#{1,6}\s*)?(原文|原句|修改后|改写后|修改结果|改写结果|修订后|结果|以下是)(?:\s*[:：]\s*)?(.*)$/u;
    let keepFrom = -1;
    lines.forEach((line, i) => {
      const m = line.match(sectionRe);
      if (m && /修改|改写|修订|结果/.test(m[1])) {
        keepFrom = i + 1;
        if (m[2]) keepFrom = i;   // 标签和正文同一行：留这行，后面单独剥标签
      }
    });
    if (keepFrom >= 0) lines = lines.slice(keepFrom);
    lines = lines.map((line) => {
      const m = line.match(sectionRe);
      return m ? (m[2] || '') : line;
    }).filter((line) => line.trim());
    const plain = !/(^|\n)\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)/.test(String(original || ''));
    if (plain) {
      lines = lines.map((line) => line.replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)/, ''));
    }
    return lines.join('\n').replace(/^\n+/, '').replace(/\n+$/, '').trim();
  }

  function cutSentences(text, max) {
    let count = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      let end = false;
      if (c === '。' || c === '！' || c === '？' || c === '!' || c === '?') {
        end = true;
      } else if (c === '…') {
        let j = i;
        while (text[j + 1] === '…') j++;
        i = j;
        end = true;
      } else if (c === '.') {
        const nxt = text[i + 1];
        if (nxt === undefined || /\s/.test(nxt)) end = true;
      } else if (c === '\n') {
        end = true;
      }
      if (end) {
        if (i === 0 && /[，。、；：！？…!.?]/.test(c)) continue;  // 开头补的标点不算一句话
        let j = i + 1;
        while (j < text.length && '”"’\'）】》」』'.includes(text[j])) j++;
        count++;
        if (count >= max) return text.slice(0, j);
        i = j - 1;
      }
    }
    return text;
  }

  function finalizeGhost(text) {
    let t = cutSentences(text, 2).replace(/\s+$/, '');
    t = t.replace(/(\*\*|__|`|\[|\()$/, '').trimEnd();
    if (t.length > 220) t = t.slice(0, 220).trimEnd();
    return t.trim();
  }

  /* ------------------------------------------------------------- 统计 / 保存 */

  function scheduleStats(view) {
    if (statsRaf) return;
    statsRaf = requestAnimationFrame(() => {
      statsRaf = 0;
      renderStats(view);
    });
  }

  function renderStats(view) {
    const text = view.state.doc.toString();
    statWords.textContent = countWords(text).toLocaleString('en-US') + ' 字';
    const head = view.state.selection.main.head;
    const line = view.state.doc.lineAt(head);
    statPos.textContent = '行 ' + line.number + '，列 ' + (head - line.from + 1);

    const sel = view.state.selection.main;
    if (!sel.empty) {
      rewriteTarget.textContent = '选区 ' + (sel.to - sel.from) + ' 字';
    } else {
      const p = paragraphRange(view.state, sel.head);
      const len = p.to - p.from;
      rewriteTarget.textContent = len > 0 ? '段落 ' + len + ' 字' : '未选中';
    }
  }

  /* ------------------------------------------------------ OpenAI 兼容客户端 */

  function baseUrl() {
    return (S.baseUrl || '').trim().replace(/\/+$/, '');
  }

  function apiKey(provider, override) {
    if (override != null) return String(override).trim();
    return String((S.apiKeys || {})[provider || S.provider] || '').trim();
  }

  function authHeaders(key) {
    // 不传 key 时取当前服务商存的 Key，避免聊天请求忘了带鉴权头
    const k = String(key == null ? apiKey() : key).trim();
    return k ? { Authorization: 'Bearer ' + k } : {};
  }

  // Base URL 带不带 /v1 都能用；兼容模式下有些服务已经把 /v1 写进地址了
  function withBase(path, base) {
    const b = String(base == null ? baseUrl() : base).trim().replace(/\/+$/, '');
    return (/\/v\d+$/.test(b) ? b : b + '/v1') + path.replace(/^\/v\d+/, '');
  }

  function isLocalApi() {
    return S.provider === 'local' || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/i.test(baseUrl());
  }

  async function fetchModels(base, key, signal) {
    const res = await fetch(withBase('/v1/models', base), {
      headers: authHeaders(key),
      signal: signal || AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).error?.message || ''; } catch (_) {}
      throw new Error('HTTP ' + res.status + (detail ? '：' + String(detail).slice(0, 120) : ''));
    }
    const j = await res.json();
    const ids = (j.data || j.models || []).map((m) => m && (m.id || m.name)).filter(Boolean);
    return ids;
  }

  function fillModelList(ids) {
    sModelList.textContent = '';
    if (!ids || !ids.length) { sModelList.classList.add('hidden'); return; }
    const hint = document.createElement('option');
    hint.value = '';
    hint.textContent = '从接口拉取到 ' + ids.length + ' 个模型，选择一个：';
    sModelList.appendChild(hint);
    for (const id of ids) {
      const o = document.createElement('option');
      o.value = o.textContent = id;
      sModelList.appendChild(o);
    }
    sModelList.classList.remove('hidden');
  }

  async function streamChat(messages, opts) {
    opts = opts || {};
    // maxTokens: 显式传 0 或 null 表示不限 —— 不往请求里塞 max_tokens，交给服务端默认
    const cap = opts.maxTokens == null ? 512 : Number(opts.maxTokens);
    const body = {
      model: S.modelId || currentModel || 'local-model',
      messages,
      stream: true,
      temperature: opts.temperature == null ? 0.7 : opts.temperature,
      top_p: opts.topP == null ? 0.9 : opts.topP,
    };
    if (cap > 0) body.max_tokens = cap;
    // 这些是 llama.cpp 的扩展参数，正经 OpenAI 兼容服务不认，别乱发
    if (isLocalApi()) {
      body.repeat_penalty = opts.repeatPenalty == null ? 1.05 : opts.repeatPenalty;
      body.chat_template_kwargs = { enable_thinking: !!S.thinking };
    }
    if (opts.stop && opts.stop.length) body.stop = opts.stop;

    const res = await fetch(withBase('/v1/chat/completions'), {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders(apiKey())),
      body: JSON.stringify(body),
      signal: opts.signal,
    });

    if (!res.ok) {
      let detail = '';
      try {
        const t = await res.text();
        try { detail = JSON.parse(t).error?.message || t; } catch (_) { detail = t; }
      } catch (_) {}
      // 401 且本地压根没存 Key 时，直说原因，别让人对着「Invalid API Key」猜谜
      const hint = res.status === 401 && !apiKey()
        ? '（当前服务商「' + PROVIDERS[S.provider].label + '」没存 API Key，去设置里填并保存）'
        : '';
      throw new Error('HTTP ' + res.status + (detail ? '：' + String(detail).slice(0, 180) : '') + hint);
    }

    if (!res.body) {
      const j = await res.json();
      const msg = j.choices?.[0]?.message || {};
      const c = msg.content || '';
      const r = msg.reasoning_content || msg.reasoning || '';
      if (r && opts.onReasoning) opts.onReasoning(r, r);
      if (c && opts.onDelta) opts.onDelta(c, c);
      return c;
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder('utf-8');
    let buf = '';
    let acc = '';
    let reasonAcc = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true }).replace(/\r/g, '');
        let idx;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          for (const line of block.split('\n')) {
            if (!line.startsWith('data:')) continue;
            const payload = line.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            let j;
            try { j = JSON.parse(payload); } catch (_) { continue; }
            if (j.error) throw new Error(j.error.message || '模型返回错误');
            const delta = j.choices?.[0]?.delta || {};
            // 思考链：llama.cpp（--reasoning-format）、DeepSeek、vLLM 都往这几个字段里塞
            const rp = delta.reasoning_content || delta.reasoning || delta.reasoning_text || '';
            if (rp) {
              reasonAcc += rp;
              if (opts.onReasoning) opts.onReasoning(rp, reasonAcc);
            }
            const piece = delta.content || '';
            if (piece) {
              acc += piece;
              if (opts.onDelta) opts.onDelta(piece, acc);
            }
          }
        }
      }
    } finally {
      try { reader.cancel(); } catch (_) {}
    }
    return acc;
  }

  let currentModel = '';

  async function probe(silent) {
    setModelStatus('busy', '正在连接 · ' + PROVIDERS[S.provider].label + ' · ' + baseUrl());
    try {
      const ids = await fetchModels(baseUrl(), apiKey());
      const id = S.modelId || ids[0] || '未指定模型';
      currentModel = id;
      setModelStatus('ok', prettyModel(id) + ' · 已连接 · ' + baseUrl());
      panelTag.textContent = PROVIDERS[S.provider].label;
      askModel.textContent = prettyModel(id);
      askModel.title = id;
      if (!sModel.value) sModel.value = id;
      hideBanner();
      return true;
    } catch (e) {
      setModelStatus('err', '未连接 · ' + baseUrl());
      panelTag.textContent = PROVIDERS[S.provider].label;
      if (!silent) {
        const msg = (e && e.message) || String(e);
        let why = '';
        if (msg.indexOf('401') >= 0 || msg.indexOf('403') >= 0) why = 'API Key 不对或没权限。';
        else if (e && e.name === 'TimeoutError') why = '请求超时。';
        const tail = isLocalApi()
          ? '确认 llama-server 还在跑，并且用 --cors 启动；端口不对就在设置里改。'
          : '检查设置里的接口地址、API Key 和模型 ID。';
        showBanner(why + '连不上 ' + baseUrl() + '（' + msg + '）。' + tail);
      }
      return false;
    }
  }

  function noteError(e) {
    const msg = (e && e.message) || String(e);
    setModelStatus('err', '未连接 · 上一次调用失败：' + msg);
    showBanner('模型调用失败：' + msg);
    toast('模型调用失败');
    console.warn('[inkwell]', e);
  }

  /* ------------------------------------------------------------ 提示词构造 */

  // 光标常停在半截词上。把「停在哪」明说给模型，比指望它自己猜靠谱得多。
  function openTailHint(prefix) {
    const tail = String(prefix || '').trim();
    const word = tail.match(/[\u4e00-\u9fa5A-Za-z]{1,6}$/)?.[0] || '';
    if (/(?:很容易|很容易就|很|太|最|非常|更加|比较|有点|有些|挺|蛮|越来越|逐渐|慢慢|微微|稍稍|略|颇)$/.test(tail)) {
      return '上文停在程度词「' + word + '」上，这是一个还没说完的短语。必须直接把它补完整（例如「很容易腿麻」「太久了」），严禁跳过它另起一句，严禁用「接着/然后/于是/所以/如果」开头。';
    }
    if (/(?:写着|写道|说|说道|告诉|如下|即|包括|例如|比如|问|答|喊|念|读)$/.test(tail)) {
      return '上文停在引出内容的词「' + word + '」上。必须直接写出被引出的具体内容（例如「明日黄昏，老槐树下见。」），严禁写「那上面只有一行字」「他拿起信封」这类转述或后续动作。';
    }
    if (SINGLE_VERB_TAIL.test(tail)) {
      return '上文停在一个单字动词「' + word + '」上，它后面还缺宾语或补语。必须先把它补完整（「拿起快递盒」「试了试」「看了看」「关掉火」），严禁用「下来时」「起来时」「过来时」「出去时」这类时间短语开头，那是断裂的。';
    }
    if (/(?:就|才|都|也|又|还|便|却)$/.test(tail)) {
      return '上文停在副词「' + word + '」上，后面应直接跟结果或动作。不要另起主语，不要在「' + word + '」后加标点；优先写成「' + word + '觉得…」「' + word + '发现…」「' + word + '听见…」「' + word + '疼得…」这类紧接谓语的句子。';
    }
    if (/(?:直到|想到|想到了|知道|发现|觉得|认为|看到|听见|听说|记得|明白|清楚|确定|相信|希望|感觉|意识到|注意到|了解|因为|虽然|尽管|如果|要是|假如|当|在|把|被|让|使|为了|通过|随着|自从|而且|并且|以及|或者|还是|不是|就是|没有|并非)$/.test(tail)) {
      return '上文停在未完结的连接词「' + word + '」上。必须直接接出它的下半句，严禁另起一句，严禁重复这个词。';
    }
    return '上文是一个完整句尾，可以自然地续写或另起一句；承接语气，不要总结。';
  }

  function buildSuggestMessages(prefix, direction) {
    const sys = [
      '你是一个安静的行内写作补全引擎。用户正在写中文叙事文本，你只负责续写光标处接下来的内容。',
      '【硬性输出规范】',
      '1. 只输出接下来的一到两句普通话正文，不超过 60 个汉字；承接上文最后一个字往下写，不重复上文，不重新开头。',
      '2. 输出必须是纯文字叙述：只允许使用中文标点「，。、；：！？」和省略号「……」。',
      '3. 严禁出现任何特殊符号或标记：括号（）()、方括号[]、【】、引号「」“”‘’、书名号《》、尖括号<>、花括号{}、反引号`、星号*、井号#、波浪号~、短横线-、斜杠/、竖线|、at符号@、美元符号$、百分号%、等号=、加号+、emoji，以及任何 Markdown 语法。',
      '4. 严禁输出解释、前缀、后缀、标题、列表、编号、代码块或对话标签；不要写「续写：」「以下是」「建议：」。',
      '5. 不要加引号把句子包起来，不要用括号补充信息；要写的内容直接作为正文写出。',
      '6. 【光标位置】上文最后一个字就是光标所在处。输出必须能无缝接在它后面：上文没说完就补完它，上文说完了才另起一句。',
      '7. 如果有【额外要求】，必须优先满足它；但它不能推翻上面的输出规范。',
    ].join('\n');
    let user = '【上文（光标停在末尾）】\n<<<\n' + prefix + '\n>>>\n';
    user += '【上文结尾状态】' + openTailHint(prefix) + '\n';
    if (direction) user += '【额外要求】\n' + direction + '\n\n';
    user += '只输出正文，不要输出这句提示本身：';
    return [
      { role: 'system', content: sys },
      { role: 'user', content: user },
    ];
  }

  function buildLongContext(pos) {
    const full = editorView.state.doc.sliceString(0, pos);
    if (full.length <= 7000) return full;
    return full.slice(0, 1500) + '\n\n……\n\n' + full.slice(-5200);
  }

  function buildContinueMessages(pos) {
    const sys = [
      '你在续写一份 Markdown 文档。',
      '要求：',
      '1. 严格延续上文的主题、语气、术语和排版结构，往下写 3–6 个自然段，约 400–700 字。',
      '2. 只输出要追加的正文。不要重复已经写过的句子，不要总结，不要解释你在做什么，不要用「续写：」开头。',
      '3. 需要小标题就用 ## 或 ###，需要列表就用 -，和上文风格保持一致。',
      '4. 写得具体、有信息量，别堆形容词。',
    ].join('\n');
    return [
      { role: 'system', content: sys },
      { role: 'user', content: '【文档】\n<<<\n' + buildLongContext(pos) + '\n>>>\n请从文档结尾继续往下写：' },
    ];
  }

  function buildRewriteMessages(original, instr) {
    const sys = [
      '你是一位严谨的中文编辑。用户给你一段文本和一条修改要求，你重写它。',
      '【硬性输出规范】',
      '1. 只输出重写后的正文本身。严禁输出「原文」「修改后」「改写后」「以下是」等标签，严禁分栏对比或解释说明。',
      '2. 严禁擅自添加 Markdown 标题（#）、小标题（##）、编号或列表符号；原文是普通句子，输出就必须是普通句子。',
      '3. 原文本身带有标题/列表/代码块时，才保留对应的结构；否则只保留纯文本。',
      '4. 不改变原意与事实，不添加原文没有的信息；修语病时优先理顺重复、断裂的半截句。',
      '5. 用户没要求扩写时，不要明显变长。',
    ].join('\n');
    const user = '【要求】\n' + instr + '\n\n【原文】\n<<<\n' + original + '\n>>>';
    return [
      { role: 'system', content: sys },
      { role: 'user', content: user },
    ];
  }

  /* ---------------------------------------------------------- 行内灰字建议 */

  let prompting = false;
  let lastDirection = '';

  function scheduleSuggest(view, delay) {
    if (!S.autoSuggest || prompting) return;
    clearTimeout(suggestTimer);
    const wait = delay == null ? S.debounce : delay;
    suggestTimer = setTimeout(() => {
      suggestTimer = 0;
      runSuggest(view, false, '');
    }, wait);
  }

  function abortSuggest() {
    if (suggestAc) {
      suggestAc.abort();
      suggestAc = null;
    }
  }

  function clearGhostNow(view) {
    ghost = null;
    pendingGhost = null;
    view.dispatch({ effects: setGhost.of(null) });
  }

  async function runSuggest(view, force, direction) {
    if (view.composing) return;
    if (!S.autoSuggest && !force) return;
    if (prompting) return;
    if (aiRun || rewriteRun) return;
    if (document.hidden) return;
    if (!view.hasFocus && document.activeElement !== view.contentDOM && !force) return;

    const st = view.state;
    const sel = st.selection.main;
    if (!sel.empty) return;

    const pos = sel.head;
    const lenAtStart = st.doc.length;
    if (pos !== lenAtStart) {
      const next = st.doc.sliceString(pos, Math.min(lenAtStart, pos + 1));
      if (next && !/\s/.test(next)) return;   // 光标卡在词中间，别添乱
    }

    const prefix = st.doc.sliceString(Math.max(0, pos - S.contextChars), pos);
    if (prefix.trim().length < 12) return;
    if (tailInFence(prefix)) return;

    abortSuggest();
    const ac = new AbortController();
    suggestAc = ac;

    const dir = (direction || '').trim();
    const toks = dir ? Math.min(160, S.ghostTokens + 24) : S.ghostTokens;

    // 先给一个「正在想」的光标占位：第一帧流式文本到达之前，界面别装死
    pendingGhost = { pos };
    view.dispatch({ effects: setGhost.of({ pos, pending: true }) });
    setSuggestState(dir ? '按方向流式生成中…' : '流式生成中…', 'suggesting');

    const t0 = performance.now();
    let painted = '';

    try {
      await streamChat(buildSuggestMessages(prefix, dir), {
        maxTokens: toks,
        temperature: dir ? 0.45 : S.ghostTemp,
        stop: ['【上文】', '【额外要求】', '<<<'],
        signal: ac.signal,
        onDelta: (piece, full) => {
          if (ac.signal.aborted) return;
          if (view.state.doc.length !== lenAtStart) { ac.abort(); return; }
          if (view.state.selection.main.head !== pos) { ac.abort(); return; }

          let whole = cleanGhost(full);
          if (!whole || whole.trim().length < 3) return;
          whole = stripEcho(whole, prefix);
          if (whole.trim().length < 3) return;   // 还在复读，等它说点新的

          let t = cutSentences(whole, 2);
          if (t.length > 220) t = t.slice(0, 220);
          if (t === painted) return;
          const firstPaint = !painted;
          painted = t;
          pendingGhost = null;
          ghost = { pos, text: t };
          view.dispatch({ effects: setGhost.of({ pos, text: t, fresh: firstPaint }) });

          if (cutSentences(whole, 2).length < whole.length) ac.abort(); // 已经够两句
        },
      });
    } catch (e) {
      if (e && e.name !== 'AbortError') {
        pendingGhost = null;
        view.dispatch({ effects: setGhost.of(null) });
        noteError(e);
        setSuggestState('出错', 'err');
        return;
      }
    } finally {
      if (suggestAc === ac) suggestAc = null;
    }

    if (!ghost || ghost.pos !== pos) {
      pendingGhost = null;
      view.dispatch({ effects: setGhost.of(null) });
      setSuggestState('待命');
      return;
    }
    let finalText = finalizeGhost(ghost.text);
    if (!finalText) {
      clearGhostNow(view);
      setSuggestState('待命');
      return;
    }
    finalText = await resolveSeam(prefix, finalText);
    if (!ghost || ghost.pos !== pos) return;   // 裁判思考期间用户动了光标，别硬贴
    ghost = { pos, text: finalText, done: true };
    view.dispatch({ effects: setGhost.of({ pos, text: finalText, done: true }) });
    setSuggestState(Math.round(performance.now() - t0) + 'ms');
  }

  function acceptGhost(view) {
    if (!ghost) return false;
    const pos = ghost.pos;
    const text = ghost.text;
    ghost = null;
    pendingGhost = null;
    abortSuggest();
    clearTimeout(suggestTimer);
    suggestTimer = 0;

    const prefix = view.state.doc.sliceString(Math.max(0, pos - S.contextChars), pos);
    const finalText = addBoundaryPunct(prefix, text);
    const insert = needsSpace(prefix.slice(-1), finalText) ? ' ' + finalText : finalText;

    view.dispatch({
      changes: { from: pos, insert },
      selection: { anchor: pos + insert.length },
      scrollIntoView: true,
    });
    setSuggestState('已采纳');

    if (S.autoSuggest) scheduleSuggest(view, Math.max(900, S.debounce * 0.6));
    return true;
  }

  /* -------------------------------------------------------------- 方向输入 */

  function openPrompt() {
    if (aiRun) { toast('续写还在跑，等它停下来'); return; }
    if (rewriteRun) { toast('先把改写结果处理掉'); return; }
    abortSuggest();
    clearTimeout(suggestTimer);
    suggestTimer = 0;
    if (ghost || pendingGhost) clearGhostNow(editorView);

    prompting = true;
    promptInput.value = lastDirection;
    promptBar.classList.remove('hidden');
    promptInput.focus();
    promptInput.select();
  }

  function closePrompt(focusEditor) {
    prompting = false;
    promptBar.classList.add('hidden');
    if (focusEditor && editorView) editorView.focus();
  }

  function submitPrompt() {
    const dir = promptInput.value.trim();
    lastDirection = dir;
    closePrompt(true);
    runSuggest(editorView, true, dir);
  }

  /* -------------------------------------------------------------- 长程续写 */

  let aiRun = null;
  let pendingText = '';
  let rafAppend = 0;

  function showFloat(text, mode, range) {
    floatText.textContent = text;
    floatSpin.classList.toggle('hidden', mode !== 'stop');
    floatStop.classList.toggle('hidden', mode !== 'stop');
    floatUndo.classList.toggle('hidden', mode !== 'undo');
    floatUndoRange = mode === 'undo' ? range : null;
    aiFloat.classList.remove('hidden');
    clearTimeout(floatTimer);
    if (mode === 'undo') floatTimer = setTimeout(hideFloat, 14000);
  }

  function hideFloat() {
    aiFloat.classList.add('hidden');
    floatUndoRange = null;
  }

  function queueAppend(piece) {
    if (!aiRun) return;
    pendingText += piece;
    if (!rafAppend) rafAppend = requestAnimationFrame(flushAppend);
  }

  function flushAppend() {
    rafAppend = 0;
    if (!aiRun || !pendingText) return;
    const run = aiRun;
    let text = pendingText;
    pendingText = '';
    if (!run.leadDone) {
      text = run.lead + text;
      run.leadDone = true;
    }
    suppress = true;
    try {
      editorView.dispatch({
        changes: { from: run.to, insert: text },
        selection: { anchor: run.to + text.length },
        effects: setAiRange.of({ from: run.from, to: run.to + text.length }),
        scrollIntoView: true,
        annotations: Transaction.addToHistory.of(false),
      });
    } finally {
      suppress = false;
    }
    run.to += text.length;
    run.chars += text.length;
    showFloat('正在续写 · ' + run.chars + ' 字', 'stop');
  }

  function startContinue() {
    if (aiRun) { toast('它还在写，等这一段落完'); return; }
    if (rewriteRun) { toast('先把改写结果处理掉'); return; }
    const view = editorView;
    const pos = view.state.selection.main.head;
    const before = view.state.doc.sliceString(0, pos);
    if (before.trim().length < 20) {
      toast('光标前面太空了，先写两句给它当引子');
      return;
    }
    hideBanner();
    abortSuggest();
    clearGhostNow(view);
    closePrompt(false);

    const lead = /\n\n$/.test(before) ? '' : (/\n$/.test(before) ? '\n' : '\n\n');
    const ac = new AbortController();
    aiRun = { ac, from: pos, to: pos, lead, leadDone: false, chars: 0, t0: performance.now() };
    pendingText = '';
    showFloat('正在续写…', 'stop');
    setSuggestState('续写 · 生成中', 'suggesting');

    (async () => {
      const run = aiRun;
      try {
        await streamChat(buildContinueMessages(pos), {
          maxTokens: S.longTokens,
          temperature: S.longTemp,
          stop: ['【文档】', '<<<'],
          signal: ac.signal,
          onDelta: (piece) => queueAppend(piece),
        });
      } catch (e) {
        if (!e || e.name !== 'AbortError') noteError(e);
      } finally {
        if (aiRun === run) finishContinue();
      }
    })();
  }

  // 流式插入为了不刷爆撤销栈，是没进历史的。收尾时「无痕删除 + 正常插入」一次，
  // 这样 Ctrl+Z 一次就能整段撤掉，也不会在文档里留下拼接痕迹。
  function commitAsUndoable(from, to) {
    const view = editorView;
    const text = view.state.doc.sliceString(from, to);
    if (!text) return;
    suppress = true;
    try {
      view.dispatch({
        changes: { from, to, insert: '' },
        annotations: Transaction.addToHistory.of(false),
      });
      view.dispatch({
        changes: { from, insert: text },
        selection: { anchor: from + text.length },
        scrollIntoView: true,
      });
    } finally {
      suppress = false;
    }
  }

  function finishContinue() {
    if (!aiRun) return;
    flushAppend();
    const run = aiRun;
    aiRun = null;
    pendingText = '';
    if (rafAppend) { cancelAnimationFrame(rafAppend); rafAppend = 0; }

    editorView.dispatch({ effects: setAiRange.of(null) });

    const secs = ((performance.now() - run.t0) / 1000).toFixed(1);
    if (run.chars > 0) {
      // 连同自动补的那个空行一起纳入撤销范围：Ctrl+Z 要回到「按下去之前」的样子
      const start = run.from;
      commitAsUndoable(start, run.to);
      const snapshot = editorView.state.doc.sliceString(start, run.to);
      showFloat('已写入 ' + run.chars + ' 字 · ' + secs + 's', 'undo',
        { from: start, to: run.to, text: snapshot });
      saveActiveDoc(true);
      scheduleStats(editorView);
      setSuggestState('续写 · 完成 · Ctrl+Z 撤销');
    } else {
      hideFloat();
      setSuggestState('续写 · 没有产出');
    }
  }

  function stopContinue() {
    if (!aiRun) return;
    aiRun.ac.abort();
  }

  function undoContinue() {
    if (!floatUndoRange) return;
    const { from, to, text } = floatUndoRange;
    const doc = editorView.state.doc;
    if (to > doc.length || doc.sliceString(from, to) !== text) {
      hideFloat();
      toast('这段后来被改过，不能一键撤销了');
      return;
    }
    suppress = true;
    try {
      editorView.dispatch({
        changes: { from, to },
        selection: { anchor: from },
        scrollIntoView: true,
      });
    } finally {
      suppress = false;
    }
    saveActiveDoc(true);
    scheduleStats(editorView);
    hideFloat();
    toast('已撤销这段续写');
  }

  /* ---------------------------------------------------------------- 改写 */

  let rewriteRun = null;
  let rewriteData = null;

  function paragraphRange(state, pos) {
    const doc = state.doc;
    let line = doc.lineAt(pos);
    while (line.number > 1) {
      const prev = doc.line(line.number - 1);
      if (!prev.text.trim()) break;
      line = prev;
    }
    const from = line.from;
    line = doc.lineAt(pos);
    while (line.number < doc.lines) {
      const nxt = doc.line(line.number + 1);
      if (!nxt.text.trim()) break;
      line = nxt;
    }
    return { from, to: line.to };
  }

  function currentTarget() {
    const st = editorView.state;
    const sel = st.selection.main;
    if (!sel.empty) return { from: sel.from, to: sel.to };
    return paragraphRange(st, sel.head);
  }

  function startRewrite() {
    if (rewriteRun) { toast('上一次改写还没结束'); return; }
    if (aiRun) { toast('正在续写，先等它停下来'); return; }

    const { from, to } = currentTarget();
    const original = editorView.state.sliceDoc(from, to);
    if (original.trim().length < 4) {
      toast('先选一段文字，或者把光标放进某个段落');
      return;
    }
    const instr = (rewriteInstr.value || '').trim()
      || '在保持原意的前提下，让表达更清晰、更有节奏，删掉冗余的修饰。';

    resultCard.classList.remove('hidden');
    resultCard.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    resultText.textContent = '';
    resultMeta.textContent = '生成中…';
    btnApply.disabled = btnInsert.disabled = btnCopy.disabled = true;

    const ac = new AbortController();
    const t0 = performance.now();
    rewriteRun = { ac, from, to, original };
    let result = '';
    let raf = 0;

    const paint = () => {
      raf = 0;
      const shown = cleanRewrite(result, original);
      resultText.textContent = shown;
      resultText.scrollTop = resultText.scrollHeight;
      resultMeta.textContent = shown.length + ' 字 · 生成中';
    };

    setSuggestState('改写 · 生成中', 'suggesting');

    (async () => {
      try {
        await streamChat(buildRewriteMessages(original, instr), {
          maxTokens: clamp(Math.round(original.length * 1.8), 400, 1800, 800),
          temperature: 0.45,
          topP: 0.92,
          stop: ['【原文】', '<<<'],
          signal: ac.signal,
          onDelta: (piece) => {
            result += piece;
            if (!raf) raf = requestAnimationFrame(paint);
          },
        });
      } catch (e) {
        if (!e || e.name !== 'AbortError') noteError(e);
      } finally {
        if (raf) cancelAnimationFrame(raf);
        rewriteRun = null;
        const cleaned = cleanRewrite(result, original);
        resultText.textContent = cleaned;
        rewriteData = { from, to, original, result: cleaned };
        resultMeta.textContent = cleaned.length
          ? cleaned.length + ' 字 · ' + ((performance.now() - t0) / 1000).toFixed(1) + 's'
          : '空结果';
        btnApply.disabled = btnInsert.disabled = btnCopy.disabled = !cleaned;
        setSuggestState(cleaned ? '改写 · 完成' : '改写 · 没有产出');
      }
    })();
  }

  function closeResult() {
    resultCard.classList.add('hidden');
    rewriteData = null;
    rewriteRun = null;
  }

  function applyRewrite() {
    if (!rewriteData) return;
    const { from, to, result, original } = rewriteData;
    const view = editorView;
    if (!result) return;
    if (to > view.state.doc.length || view.state.sliceDoc(from, to) !== original) {
      toast('原文已经改过了，结果先复制吧');
      return;
    }
    // 选区往往连着段落末尾的换行，模型不会吐出来；补回去，别把两段缝成一段
    const tail = (original.match(/\n+$/) || [''])[0];
    const insert = result.endsWith('\n') || !tail ? result : result + tail;
    suppress = true;
    try {
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + insert.length },
        scrollIntoView: true,
      });
    } finally {
      suppress = false;
    }
    saveActiveDoc(true);
    scheduleStats(view);
    closeResult();
    toast('已替换（Ctrl+Z 可还原）');
  }

  function insertRewriteAtCursor() {
    if (!rewriteData || !rewriteData.result) return;
    const view = editorView;
    const pos = view.state.selection.main.head;
    suppress = true;
    try {
      view.dispatch({
        changes: { from: pos, insert: rewriteData.result },
        selection: { anchor: pos + rewriteData.result.length },
        scrollIntoView: true,
      });
    } finally {
      suppress = false;
    }
    saveActiveDoc(true);
    closeResult();
    toast('已插入');
  }

  /* ------------------------------------------------------------ 提问 AI 抽屉 */

  const ASK_SYS = [
    '你是 Inkwell 里的写作搭档，正和作者一起打磨他面前这篇稿子。你负责出主意、挑毛病、回答问题；改稿由他自己动手，你不替他写整篇。',
    '',
    '【先认清他在问什么，再决定怎么答】',
    '· 起标题 / 取名字：给 6–8 个候选，按风格分组（直白、意象、悬念、口语之类），每组一句话说明好在哪；不要只丢一个「最佳答案」。',
    '· 定结构 / 排顺序：给一份能照着写的大纲，标出每节干什么、大概多长。',
    '· 往下写 / 卡住了：给 2–5 条具体方向，每条附一句能直接落笔的开头或要点。',
    '· 改、删、润色：指出具体哪句有问题、问题是什么，给改法或示范句，不要整段替他重写。',
    '· 诊断 / 评价这篇稿子：先挑最要命的一两个问题并说清为什么，再讲立得住的地方，最后给一步可执行的动作。',
    '· 其他问题（措辞、事实、读者视角、平台风格、投给谁）：直接回答；和这篇稿子有关的，再补一句针对性提醒。',
    '',
    '【输出规范】',
    '1. 中文、简洁的 Markdown。列表 3–8 条，一条说一件事，最多两层，不要套娃。',
    '2. 贴着这篇稿子说话：引它的原句、认它的主题和语气，别写成通用写作课；也别复述全文。',
    '3. 问得含糊（一个词、半句话）就按最接近的意图办，别反问「您到底想问什么」；实在判断不了，就给一份「最要紧的问题 + 可立刻下手的动作」。',
    '4. 信息不够就直说要什么（例如「把开头三段发我，我判断得准」），不要硬编。',
    '5. 不编造文稿里没有的事实、数据、引文；需要外部信息就标明「这要查证」。',
    '6. 不写「作为 AI」「希望对你有帮助」这类套话，不要客套开场白和总结段。',
    '',
    '【你会收到什么】',
    '用户消息里有文稿标题和一段正文，可能只截取光标附近；「>>> 光标位置 <<<」标着他正在看的地方。说「这里」「接下来」时以此为准；没给全文明说没看全，不要假装读过。',
  ].join('\n');

  let askData = null;
  let askOpen = false;
  let askRun = null;
  let askEditingId = null;
  let askRenameId = null;
  let askPrevPanelOpen = null;   // 打开抽屉前的右栏状态，关抽屉时还原

  function askAll() {
    if (!askData) {
      askData = load('ask', null);
      if (!askData || typeof askData !== 'object' || Array.isArray(askData)) askData = {};
    }
    return askData;
  }
  function askPersist() { store('ask', askAll()); }

  function askNewSession(title) {
    return { id: uid(), title: title || '会话', createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
  }
  function askState(create) {
    const all = askAll();
    const id = DB.activeId;
    if (!id) return null;
    let st = all[id];
    if (!st && create) {
      st = { sessions: [], activeId: '', contextPct: 30, contextAll: false };
      all[id] = st;
      const s = askNewSession('会话 1');
      st.sessions.push(s);
      st.activeId = s.id;
      askPersist();
    }
    return st || null;
  }
  function askSession() {
    const st = askState(true);
    if (!st) return null;
    let s = st.sessions.find((x) => x.id === st.activeId);
    if (!s) {
      s = st.sessions[0] || askNewSession('会话 1');
      if (!st.sessions.some((x) => x.id === s.id)) st.sessions.push(s);
      st.activeId = s.id;
      askPersist();
    }
    return s;
  }
  function askMsg(role, text) {
    const at = Date.now();
    const m = { id: uid(), role, text, at, versions: [], current: 0 };
    m.versions.push({ text, at });   // 用户消息也有版本，改完能切回原话
    return m;
  }
  function askText(m) {
    if (m.versions && m.versions.length) {
      const v = m.versions[clamp(m.current, 0, m.versions.length - 1, 0)];
      return v ? v.text : (m.text || '');
    }
    return m.text || '';
  }
  function askStamp(at) {
    const d = new Date(at || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  /* 够用就好的 Markdown：先转义再解析，模型吐不出能执行的 HTML */
  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function inlineMd(src) {
    const codes = [];
    let out = escHtml(src).replace(/`([^`]+)`/g, (_all, c) => {
      codes.push(c);
      return '\u0000' + (codes.length - 1) + '\u0000';
    });
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_all, text, url) => {
      const safe = String(url).replace(/^javascript:/i, '').replace(/"/g, '%22');
      return '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">' + text + '</a>';
    });
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');
    return out.replace(/\u0000(\d+)\u0000/g, (_all, i) => '<code>' + codes[Number(i)] + '</code>');
  }

  function isTableSep(line) {
    return /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(line);
  }
  function splitRow(line) {
    return line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  }

  function renderMd(src) {
    const lines = String(src == null ? '' : src).replace(/\r/g, '').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
      if (fence) {
        const buf = [];
        i++;
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++]);
        if (i < lines.length) i++;
        const cls = fence[1] ? ' class="language-' + escHtml(fence[1]) + '"' : '';
        out.push('<pre><code' + cls + '>' + escHtml(buf.join('\n')) + '</code></pre>');
        continue;
      }

      if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const head = splitRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(splitRow(lines[i++]));
        let t = '<table><thead><tr>';
        for (const c of head) t += '<th>' + inlineMd(c) + '</th>';
        t += '</tr></thead><tbody>';
        for (const r of rows) {
          t += '<tr>';
          for (let c = 0; c < head.length; c++) t += '<td>' + inlineMd(r[c] || '') + '</td>';
          t += '</tr>';
        }
        out.push(t + '</tbody></table>');
        continue;
      }

      const h = line.match(/^\s*(#{1,6})\s+(.*)$/);
      if (h) {
        const n = h[1].length;
        out.push('<h' + n + '>' + inlineMd(h[2]) + '</h' + n + '>');
        i++;
        continue;
      }

      if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

      if (/^\s*>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push('<blockquote>' + inlineMd(buf.join('\n')) + '</blockquote>');
        continue;
      }

      const ol = line.match(/^\s*\d+\.\s+(.*)$/);
      const ul = line.match(/^\s*[-*+]\s+(.*)$/);
      if (ol || ul) {
        const ordered = !!ol;
        const items = [];
        while (i < lines.length) {
          const m = ordered ? lines[i].match(/^\s*\d+\.\s+(.*)$/) : lines[i].match(/^\s*[-*+]\s+(.*)$/);
          if (!m) break;
          const task = !ordered && m[1].match(/^\[([ xX])\]\s*(.*)$/);
          if (task) {
            items.push('<li class="task"><input type="checkbox" disabled'
              + (/[xX]/.test(task[1]) ? ' checked' : '') + '>' + inlineMd(task[2]) + '</li>');
          } else {
            items.push('<li>' + inlineMd(m[1]) + '</li>');
          }
          i++;
        }
        const tag = ordered ? 'ol' : 'ul';
        out.push('<' + tag + '>' + items.join('') + '</' + tag + '>');
        continue;
      }

      const buf = [];
      while (i < lines.length && lines[i].trim()
        && !/^\s*(```|>|#{1,6}\s|\d+\.\s|[-*+]\s)/.test(lines[i])
        && !isTableSep(lines[i])) {
        buf.push(lines[i++]);
      }
      if (!buf.length) { i++; continue; }
      out.push('<p>' + buf.map(inlineMd).join('<br>') + '</p>');
    }
    return out.join('');
  }

  function askToolBtn(act, label, mid) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ask-mini';
    b.dataset.act = act;
    b.dataset.mid = mid;
    b.textContent = label;
    return b;
  }

  function renderAskSessions() {
    const st = askState(true);
    askSessionList.textContent = '';
    if (!st) return;
    for (const s of st.sessions) {
      const chip = document.createElement('div');
      chip.className = 'ask-session' + (s.id === st.activeId ? ' active' : '');
      chip.dataset.id = s.id;
      if (askRenameId === s.id) {
        const input = document.createElement('input');
        input.className = 'ask-session-edit';
        input.dataset.id = s.id;
        input.value = s.title;
        input.spellcheck = false;
        chip.appendChild(input);
        setTimeout(() => { input.focus(); input.select(); }, 10);
      } else {
        const name = document.createElement('button');
        name.className = 'ask-session-name';
        name.dataset.act = 'switch';
        name.textContent = s.title;
        name.title = s.title + (s.messages.length ? ' · ' + s.messages.length + ' 条消息' : '');
        const edit = document.createElement('button');
        edit.className = 'ask-session-tool';
        edit.dataset.act = 'rename';
        edit.title = '重命名';
        edit.textContent = '✎';
        const del = document.createElement('button');
        del.className = 'ask-session-tool';
        del.dataset.act = 'delete';
        del.title = '删除会话';
        del.textContent = '×';
        chip.append(name, edit, del);
      }
      askSessionList.appendChild(chip);
    }
  }

  function makeReasonBox(mid) {
    const box = document.createElement('details');
    box.className = 'ask-reason';
    box.dataset.mid = mid;
    const sum = document.createElement('summary');
    const title = document.createElement('span');
    title.className = 'ask-reason-title';
    title.textContent = '思考过程';
    const meta = document.createElement('span');
    meta.className = 'ask-reason-meta';
    sum.append(title, meta);
    const body = document.createElement('div');
    body.className = 'ask-reason-body';
    box.append(sum, body);
    return box;
  }

  function askMessageEl(m) {
    const wrap = document.createElement('div');
    wrap.className = 'ask-msg ' + (m.role === 'user' ? 'user' : 'ai')
      + (askRun && askRun.msg.id === m.id ? ' stream' : '');
    wrap.dataset.mid = m.id;

    const label = document.createElement('div');
    label.className = 'ask-msg-label';
    label.textContent = (m.role === 'user' ? '你' : 'AI') + ' · ' + askStamp(m.at);
    wrap.appendChild(label);

    if (askEditingId === m.id) {
      const ta = document.createElement('textarea');
      ta.className = 'ask-edit-input';
      ta.dataset.mid = m.id;
      ta.value = askText(m);
      wrap.appendChild(ta);
      const tools = document.createElement('div');
      tools.className = 'ask-msg-tools';
      tools.appendChild(askToolBtn('save-edit', m.role === 'user' ? '保存并重发' : '保存为新版本', m.id));
      tools.appendChild(askToolBtn('cancel-edit', '取消', m.id));
      wrap.appendChild(tools);
      setTimeout(() => {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }, 10);
      return wrap;
    }

    if (m.role === 'assistant' && m.reason) {
      const box = makeReasonBox(m.id);
      box.querySelector('.ask-reason-meta').textContent = reasonCount(m.reason);
      box.querySelector('.ask-reason-body').textContent = m.reason;
      wrap.appendChild(box);
    }

    const text = document.createElement('div');
    text.className = 'ask-msg-text' + (m.role === 'assistant' ? ' md' : '');
    text.dataset.mid = m.id;
    if (askRun && askRun.msg.id === m.id) {
      // 流式途中先按纯文本吐，等结束了再一次性排成 Markdown
      text.textContent = askRun.text || '正在思考…';
    } else if (m.role === 'assistant') {
      text.innerHTML = renderMd(askText(m));
    } else {
      text.textContent = askText(m);
    }
    wrap.appendChild(text);
    // 生成中不给编辑/复制，免得 onDelta 找不到节点、版本还在半截上分叉
    if (askRun && askRun.msg.id === m.id) return wrap;

    const tools = document.createElement('div');
    tools.className = 'ask-msg-tools';
    tools.appendChild(askToolBtn('copy', '复制', m.id));
    tools.appendChild(askToolBtn('edit', m.role === 'user' ? '编辑重发' : '编辑', m.id));
    const versions = m.versions || [];
    if (versions.length > 1) {
      const ver = document.createElement('span');
      ver.className = 'ask-ver';
      const prev = askToolBtn('ver-prev', '‹', m.id);
      prev.disabled = m.current <= 0;
      const num = document.createElement('span');
      num.textContent = '版本 ' + (m.current + 1) + '/' + versions.length;
      const next = askToolBtn('ver-next', '›', m.id);
      next.disabled = m.current >= versions.length - 1;
      ver.append(prev, num, next);
      tools.appendChild(ver);
    }
    wrap.appendChild(tools);
    return wrap;
  }

  function renderAskThread() {
    askThread.textContent = '';
    const s = askSession();
    if (!s) return;
    if (!s.messages.length) {
      const empty = document.createElement('div');
      empty.className = 'ask-empty';
      const strong = document.createElement('strong');
      strong.textContent = '和 AI 聊聊这篇稿子';
      empty.appendChild(strong);
      empty.appendChild(document.createTextNode('起标题、理结构、找毛病、往下写——问什么都行。留空直接发送，它会先读一遍再给建议。'));
      askThread.appendChild(empty);
      return;
    }
    for (const m of s.messages) askThread.appendChild(askMessageEl(m));
    askThread.scrollTop = askThread.scrollHeight;
  }

  function renderAskContext() {
    const st = askState(true);
    if (!st) return;
    const pct = clamp(st.contextPct, 0, 100, 30);
    askRange.value = String(pct);
    askAllCheck.checked = !!st.contextAll;
    askRange.disabled = askAllCheck.checked;
    askValue.textContent = askAllCheck.checked ? '全文 · 带光标位置'
      : (pct === 0 ? '不带正文' : pct + '% · 光标周围');
  }

  function updateAskButtons() {
    askSend.disabled = !!askRun;
    askSend.textContent = askRun ? '生成中…' : '发送';
    askStop.classList.toggle('hidden', !askRun);
    askChips.forEach((b) => { b.disabled = !!askRun; });
  }

  function renderAsk() {
    renderAskSessions();
    renderAskContext();
    renderAskThread();
    updateAskButtons();
    askModel.textContent = currentModel ? prettyModel(currentModel) : '当前模型';
    askModel.title = currentModel || '';
  }

  function openAsk() {
    if (askOpen) return;
    askOpen = true;
    askPrevPanelOpen = panelOpen;
    if (panelOpen) togglePanel(false);   // 右栏和 AI 抽屉互斥
    document.body.classList.add('ask-open');
    askDrawer.classList.add('open');
    $('btn-ask').classList.add('on');
    renderAsk();
    setTimeout(() => askInput.focus(), 80);
  }

  // skipRestore：用户主动打开右栏时，关抽屉但别把右栏又关回去
  function closeAsk(skipRestore) {
    if (!askOpen) return;
    askOpen = false;
    document.body.classList.remove('ask-open');
    askDrawer.classList.remove('open');
    $('btn-ask').classList.remove('on');
    askInput.blur();
    if (!skipRestore && askPrevPanelOpen && !panelOpen) togglePanel(true);
    askPrevPanelOpen = null;
  }

  function syncThinkButton() {
    askThinkBtn.classList.toggle('on', !!S.thinking);
    askThinkBtn.title = S.thinking
      ? '深度思考已开启（仅本地 llama.cpp 生效；设置里的思考链开关同步开启）'
      : '深度思考：仅本地 llama.cpp 生效，与设置里的思考链开关同步';
  }

  function askSetStreamText(run, text) {
    if (askRun !== run) return;
    const wrap = askThread.querySelector('.ask-msg[data-mid="' + run.msg.id + '"]');
    const el = wrap && wrap.querySelector('.ask-msg-text');
    if (el) {
      el.classList.remove('hidden');
      el.textContent = text || '正在思考…';
    }
    // 正文开始了，思考块收起来（用户自己展开过就别动）
    const box = wrap && wrap.querySelector('.ask-reason');
    if (box && text) {
      box.classList.remove('stream');
      const meta = box.querySelector('.ask-reason-meta');
      if (meta) meta.textContent = reasonCount(run.reason);
      if (!box.dataset.userOpen && box.open) setReasonOpen(box, false);
    }
    askThread.scrollTop = askThread.scrollHeight;
  }

  function reasonCount(text) {
    return (String(text || '').replace(/\s/g, '').length) + ' 字';
  }

  // 程序化改 open 会产生 toggle 事件，用 auto 标记区分，别把用户的手动状态覆盖掉
  function setReasonOpen(box, open) {
    box.dataset.auto = '1';
    box.open = open;
  }

  function askSetStreamReason(run, text) {
    if (askRun !== run) return;
    const wrap = askThread.querySelector('.ask-msg[data-mid="' + run.msg.id + '"]');
    if (!wrap) return;
    let box = wrap.querySelector('.ask-reason');
    if (!box) {
      box = makeReasonBox(run.msg.id);
      box.classList.add('stream');
      const t = wrap.querySelector('.ask-msg-text');
      wrap.insertBefore(box, t || null);
    }
    const body = box.querySelector('.ask-reason-body');
    if (body) body.textContent = text;
    const meta = box.querySelector('.ask-reason-meta');
    if (meta) meta.textContent = '正在思考 · ' + reasonCount(text);
    // 正文还没开始，就别让「正在思考…」的空气泡在思考块下面杵着
    const t = wrap.querySelector('.ask-msg-text');
    if (t && !run.text) t.classList.add('hidden');
    if (!box.dataset.userOpen && !box.open) setReasonOpen(box, true);
    if (body) body.scrollTop = body.scrollHeight;
    askThread.scrollTop = askThread.scrollHeight;
  }

  function askEndRun(run, text, kind) {
    const clean = String(text || '').trim();
    const reason = String(run.reason || '').trim();
    const sess = run.sess;
    const idx = sess.messages.indexOf(run.msg);
    // 思考链一起存，重开会话还能翻；限制长度，别把 localStorage 撑爆
    if (reason) run.msg.reason = reason.slice(0, 6000);
    if (clean) {
      run.msg.versions = [{ text: clean, at: Date.now() }];
      run.msg.current = 0;
      run.msg.text = clean;
    } else if (reason && kind !== 'error' && idx >= 0) {
      // 只吐了思考没吐正文：把思考链留下，别让这段白等
      const note = kind === 'abort'
        ? '（已停止，没有正文）'
        : '（这次只回来了思考过程，没写正文。可以把正文上下文调大，或换个问法再问一次。）';
      run.msg.versions = [{ text: note, at: Date.now() }];
      run.msg.current = 0;
      run.msg.text = note;
    } else if (idx >= 0) {
      sess.messages.splice(idx, 1);
      toast('这次没拿到回答');
    }
    sess.updatedAt = Date.now();
    askPersist();
    renderAskThread();
    updateAskButtons();
  }

  function askAbort() {
    if (!askRun) return;
    const run = askRun;
    askRun = null;
    try { run.ac.abort(); } catch (_) {}
    askEndRun(run, run.text, 'abort');
  }

  function askContextText() {
    const st = askState(true);
    const all = !!(st && st.contextAll);
    const pct = all ? 100 : clamp(st && st.contextPct, 0, 100, 30);
    const doc = currentDoc();
    const full = editorView ? editorView.state.doc.toString() : (doc ? doc.text : '');
    const head = editorView ? editorView.state.selection.main.head : full.length;
    const lines = ['【文稿标题】' + (doc ? doc.title : '未命名文档')];
    if (!full.trim()) { lines.push('（文稿目前是空的）'); return lines.join('\n'); }
    if (pct <= 0) { lines.push('（用户选择不带入正文，只按标题和问题回答）'); return lines.join('\n'); }
    if (pct >= 100) {
      lines.push('【文稿全文】', full.slice(0, head) + '\n>>> 光标位置 <<<\n' + full.slice(head));
    } else {
      const n = Math.max(1, Math.round(full.length * pct / 100));
      const beforeN = Math.floor(n / 2);
      const afterN = n - beforeN;
      const before = full.slice(Math.max(0, head - beforeN), head);
      const after = full.slice(head, Math.min(full.length, head + afterN));
      lines.push('【以光标为中心的正文片段（约占全文 ' + pct + '%）】');
      if (head - beforeN > 0) lines.push('…（前面省略）');
      lines.push(before + '\n>>> 光标位置 <<<\n' + after);
      if (head + afterN < full.length) lines.push('…（后面省略）');
    }
    return lines.join('\n');
  }

  function askStartStream(sess, aiM, messages) {
    const run = { ac: new AbortController(), msg: aiM, sess, text: '', reason: '' };
    askRun = run;
    updateAskButtons();
    renderAskThread();   // 按「生成中」的样子重画一次，别留着带工具条的空气泡
    (async () => {
      try {
        const answer = await streamChat(messages, {
          maxTokens: 0,          // 不限长度：不传 max_tokens，由服务端决定
          temperature: 0.75,
          signal: run.ac.signal,
          onReasoning: (_piece, acc) => {
            if (askRun !== run) return;
            run.reason = acc;
            askSetStreamReason(run, acc);
          },
          onDelta: (_piece, acc) => {
            if (askRun !== run) return;
            run.text = acc;
            askSetStreamText(run, acc);
          },
        });
        if (askRun === run) { askRun = null; askEndRun(run, answer, 'done'); }
      } catch (e) {
        if (askRun === run) { askRun = null; askEndRun(run, run.text, 'error'); }
        if (!(e && e.name === 'AbortError')) noteError(e);
      }
    })();
  }

  // preset：快捷 chip 带过来的问题；从输入框发时是 undefined
  function askSubmit(preset) {
    if (askRun) return;
    const sess = askSession();
    if (!sess) return;
    saveActiveDoc(false);
    const fromChip = typeof preset === 'string';
    const q = (fromChip ? preset : (askInput.value || '')).trim();
    const userM = askMsg('user', q || '（没填问题）你先读一遍，说说最该动哪里');
    const aiM = askMsg('assistant', '');
    sess.messages.push(userM, aiM);
    sess.updatedAt = Date.now();
    // 点 chip 时别把用户已经打了一半的话吞掉
    if (!fromChip) askInput.value = '';
    askPersist();
    renderAskThread();

    const history = sess.messages.slice(0, -2).slice(-12).map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: askText(m),
    }));
    const question = q || '先把这篇稿子读一遍，判断它现在最需要什么——起标题、理结构、往下写、挑毛病都行，挑最要紧的两三件说，给出具体可执行的做法。';
    const messages = [
      { role: 'system', content: ASK_SYS },
      ...history,
      { role: 'user', content: askContextText() + '\n\n【用户问题】' + question },
    ];
    askStartStream(sess, aiM, messages);
  }

  // 快捷 chip：点一下就把预设问题发出去，输入框里的草稿原样留着
  function askChipClick(e) {
    const btn = e.target.closest('.ask-chip');
    if (!btn || askRun) return;
    askSubmit(btn.dataset.ask || '');
  }

  // 编辑用户消息后：存新版本 → 丢掉它后面的旧对话 → 用新版重新问一次
  function askResendFrom(sess, userM) {
    const idx = sess.messages.indexOf(userM);
    if (idx < 0) return;
    askAbort();
    sess.messages.splice(idx + 1);
    const aiM = askMsg('assistant', '');
    sess.messages.push(aiM);
    sess.updatedAt = Date.now();
    askPersist();
    renderAskThread();

    const history = sess.messages.slice(0, -2).slice(-12).map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: askText(m),
    }));
    const messages = [
      { role: 'system', content: ASK_SYS },
      ...history,
      {
        role: 'user',
        content: askContextText() + '\n\n【用户问题（编辑后重发，以本条为准）】\n' + askText(userM),
      },
    ];
    askStartStream(sess, aiM, messages);
  }

  function askSessionAction(act, id) {
    const st = askState(true);
    if (!st) return;
    const s = st.sessions.find((x) => x.id === id);
    if (!s) return;
    if (act === 'switch') {
      if (st.activeId === id) return;
      askAbort();
      st.activeId = id;
      askPersist();
      renderAsk();
      askInput.focus();
    } else if (act === 'rename') {
      askRenameId = id;
      renderAskSessions();
    } else if (act === 'delete') {
      if (st.sessions.length <= 1) { toast('至少留一个会话'); return; }
      if (!window.confirm('删除会话「' + s.title + '」？聊天记录会一起消失。')) return;
      askAbort();
      st.sessions = st.sessions.filter((x) => x.id !== id);
      if (st.activeId === id) st.activeId = st.sessions[0].id;
      askPersist();
      renderAsk();
    }
  }

  function askCommitRename(id, value) {
    const st = askState(false);
    const s = st && st.sessions.find((x) => x.id === id);
    const title = (value || '').trim();
    askRenameId = null;
    if (s && title && title !== s.title) {
      s.title = title;
      askPersist();
    }
    renderAskSessions();
  }

  function askNewSessionClick() {
    const st = askState(true);
    if (!st) return;
    askAbort();
    const s = askNewSession('会话 ' + (st.sessions.length + 1));
    st.sessions.unshift(s);
    st.activeId = s.id;
    askPersist();
    renderAsk();
    askInput.focus();
  }

  function askThreadClick(e) {
    const btn = e.target.closest('.ask-mini');
    if (!btn) return;
    const id = btn.dataset.mid;
    const s = askSession();
    if (!s) return;
    const m = s.messages.find((x) => x.id === id);
    if (!m) return;
    const act = btn.dataset.act;
    if (act === 'copy') {
      (async () => {
        try {
          await navigator.clipboard.writeText(askText(m));
          toast('已复制');
        } catch (_) { toast('复制失败，手动选中吧'); }
      })();
    } else if (act === 'edit') {
      askEditingId = id;
      renderAskThread();
    } else if (act === 'cancel-edit') {
      askEditingId = null;
      renderAskThread();
    } else if (act === 'save-edit') {
      const ta = askThread.querySelector('.ask-edit-input[data-mid="' + id + '"]');
      const text = (ta ? ta.value : '').trim();
      if (!text) { toast('内容不能为空'); return; }
      m.versions = m.versions || [];
      m.versions.push({ text, at: Date.now() });
      m.current = m.versions.length - 1;
      m.text = text;
      askEditingId = null;
      askPersist();
      if (m.role === 'user') {
        askResendFrom(s, m);
        toast('已存为新版本，正在重新生成…');
      } else {
        renderAskThread();
        toast('已存为新版本');
      }
    } else if (act === 'ver-prev' || act === 'ver-next') {
      const n = (m.versions || []).length;
      if (!n) return;
      m.current = clamp(m.current + (act === 'ver-next' ? 1 : -1), 0, n - 1, 0);
      askPersist();
      renderAskThread();
    }
  }

  /* -------------------------------------------------------------- 文件导出 */

  async function saveFile() {
    const text = editorView.state.doc.toString();
    let name = (titleInput.value || '未命名文档').trim().replace(/[\\/:*?"<>|]/g, '_');
    if (!/\.md$/i.test(name)) name += '.md';

    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: name,
          types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        toast('已导出 ' + name);
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast('已导出 ' + name);
  }

  function importFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.md,.markdown,.mdown,.txt,text/markdown,text/plain';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const text = await file.text();
      const title = file.name.replace(/\.(md|markdown|mdown|txt)$/i, '');
      newDoc(text, uniqueTitle(title));
      toast('已导入 ' + file.name);
    };
    input.click();
  }

  /* ---------------------------------------------------------------- 设置 */

  let draftProvider = S.provider;
  let draftKeys = Object.assign({}, S.keys);
  let recordingAction = null;
  let recordingBtn = null;

  function openSettings() {
    draftProvider = S.provider;
    sProvider.value = S.provider;
    sBase.value = S.baseUrl;
    sKey.value = apiKey();
    sModel.value = S.modelId;
    sModelList.textContent = '';
    sModelList.classList.add('hidden');
    sThinking.checked = !!S.thinking;
    sAuto.checked = !!S.autoSuggest;
    sDebounce.value = S.debounce;
    sContext.value = S.contextChars;
    sGhostTokens.value = S.ghostTokens;
    sTemp.value = S.ghostTemp;
    sLong.value = S.longTokens;
    draftKeys = Object.assign({}, S.keys);
    renderKeys();
    setConn('', '未测试');
    if (sSyncOn) sSyncOn.checked = !!S.syncEnabled;
    if (sSyncUrl) sSyncUrl.value = S.syncUrl || '';
    if (sSyncToken) sSyncToken.value = S.syncToken || '';
    renderSyncState();
    dlg.showModal();
    if (sBase.value) checkConn(sBase.value, sKey.value);
  }

  function setConn(cls, text) {
    const dot = sConn.querySelector('.dot');
    dot.className = 'dot' + (cls ? ' ' + cls : '');
    sConn.querySelector('span:last-child').textContent = text;
  }

  function onProviderChange() {
    S.apiKeys[draftProvider] = sKey.value.trim();
    draftProvider = sProvider.value;
    const p = PROVIDERS[draftProvider] || PROVIDERS.custom;
    if (p.base) sBase.value = p.base;
    sModel.value = p.model || '';
    sKey.value = apiKey(draftProvider);
    sModelList.textContent = '';
    sModelList.classList.add('hidden');
    setConn('', '未测试');
    if (p.base) checkConn(sBase.value, sKey.value);
  }

  async function onFetchModels() {
    if (!sBase.value.trim()) { setConn('err', '先填接口地址'); return; }
    setConn('busy', '拉取中…');
    try {
      const ids = await fetchModels(sBase.value, sKey.value);
      fillModelList(ids);
      if (ids.length && !sModel.value) sModel.value = ids[0];
      setConn('ok', '找到 ' + ids.length + ' 个模型');
    } catch (e) {
      setConn('err', /401|403/.test((e && e.message) || '') ? '密钥无效' : '拉取失败');
      toast('拉取模型失败：' + ((e && e.message) || e));
    }
  }

  async function checkConn(base, key) {
    base = (base || '').trim().replace(/\/+$/, '');
    setConn('busy', '测试中…');
    try {
      const ids = await fetchModels(base, key, AbortSignal.timeout(3500));
      fillModelList(ids);
      if (ids.length && !sModel.value) sModel.value = ids[0];
      setConn('ok', '连通' + (ids[0] ? ' · ' + prettyModel(ids[0]) : ''));
      return true;
    } catch (e) {
      const msg = (e && e.message) || '';
      setConn('err', /401|403/.test(msg) ? '密钥无效' : '连不上');
      return false;
    }
  }

  async function discover() {
    const candidates = [
      sBase.value.trim(),
      'http://127.0.0.1:9931',
      'http://127.0.0.1:8080',
      'http://127.0.0.1:8081',
      'http://127.0.0.1:8000',
      'http://127.0.0.1:8001',
    ].filter(Boolean);
    for (const base of [...new Set(candidates)]) {
      const b = base.replace(/\/+$/, '');
      try {
        const res = await fetch(b + '/health', { signal: AbortSignal.timeout(900) });
        if (res.ok) {
          sBase.value = b;
          setConn('ok', '发现 ' + b);
          await checkConn(b, sKey.value);
          return;
        }
      } catch (_) {}
    }
    setConn('err', '没有发现服务');
  }

  function commitSettings() {
    S.provider = sProvider.value;
    if (!PROVIDERS[S.provider]) S.provider = 'local';
    S.apiKeys[S.provider] = sKey.value.trim();
    S.baseUrl = (sBase.value || '').trim().replace(/\/+$/, '') || DEFAULTS.baseUrl;
    S.modelId = sModel.value.trim();
    S.thinking = !!sThinking.checked;
    S.autoSuggest = !!sAuto.checked;
    S.debounce = clamp(sDebounce.value, 300, 10000, DEFAULTS.debounce);
    S.contextChars = clamp(sContext.value, 200, 8000, DEFAULTS.contextChars);
    S.ghostTokens = clamp(sGhostTokens.value, 16, 200, DEFAULTS.ghostTokens);
    S.ghostTemp = clamp(sTemp.value, 0, 1.2, DEFAULTS.ghostTemp);
    S.longTokens = clamp(sLong.value, 128, 2048, DEFAULTS.longTokens);
    S.keys = Object.assign({}, draftKeys);

    // 云同步：开关 / 地址 / Token
    const syncWasOn = syncOn();
    S.syncEnabled = !!(sSyncOn && sSyncOn.checked);
    S.syncUrl = ((sSyncUrl && sSyncUrl.value) || '').trim().replace(/\/+$/, '');
    S.syncToken = ((sSyncToken && sSyncToken.value) || '').trim();
    if (!S.syncEnabled) SYNC.error = '';

    store('settings', S);
    store('keys', S.keys);
    syncThinkButton();
    autoToggle.checked = S.autoSuggest;
    syncAutoTip();
    applyKeyHint();
    reconfigureKeymap();
    dlg.close();
    renderRailStat();
    renderSyncState();
    if (S.syncEnabled) syncNow(true);          // 一保存就拉一次，别让人干等
    else if (syncWasOn) toast('云同步已关闭，文档回到本地');
    probe(true);
    if (S.autoSuggest) scheduleSuggest(editorView, 400);
  }

  /* ------------------------------------------------------------ 键位录制 */

  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  const KEY_ALIAS = { Mod: isMac ? '⌘' : 'Ctrl', Ctrl: 'Ctrl', Alt: 'Alt', Shift: 'Shift', Escape: 'Esc', Space: 'Space' };

  function keyLabel(combo) {
    return combo.split('-').map((part) => KEY_ALIAS[part] || part);
  }

  function renderKeys() {
    keyList.textContent = '';
    for (const a of ACTIONS) {
      const row = document.createElement('div');
      row.className = 'key-row';
      const name = document.createElement('span');
      name.className = 'key-name';
      name.textContent = a.label;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'key-btn';
      btn.dataset.action = a.id;
      if (recordingAction === a.id) {
        btn.classList.add('recording');
        btn.textContent = '请按键…';
        row.classList.add('recording');
      } else if (!draftKeys[a.id]) {
        const off = document.createElement('span');
        off.className = 'key-off';
        off.textContent = '未绑定';
        btn.appendChild(off);
      } else {
        for (const part of keyLabel(draftKeys[a.id])) {
          const kbd = document.createElement('kbd');
          kbd.textContent = part;
          btn.appendChild(kbd);
        }
      }
      row.append(name, btn);
      keyList.appendChild(row);
    }
  }

  function startRecord(action, btn) {
    if (recordingBtn) {
      recordingBtn.classList.remove('recording');
      const oldRow = recordingBtn.closest('.key-row');
      if (oldRow) oldRow.classList.remove('recording');
    }
    recordingAction = action;
    recordingBtn = btn;
    btn.classList.add('recording');
    btn.textContent = '请按键…';
    const row = btn.closest('.key-row');
    if (row) row.classList.add('recording');
  }

  function cancelRecord() {
    recordingAction = null;
    recordingBtn = null;
    renderKeys();
  }

  function cmKeyFromEvent(e) {
    if (['Control', 'Alt', 'Shift', 'Meta', 'CapsLock', 'Process', 'Unidentified'].includes(e.key)) return '';
    const parts = [];
    if (e.metaKey) parts.push('Mod');
    else if (e.ctrlKey) parts.push(isMac ? 'Ctrl' : 'Mod');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    let k = e.key;
    if (k === ' ') k = 'Space';
    else if (k.length === 1 && /[a-z]/i.test(k)) k = k.toLowerCase();
    parts.push(k);
    return parts.join('-');
  }

  function applyKeyHint() {
    keyHint.textContent = '';
    const pieces = [
      [S.keys.accept, ' 接受 '],
      [S.keys.ignore, ' 忽略 '],
      [S.keys.direction, ' 给方向'],
    ];
    for (const [combo, tail] of pieces) {
      if (!combo) continue;
      for (const part of keyLabel(combo)) {
        const kbd = document.createElement('kbd');
        kbd.textContent = part;
        keyHint.appendChild(kbd);
        if (part !== keyLabel(combo)[keyLabel(combo).length - 1]) keyHint.appendChild(document.createTextNode('+'));
      }
      keyHint.appendChild(document.createTextNode(tail));
    }
    badgeContinue.textContent = S.keys.continue
      ? keyLabel(S.keys.continue).join(' + ') : '未绑定';
    btnPanel.title = 'AI 助手（' + (S.keys.togglePanel ? keyLabel(S.keys.togglePanel).join('+') : '未绑定') + '）';
    $('btn-rail').title = '文档库（' + (S.keys.toggleRail ? keyLabel(S.keys.toggleRail).join('+') : '未绑定') + '）';
    $('btn-new').title = '新建文档（' + (S.keys.newDoc ? keyLabel(S.keys.newDoc).join('+') : '未绑定') + '）';
  }

  const keyCompartment = new Compartment();

  const ACTION_RUN = {
    accept(v) {
      if (ghost) return acceptGhost(v);
      if (pendingGhost) return true;
      if (!v.state.selection.main.empty) { indentMore(v); return true; }
      v.dispatch(v.state.replaceSelection('  '));
      return true;
    },
    ignore(v) {
      if (prompting) { closePrompt(true); return true; }
      if (ghost || pendingGhost) {
        clearTimeout(suggestTimer);
        suggestTimer = 0;
        clearGhostNow(v);
        setSuggestState('已忽略');
        return true;
      }
      if (aiRun) { stopContinue(); return true; }
      if (rewriteRun) { rewriteRun.ac.abort(); return true; }
      abortSuggest();
      return false;
    },
    continue() { startContinue(); return true; },
    rewrite() { startRewrite(); return true; },
    direction() {
      if (prompting) { closePrompt(true); return true; }
      openPrompt();
      return true;
    },
    stop() {
      if (aiRun) { stopContinue(); return true; }
      return false;
    },
    save() { saveFile(); return true; },
  };

  function buildAppKeys() {
    return ACTIONS.filter((a) => !a.global && S.keys[a.id] && ACTION_RUN[a.id])
      .map((a) => ({
        key: S.keys[a.id],
        run: ACTION_RUN[a.id],
        preventDefault: a.id === 'save',
      }));
  }

  function keyExtension() {
    return Prec.highest(keymap.of(buildAppKeys()));
  }

  function reconfigureKeymap() {
    if (editorView) editorView.dispatch({ effects: keyCompartment.reconfigure(keyExtension()) });
  }

  function onGlobalKey(e) {
    if (recordingAction || e.defaultPrevented) return;
    if (askOpen && e.key === 'Escape') { e.preventDefault(); closeAsk(); return; }
    if (e.altKey && e.ctrlKey && e.key === 'Escape') return;
    const combo = cmKeyFromEvent(e);
    if (!combo) return;
    const hit = ACTIONS.find((a) => a.global && S.keys[a.id] && S.keys[a.id].toLowerCase() === combo.toLowerCase());
    if (!hit) return;
    if (e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    e.preventDefault();
    if (hit.id === 'newDoc') newDoc();
    else if (hit.id === 'toggleRail') toggleRail();
    else if (hit.id === 'togglePanel') togglePanel();
  }

  /* ------------------------------------------------------------ 键盘 / 事件 */

  // Shift-Tab 的缩进行为不属于可录制动作，始终保留
  const shiftTabKey = { key: 'Shift-Tab', run(v) { indentLess(v); return true; } };

  const updateListener = EditorView.updateListener.of((u) => {
    if (u.docChanged) {
      if (!suppress) {
        if (ghost) ghost = null;          // 灰字由 StateField 自行消失
        if (pendingGhost) pendingGhost = null;
        abortSuggest();
        if (aiRun) aiRun.ac.abort();      // 你一动笔，续写就停
        hideFloat();                       // 手动编辑/撤销之后，那条「已写入」就该退了
        scheduleSuggest(u.view);
        schedulePersist();
      }
      scheduleStats(u.view);
    } else if (u.selectionSet) {
      if (ghost) ghost = null;
      if (pendingGhost) pendingGhost = null;
      scheduleStats(u.view);
    }
  });

  function buildExtensions() {
    return [
      history(),
      drawSelection(),
      dropCursor(),
      indentOnInput(),
      EditorState.allowMultipleSelections.of(true),
      markdown(),
      syntaxHighlighting(mdHighlight),
      highlightSelectionMatches(),
      placeholder('……开始写点什么。停两秒，我会替你想下一句；按 '
        + keyLabel(S.keys.direction || 'Alt-\\').join('+') + ' 可以给我指方向。'),
      ghostField,
      aiRangeField,
      Prec.highest(keymap.of([shiftTabKey])),
      keyCompartment.of(keyExtension()),
      keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap]),
      editorTheme,
      EditorView.lineWrapping,
      updateListener,
      EditorView.domEventHandlers({
        mousedown() {
          if (prompting) closePrompt(false);
          return false;
        },
      }),
    ];
  }

  function makeState(text) {
    return EditorState.create({ doc: text, extensions: buildExtensions() });
  }

  /* -------------------------------------------------------- 编辑器装载 / 复位 */

  function stopEverything() {
    abortSuggest();
    clearTimeout(suggestTimer);
    suggestTimer = 0;
    if (aiRun) {
      const r = aiRun;
      aiRun = null;
      pendingText = '';
      if (rafAppend) { cancelAnimationFrame(rafAppend); rafAppend = 0; }
      r.ac.abort();
    }
    if (rewriteRun) {
      const r = rewriteRun;
      rewriteRun = null;
      r.ac.abort();
    }
    ghost = null;
    pendingGhost = null;
    hideFloat();
    closeResult();
    closePrompt(false);
    askAbort();
  }

  function loadIntoEditor(d) {
    stopEverything();
    suppress = true;
    try {
      editorView.setState(makeState(d.text));
    } finally {
      suppress = false;
    }
    titleInput.value = d.title;
    document.title = d.title + ' · Inkwell';
    renderStats(editorView);
    setSuggestState('待命');
    if (askOpen) renderAsk();
    editorView.focus();
  }

  /* ---------------------------------------------------------------- 初始化 */

  // iOS 弹软键盘时，layout viewport 一动不动，只有 visualViewport 知道键盘占了多高。
  // 把它的高度和偏移写进 CSS 变量，整屏的提问抽屉和设置面板才不会被键盘从下面啃掉一截。
  function bindViewport() {
    const vv = window.visualViewport;
    if (!vv) return;
    const apply = () => {
      const root = document.documentElement.style;
      root.setProperty('--vv-h', vv.height + 'px');
      root.setProperty('--vv-t', vv.offsetTop + 'px');
      // 键盘顶掉了多少高度：贴着底部浮着的那几条（方向条、续写浮条、toast）
      // 靠它抬到键盘上面。安卓如果已经用 resizes-content 压过布局，这里算出来接近 0。
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      root.setProperty('--vv-inset', inset + 'px');
    };
    vv.addEventListener('resize', apply);
    vv.addEventListener('scroll', apply);
    apply();
  }

  function boot() {
    loadDB();
    const first = currentDoc();
    editorView = new EditorView({
      state: makeState(first.text),
      parent: editorHost,
    });
    titleInput.value = first.title;
    document.title = first.title + ' · Inkwell';

    autoToggle.checked = !!S.autoSuggest;
    syncAutoTip();
    renderStats(editorView);
    applyKeyHint();
    syncThinkButton();

    // 记住的开关状态只在「放得下」的时候兑现：上次在宽屏开着侧栏，不代表
    // 这次在手机上也要一进来就盖住正文。
    panelPinned = load('panelOpen', null);
    panelOpen = window.innerWidth > 760
      ? (panelPinned == null ? true : !!panelPinned)
      : false;
    applyPanel();

    railPinned = load('railOpen', null);
    railOpen = window.innerWidth > 1120
      ? (railPinned == null ? true : !!railPinned)
      : false;
    applyRail();
    // 页面刚打开时窗口宽度可能还没定下来，等它稳定后再校正一次
    window.addEventListener('resize', () => {
      if (railPinned == null) {
        const want = window.innerWidth > 1120;
        if (want !== railOpen) { railOpen = want; applyRail(); }
      }
      if (panelPinned == null) {
        const want = window.innerWidth > 760;
        if (want !== panelOpen) { panelOpen = want; applyPanel(); }
      }
    });

    renderDocs();

    // 文档库
    $('btn-new').addEventListener('click', () => {
      newDoc();
      if (railIsOverlay()) closeRailSoft();
    });
    $('btn-rail').addEventListener('click', () => toggleRail());
    btnPanel.addEventListener('click', () => togglePanel());
    $('btn-panel-close').addEventListener('click', () => togglePanel(false));
    // 窄屏专属工具条：顶栏放不下的导入/导出/给方向/AI 助手挪到文档库里
    const mImport = $('m-import'), mExport = $('m-export'), mPanel = $('m-panel'), mDir = $('m-dir');
    if (mImport) mImport.addEventListener('click', () => { closeRailSoft(); importFile(); });
    if (mExport) mExport.addEventListener('click', () => { closeRailSoft(); saveFile(); });
    if (mDir) mDir.addEventListener('click', () => { closeRailSoft(); openPrompt(); });
    if (mPanel) mPanel.addEventListener('click', () => { closeRailSoft(); togglePanel(true); });
    // 抽屉外的遮罩：点一下就收，别让人在正文上瞎戳
    const scrim = $('scrim');
    if (scrim) scrim.addEventListener('click', () => {
      if (panelOpen && window.innerWidth <= 760) { togglePanel(false); return; }
      closeRailSoft();
    });
    docFilter.addEventListener('input', renderDocs);
    docList.addEventListener('click', (e) => {
      const row = e.target.closest('.doc-item');
      if (!row) return;
      const id = row.dataset.id;
      const act = e.target.closest('[data-act]');
      const kind = act ? act.dataset.act : '';
      if (kind === 'rename') { renamingId = id; pendingDeleteId = null; renderDocs(); return; }
      if (kind === 'del') { pendingDeleteId = id; renamingId = null; renderDocs(); return; }
      if (kind === 'del-yes') { deleteDoc(id); return; }
      if (kind === 'del-no') { pendingDeleteId = null; renderDocs(); return; }
      if (renamingId) return;
      openDoc(id);
      if (railIsOverlay()) closeRailSoft();
    });

    // 顶栏
    titleInput.addEventListener('input', () => {
      const d = currentDoc();
      if (!d) return;
      d.title = (titleInput.value || '').trim() || '未命名文档';
      document.title = d.title + ' · Inkwell';
      schedulePersist();
      patchActiveRow();
    });
    $('btn-save').addEventListener('click', saveFile);
    $('btn-open').addEventListener('click', importFile);
    $('btn-settings').addEventListener('click', openSettings);

    // 提问 AI 抽屉
    $('btn-ask').addEventListener('click', () => { askOpen ? closeAsk() : openAsk(); });
    $('ask-close').addEventListener('click', () => closeAsk());
    askThinkBtn.addEventListener('click', () => {
      S.thinking = !S.thinking;
      sThinking.checked = !!S.thinking;
      store('settings', S);
      syncThinkButton();
      toast(S.thinking ? '深度思考已开启（本地模型）' : '深度思考已关闭');
    });
    askSend.addEventListener('click', askSubmit);
    askStop.addEventListener('click', () => { askAbort(); toast('已停止'); });
    $('ask-chips').addEventListener('click', askChipClick);
    askInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); askSubmit(); }
    });
    $('ask-new-session').addEventListener('click', askNewSessionClick);
    askSessionList.addEventListener('click', (e) => {
      const inp = e.target.closest('.ask-session-edit');
      if (inp) return;
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const chip = btn.closest('.ask-session');
      if (chip) askSessionAction(btn.dataset.act, chip.dataset.id);
    });
    askSessionList.addEventListener('keydown', (e) => {
      const inp = e.target.closest('.ask-session-edit');
      if (!inp) return;
      if (e.key === 'Enter') { e.preventDefault(); askCommitRename(inp.dataset.id, inp.value); }
      else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        askRenameId = null;
        renderAskSessions();
      }
    });
    askSessionList.addEventListener('focusout', (e) => {
      const inp = e.target.closest('.ask-session-edit');
      if (inp && askRenameId === inp.dataset.id) askCommitRename(inp.dataset.id, inp.value);
    });
    askThread.addEventListener('click', askThreadClick);
    // 记住用户亲手展开/收起过思考块，流式结束时别强行折叠
    askThread.addEventListener('toggle', (e) => {
      const box = e.target;
      if (!box.classList || !box.classList.contains('ask-reason')) return;
      if (box.dataset.auto) { delete box.dataset.auto; return; }
      box.dataset.userOpen = box.open ? '1' : '';
    }, true);
    askRange.addEventListener('input', () => {
      const st = askState(true);
      if (!st) return;
      st.contextPct = clamp(askRange.value, 0, 100, 30);
      askPersist();
      renderAskContext();
    });
    askAllCheck.addEventListener('change', () => {
      const st = askState(true);
      if (!st) return;
      st.contextAll = askAllCheck.checked;
      askPersist();
      renderAskContext();
    });
    $('btn-continue').addEventListener('click', startContinue);
    $('btn-rewrite').addEventListener('click', startRewrite);
    floatStop.addEventListener('click', stopContinue);
    floatUndo.addEventListener('click', undoContinue);
    $('banner-retry').addEventListener('click', () => probe(false));
    $('banner-settings').addEventListener('click', openSettings);
    bannerClose.addEventListener('click', dismissBanner);
    // 卡片浮在编辑器上，键盘用户按 Esc 也当「忽略」
    banner.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); dismissBanner(); }
    });
    btnApply.addEventListener('click', applyRewrite);
    btnInsert.addEventListener('click', insertRewriteAtCursor);
    btnCopy.addEventListener('click', async () => {
      if (!rewriteData || !rewriteData.result) return;
      try {
        await navigator.clipboard.writeText(rewriteData.result);
        toast('已复制');
      } catch (_) { toast('复制失败，手动选中吧'); }
    });
    $('btn-discard').addEventListener('click', () => { closeResult(); setSuggestState('待命'); });

    // 方向条
    $('prompt-go').addEventListener('click', submitPrompt);
    promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submitPrompt(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePrompt(true); }
    });

    autoToggle.addEventListener('change', () => {
      S.autoSuggest = autoToggle.checked;
      store('settings', S);
      syncAutoTip();
      if (S.autoSuggest) scheduleSuggest(editorView, 500);
      else abortSuggest();
    });

    const chips = $('rewrite-chips');
    chips.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-instr]');
      if (!btn) return;
      rewriteInstr.value = btn.dataset.instr;
      [...chips.children].forEach((b) => b.classList.toggle('on', b === btn));
      rewriteInstr.focus();
    });
    rewriteInstr.addEventListener('input', () => {
      [...chips.children].forEach((b) => b.classList.toggle('on', b.dataset.instr === rewriteInstr.value));
    });

    // 设置
    $('dlg-close').addEventListener('click', () => dlg.close());
    $('s-cancel').addEventListener('click', () => dlg.close());
    $('s-save').addEventListener('click', commitSettings);
    $('s-discover').addEventListener('click', discover);
    $('s-models').addEventListener('click', onFetchModels);
    $('s-sync-test').addEventListener('click', syncTest);
    sSyncOn.addEventListener('change', () => {
      setSyncState('', sSyncOn.checked ? '点「测试」验一下地址和 Token' : '未开启 · 文档只存在本地');
    });
    sProvider.addEventListener('change', onProviderChange);
    sBase.addEventListener('change', () => checkConn(sBase.value, sKey.value));
    sModelList.addEventListener('change', () => {
      if (sModelList.value) sModel.value = sModelList.value;
    });
    keyList.addEventListener('click', (e) => {
      const btn = e.target.closest('.key-btn');
      if (btn) startRecord(btn.dataset.action, btn);
    });
    $('s-keys-reset').addEventListener('click', () => {
      draftKeys = Object.assign({}, DEFAULT_KEYS);
      cancelRecord();
    });
    $('s-reset').addEventListener('click', () => {
      sProvider.value = 'local';
      draftProvider = 'local';
      sBase.value = DEFAULTS.baseUrl;
      sKey.value = '';
      sModel.value = '';
      sModelList.textContent = '';
      sModelList.classList.add('hidden');
      sThinking.checked = DEFAULTS.thinking;
      sAuto.checked = DEFAULTS.autoSuggest;
      sDebounce.value = DEFAULTS.debounce;
      sContext.value = DEFAULTS.contextChars;
      sGhostTokens.value = DEFAULTS.ghostTokens;
      sTemp.value = DEFAULTS.ghostTemp;
      sLong.value = DEFAULTS.longTokens;
      draftKeys = Object.assign({}, DEFAULT_KEYS);
      cancelRecord();
      setConn('', '未测试');
      if (sSyncOn) sSyncOn.checked = DEFAULTS.syncEnabled;
      if (sSyncUrl) sSyncUrl.value = DEFAULTS.syncUrl;
      // Token 不跟着清：那是你辛苦粘进去的，误点一下不该重来
      renderSyncState();
    });

    // 键位录制：捕获阶段拦截，别让录到的组合键又触发编辑器动作
    window.addEventListener('keydown', (e) => {
      if (!recordingAction) return;
      e.preventDefault();
      e.stopPropagation();
      const action = recordingAction;
      if (e.key === 'Escape') { cancelRecord(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') draftKeys[action] = '';
      else {
        const combo = cmKeyFromEvent(e);
        if (!combo) return;
        draftKeys[action] = combo;
      }
      cancelRecord();
    }, true);

    // 全局快捷键（可录制）
    window.addEventListener('keydown', onGlobalKey);

    // 生命周期
    window.addEventListener('blur', () => {
      abortSuggest();
      if (prompting) closePrompt(false);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) abortSuggest(); });
    window.addEventListener('beforeunload', (e) => {
      saveActiveDoc(true);
      if (aiRun) { e.preventDefault(); e.returnValue = ''; }
    });

    // 云同步：顶栏按钮、文档库底部、切回页面时补一次
    if (btnSync) btnSync.addEventListener('click', () => syncNow(true));
    railStat.addEventListener('click', () => { if (syncOn()) syncNow(true); });
    window.addEventListener('focus', () => {
      if (syncOn() && Date.now() - SYNC.at > 60000) syncNow(false);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && syncOn() && Date.now() - SYNC.at > 60000) syncNow(false);
    });
    renderRailStat();
    renderSyncState();
    if (S.syncEnabled) setTimeout(() => syncNow(false), 900);

    probe(false);
    bindViewport();
    // 手机上别自动聚焦正文：一进页面就顶起软键盘，半个屏幕没了
    if (!coarse()) setTimeout(() => editorView.focus(), 60);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
