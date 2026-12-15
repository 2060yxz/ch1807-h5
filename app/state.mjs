// 求职者端 H5 · 状态机（浏览器与 node 共用，无依赖）
// 七个步骤：渠道入口 → 同意 → 7 项报名 → 政策问答 → 选站点 → 预约 → 结果页

export const STEPS = ['entry', 'consent', 'apply', 'policy', 'station', 'booking', 'result'];

export const CONSENT_VERSION = 'privacy-v1.2';

export const APPLY_FIELDS = [
  { key: 'name', label: '姓名', required: true },
  { key: 'phone', label: '手机号', required: true, pattern: /^1\d{10}$/ },
  { key: 'birth_ym', label: '出生年月（YYYY-MM）', required: true, pattern: /^\d{4}-(0[1-9]|1[0-2])$/ },
  { key: 'area_text', label: '区域到街道', required: true },
  { key: 'job_type', label: '全职 / 兼职', required: true, options: ['全职', '兼职'] },
  { key: 'has_ebike', label: '有无电动车', required: true, options: ['有', '无'] },
  { key: 'health_cert', label: '健康证状态', required: true, options: ['已有', '办理中', '没有'] },
];

export function initialState() {
  return {
    step: 0,
    consent: { granted: false, version: null, at: null, channel: null },
    application: {},
    policy: { asked: [], answers: [] },
    station: null,
    booking: null,
    result: null,
    submitted: false,
  };
}

export function currentStep(state) {
  return STEPS[state.step] || 'result';
}

export function canEnter(state, stepName) {
  const idx = STEPS.indexOf(stepName);
  if (idx <= 0) return true;
  if (idx >= 1 && !state.consent.granted) return false; // 不勾同意不能往下走
  if (idx >= 2 && !state.consent.granted) return false;
  return true;
}

export function grantConsent(state, { version = CONSENT_VERSION, at = new Date().toISOString(), channel = 'qr' } = {}) {
  return { ...state, consent: { granted: true, version, at, channel } };
}

export function declineConsent(state) {
  // 拒绝同意的出口：清空本地数据并回到入口，不进入报名
  return { ...initialState(), step: 0, result: { declined: true } };
}

export function validateApplication(form) {
  const errors = {};
  for (const f of APPLY_FIELDS) {
    const v = (form[f.key] ?? '').toString().trim();
    if (f.required && !v) { errors[f.key] = '必填'; continue; }
    if (f.pattern && v && !f.pattern.test(v)) errors[f.key] = '格式不符';
    if (f.options && v && !f.options.includes(v)) errors[f.key] = '取值不在选项内';
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

export function setApplication(state, form) {
  const { ok, errors } = validateApplication(form);
  if (!ok) return { state, ok, errors };
  return { state: { ...state, application: { ...form } }, ok, errors };
}

export function askPolicy(state, question, answer) {
  return {
    ...state,
    policy: { asked: [...state.policy.asked, question], answers: [...state.policy.answers, answer] },
  };
}

export function chooseStation(state, station) {
  if (!state.consent.granted) return state;
  return { ...state, station };
}

export function book(state, slot) {
  if (!state.station || !state.consent.granted) return { ok: false, state };
  return { ok: true, state: { ...state, booking: slot } };
}

export function finalize(state, ticketId) {
  if (!state.booking || !state.station) return { ok: false, state };
  return {
    ok: true,
    state: { ...state, submitted: true, step: 6, result: { ticketId, at: new Date().toISOString() } },
  };
}

// 个人信息自助四项：查看 / 更正 / 导出 / 撤回
export function privacyView(state) {
  return { application: state.application, consent: state.consent, station: state.station, booking: state.booking };
}

export function privacyCorrect(state, patch) {
  return { ...state, application: { ...state.application, ...patch } };
}

export function privacyExport(state) {
  return JSON.stringify({ exported_at: new Date().toISOString(), data: privacyView(state) }, null, 2);
}

export function privacyWithdraw(state) {
  // 撤回授权：前端清空本地缓存与会话
  return { ...initialState(), result: { withdrawn: true } };
}

// 持久化：断网恢复后会话与进度不丢（版本化，避免读旧结构报错）
export const STORAGE_KEY = 'ch1807.h5.session.v1';

export function serialize(state) {
  return JSON.stringify({ v: 1, saved_at: new Date().toISOString(), state });
}

export function deserialize(raw) {
  if (!raw) return initialState();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== 1 || !parsed.state) return initialState();
    return { ...initialState(), ...parsed.state };
  } catch {
    return initialState();
  }
}
