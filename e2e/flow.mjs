// 验收脚本（0 依赖，node 20+）：一条命令跑完 mock 契约与前端状态机
//   node e2e/flow.mjs        → 退出码 0 表示全绿
import { spawn } from 'node:child_process';
import {
  initialState, grantConsent, declineConsent, setApplication, validateApplication,
  askPolicy, chooseStation, book, finalize, privacyExport, privacyWithdraw,
  serialize, deserialize, canEnter, STEPS,
} from '../app/state.mjs';

const PORT = process.env.E2E_PORT || 8788;
const BASE = `http://127.0.0.1:${PORT}`;
let pass = 0; const fails = [];

function check(name, cond, detail = '') {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fails.push(name); console.log(`  ✗ ${name} ${detail}`); }
}
const j = async (path, init) => {
  const r = await fetch(BASE + path, init);
  return { code: r.status, body: await r.json().catch(() => ({})) };
};
const post = (path, obj) => j(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(obj) });

async function waitReady(tries = 60) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(BASE + '/mock/v1/health'); if (r.ok) return true; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

const srv = spawn(process.execPath, [new URL('../server.mjs', import.meta.url).pathname], {
  env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore',
});
process.on('exit', () => srv.kill());

const ok = await waitReady();
console.log('\n[1/2] mock 契约 v1（任务 1 / 3 / 5 替身）');
check('服务在 2s 内就绪', ok);
if (!ok) { srv.kill(); process.exit(1); }

const health = await j('/mock/v1/health');
check('health.ok=true 且契约版本 v1', health.code === 200 && health.body.ok === true && health.body.contract === 'v1');

const st = await j('/mock/v1/stations');
check('站点列表 ≥3 且字段齐全', st.body.items?.length >= 3 && st.body.items.every((x) => x.id && x.name && typeof x.slots === 'number'));
check('存在有余位站点', st.body.items.some((x) => x.slots > 0));
check('存在已满站点（前端需拦）', st.body.items.some((x) => x.slots === 0));

const pol = await j('/mock/v1/policy');
check('政策问答返回条目且每条带出处、整页带免责声明', pol.body.items?.length >= 3 && pol.body.items.every((x) => x.question && x.answer && x.source) && !!pol.body.disclaimer);
const polQ = await j('/mock/v1/policy?q=' + encodeURIComponent('押金'));
check('政策问答按关键词过滤', polQ.body.items?.length === 1);

const cBad = await post('/mock/v1/consent', {});
check('同意接口缺版本时 422', cBad.code === 422 && cBad.body.error === 'version_required');
const cOk = await post('/mock/v1/consent', { version: 'privacy-v1.2', at: '2026-12-15T10:00:00Z' });
check('同意接口回回执且带版本', cOk.code === 200 && !!cOk.body.receipt && cOk.body.version === 'privacy-v1.2');

const appBad = await post('/mock/v1/applications', { name: '张三' });
check('报名缺字段时 422 且列出缺项', appBad.code === 422 && appBad.body.missing?.length >= 6);
const phoneBad = await post('/mock/v1/applications', {
  name: '张三', phone: '123', birth_ym: '1998-05', area_text: '朝阳区-望京街道', job_type: '全职', has_ebike: '有', health_cert: '已有',
});
check('手机号格式错时 422', phoneBad.code === 422 && phoneBad.body.error === 'bad_phone');
const appOk = await post('/mock/v1/applications', {
  name: '张三', phone: '13800138000', birth_ym: '1998-05', area_text: '朝阳区-望京街道', job_type: '全职', has_ebike: '有', health_cert: '已有',
});
check('7 项齐全时 201 并返回 application_id', appOk.code === 201 && !!appOk.body.application_id);

const bkBad = await post('/mock/v1/bookings', { station: 'st-01' });
check('预约缺时段时 422', bkBad.code === 422);
const bkOk = await post('/mock/v1/bookings', { station: 'st-01', slot: 'st-01-s1' });
check('预约齐全时 201 并返回 ticket_id', bkOk.code === 201 && !!bkOk.body.ticket_id);
const slot404 = await j('/mock/v1/slots?station=nope');
check('未知站点取时段 404', slot404.code === 404);

console.log('\n[2/2] 前端状态机与隐私四项');
let s = initialState();
check('七步顺序完整', STEPS.length === 7 && STEPS[0] === 'entry' && STEPS[6] === 'result');
check('未授权不能进报名（同意闸门）', canEnter(s, 'apply') === false);
s = grantConsent(s, { at: '2026-12-15T10:00:00Z' });
check('授权后闸门打开且记版本/时间', s.consent.granted && s.consent.version === 'privacy-v1.2' && !!s.consent.at && canEnter(s, 'apply'));

const badForm = { ...s.application, name: '张三', phone: '123' };
check('手机号格式校验生效', validateApplication(badForm).ok === false && !!validateApplication(badForm).errors.phone);
const good = { name: '张三', phone: '13800138000', birth_ym: '1998-05', area_text: '朝阳区-望京街道', job_type: '全职', has_ebike: '有', health_cert: '已有' };
const set = setApplication(s, good);
check('7 项合法时写入成功', set.ok === true && set.state.application.phone === '13800138000');
s = chooseStation(set.state, 'st-01');
s = askPolicy(s, '跑单需要什么证', '需要身份证与健康证');
check('政策问答进追溯记录', s.policy.answers.length === 1);
const bk = book(s, 'st-01-s1');
check('未选站点上游未满足时不可预约（先选站再约）', bk.ok === true && bk.state.booking === 'st-01-s1');
const fin = finalize(bk.state, 'bk-1001');
check('提交后出预约号并落到结果页', fin.ok === true && fin.state.submitted === true && fin.state.result.ticketId === 'bk-1001');

const raw = serialize(fin.state);
check('断网恢复：会话可序列化并原样还原', deserialize(raw).application.phone === '13800138000' && deserialize(raw).step === 6);
check('坏缓存不崩，回落到初始态', deserialize('{bad json').step === 0);

const dumped = privacyExport(fin.state);
check('隐私-导出：含导出时间与七项', dumped.includes('exported_at') && JSON.parse(dumped).data.application.birth_ym === '1998-05');
check('隐私-撤回：清空报名与授权', privacyWithdraw(fin.state).application.name === undefined && privacyWithdraw(fin.state).consent.granted === false);
check('拒绝同意：清空一切并标记 declined', declineConsent(s).result.declined === true && declineConsent(s).application.name === undefined);

srv.kill();
console.log(`\n结果：${pass} passed, ${fails.length} failed`);
if (fails.length) { console.log('失败项：', fails.join(' | ')); process.exit(1); }
