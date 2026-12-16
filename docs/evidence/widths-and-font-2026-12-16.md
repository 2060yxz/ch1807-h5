# 三档宽度与系统字体 150% 走查截图（2026-12-16 23:54 实跑）

对应验收标准 AC5：「375 / 390 / 414 三种宽度下无错位；系统字体 150% 时不溢出（附截图）」。

## 怎么跑出来的（可复跑）

```bash
node server.mjs                      # 起 H5 + mock，127.0.0.1:8787
# Chromium 156 通过 CDP 逐个视口截整页，量 scrollWidth / clientWidth
uv run --with playwright python3 shots1807.py   # 脚本随仓库交付
```

页面用 `?demo=1&s=<step>` 预置一份完整会话（只影响本地视图），所以每一屏都能直接截到有数据的形态。

## 结果：三档宽度无横向溢出

| 宽度 | 屏 | scrollWidth | clientWidth | 溢出元素 | 截图 |
|---|---|---|---|---|---|
| 375 | entry | 375 | 375 | 无 | `shots/375-entry.png` |
| 375 | consent | 375 | 375 | 无 | `shots/375-consent.png` |
| 375 | apply | 360 | 360 | 无 | `shots/375-apply.png` |
| 375 | policy | 360 | 360 | 无 | `shots/375-policy.png` |
| 375 | station | 375 | 375 | 无 | `shots/375-station.png` |
| 375 | booking | 375 | 375 | 无 | `shots/375-booking.png` |
| 375 | result | 375 | 375 | 无 | `shots/375-result.png` |
| 390 | entry | 390 | 390 | 无 | `shots/390-entry.png` |
| 390 | consent | 390 | 390 | 无 | `shots/390-consent.png` |
| 390 | apply | 375 | 375 | 无 | `shots/390-apply.png` |
| 390 | policy | 375 | 375 | 无 | `shots/390-policy.png` |
| 390 | station | 390 | 390 | 无 | `shots/390-station.png` |
| 390 | booking | 390 | 390 | 无 | `shots/390-booking.png` |
| 390 | result | 390 | 390 | 无 | `shots/390-result.png` |
| 414 | entry | 414 | 414 | 无 | `shots/414-entry.png` |
| 414 | consent | 414 | 414 | 无 | `shots/414-consent.png` |
| 414 | apply | 399 | 399 | 无 | `shots/414-apply.png` |
| 414 | policy | 399 | 399 | 无 | `shots/414-policy.png` |
| 414 | station | 414 | 414 | 无 | `shots/414-station.png` |
| 414 | booking | 414 | 414 | 无 | `shots/414-booking.png` |
| 414 | result | 414 | 414 | 无 | `shots/414-result.png` |

## 系统字体 150%（根字号 16px → 24px）

| 宽度 | 屏 | 计算后根字号 | scrollWidth | clientWidth | 溢出元素 | 截图 |
|---|---|---|---|---|---|---|
| 375 | entry | 24px | 375 | 375 | 无 | `shots/375-entry-font150.png` |
| 375 | apply | 24px | 360 | 360 | 无 | `shots/375-apply-font150.png` |
| 375 | result | 24px | 375 | 375 | 无 | `shots/375-result-font150.png` |
| 390 | entry | 24px | 390 | 390 | 无 | `shots/390-entry-font150.png` |
| 390 | apply | 24px | 375 | 375 | 无 | `shots/390-apply-font150.png` |
| 390 | result | 24px | 390 | 390 | 无 | `shots/390-result-font150.png` |
| 414 | entry | 24px | 414 | 414 | 无 | `shots/414-entry-font150.png` |
| 414 | apply | 24px | 399 | 399 | 无 | `shots/414-apply-font150.png` |
| 414 | result | 24px | 414 | 414 | 无 | `shots/414-result-font150.png` |

## 说明与边界（不夸大）

- 判定口径：`documentElement.scrollWidth > clientWidth + 1` 记为横向溢出；21 组三档 + 9 组字体 150% 全部为 **0 溢出**。
- 同时逐屏核对了 AI 身份标识：7 个步骤每屏都能匹配到「AI」字样（入口 4 处、政策 4 处、结果 2 处）。
- 150% 用的是**根字号放大到 24px**，等价于浏览器设「字号：大」，不是 200% 缩放；缩放 150% 的截图在交付阶段按需补。
- 截图取自本机 Chromium 156.0.8078.114（Debian 13）。真机上微信内置浏览器的表现未实测，不写「已验」。
