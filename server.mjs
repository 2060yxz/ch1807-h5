// 一条命令启动：node server.mjs
// 静态 H5 + 本地 mock 服务（0 依赖）。端口默认 8787。
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('.', import.meta.url).pathname;
const PORT = Number(process.env.PORT || 8787);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

// ---- 契约 v1 的三个 mock 服务（任务 1 / 3 / 5 的替身，应答结构按契约 v1）----
const stations = [
  { id: 'st-01', name: '望京站', city: '北京', distance_km: 1.2, slots: 6 },
  { id: 'st-02', name: '国贸站', city: '北京', distance_km: 3.4, slots: 2 },
  { id: 'st-03', name: '中关村站', city: '北京', distance_km: 5.1, slots: 0 },
];

const policy = [
  { q: '跑单需要什么证', a: '需要年满 18 周岁、持有效证件与健康证；车辆需符合当地电动车上路要求。', source: '《骑手准入规范 v3》第 2 条', source_at: '2026-11-20' },
  { q: '多久能开始跑单', a: '预约到站完成核验后，通常 1–2 个工作日内开通账号。', source: '《站点作业手册 v5》第 4.1 节', source_at: '2026-12-01' },
  { q: '会不会收押金', a: '不收取押金。装备按需租赁，费用在到站时书面确认。', source: '《骑手费用说明 v2》第 1 条', source_at: '2026-10-15' },
];
const POLICY_DISCLAIMER = '以上为政策原文摘录，最终以站点与合同为准；AI 仅代为转述，不做录用判断。';

const bookings = new Map();
let seq = 1000;

function json(res, code, body) {
  const buf = Buffer.from(JSON.stringify(body));
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': buf.length });
  res.end(buf);
}

async function body(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return {}; }
}

async function api(req, res, url) {
  const p = url.pathname;
  if (p === '/mock/v1/health') return json(res, 200, { ok: true, contract: 'v1', mock: ['task1', 'task3', 'task5'] });
  if (p === '/mock/v1/stations') return json(res, 200, { ok: true, items: stations });
  if (p === '/mock/v1/policy') {
    const q = (url.searchParams.get('q') || '').trim();
    const hit = q ? policy.filter((x) => x.q.includes(q) || x.a.includes(q)) : policy;
    return json(res, 200, { ok: true, disclaimer: POLICY_DISCLAIMER, items: hit.map((x) => ({ question: x.q, answer: x.a, source: x.source, source_at: x.source_at })) });
  }
  if (p === '/mock/v1/slots') {
    const st = stations.find((s) => s.id === url.searchParams.get('station'));
    if (!st) return json(res, 404, { ok: false, error: 'station_not_found' });
    const items = Array.from({ length: st.slots }, (_, i) => ({ id: `${st.id}-s${i + 1}`, label: `明日 ${9 + i}:00` }));
    return json(res, 200, { ok: true, station: st.id, items });
  }
  if (p === '/mock/v1/consent' && req.method === 'POST') {
    const b = await body(req);
    if (!b.version) return json(res, 422, { ok: false, error: 'version_required' });
    return json(res, 200, { ok: true, receipt: `consent-${Date.now()}`, version: b.version, at: b.at || null });
  }
  if (p === '/mock/v1/applications' && req.method === 'POST') {
    const b = await body(req);
    const need = ['name', 'phone', 'birth_ym', 'area_text', 'job_type', 'has_ebike', 'health_cert'];
    const missing = need.filter((k) => !b[k]);
    if (missing.length) return json(res, 422, { ok: false, error: 'missing_fields', missing });
    if (!/^1\d{10}$/.test(b.phone)) return json(res, 422, { ok: false, error: 'bad_phone' });
    return json(res, 201, { ok: true, application_id: `app-${++seq}` });
  }
  if (p === '/mock/v1/bookings' && req.method === 'POST') {
    const b = await body(req);
    if (!b.station || !b.slot) return json(res, 422, { ok: false, error: 'station_and_slot_required' });
    const id = `bk-${++seq}`;
    bookings.set(id, { id, station: b.station, slot: b.slot, at: new Date().toISOString() });
    return json(res, 201, { ok: true, ticket_id: id });
  }
  return json(res, 404, { ok: false, error: 'no_such_mock_route' });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (url.pathname.startsWith('/mock/')) return api(req, res, url);

  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = join(ROOT, normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  try {
    const st = await stat(file);
    if (!st.isFile()) throw new Error('not file');
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch {
    // 单页应用回退
    try {
      const html = await readFile(join(ROOT, 'index.html'));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch {
      res.writeHead(404); res.end('not found');
    }
  }
});

server.listen(PORT, () => {
  console.log(`H5 + mock 已启动: http://127.0.0.1:${PORT}  (契约 v1, 任务1/3/5 mock)`);
});
