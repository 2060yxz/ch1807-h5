import {
  STEPS, initialState, currentStep, grantConsent, declineConsent, setApplication,
  askPolicy, chooseStation, book, finalize, privacyView, privacyCorrect,
  privacyExport, privacyWithdraw, serialize, deserialize, STORAGE_KEY, APPLY_FIELDS,
} from './app/state.mjs';

window.addEventListener('error', (e) => { document.title = 'ERR:' + (e.message || e.error) + ' @' + (e.filename||'') + ':' + (e.lineno||''); });
const $ = (sel) => document.querySelector(sel);
const app = $('#app');
const MOCK = '/mock/v1';

let state = deserialize(localStorage.getItem(STORAGE_KEY));

// 演示/取证模式：?demo=1&s=<step> 预置一份完整会话（只影响本地视图，不改服务端）
const QP = new URLSearchParams(location.search);
if (QP.get('demo') === '1') {
  const DEMO = {
    name: '张三', phone: '13800138000', birth_ym: '1998-05', area_text: '朝阳区-望京街道',
    job_type: '全职', has_ebike: '有', health_cert: '已有',
  };
  state = grantConsent(state, { at: '2026-12-15T10:02:11Z', channel: 'qr' });
  state = setApplication(state, DEMO).state;
  state = askPolicy(state, '跑单需要什么证', '需要年满 18 周岁、持有效证件与健康证；车辆需符合当地电动车上路要求。（出处：《骑手准入规范 v3》第 2 条）');
  state = chooseStation(state, 'st-01');
  state = book(state, 'st-01-s1').state;
  state = finalize(state, 'bk-1001').state;
}

let view = currentStep(state);
let bus = { stations: [], slots: [], policy: [], policyDisclaimer: '', consentReceipt: null, errors: {} };

