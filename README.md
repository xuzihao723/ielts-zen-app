<a id="readme-top"></a>

<div align="center">

# IELTS Zen · 雅思禅

**Plan your week. Focus on today. Keep learning.**

A calm IELTS study companion with a weekly planner, learning notes, a focus timer and a sketchpad.

**English** · [简体中文](README.zh-CN.md)

[![Checks](https://github.com/xuzihao723/ielts-zen-app/actions/workflows/check.yml/badge.svg)](https://github.com/xuzihao723/ielts-zen-app/actions/workflows/check.yml)
[![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366F1.svg)](LICENSE)

[View hosted app](https://xuzihao723.github.io/ielts-zen-app/) · [Report a bug](https://github.com/xuzihao723/ielts-zen-app/issues/new) · [Request a feature](https://github.com/xuzihao723/ielts-zen-app/issues/new)

</div>

> The hosted app reflects the version deployed on `main`. Pull request changes appear after merging and deployment. The app interface is primarily Chinese; the documentation is bilingual.

<details>
<summary>Contents</summary>

- [About](#about)
- [Features](#features)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Usage](#usage)
- [Deployment](#deployment)
- [Architecture](#architecture)
- [Checks](#checks)
- [Limitations and roadmap](#limitations-and-roadmap)
- [Contributing](#contributing)
- [License and contact](#license-and-contact)

</details>

## About

IELTS Zen brings study tasks, notes and focus tools into a compact, mobile-friendly workspace. Its seven-day plan covers vocabulary, listening, reading, writing, speaking and review. Start without credentials: learning progress is stored in your browser. Firebase storage and an AI tutor are optional additions.

This is a study organizer, not an official IELTS service or an automated band-score assessment tool.

![Today's first pending task and weekly progress side by side on desktop](docs/images/dashboard.jpg)

<details>
<summary>See the weekly planner</summary>

![Thursday on mobile with task actions, a saved note and a daily reflection](docs/images/planner.jpg)

</details>

## Features

| Tool | What you can do |
| --- | --- |
| Today | See the first pending practice for your local day, its estimated time and a shortcut to its place in the plan. Check weekly progress, your streak and the exam countdown alongside it on desktop. |
| Weekly planner | Complete or skip a pending task directly. Undo either action to return the task to your list. |
| Academic practice | Work through listening multiple choice, reading True/False/Not Given, a Writing Task 1 overview or a Speaking Part 2 talk. Save answers, corrections and a review date. |
| Learning records and weekly report | Browse check-ins, notes, reflections and individual attempts by week. Reports group practice by skill, task type and scope and label the source of writing and speaking feedback. |
| Notes and reflection | Save a difficulty on a task or write a daily reflection. The note editor supports keyboard navigation and keeps Save within reach while you scroll through advice. |
| Focus timer | Start, pause or reset a 25-minute focus session or a 5-minute break. Background animation pauses during timing. When the timer ends, start the next session with one click. |
| Ambient sound | Select rain, café or white noise when external audio is reachable. |
| Sketchpad | Draw with mouse or touch, clear the canvas and download a PNG. Drawings survive tab and theme changes during the current page session. |
| Local persistence | Keep progress, theme and exam date across reloads; export current progress and local weekly archives as JSON. |
| Backup recovery | Preview and import current or legacy JSON learning backups. Existing local entries take precedence in a conflict. Importing the same file again skips entries already present. |
| Optional Firebase | Store progress under a browser's anonymous user ID and archive previous weeks atomically in Firestore. |
| Optional AI tutor | Request Chinese vocabulary examples, writing ideas or study advice through your own server endpoint. |

## Quick start

### Prerequisites

- Git and a modern browser supporting JavaScript modules.
- Python 3 for static hosting, or Node.js 22+ for the optional server and checks.
- Local study tools load their JavaScript and CSS from the same web server. Firebase, AI and ambient audio use external services when enabled.

### Static app

```sh
git clone https://github.com/xuzihao723/ielts-zen-app.git
cd ielts-zen-app
python -m http.server 8080 --bind 127.0.0.1
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). No npm installation, Firebase setup or API key is needed for the study tools. Serve over HTTP rather than opening `index.html` with `file://`.

### Optional Node server

```sh
npm start
```

It serves the same address using Node's built-in modules. npm dependencies are needed to rebuild the browser assets and run development checks.

## Configuration

Public settings live in [config.js](config.js):

```js
window.IELTS_ZEN_CONFIG = {
  firebase: null,
  aiEndpoint: '',
};
```

Leave the defaults to use local mode. Reload after changing configuration. Never place Gemini credentials in browser files.

### Optional Firebase storage

1. Create your own project in the [Firebase console](https://console.firebase.google.com/), register a web app and copy its web configuration.
2. Enable [Anonymous authentication](https://firebase.google.com/docs/auth/web/anonymous-auth) and create a Firestore database.
3. Publish [firestore.rules](firestore.rules) in the Firestore Rules tab. Access must require `request.auth.uid == userId`; allowing every signed-in user to access all user documents is insufficient.
4. Replace `firebase: null` with your web configuration. Add your hosting domain to Authentication's authorized domains if required by your setup.

```js
firebase: {
  apiKey: 'YOUR_FIREBASE_WEB_API_KEY',
  authDomain: 'YOUR_PROJECT.firebaseapp.com',
  projectId: 'YOUR_PROJECT',
  appId: 'YOUR_FIREBASE_APP_ID',
},
```

Firebase web configuration identifies a public client project; authentication and rules protect the database. See [Firebase's API key guidance](https://firebase.google.com/docs/projects/api-keys).

**Anonymous login does not provide cross-device identity.** Another browser/device gets a different user ID. Clearing site data may lose access to an anonymous account. Export a backup first; account linking is on the roadmap.

Tabs on the same origin share task status, notes, practice attempts and daily reflections. If two tabs edit the same task note, the later save shows the other version and keeps the draft for review. The app starts locally while optional Firebase connects. Archival happens when the app observes a new local Monday. When cloud storage is configured, archives waiting to upload survive a reload. After a rejected write, **重试云同步** retries the upload.

### Optional AI tutor for local use

1. Copy [.env.example](.env.example) to `.env` and set your own `GEMINI_API_KEY`. The ignored file is read only by the Node server.
2. Choose an available model using `GEMINI_MODEL`; the default is `gemini-2.5-flash`. Check [model availability](https://ai.google.dev/gemini-api/docs/models) for your account.
3. Set `aiEndpoint: '/api/advice'` in `config.js`, then run `npm start`.

The browser sends `{ "note": "…", "taskType": "词汇" }` and expects `{ "text": "…" }`. Failures return `{ "error": "…" }` with a non-2xx status. Notes are sent to your endpoint and Google only when you click the AI button. The proxy limits note length and valid requests to five per minute, times out after 30 seconds and never returns the key to the browser.

The included server binds to `127.0.0.1` for personal local use. A public AI service needs a separately authenticated HTTPS backend, quotas, abuse controls and appropriate CORS. GitHub Pages cannot run Node or hold secrets. Splitting a key or injecting it into a frontend build does not protect it. Follow [Google's key security guidance](https://ai.google.dev/gemini-api/docs/api-key).

## Usage

1. On **今日**, choose **开始练习** to jump to today's first pending task. The weekly progress card links to each day's plan and lets you set your exam date.
2. Choose **完成任务** to count a task toward weekly progress and record a check-in for the day. **跳过** skips it without recording a check-in. Both actions can be undone.
3. Open a task's note and type your difficulty. If an AI tutor is configured, you can request advice before saving. Save or press Esc to return focus to the task's note button.
4. Once every task for today is completed or skipped, **今日复盘** opens today's reflection. You can also open a reflection in the planner to choose a mood and write notes. Notes save locally as you type and sync on blur when cloud storage is connected.
5. On **专注**, start a session. At zero, choose **开始休息 5 分钟** or **开始专注 25 分钟** when you're ready.
6. On **手绘**, download your drawing as a PNG before closing the page. The **导出备份** button in the page header downloads a JSON backup of your learning data.

### Practice and review

Open **今日 → 学术类专项练习** and choose a skill, or open the matching drill from the weekly plan. Listening and reading link to official IELTS materials. Record your choices, check the answers and explain a mistake or quote supporting evidence. Writing preserves the first and revised overviews. Speaking supports a timed talk and text-only reflection. [Official IELTS Academic samples](https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test)

Schedule a review for three days later or select a date. When due, the card appears in **待复习** on Today. Submit a fresh attempt before comparing the two results. Each attempt stays in the week in which you made it, including reviews across a Monday.

### Weekly reports and backup recovery

In **今日 → 学习记录与周报**, select this week, last week or a saved archive. Objective results show raw scores and totals. Writing and speaking identify self-assessment or teacher feedback. Open individual records to see answers and review dates.

To move to another browser, export a backup from the original browser. In the new browser, select the JSON file in **学习记录与周报**. Inspect the weeks, additions and conflicts, then choose **确认导入**. Cancelling or selecting an invalid file leaves the original records intact. The backup carries progress, notes, reflections, attempts and review dates.

## Deployment

Publish `index.html`, `config.js` and the `assets/` directory together. Asset references are relative so the app also works under a GitHub Pages project path.

For [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), push reviewed changes and choose **Settings → Pages → Deploy from a branch → main → /(root)**. Default settings enable local mode. Firebase requires your own project and rules; AI requires a separately hosted backend URL. `/api/advice` alone cannot work on Pages.

After editing the frontend, run `npm ci` and `npm run build`. Commit the updated assets with the source so the branch-based deployment and static quick start serve the same build.

## Architecture

| File | Responsibility |
| --- | --- |
| [app.jsx](app.jsx) / [index.html](index.html) | React UI and the static page that loads the compiled app. |
| [study-plan.js](study-plan.js) | The seven-day task list and estimated practice times shared by Today and the planner. |
| [practice-content.js](practice-content.js) / [practice-view.jsx](practice-view.jsx) | Versioned practice materials, self-checks and forms for the four skills. |
| [backup.js](backup.js) / [weekly-report.js](weekly-report.js) / [records-view.jsx](records-view.jsx) | Backup migration, merge, reporting and weekly archive browsing. |
| [dashboard.jsx](dashboard.jsx) / [weekly-plan.jsx](weekly-plan.jsx) / [note-dialog.jsx](note-dialog.jsx) | Today's practice, the weekly planner and the task note editor. |
| [firebase-client.js](firebase-client.js) | Load optional Firebase modules and establish the anonymous session. |
| [zen-core.js](zen-core.js) | Local calendar dates, weekly rollover, streaks and deadline calculations. |
| [config.js](config.js) | Public cloud and AI endpoint configuration. |
| [server.mjs](server.mjs) | Optional local static server and server-side Gemini proxy. |
| [firestore.rules](firestore.rules) | Per-user database authorization. |
| [tests/core.test.mjs](tests/core.test.mjs) / [tests/server.test.mjs](tests/server.test.mjs) | Calendar, archive, timer and proxy regression tests. |

Cloud paths: `users/{uid}/learningData/progress` and `users/{uid}/archives/{weekId}`. Local keys: `ielts-zen-progress-v1`, `ielts-zen-archives`, `ielts-zen-dark`, `ielts-zen-exam`.

## Checks

```sh
npm ci
npm run build
npm run check
npm test
npx playwright install chromium
npm run test:browser
```

CI rebuilds the browser assets and checks for changes, validates local README links and rejects legacy browser key configuration. Browser tests cover concurrent tabs, blocked external scripts, the daily practice flow, keyboard navigation in notes and the focus-to-break transition. Unit and server tests cover calendar boundaries, archival, streaks, countdowns, background timing, static file restrictions, proxy validation, provider failures and request limits. CI runs tests in Shanghai and New York time zones.

When changing the interface, also check that saved work survives a reload, drawings survive navigation, and both themes remain readable on a phone. Tests use simulated providers. Live Firebase or Gemini calls require your own services.

## Limitations and roadmap

- Browser data is tied to the site's origin. A JSON backup moves learning records to a new browser. Theme and exam date are browser settings.
- Sketches are session-only and are not cloud-synced. The recorded streak updates on task completion; it is not an activity history calendar.
- Network availability affects optional cloud services and ambient audio. Browser storage permissions affect local saving.
- [ ] Link anonymous accounts to permanent sign-in for cross-device access.
- [ ] Add an English app interface and editable study plans.
- [ ] Extend automated UI coverage to more study workflows.

## Contributing

Use [Issues](https://github.com/xuzihao723/ielts-zen-app/issues) for reproducible bugs or focused proposals. Fork, create a feature branch, run the checks and open a pull request with a description and UI screenshots where relevant. Keep both README languages consistent; exclude credentials and personal notes.

See [SECURITY.md](SECURITY.md) for private vulnerability reporting.

## License and contact

Distributed under the [MIT License](LICENSE). Maintained by [xuzihao723](https://github.com/xuzihao723).

[Back to top ↑](#readme-top)
