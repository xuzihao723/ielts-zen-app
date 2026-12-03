import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'America/Halifax', viewport: { width: 390, height: 844 } });

const nav = (page, label) => page.getByRole('navigation').getByText(label, { exact: true });
const row = (page, title) => page.getByRole('group', { name: title, exact: true });
const start = page => page.getByRole('button', { name: '开始练习', exact: true });

async function openThursday(page) {
  await page.clock.install({ time: new Date('2026-12-03T12:00:00-04:00') });
  await page.goto('/');
}

test('mobile opens the first pending task for the local day in one action', async ({ page }) => {
  await openThursday(page);
  await expect(page.getByRole('heading', { name: '综合复习', exact: true })).toBeInViewport();
  await expect(start(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('region', { name: '今日任务' })).toContainText(/预计\s*\d+\s*分钟/);
  for (const label of ['今日', '计划', '专注', '手绘']) {
    const button = page.getByRole('navigation').getByRole('button').filter({ hasText: label });
    await expect(button).toBeVisible();
    const bounds = await button.boundingBox();
    expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
  }
  await start(page).focus();
  await page.keyboard.press('Enter');
  await expect(row(page, '综合复习')).toBeFocused();
  await expect(row(page, '综合复习')).toBeInViewport({ ratio: 1 });
  await expect(row(page, '综合复习').getByText('待办', { exact: true })).toBeVisible();
});

test('skip, undo and complete lead to the correct next task and daily reflection', async ({ page }) => {
  await openThursday(page);
  await start(page).click();
  const first = row(page, '综合复习');
  await first.getByRole('button', { name: '跳过', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(first.getByText('已跳过', { exact: true })).toBeVisible();
  await expect(first.getByRole('button', { name: /撤销跳过/ })).toBeFocused();
  await nav(page, '今日').click();
  await expect(page.getByRole('heading', { name: '大作文 (Task 2)', exact: true })).toBeVisible();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('ielts-zen-progress-v1')));
  expect((await saved()).streak).toBe(0);
  await start(page).click();
  const second = row(page, '大作文 (Task 2)');
  await second.getByRole('button', { name: /完成任务.*待办$/ }).click();
  await expect(second.getByText('已完成', { exact: true })).toBeVisible();
  expect((await saved()).streak).toBe(1);
  await second.getByRole('button', { name: /撤销完成/ }).click();
  await expect(second.getByText('待办', { exact: true })).toBeVisible();
  await second.getByRole('button', { name: '跳过', exact: true }).click();
  await nav(page, '今日').click();
  await expect(start(page)).toHaveCount(0);
  await expect(page.getByRole('region', { name: '今日任务' })).toContainText('跳过 2 项');
  await page.getByRole('button', { name: '今日复盘', exact: true }).click();
  await expect(page.getByRole('textbox', { name: '星期四复盘' })).toBeFocused();
  await first.getByRole('button', { name: /撤销跳过/ }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: '综合复习', exact: true })).toBeVisible();
});

test('wide screens show the weekly progress alongside today and refresh at midnight', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install({ time: new Date('2026-12-06T23:59:50-04:00') });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '深度复盘', exact: true })).toBeVisible();
  const left = await page.getByRole('region', { name: '今日任务' }).boundingBox();
  const right = await page.getByRole('region', { name: '本周进度' }).boundingBox();
  expect(left.x + left.width).toBeLessThanOrEqual(right.x + 1);
  expect(Math.abs(left.y - right.y)).toBeLessThan(4);
  await page.clock.fastForward(11000);
  await expect(page.getByRole('heading', { name: '词汇拓展', exact: true })).toBeVisible();
});

test('the exam date updates the countdown and stays in sync after a reload', async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([openThursday(page), openThursday(other)]);
  const date = page.getByLabel('考试日期');
  await date.fill('2026-12-10');
  await expect(page.locator('.exam-stat')).toContainText('7 天后');
  await expect(other.getByLabel('考试日期')).toHaveValue('2026-12-10');
  await page.reload();
  await expect(page.getByLabel('考试日期')).toHaveValue('2026-12-10');
  await date.fill('2026-12-01');
  await expect(page.locator('.exam-stat')).toContainText('考试日已到');
  await date.fill('');
  await expect(other.getByLabel('考试日期')).toHaveValue('');
  await expect(page.locator('.exam-stat strong')).toHaveCount(0);
});