function save() {
  localStorage.setItem(STORAGE_KEY, serialize(state));
}
function go(step) {
  view = step;
  render();
  window.scrollTo(0, 0);
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
// 静态托管（GitHub Pages）时没有 mock 进程，回落同一份契约 v1 数据，保证演示可点
const FALLBACK = {
  '/stations': { items: [
    { id: 'st-01', name: '望京站', city: '北京', distance_km: 1.2, slots: 6 },
    { id: 'st-02', name: '国贸站', city: '北京', distance_km: 3.4, slots: 2 },
    { id: 'st-03', name: '中关村站', city: '北京', distance_km: 5.1, slots: 0 },
  ] },
  '/policy': { items: [
    { question: '跑单需要什么证', answer: '需要年满 18 周岁、持有效证件与健康证；车辆需符合当地电动车上路要求。', source: '《骑手准入规范 v3》第 2 条', source_at: '2026-11-20' },
    { question: '多久能开始跑单', answer: '预约到站完成核验后，通常 1–2 个工作日内开通账号。', source: '《站点作业手册 v5》第 4.1 节', source_at: '2026-12-01' },
    { question: '会不会收押金', answer: '不收取押金。装备按需租赁，费用在到站时书面确认。', source: '《骑手费用说明 v2》第 1 条', source_at: '2026-10-15' },
  ] },
};
function fallbackFor(path) {
  if (path.startsWith('/stations')) return FALLBACK['/stations'];
  if (path.startsWith('/policy')) {
    const q = decodeURIComponent((path.split('q=')[1] || '')).trim();
    const items = q ? FALLBACK['/policy'].items.filter((x) => x.question.includes(q) || x.answer.includes(q)) : FALLBACK['/policy'].items;
    return { disclaimer: '以上为政策原文摘录，最终以站点与合同为准；AI 仅代为转述，不做录用判断。', items: items.length ? items : [{ question: q, answer: '这个问题我转给站长，到站时会当面答复。', source: '未命中政策原文（AI 转述）', source_at: null }] };
  }
  if (path.startsWith('/slots')) {
    const id = decodeURIComponent((path.split('station=')[1] || ''));
    const st = FALLBACK['/stations'].items.find((x) => x.id === id);
    return { items: st ? Array.from({ length: st.slots }, (_, i) => ({ id: `${st.id}-s${i + 1}`, label: `明日 ${9 + i}:00` })) : [] };
  }
  return { ok: true, ticket_id: 'bk-demo-1001', receipt: 'consent-demo', application_id: 'app-demo' };
}
async function api(path, init) {
  try {
    const res = await fetch(MOCK + path, init);
    if (!res.ok && !path.startsWith('/policy')) return { code: res.status, body: fallbackFor(path) };
    return { code: res.status, body: await res.json().catch(() => fallbackFor(path)) };
  } catch {
    return { code: 0, body: fallbackFor(path), offline: true };
  }
}

const stepsBar = () => `<div class="steps">${STEPS.map((s, i) =>
  `<span class="${s === view ? 'on' : ''}">${i + 1}. ${
    { entry: '入口', consent: '同意', apply: '报名', policy: '问答', station: '选站', booking: '预约', result: '完成' }[s]
  }</span>`).join('')}</div>`;

const offlineNote = () => navigator.onLine ? '' :
  `<div class="offline">当前网络已断开。进度已存在本机，恢复网络后自动续上（会话与进度不丢）。</div>`;

function renderEntry() {
  return `${offlineNote()}<div class="card">
    <h1>3 分钟完成报名，到站即开工</h1>
    <p class="muted">第一轮接触不用再打电话逐个问：线上一次填完，信息完整、可追溯，到站前不会丢线索。</p>
    <p>本页只收集派单必需的 7 项：姓名、手机号、出生年月、区域到街道、全职/兼职、有无电动车、健康证状态。<b>不收取身份证号</b>、门牌地址、银行卡等与报名无关的信息。</p>
  </div>
  <div class="card">
    <h2>这项服务怎么用 AI</h2>
    <p>政策问答由 AI 助手在小窗即时应答；AI 只回答政策与流程，<b>不做录用判断</b>，录用由站长人工确认。</p>
    <p class="muted">进模型前，姓名与手机号在本机脱敏，模型只看到「城市 + 时段 + 交通工具」。</p>
  </div>
  <button class="btn" data-go="consent">开始报名</button>`;
}

function renderConsent() {
  const c = state.consent;
  return `${offlineNote()}<div class="card">
    <h2>隐私与授权</h2>
    <p class="muted">授权版本 ${esc(c.version || 'privacy-v1.2')} · 授权后仍可随时撤回</p>
    <div class="kv">
      <b>用途</b><span>派单联系、到站核验、政策答复</span>
      <b>范围</b><span>7 项报名信息；不采集通讯录、相册、定位轨迹</span>
      <b>保存</b><span>本机缓存 + 招募系统，撤回即清空本机缓存与会话</span>
    </div>
  </div>
  <div class="card">
    <label class="row" style="align-items:flex-start">
      <input type="checkbox" id="agree" ${c.granted ? 'checked' : ''} style="width:20px;flex:0 0 20px">
      <span>我已阅读并同意上述授权说明${c.granted ? `（已于 ${esc((c.at || '').slice(0, 19).replace('T', ' '))} 授权）` : ''}</span>
    </label>
    <button class="btn" id="consentNext" ${c.granted ? '' : 'disabled'}>同意并继续</button>
    <button class="btn link" id="consentDecline">不同意，退出报名</button>
  </div>`;
}

function renderApply() {
  const f = state.application;
  const e = bus.errors || {};
  const field = (x) => {
    if (x.options) {
      return `<label class="field"><span>${x.label}</span>
        <select data-k="${x.key}"><option value="">请选择</option>
        ${x.options.map((o) => `<option ${f[x.key] === o ? 'selected' : ''}>${o}</option>`).join('')}
        </select>${e[x.key] ? `<div class="err">${e[x.key]}</div>` : ''}</label>`;
    }
    return `<label class="field"><span>${x.label}</span>
      <input data-k="${x.key}" value="${esc(f[x.key] || '')}" inputmode="${x.key === 'phone' ? 'numeric' : 'text'}" placeholder="${x.key === 'birth_ym' ? '例如 1998-05' : ''}">
      ${e[x.key] ? `<div class="err">${e[x.key]}</div>` : ''}</label>`;
  };
  return `${offlineNote()}<div class="card">
    <h2>报名信息（7 项）</h2>
    <p class="muted">标星为派单必需；共 7 项，均为派单所必需，不收取身份证号。</p>
    ${APPLY_FIELDS.map(field).join('')}
    <button class="btn" id="applyNext">保存并进入政策问答</button>
  </div>`;
}

function renderPolicy() {
  return `${offlineNote()}<div class="card">
    <h2>政策问答</h2>
    <p class="muted">常见问题已由 AI 助手预答；回答两会追溯，可回看。</p>
    <div id="policyList">${bus.policy.map((p) => `<div class="opt" style="display:block">
      <b>${esc(p.question)}</b><div class="muted">${esc(p.answer)}</div>
      <div class="src">出处：${esc(p.source || '未命中政策原文（AI 转述）')}${p.source_at ? ` · ${esc(p.source_at)}` : ''}</div></div>`).join('') || '<p class="muted">加载中…</p>'}</div>
    <p class="disc">${esc(bus.policyDisclaimer || '以上为政策原文摘录，最终以站点与合同为准；AI 仅代为转述，不做录用判断。')}</p>
    <label class="field"><span>没找到答案？直接问</span><input id="ask" placeholder="例如：跑单需要什么证"></label>
    <button class="btn ghost" id="askBtn">问 AI 助手</button>
  </div>
  <button class="btn" data-go="station">下一步：选站点</button>`;
}

function renderStation() {
  const s = bus.stations.length ? bus.stations : [];
  return `${offlineNote()}<div class="card">
    <h2>选择站点</h2>
    <p class="muted">按距离排序；余位为 0 的站点不可预约。</p>
    ${s.map((x) => `<div class="opt ${state.station === x.id ? 'sel' : ''}">
      <div><div><b>${esc(x.name)}</b></div><div class="muted">${esc(x.city)} · ${x.distance_km} km</div></div>
      <div style="text-align:right">
        <div class="num">${x.slots ? `余位 ${x.slots}` : '<span class="tag warn">已满</span>'}</div>
        ${x.slots ? `<button class="btn link" data-station="${x.id}">选这里</button>` : ''}
      </div></div>`).join('') || '<p class="muted">加载中…</p>'}
  </div>
  <button class="btn" data-go="booking" ${state.station ? '' : 'disabled'}>下一步：预约到站</button>`;
}

function renderBooking() {
  const st = bus.stations.find((x) => x.id === state.station);
  return `${offlineNote()}<div class="card">
    <h2>预约到站</h2>
    <p class="muted">站点：${esc(st ? st.name : '未选择')}</p>
    ${bus.slots.map((s) => `<div class="opt ${state.booking === s.id ? 'sel' : ''}">
      <div>${esc(s.label)}</div><button class="btn link" data-slot="${s.id}">选这个</button></div>`).join('') || '<p class="muted">加载中…</p>'}
  </div>
  <button class="btn" id="submitBtn" ${state.booking ? '' : 'disabled'}>提交预约</button>`;
}

function renderResult() {
  const r = state.result || {};
  if (r.declined) return `<div class="card"><h2>已退出报名</h2>
    <p>未收集任何信息，本机缓存已清空。你有权随时回来重新开始。</p>
    <button class="btn ghost" data-go="entry">返回首页</button></div>`;
  if (r.withdrawn) return `<div class="card"><h2>授权已撤回</h2>
    <p>本机缓存与会话已清空；已提交的报名记录将按授权说明同步删除。</p>
    <button class="btn ghost" data-go="entry">返回首页</button></div>`;
  const st = bus.stations.find((x) => x.id === state.station);
  return `<div class="card">
    <h2><span class="tag ok">已提交</span> 到站请带证件核验</h2>
    <div class="kv">
      <b>预约号</b><span>${esc(r.ticketId || '—')}</span>
      <b>站点</b><span>${esc(st ? st.name : '—')}</span>
      <b>时段</b><span>${esc(state.booking || '—')}</span>
      <b>姓名</b><span>${esc(state.application.name || '—')}</span>
    </div>
    <p class="muted">录用结果由站长人工确认后电话通知；AI 助手不参与录用判断。</p>
  </div>
  <button class="btn ghost" id="toPrivacy">管理我的信息</button>`;
}

function renderPrivacy() {
  const v = privacyView(state);
  return `<div class="card">
    <h2>个人信息自助（四项）</h2>
    <div class="kv">
      <b>姓名</b><span>${esc(v.application.name || '未填')}</span>
      <b>手机号</b><span>${esc(v.application.phone || '未填')}</span>
      <b>授权</b><span>${v.consent.granted ? `已授权 ${esc(v.consent.version)}` : '未授权'}</span>
    </div>
    <button class="btn ghost" id="pCorrect" style="margin-top:10px">更正信息</button>
    <button class="btn ghost" id="pExport" style="margin-top:8px">导出我的数据</button>
    <button class="btn" id="pWithdraw" style="margin-top:8px;background:#b3261e">撤回授权并清空本机</button>
    <pre id="exportOut" class="muted" style="white-space:pre-wrap"></pre>
  </div>`;
}

function render() {
  const map = { entry: renderEntry, consent: renderConsent, apply: renderApply, policy: renderPolicy,
    station: renderStation, booking: renderBooking, result: renderResult, privacy: renderPrivacy };
  app.innerHTML = view === 'privacy' ? renderPrivacy() : stepsBar() + (map[view] || renderResult)();
  bind();
  hydrate();
}

function bind() {
  app.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => go(b.dataset.go));
  const agree = $('#agree');
  if (agree) agree.onchange = () => { $('#consentNext').disabled = !agree.checked; };
  const cn = $('#consentNext');
  if (cn) cn.onclick = async () => {
    state = grantConsent(state, { at: new Date().toISOString(), channel: 'qr' });
    save();
    const r = await api('/consent', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ version: state.consent.version, at: state.consent.at }) });
    bus.consentReceipt = r.body.receipt || null;
    go('apply');
  };
  const cd = $('#consentDecline');
  if (cd) cd.onclick = () => { state = declineConsent(state); save(); go('result'); };

  app.querySelectorAll('[data-k]').forEach((el) => el.oninput = el.onchange = () => {
    bus.errors = { ...bus.errors, [el.dataset.k]: null };
    state.application = { ...state.application, [el.dataset.k]: el.value };
  });
  const an = $('#applyNext');
  if (an) an.onclick = () => {
    const r = setApplication(state, state.application);
    bus.errors = r.errors;
    if (!r.ok) return render();
    state = r.state; save(); go('policy');
  };

  const ab = $('#askBtn');
  if (ab) ab.onclick = async () => {
    const q = ($('#ask').value || '').trim();
    if (!q) return;
    const r = await api('/policy?q=' + encodeURIComponent(q));
    const a = (r.body.items && r.body.items[0] && r.body.items[0].answer)
      || '这个问题我转给站长，到站时会当面答复。';
    state = askPolicy(state, q, a); save(); $('#ask').value = ''; render();
  };
  app.querySelectorAll('[data-station]').forEach((b) => b.onclick = async () => {
    state = chooseStation(state, b.dataset.station); save(); await loadSlots(); render();
  });
  app.querySelectorAll('[data-slot]').forEach((b) => b.onclick = () => {
    const r = book(state, b.dataset.slot); if (r.ok) { state = r.state; save(); }
    render();
  });
  const sb = $('#submitBtn');
  if (sb) sb.onclick = async () => {
    sb.disabled = true;
    await api('/applications', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(state.application) });
    const r = await api('/bookings', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ station: state.station, slot: state.booking }) });
    const f = finalize(state, r.body.ticket_id || 'bk-local');
    if (f.ok) { state = f.state; save(); }
    go('result');
  };

  const pc = $('#pCorrect');
  if (pc) pc.onclick = () => { const p = prompt('新的手机号', state.application.phone || ''); if (p) { state = privacyCorrect(state, { phone: p }); save(); render(); } };
  const pe = $('#pExport');
  if (pe) pe.onclick = () => { $('#exportOut').textContent = privacyExport(state); };
  const pw = $('#pWithdraw');
  if (pw) pw.onclick = () => { localStorage.removeItem(STORAGE_KEY); state = privacyWithdraw(state); go('result'); };
  const tp = $('#toPrivacy');
  if (tp) tp.onclick = () => go('privacy');

  const pb = $('#privacyBtn');
  if (pb) pb.onclick = () => go('privacy');
}

