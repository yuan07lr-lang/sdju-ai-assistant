# 电机临港·AI生活助手（上海电机学院临港校区）

一个"点开链接就能用"的新生生活助手：问报到、交通、食堂、宿舍、快递、医疗、校园网、军训、周边商圈，**DeepSeek 真 AI 秒答，知识库兜底**，答不上来的诚实说不知道。

## 铁律（项目红线）

- 发起人零编程基础 → 交付物必须"点链接就能用"
- 不推荐任何花钱服务 → 全套免费方案（Cloudflare / Netlify 免费额度）
- 产品是**工具**，不是图文攻略
- 校内导航官方已做 → **不做导航**，只做生活问答助手

## 文件结构

```
campus/
├── index.html              主页：双 Tab（💬 AI 问答 / 🗺️ 校外点位+一键高德导航）+ PWA 可安装
├── admin.html              数据管理页：开学实勘后增删改点位（含"只看待实勘"清单）
├── deploy/                 一键部署包：拖这个文件夹上 Netlify 即可上线
├── assets/
│   ├── app.js              问答引擎（AI 优先 + 知识库兜底 + 特殊规则）
│   ├── admin.js            数据管理逻辑
│   ├── style.css           统一样式
│   ├── icon-192.png         PWA 图标
│   └── icon-512.png         PWA 图标
├── data/
│   ├── kb.json             知识库（唯一数据源，独立 JSON，正式版 47 条：41 点已核实 + 报到/学费/应急等）
│   └── kb.fallback.js      离线兜底（file:// 双击打开时用，自动生成）
├── functions/chat.js       Cloudflare Pages Functions 版 AI 网关（环境变量取 Key）
├── worker.js               独立 Cloudflare Worker 版 AI 网关（环境变量取 Key，带 CORS）
├── server.js               本地预览 + 本地 AI 代理（node server.js）
├── manifest.json / sw.js   PWA：可"添加到主屏幕"，网络优先缓存
├── .env.example            本地 Key 配置模板（复制为 .env 填写）
├── tools/gen-fallback.mjs  由 kb.json 重新生成 kb.fallback.js
├── tools/self-test.mjs     一键自检（node tools/self-test.mjs，19 项，全绿）
├── tools/test-api.mjs      一键验证 DeepSeek Key（node tools/test-api.mjs）
├── 上线行动手册.md          ⭐ 从本地到上线的完整步骤（跟着做就行）
├── 部署指南-大白话.md       免费上线的保姆级步骤（细节版）
├── GITHUB-上线说明.md       P3 作品集路线：push 到 GitHub + 自动部署
├── 引流文案-小红书抖音.md    开学前一周的引流文案（3 篇 + 发帖节奏）
├── 启动本地预览.bat         双击即用（Windows）
├── 更新数据并预览.bat       改完 kb.json 后一键重新生成+预览
├── 一键自检.bat             双击跑 19 项自检
├── 推送到GitHub-模板.bat    装好 Git 后一键推送（P3）
└── 策划与路线图.md          项目策划与 P0-P3 路线图
```

## 三种运行方式

| 方式 | 怎么做 | 真 AI？ |
|---|---|---|
| 双击打开 | 直接双击 `index.html` | ✗（走知识库兜底；联网时也无网关） |
| 本地预览 | 双击 `启动本地预览.bat`（或 `node server.js`） | ✓（复制 `.env.example` 为 `.env` 填 Key 后） |
| 云端分享 | 按 `部署指南-大白话.md` 部署 | ✓（Key 放平台环境变量） |

## 问答策略（P0 要求）

1. 寒暄规则 → 秒回；
2. 校内导航提问 → 引导官方 GIS（gis.sdju.edu.cn，不重复造校内地图）；
3. **DeepSeek 真 AI 优先**：把最相关的知识库条目喂给 AI 当上下文，让它用大白话回答，并强制"不知道就说不知道、以官方通知为准"；
4. **知识库兜底**：AI 未配置/连不上/超时 → 返回最匹配的知识库条目，中低置信度条目会提示"开学实勘后校准"；
5. 都没有 → 诚实说不知道，并指路官网/公众号。

**API Key 安全**：任何代码里都没有 Key。云端走环境变量（`DEEPSEEK_API_KEY`）；本地试用走网页"设置"里自己填的 Key（仅存本机浏览器）；网页里唯一可填的公开值是 AI 网关地址。

## 数据怎么维护（给发起人）

- 开学实勘后打开 **数据管理** 页：新增/修改/删除点位，勾"已实勘核实"。
- 点 **导出 kb.json** 下载合并后的数据 → 重新上传/替换 `data/kb.json` 即可让所有访客生效。
- 换电脑/浏览器时用 **导入 kb.json** 恢复。
- 本地双击模式记得跑 `node tools/gen-fallback.mjs` 重新生成离线兜底。

## 验收清单

- [x] 一键自检 18 项全绿（`node tools/self-test.mjs`）：数据结构 / 无硬编码密钥 / 语法 / 网关→(mock)DeepSeek 全链路 / 离线兜底 / 关键词命中 / 校内导航引导
- [ ] 本地双击 `index.html` 能问答（知识库兜底）
- [ ] `node server.js` 起服务，`http://localhost:8080` 打开正常（已在开发环境实测）
- [ ] 配好 Key 后问"快递在哪取"出现绿色 **DeepSeek AI** 标签（需真 Key，环境无外网未实测；链路已用 mock 验证）
- [ ] 数据管理页增删改 → 导出 kb.json → 重新上传后生效（需浏览器实测）
- [ ] 云端部署后手机打开分享链接正常（需按指南部署，环境无外网未实测）

## 待办

- [x] **交接文档 41 条已核实数据已合并**：`data/kb.json` 正式版 47 条（conf=h 高置信已核实 / conf=m 中置信 10 条待实勘校准，数据管理页可改）
- [ ] 开学实勘校准中置信项 + 补录：宿舍楼确切位置/到商圈步行时间、学生优惠、深夜营业店、新店动态周更
- [ ] 原 5 个 HTML 已保留在工作区作参考资料；如需恢复其"点位页+一键高德导航"Tab 可告知