test('notes contain keyboard focus and restore it after Escape or save in a short viewport', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await openThursday(page);
  await start(page).click();
  const task = row(page, '综合复习');
  const trigger = task.getByRole('button', { name: '添加学习难点...' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  const text = dialog.getByRole('textbox', { name: '学习笔记' });
  const save = dialog.getByRole('button', { name: '保存笔记' });
  const close = dialog.getByRole('button', { name: '关闭笔记' });
  await expect(text).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(save).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(save).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await text.fill('复盘一个漏听的词');
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect(task.getByRole('button', { name: '查看难点笔记' })).toBeFocused();
  await expect(task.getByText(/复盘一个漏听的词/)).toBeVisible();
});

test('focus and break finish locally, start the next session and respect reduced motion', async ({ page }) => {
  await openThursday(page);
  await nav(page, '专注').click();
  await page.getByRole('button', { name: '开始计时' }).click();
  await expect(page.locator('.animate-blob').first()).toHaveCSS('animation-play-state', 'paused');
  await nav(page, '今日').click();
  await page.clock.fastForward(25 * 60000 + 1000);
  await nav(page, '专注').click();
  await expect(page.getByRole('timer')).toHaveText('00:00');
  await expect(page.getByRole('status').filter({ hasText: '本地模式' })).toBeVisible();
  await page.getByRole('button', { name: '开始休息 5 分钟' }).click();
  await expect(page.getByRole('button', { name: '暂停计时' })).toBeVisible();
  await page.clock.runFor(1200);
  await expect(page.getByRole('timer')).toHaveText('04:59');
  await page.clock.fastForward(5 * 60000);
  await page.getByRole('button', { name: '开始专注 25 分钟' }).click();
  await page.getByRole('button', { name: '暂停计时' }).click();
  await expect(page.locator('.animate-blob').first()).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.animate-blob').first()).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: '重置计时' }).click();
  await expect(page.getByRole('timer')).toHaveText('25:00');
  await page.evaluate(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('Offline', 'NotSupportedError'));
  });
  await page.getByRole('button', { name: '雨声' }).click();
  await expect(page.getByRole('region', { name: '环境音' })).toContainText('环境音加载失败');
  await expect(page.getByRole('status').filter({ hasText: '本地模式' })).toBeVisible();
});

test('a long tutor response can scroll while save stays reachable above the mobile keyboard', async ({ page }) => {
  await page.addInitScript(() => {
    // Model a keyboard that shrinks only the visual viewport, as on mobile Safari.
    const viewport = Object.assign(new EventTarget(), { height: innerHeight, offsetTop: 0 });
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
  });
  await page.route('**/config.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'window.IELTS_ZEN_CONFIG = {aiEndpoint: "/api/advice"};',
  }));
  await page.route('**/api/advice', route => route.fulfill({ json: { text: '复习语境中的表达。\n'.repeat(90) } }));
  await openThursday(page);
  await start(page).click();
  const task = row(page, '综合复习');
  await task.getByRole('button', { name: '添加学习难点...' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('练习语境中的表达');
  await dialog.getByRole('button', { name: 'AI 生成词汇例句' }).click();
  await expect(dialog.getByRole('heading', { name: '学习建议' })).toBeVisible();
  await page.evaluate(() => {
    Object.assign(window.visualViewport, { height: 260, offsetTop: 40 });
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  const save = dialog.getByRole('button', { name: '保存笔记' });
  await expect(save).toBeInViewport({ ratio: 1 });
  const button = await save.boundingBox();
  expect(button.y + button.height).toBeLessThanOrEqual(300);
  const body = dialog.locator('.note-body');
  expect(await body.evaluate(e => e.scrollHeight > e.clientHeight)).toBe(true);
  await body.evaluate(e => { e.scrollTop = e.scrollHeight; });
  await save.click();
  await expect(task.getByRole('button', { name: '查看难点笔记' })).toBeFocused();
});

test('notes still open and dismiss on browsers without native modal dialogs', async ({ page }) => {
  await page.addInitScript(() => { HTMLDialogElement.prototype.showModal = undefined; });
  await openThursday(page);
  await start(page).click();
  const trigger = row(page, '综合复习').getByRole('button', { name: '添加学习难点...' });
  await trigger.click();
  await expect(page.getByRole('dialog').getByRole('textbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