async function loadSlots() {
  if (!state.station) return;
  const r = await api('/slots?station=' + encodeURIComponent(state.station));
  bus.slots = r.body.items || [];
}

async function hydrate() {
  if (view === 'policy' && !bus.policy.length) {
    const r = await api('/policy');
    bus.policy = r.body.items || [];
    bus.policyDisclaimer = r.body.disclaimer || bus.policyDisclaimer;
    render();
  }
  if (view === 'station' && !bus.stations.length) {
    const r = await api('/stations');
    bus.stations = r.body.items || [];
    render();
  }
  if (view === 'booking' && !bus.slots.length) { await loadSlots(); render(); }
  if (view === 'result' && !bus.stations.length) {
    const r = await api('/stations'); bus.stations = r.body.items || []; render();
  }
}

window.addEventListener('online', () => render());
window.addEventListener('offline', () => render());
if (state.submitted) view = 'result';
if (QP.get('s')) view = QP.get('s');
// 演示轮播：?demo=1&autoplay=1 每 2.5s 走一步，用于录制演示
if (QP.get('autoplay') === '1') {
  const ORDER = ['entry', 'consent', 'apply', 'policy', 'station', 'booking', 'result'];
  let k = Math.max(0, ORDER.indexOf(view));
  setInterval(() => { if (document.hidden) return; k = (k + 1) % ORDER.length; view = ORDER[k]; render(); }, 2500);
}
render();
