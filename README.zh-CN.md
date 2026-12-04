# 雅思禅 · IELTS Zen

**[打开雅思禅](https://xuzihao723.github.io/ielts-zen-app/)** · [English](README.md)

雅思禅是一款独立开发的中文雅思学术类备考工具。你可以按七天计划打卡，在听、说、读、写四张专项练习卡里留下作答，等到复习日再做一次，对照上次改了什么。打开网站即可开始，学习记录默认保存在当前浏览器，无需注册。

[第一次练习](#your-first-study-session) · [周报与备份](#weekly-reports-and-backups) · [本地运行](#run-locally) · [开发与部署](#development-and-deployment)

![桌面端今日页，可见当天待办、本周进度、一项到期的听力复习，以及四科练习卡](docs/images/dashboard.jpg)

<a id="your-first-study-session"></a>

## 第一次练习

1. **找到今天的任务。** 在「今日」点「开始练习」，会直接跳到周计划里当天的第一项待办。做完后点「完成任务」即可记一次当日打卡。也可以跳过任务，完成和跳过都能撤销。
2. **试做一张阅读卡。** 回到「今日」，在「学术类专项练习」打开「从原文判断居里夫人的经历」。读完卡片链接的原文，做三道判断题，为其中一题写下依据。点「核对答案」，补上判断理由，再点「保存练习记录」。
3. **回来重练。** 保存前可沿用默认的「3 天后复习」，也可自选日期或不安排复习。到期后在「今日 → 待复习」点「重练」，提交新作答后就能对照上一次的记录。

在周计划里可以给任务记难点、为当天写复盘，首页可以设置考试日期。「专注」提供 25 分钟专注和 5 分钟休息计时，也可以开环境音。「手绘」适合打草稿，关闭页面前可下载 PNG 留存。

<details>
<summary>查看手机上的周计划</summary>

![手机端星期四的周计划，展示词汇难点笔记、任务操作和当天的心得](docs/images/planner.jpg)

</details>

## 四科学术类练习

| 科目 | 练什么 | 会留下什么 |
| --- | --- | --- |
| 听力 · 15 分钟 | 听 Judy 与导师讨论研究，完成三道 Part 3 单选题。 | 所选答案、答对题数，以及一处错因或听写订正。 |
| 阅读 · 15 分钟 | 阅读居里夫人的经历，判断三条陈述是 True、False 还是 Not Given。 | 判断结果、原文依据和订正理由。 |
| 写作 · 15 分钟 | 根据两家图书馆的到访数据，写一段 Task 1 图表概述。 | 概述初稿、改写稿，以及具体改了什么。 |
| 口语 · 10 分钟 | 用 1 分钟准备，讲 1 至 2 分钟，描述别人教会你的一项技能。 | 文字提纲或作答、一次停顿，以及下次想用的表达。 |

听力和阅读卡链接到 IELTS 官方样题。写作图表和口语题卡由项目自拟，记录时可标明反馈来自自评或教师。[IELTS 官方学术类样题](https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test)

<a id="weekly-reports-and-backups"></a>

## 周报与备份

在「今日 → 学习记录与周报」打开「选择周次」。周报分别统计已完成和已跳过的计划任务，以及专项练习次数。展开某次作答可查看答案和约定的复习日期。跨周重练时，新作答归入实际练习的那一周。

换浏览器或设备时，可以这样迁移学习记录。

1. 在原浏览器点「导出备份」，下载 JSON 文件。文件包含本周进度和已归档的各周记录，也包括难点、心得、作答与复习日期。
2. 在新浏览器进入「今日 → 学习记录与周报 → 导入备份」，选择文件。先核对预览中的周次、新增条目和冲突。
3. 点「确认导入」合并记录。遇到冲突会保留本机已有的条目，重复导入同一份备份会跳过已有记录。旧版雅思禅导出的 JSON 也可恢复。

同一浏览器里，这个站点的多个标签页共享已保存的进度。如果另一页先保存了你正在改的笔记，编辑器会显示对方保存的内容，也会保留你的草稿供核对。主题与考试日期保存在各自的浏览器，画作可另存为 PNG。

<a id="run-locally"></a>

## 本地运行

安装 Git 和 Python 3 后，执行以下命令。

```sh
git clone https://github.com/xuzihao723/ielts-zen-app.git
cd ielts-zen-app
python -m http.server 8080 --bind 127.0.0.1
```

打开[本地网站](http://127.0.0.1:8080/)。仓库已包含编译好的 JavaScript 和 CSS，使用学习功能无需安装 npm 依赖。打开官方样题和播放环境音需要联网。

使用 Node.js 22.9 或更新版本时，也可在仓库根目录执行 `npm start`，访问同一地址。两种启动方式任选一种即可。

## 可选服务

[config.js](config.js) 默认启用本地模式。等待 Firebase 连接或遇到加载失败时，仍可继续打卡和保存练习。

<details>
<summary>用 Firebase 保存进度和周归档</summary>

1. 在自己的 Firebase 项目中注册网页应用，启用匿名登录并创建 Firestore 数据库。[Firebase 匿名登录指南](https://firebase.google.com/docs/auth/web/anonymous-auth)
2. 发布仓库中的 [firestore.rules](firestore.rules)，将每个用户的访问范围限定在其自己的记录内。
3. 将 [config.js](config.js) 中的 `firebase` 设为 Firebase 提供的网页配置对象，然后刷新应用。若项目要求授权域名，在 Firebase Authentication 中添加部署域名。

匿名身份跟随当前浏览器配置。清理网站数据或换设备前，请先导出备份。应用进入本地时间的新一周时会归档上一周。待上传的归档在刷新后仍会保留，写入失败后可以点「重试云同步」。

</details>

<details>
<summary>为任务笔记启用 Gemini 学习建议</summary>

1. 将 [.env.example](.env.example) 复制为仓库根目录下的 `.env`，在其中填写 `GEMINI_API_KEY`。默认模型为 `gemini-2.5-flash`。如需更换，可用 `GEMINI_MODEL` 指定账号可用的模型。[Gemini 模型列表](https://ai.google.dev/gemini-api/docs/models)
2. 在 [config.js](config.js) 中把 `aiEndpoint` 设为 `'/api/advice'`，执行 `npm start` 启动本地 Node 服务。
3. 打开一条任务笔记，写下问题，点击 AI 建议按钮。此时笔记和任务类型会发送到配置的后端和 Google。

附带的服务监听 `127.0.0.1`，每条笔记最多 4,000 个字符，每分钟最多接受五次有效请求。若要在公开站点启用 AI，请将 `aiEndpoint` 指向单独部署且需要身份验证的 HTTPS 后端，允许来自站点域名的请求。API 密钥保存在后端。接口通过 JSON `POST` 接收 `note` 和 `taskType`，成功时返回 `{ "text": "…" }`。[安全策略](SECURITY.md)

</details>

<a id="development-and-deployment"></a>

## 开发与部署

[![main 分支检查状态](https://github.com/xuzihao723/ielts-zen-app/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/xuzihao723/ielts-zen-app/actions/workflows/check.yml)

调整七天计划可编辑 [study-plan.js](study-plan.js)，四科题目、材料链接和参考答案在 [practice-content.js](practice-content.js)。React 界面入口是 [app.jsx](app.jsx)，周报汇总见 [weekly-report.js](weekly-report.js)，备份导入和恢复见 [backup.js](backup.js)。

在仓库根目录使用 Node.js 22.9 或更新版本运行以下检查。

```sh
npm ci
npm run build
npm run check
npm test
npx playwright install chromium
npm run test:browser
```

持续集成会比对重新构建的前端资源，在上海和纽约两个时区运行单元与服务端测试，并用 Chromium 验证学习流程。[检查工作流](.github/workflows/check.yml)

部署到 GitHub Pages 时，在 **Settings → Pages → Deploy from a branch** 中选择 `main` 分支的 `/(root)`。修改前端后，将重新构建的 `assets/` 和源码一并提交。站点通过相对路径加载 `index.html`、`config.js` 和这些资源。[GitHub Pages 发布源说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### 后续计划

后续计划包括为匿名身份绑定长期账号、增加英文界面，以及支持直接在应用中编辑周计划。

## 许可证

[MIT 许可证](LICENSE)
