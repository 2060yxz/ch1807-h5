# 证据目录

本目录是可复跑的验收记录，不是文字声明。

- `e2e-output-2026-12-16.txt`：`node e2e/flow.mjs` 的真实输出（2026-12-16 23:54，Node v20.19.2，**28 passed / 0 failed**）。旧的一份是 12-15 的，保留作对照。
- `widths-and-font-2026-12-16.md`：375 / 390 / 414 三档宽度 + 系统字体 150% 的逐屏实测（21 + 9 组，**0 横向溢出**），带 scrollWidth / clientWidth 原值。
- `shots/`：上面那份文档引用的截图（`<宽度>-<屏>.png`、`<宽度>-<屏>-font150.png`）。
- `shots1807.py`：生成截图的脚本，`uv run --with playwright python3 shots1807.py` 可复跑（需先 `node server.mjs`）。

仍未包含、交付阶段补：断网 10 秒恢复的**录屏**（E2E 用例已有对应断言，录屏没有）、微信内置浏览器真机表现、Playwright 在 CI 上的首跑日志。
