# 求职者端报名 H5（骑手招募 · 任务 2/5）

本仓库是**可运行的最小骨架**，不是方案文档：克隆下来一条命令就能起 H5 和 mock 服务，走完
「渠道入口 → 同意 → 7 项报名 → 政策问答 → 选站点 → 预约 → 结果页」全程，并自带一套可复跑的验收脚本。

## 一条命令启动

```bash
node server.mjs           # 需要 Node 20+，零依赖，不需要 npm install
# 打开 http://127.0.0.1:8787
```

端口可用 `PORT=9000 node server.mjs` 改。

需要容器形态时：

```bash
docker compose up      # 官方 node:20-alpine，只挂载源码、无构建步骤
# 打开 http://127.0.0.1:8787
```

> 诚实声明：作者本机没有 Docker，`docker-compose.yml` 未在 Docker 环境实测；已实测的是上面的 `node server.mjs` 路径。

## 一条命令验收

```bash
node e2e/flow.mjs
# 本机实测：28 passed, 0 failed（2026-12-16 23:54 重跑，Node v20.19.2）
# 原始输出：docs/evidence/e2e-output-2026-12-16.txt
```

覆盖 mock 契约 v1（任务 1/3/5 的替身）、同意闸门、7 项校验、预约前置、断网恢复的序列化/反序列化、
隐私四项（查看/更正/导出/撤回）。

## 走查证据（375 / 390 / 414 与系统字体 150%）

三档宽度、7 个步骤逐屏截整页，并量 `scrollWidth` / `clientWidth`：**21 组 + 字体 150% 的 9 组，全部 0 横向溢出**。
明细与原值见 [`docs/evidence/widths-and-font-2026-12-16.md`](docs/evidence/widths-and-font-2026-12-16.md)，截图在 `docs/evidence/shots/`，
生成脚本 `docs/evidence/shots1807.py`。

同时逐屏核过 AI 身份标识：入口、同意、报名、政策、选站、预约、结果七屏都能看到「AI 助手」标识。

## 目录

```
server.mjs          静态服务 + mock 服务（/mock/v1/*，契约 v1，零依赖）
index.html          页面外壳（AI 身份标识固定在 header，每屏可见）
app.js              交互与渲染
app/state.mjs       状态机（浏览器与 node 共用，e2e 直接 import）
styles.css          375 / 390 / 414 三档布局
docker-compose.yml  容器形态启动（未在本机 Docker 实测）
e2e/flow.mjs        验收脚本（node 直接跑）
e2e/flow.spec.ts    Playwright 用例（交付阶段在 CI 里跑，本快照未执行）
docs/               证据目录（截图、录屏落这里）
```

## 已完成 / 明确不含

已完成：七步流程、AI 身份标识每屏可见、同意闸门与拒绝出口（拒绝即清空并退出）、
7 项报名校验（姓名、手机号、出生年月、区域到街道、全职/兼职、有无电动车、健康证状态；**不采集身份证号**）、
政策问答（每条回答带出处与出处日期，页面底部有免责声明）、站点余位拦截、预约与预约号、
断网后会话与进度不丢（版本化 localStorage）、个人信息四项自助。

不含（后续任务或发单方负责）：真实岗位与政策数据、真实短信/风控、微信/支付宝小程序认证与上架、
支付与结算、站长运营后台、生产级鉴权。三个下游 mock 按契约 v1 应答，接入真实服务时只替换 `/mock/v1/*`。

## 演示

GitHub Pages 实时演示：`https://2060yxz.github.io/ch1807-h5/`
（`?demo=1&s=apply` 预置一份会话，`?demo=1&autoplay=1` 走全流程）
