# IELTS Zen · 雅思禅

**[Open the study app](https://xuzihao723.github.io/ielts-zen-app/)** · [简体中文](README.zh-CN.md)

IELTS Zen is an independent, Chinese-language study planner for IELTS Academic. Follow a seven-day plan, practise listening, reading, writing and speaking, and revisit earlier answers when a review is due. You can start without an account. The app saves your work in your browser.

[First study session](#your-first-study-session) · [Weekly reports and backups](#weekly-reports-and-backups) · [Run locally](#run-locally) · [Development and deployment](#development-and-deployment)

![Today on desktop, with the next task, weekly progress, a listening review due and four Academic practice cards](docs/images/dashboard.jpg)

## Your first study session

1. **Find today's task.** On **今日** (Today), select **开始练习** to jump to the first pending item in the weekly plan. Choose **完成任务** when you finish to record a check-in for today. You can also skip a task or undo either action.
2. **Try a reading exercise.** From **今日 → 学术类专项练习**, open **从原文判断居里夫人的经历**. Read the linked passage, answer the three questions and cite evidence for one answer. Select **核对答案**, explain your reasoning, then choose **保存练习记录**.
3. **Come back to it.** The default review date is three days later. You can pick another date or leave the review unscheduled before saving. When the card appears under **今日 → 待复习**, select **重练**. Save your new answers to compare them with the previous attempt.

Use the planner to keep task notes and a daily reflection. Set your exam date on the Today screen to see the countdown. Use **专注** for a 25-minute focus session or a 5-minute break, with optional ambient sound. Use **手绘** for sketches and download a PNG to keep a drawing after closing the page.

<details>
<summary>See the weekly planner on a phone</summary>

![Thursday’s plan on mobile, with a vocabulary note, task actions and a daily reflection](docs/images/planner.jpg)

</details>

## The four Academic exercises

| Skill | Exercise | What you save |
| --- | --- | --- |
| Listening · 15 min | Hear Judy discuss her research with a tutor. Answer three Part 3 multiple-choice questions. | Your choices, the number correct and a correction or short transcription. |
| Reading · 15 min | Decide whether three statements about Marie Curie are true, false or not given. | Your answers, evidence from the passage and the reason for a correction. |
| Writing · 15 min | Write a Task 1 overview comparing visitor numbers at two libraries. | Your first draft, revised overview and one specific change. |
| Speaking · 10 min | Prepare for one minute, then speak for up to two minutes about a skill someone taught you. | A written outline or response, a point where you hesitated and a phrase to try next time. |

Listening and reading link to official IELTS samples. The writing chart and speaking cue are original exercises. For writing and speaking, you can mark feedback as your own or a teacher’s. [Official IELTS Academic samples](https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test)

## Weekly reports and backups

Open **今日 → 学习记录与周报** and use **选择周次** to pick a week. The report shows plan completions and skips alongside the number of practice attempts. Expand an attempt to see its answers and review date. A review completed the following week appears in that week’s report.

You can take your learning records with you when you change browsers or devices.

1. In the original browser, select **导出备份** to download a JSON file containing the current week and saved weekly archives, including notes, reflections, attempts and review dates.
2. In the destination browser, open **今日 → 学习记录与周报 → 导入备份** and choose the file. The preview lists the weeks, additions and conflicts.
3. Select **确认导入** to merge the records. The app keeps local entries when they conflict and skips duplicates if you import the same file again. It also accepts older IELTS Zen backups.

Tabs in the same browser share saved progress for this site. If another tab saves the note you are editing, the editor shows that version and keeps your draft so you can compare them. Theme and exam date are browser preferences. Save drawings separately as PNG files.

## Run locally

With Git and Python 3 installed, start a local server from the cloned repository.

```sh
git clone https://github.com/xuzihao723/ielts-zen-app.git
cd ielts-zen-app
python -m http.server 8080 --bind 127.0.0.1
```

Open [the local app](http://127.0.0.1:8080/). The repository includes the compiled JavaScript and CSS, so the study tools run without installing npm packages. Official sample materials and ambient audio need an internet connection.

If you use Node.js 22.9 or later, `npm start` from the repository root serves the app at the same address. Choose one server for port 8080.

## Optional services

The defaults in [config.js](config.js) enable local mode. The app stays usable while Firebase connects or if it fails to load.

<details>
<summary>Save progress and weekly archives to Firebase</summary>

1. Register a web app in your Firebase project. Enable anonymous sign-in and create a Firestore database. [Firebase guide to anonymous authentication](https://firebase.google.com/docs/auth/web/anonymous-auth)
2. Publish the included [firestore.rules](firestore.rules) to limit each user’s access to their own records.
3. Set `firebase` in [config.js](config.js) to your Firebase web configuration object, then reload the app. Add your hosting domain to Firebase Authentication’s authorized domains if your setup requires it.

Anonymous sign-in is tied to a browser profile. Export a backup before clearing site data or changing devices. At the start of a new local week, the app archives the previous one. Pending archive uploads survive a reload. Use **重试云同步** to retry a failed write.

</details>

<details>
<summary>Enable Gemini advice for task notes</summary>

1. Copy [.env.example](.env.example) to `.env` in the repository root. Set `GEMINI_API_KEY` there. The default model is `gemini-2.5-flash`. To change it, set `GEMINI_MODEL` to a model available to your account. [Gemini models](https://ai.google.dev/gemini-api/docs/models)
2. Set `aiEndpoint` to `'/api/advice'` in [config.js](config.js) and start the local Node server with `npm start`.
3. Open a task note, enter a question and select the AI advice button. That action sends the note and task type to your server and Google.

The included server listens on `127.0.0.1`. It accepts notes up to 4,000 characters and up to five valid requests per minute. For a public deployment, point `aiEndpoint` at a separate authenticated HTTPS backend that allows requests from your site. Keep the API key on that backend. The endpoint accepts a JSON `POST` with `note` and `taskType` and returns `{ "text": "…" }` on success. [Security policy](SECURITY.md)

</details>

## Development and deployment

[![Checks on main](https://github.com/xuzihao723/ielts-zen-app/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/xuzihao723/ielts-zen-app/actions/workflows/check.yml)

To change the seven-day schedule, edit [study-plan.js](study-plan.js). Exercise prompts, sources and answer keys live in [practice-content.js](practice-content.js). The React interface starts in [app.jsx](app.jsx). [weekly-report.js](weekly-report.js) groups results and [backup.js](backup.js) handles import and recovery.

Run the build and checks from the repository root with Node.js 22.9 or later.

```sh
npm ci
npm run build
npm run check
npm test
npx playwright install chromium
npm run test:browser
```

CI verifies that the committed browser assets match a fresh build, runs unit and server tests in the Shanghai and New York time zones, and exercises the study flows in Chromium. [Checks workflow](.github/workflows/check.yml)

For GitHub Pages, publish `main` from `/(root)` under **Settings → Pages → Deploy from a branch**. After a frontend change, commit the rebuilt `assets/` alongside the source. The published site loads `index.html`, `config.js` and those assets using relative paths. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### Roadmap

Planned work includes linking anonymous profiles to permanent accounts, adding an English interface and making the weekly plan editable in the app.

## License

[MIT](LICENSE)
