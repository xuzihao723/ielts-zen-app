<a id="readme-top"></a>

<div align="center">

# IELTS Zen · 雅思禅

**规划一周，专注今天，持续进步。**

集周计划、学习笔记、专注时钟与手绘板于一体的雅思备考工具。

[English](README.md) · **简体中文**

[![Checks](https://github.com/xuzihao723/ielts-zen-app/actions/workflows/check.yml/badge.svg)](https://github.com/xuzihao723/ielts-zen-app/actions/workflows/check.yml)
[![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366F1.svg)](LICENSE)

[在线体验](https://xuzihao723.github.io/ielts-zen-app/) · [报告问题](https://github.com/xuzihao723/ielts-zen-app/issues/new) · [提出建议](https://github.com/xuzihao723/ielts-zen-app/issues/new)

</div>

> 在线站点展示已部署的 `main` 版本，PR 中的改动需要合并并部署后才会展示。应用界面以中文为主，README 提供中英文切换。

<details>
<summary>目录</summary>

- [项目介绍](#项目介绍)
- [主要功能](#主要功能)
- [快速开始](#快速开始)
- [可选配置](#可选配置)
- [使用方法](#使用方法)
- [部署](#部署)
- [项目结构](#项目结构)
- [开发检查](#开发检查)
- [限制与路线图](#限制与路线图)
- [参与贡献](#参与贡献)
- [许可证与联系](#许可证与联系)

</details>

## 项目介绍

雅思禅将学习任务、笔记和专注工具整合进适合手机使用的工作空间。七天计划覆盖词汇、听力、阅读、写作、口语与复盘。不需要账号或密钥即可开始使用，学习数据保存在当前浏览器；Firebase 存储与 AI 导师均为可选功能。

本项目是学习管理工具，不是雅思官方服务，也不提供自动评分或分数保证。

![桌面端并排展示今天第一项待办练习和本周进度](docs/images/dashboard.jpg)

<details>
<summary>查看周计划</summary>

![手机端的星期四计划，包含任务操作、已保存的笔记和每日复盘](docs/images/planner.jpg)

</details>

## 主要功能

| 工具 | 功能说明 |
| --- | --- |
| 今日练习 | 按本地日期展示第一项待办和预计用时，点击直接定位到对应任务。桌面并排展示本周进度、连续打卡和考试倒计时。 |
| 周计划 | 待办可直接完成或跳过，也可撤销任一操作，恢复为待办。 |
| 学术类专项练习 | 听力单选、阅读判断、写作 Task 1 概述和口语 Part 2 各有一张练习卡。保存作答、错因或具体改动，安排下次复习。 |
| 学习记录与周报 | 按周查看打卡、难点、复盘和每次作答。周报分科目、题型、练习范围呈现结果，写作与口语注明反馈来源。 |
| 笔记与复盘 | 在任务下记难点，按天记心情和心得。笔记弹窗支持键盘操作，滚动阅读长建议时也能保存。 |
| 专注时钟 | 25 分钟专注和 5 分钟休息均可开始、暂停或重置。计时期间背景动效暂停，到点后可一键开始下一段。 |
| 环境音 | 外部音源可访问时，可选择雨声、咖啡馆或白噪音。 |
| 手绘板 | 支持鼠标、触控书写、清空与 PNG 导出；同一次页面会话内切换导航或主题可保留画作。 |
| 本地保存 | 刷新后保留进度、主题和考试日期；可导出当前数据与本地周归档的 JSON 备份。 |
| 备份恢复 | 支持预览和导入新版及旧版 JSON 学习备份。遇到同一条记录的不同版本时保留本机内容，重复导入会跳过已有记录。 |
| 可选 Firebase | 按浏览器匿名用户 ID 保存数据，并以原子写入方式归档旧周。 |
| 可选 AI 导师 | 通过自己的服务端请求词汇例句、写作思路或备考建议，回答以中文呈现。 |

## 快速开始

### 环境要求

- Git 与支持 JavaScript 模块的现代浏览器。
- 静态运行使用 Python 3；可选本地服务和开发检查使用 Node.js 22 或更新版本。
- 本地学习功能的 JS 和 CSS 随网站提供。云同步、AI 和环境音使用各自的网络服务。

### 静态运行

```sh
git clone https://github.com/xuzihao723/ielts-zen-app.git
cd ielts-zen-app
python -m http.server 8080 --bind 127.0.0.1
```

访问 [http://127.0.0.1:8080](http://127.0.0.1:8080)。学习工具无需安装 npm 依赖，也无需 Firebase 或 API 密钥。请通过 HTTP 服务访问，不要直接用 `file://` 打开 HTML。

### 可选 Node 服务

```sh
npm start
```

同样访问上述地址。服务仅使用 Node 内置模块，npm 依赖用于重新构建前端和运行开发检查。

## 可选配置

公开配置位于 [config.js](config.js)：

```js
window.IELTS_ZEN_CONFIG = {
  firebase: null,
  aiEndpoint: '',
};
```

保留默认值即可使用本地模式。修改配置后刷新页面。不要将 Gemini 密钥放进浏览器文件。

### Firebase 存储

1. 在 [Firebase 控制台](https://console.firebase.google.com/)创建自己的项目，注册网页应用，复制网页配置。
2. 启用[匿名登录](https://firebase.google.com/docs/auth/web/anonymous-auth)，创建 Firestore 数据库。
3. 在 Firestore Rules 页面发布 [firestore.rules](firestore.rules)。规则必须要求 `request.auth.uid == userId`；仅要求“已经登录”不足以隔离不同用户的数据。
4. 将 `firebase: null` 替换为自己的网页配置；如配置需要，在 Authentication 中添加部署域名为授权域名。

```js
firebase: {
  apiKey: 'YOUR_FIREBASE_WEB_API_KEY',
  authDomain: 'YOUR_PROJECT.firebaseapp.com',
  projectId: 'YOUR_PROJECT',
  appId: 'YOUR_FIREBASE_APP_ID',
},
```

Firebase 网页配置用于标识公开客户端项目，数据库访问由认证和规则保护，详见 [Firebase API 密钥说明](https://firebase.google.com/docs/projects/api-keys)。

**匿名登录不等于跨设备账号。** 不同浏览器或设备会取得不同用户 ID；清除站点数据可能失去匿名账户访问权，请先导出备份。永久账号绑定仍在规划中。

同一浏览器中打开同一站点的标签页会共享打卡、笔记、作答和每日复盘。两个标签编辑同一条难点笔记时，后保存的一页会显示对方的版本，并保留当前草稿供核对。应用先进入本地模式，再连接可选的 Firebase。进入本地新的一周时会归档。已配置云端时，待上传的周归档在刷新后保留，写入失败后可点「重试云同步」。

### 本地 AI 导师

1. 复制 [.env.example](.env.example) 为 `.env`，填写自己的 `GEMINI_API_KEY`。该文件被 Git 忽略，仅由 Node 服务读取。
2. 使用 `GEMINI_MODEL` 指定自己账号可用的模型，默认值为 `gemini-2.5-flash`；修改前查看[模型可用性](https://ai.google.dev/gemini-api/docs/models)。
3. 在 `config.js` 设置 `aiEndpoint: '/api/advice'`，执行 `npm start`。

浏览器发送 `{ "note": "…", "taskType": "词汇" }`，接收 `{ "text": "…" }`。失败时接口返回非 2xx 状态与 `{ "error": "…" }`。只有点击 AI 按钮后，笔记才会发送到配置的后端和 Google。代理限制笔记长度、每分钟五次有效请求和三十秒超时，不向浏览器返回密钥。

附带服务绑定 `127.0.0.1`，适合个人本机使用。公开 AI 服务需要独立的 HTTPS 认证后端、配额、滥用防护与合适的 CORS。GitHub Pages 无法运行 Node 或保存服务端秘密；拆分密钥字符串或注入前端构建不能保护密钥，详见 [Google 密钥安全指南](https://ai.google.dev/gemini-api/docs/api-key)。

## 使用方法

1. 在「今日」点击「开始练习」，直接进入当天第一项待办。本周进度卡可以跳转到指定日期，也可以设置考试日期。
2. 点击「完成任务」计入本周进度，当天首次完成会记一次打卡。直接「跳过」不会触发打卡。两种操作都可以撤销。
3. 打开任务的难点笔记并输入内容。配置 AI 后可先请求学习建议。保存或按 Esc 关闭后，键盘焦点会回到这项任务的笔记按钮。
4. 当天任务都已完成或跳过时，首页的「今日复盘」会展开当天的心得输入框。也可以在周计划中展开复盘、选心情。心得随输入保存在本地，已连接云端时会在离开输入框后同步。
5. 在「专注」开始计时。计时到零后，准备好了再点「开始休息 5 分钟」或「开始专注 25 分钟」。
6. 在「手绘」将画作导出为 PNG。页面顶部的「导出备份」可以将学习数据保存为 JSON 文件。

### 练习与重练

在「今日 → 学术类专项练习」选择一科，也可以从相关的周计划任务打开练习卡。听力和阅读链接到 IELTS 官方样题，提交选项后可核对答案、补写错因或原文依据。写作保留概述的初稿和改写稿，口语支持限时陈述和文字复盘。[IELTS 学术类样题](https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test)

保存前可安排三天后复习，也可以自选日期。到期后从首页「待复习」进入同一张卡，先重新作答，再对照两次结果。重练可以跨周，每次作答都保留在实际练习的那一周。

### 查看周报和恢复备份

在「今日 → 学习记录与周报」选择本周、上周或已有归档周。客观题展示正确数和总题数，自评和教师反馈分别标记。可展开一条记录查看具体答案和重练安排。

换浏览器时，先在原浏览器点击「导出备份」，再到新浏览器的「学习记录与周报」选择 JSON 文件。核对预览中的周次、新增记录和冲突后点击「确认导入」。取消或文件校验失败时，原有记录会保留。备份涵盖进度、难点、心得、作答和复习日期。

## 部署

静态部署需同时发布 `index.html`、`config.js` 和 `assets/` 目录。资源使用相对路径，可部署在 GitHub Pages 项目子路径下。

[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) 可在推送审阅后的改动后设置 **Settings → Pages → Deploy from a branch → main → /(root)**。默认配置使用本地模式。Firebase 需要自己的项目和规则；AI 需要另行部署后端，不能只在 Pages 上填写 `/api/advice`。

修改前端后运行 `npm ci` 和 `npm run build`，将更新的构建产物和源码一起提交。本地静态服务与 GitHub Pages 将使用相同版本。

## 项目结构

| 文件 | 职责 |
| --- | --- |
| [app.jsx](app.jsx) / [index.html](index.html) | React 界面与加载已编译资源的静态入口。 |
| [study-plan.js](study-plan.js) | 今日页和周计划共用的七天任务及预计用时。 |
| [practice-content.js](practice-content.js) / [practice-view.jsx](practice-view.jsx) | 带版本的四科内容、材料链接、自查依据和作答表单。 |
| [backup.js](backup.js) / [weekly-report.js](weekly-report.js) / [records-view.jsx](records-view.jsx) | 备份迁移与合并、分周汇总和归档浏览。 |
| [dashboard.jsx](dashboard.jsx) / [weekly-plan.jsx](weekly-plan.jsx) / [note-dialog.jsx](note-dialog.jsx) | 今日练习、周计划和难点笔记弹窗。 |
| [firebase-client.js](firebase-client.js) | 按需加载 Firebase 模块并建立匿名会话。 |
| [zen-core.js](zen-core.js) | 本地日期、周归档、连续打卡与计时计算。 |
| [config.js](config.js) | 公开云端与 AI 接口配置。 |
| [server.mjs](server.mjs) | 可选本地静态服务和服务端 Gemini 代理。 |
| [firestore.rules](firestore.rules) | 按用户隔离数据库访问。 |
| [tests/core.test.mjs](tests/core.test.mjs) / [tests/server.test.mjs](tests/server.test.mjs) | 日期、归档、计时与代理回归测试。 |

云端路径：`users/{uid}/learningData/progress`、`users/{uid}/archives/{weekId}`。本地键：`ielts-zen-progress-v1`、`ielts-zen-archives`、`ielts-zen-dark`、`ielts-zen-exam`。

## 开发检查

```sh
npm ci
npm run build
npm run check
npm test
npx playwright install chromium
npm run test:browser
```

CI 会重新构建并比对前端资源，验证 README 本地链接并检查旧的前端密钥配置。浏览器测试覆盖多标签编辑、外部脚本被屏蔽、当天练习与复盘、笔记的键盘操作，以及专注与休息的衔接。单元和服务端测试覆盖日期边界、归档、连续打卡、倒计时、后台计时、静态文件限制、代理校验、供应商错误与限流。CI 分别使用上海和纽约时区。

修改界面后，也请检查刷新后的学习记录、导航切换后的画作，以及手机上两种主题的可读性。自动化测试使用模拟服务，真实 Firebase 或 Gemini 调用需要自行配置。

## 限制与路线图

- 浏览器数据与站点来源绑定。迁移学习记录可使用 JSON 备份，主题与考试日期是当前浏览器的设置。
- 画作仅在当前页面会话中保留，不同步云端。连续打卡记录在完成任务时更新，不是历史活动日历。
- 网络状况会影响可选云服务和环境音，浏览器存储权限会影响本地保存。
- [ ] 绑定永久账号，支持跨设备访问。
- [ ] 增加英文应用界面与可编辑学习计划。
- [ ] 扩大其他学习流程的自动化界面测试覆盖。

## 参与贡献

在 [Issues](https://github.com/xuzihao723/ielts-zen-app/issues) 提交可复现的问题或明确建议。修改代码时请 Fork、创建功能分支、运行检查并提交 PR；涉及界面时附截图。同步更新两种语言的 README，不提交凭据或个人笔记。

漏洞报告请参阅 [SECURITY.md](SECURITY.md)。

## 许可证与联系

项目采用 [MIT 许可证](LICENSE)，由 [xuzihao723](https://github.com/xuzihao723) 维护。

[返回顶部 ↑](#readme-top)
