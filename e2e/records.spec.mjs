import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ timezoneId: 'America/Halifax', viewport: { width: 390, height: 844 } });
const records = page => page.getByRole('button', { name: '学习记录与周报', exact: true });
const iso = '2026-12-03T12:00:00-04:00';
const file = (data, name = '备份.json') => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
const week = (weekId, extras) => ({ weekId, taskStatus: {}, notes: {}, dailyMoods: {}, extraTasks: {}, streak: 0, lastActive: null, ...extras });
const oldBackup = {
  progress: week('2026-11-30', { taskStatus: { mon_1: 'completed' }, notes: { mon_1: '本周整理的词组' } }),
  archives: { '2026-11-23': week('2026-11-23', { taskStatus: { tue_2: 'skipped' }, notes: { tue_2: '上周先改写概述' }, extraTasks: { 2: '用两句话描述趋势' } }) },
};

async function snapshot(page) {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出学习数据备份' }).click();
  return JSON.parse(await readFile(await (await download).path(), 'utf8'));
}

test('a clean browser previews, cancels and restores a legacy two-week backup; corrupt and repeated imports preserve its data', async ({ page }) => {
  await page.clock.install({ time: new Date(iso) });
  await page.goto('/');
  await records(page).click();
  const input = page.getByLabel('导入备份', { exact: true });
  await input.setInputFiles(file(oldBackup));
  await expect(page.getByRole('region', { name: '导入预览' })).toContainText('2026-11-23');
  await page.getByRole('button', { name: '取消导入' }).click();
  expect((await snapshot(page)).progress.notes).toEqual({});
  await input.setInputFiles(file(oldBackup));
  await page.getByRole('button', { name: '确认导入' }).click();
  await expect(page.getByText(/备份已导入/)).toBeVisible();
  await page.getByLabel('选择周次').selectOption('2026-11-23');
  await expect(page.getByRole('region', { name: '周计划记录' })).toContainText('上周先改写概述');
  await expect(page.getByText('用两句话描述趋势', { exact: true })).toBeVisible();
  const restored = await snapshot(page);
  expect(restored.progress.notes.mon_1).toBe('本周整理的词组');
  expect(restored.version).toBe(2);
  expect(restored.archives['2026-11-23'].taskStatus).toEqual({ tue_2: 'skipped' });
  await input.setInputFiles(file('{invalid'));
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await snapshot(page)).toEqual(restored);
  await input.setInputFiles(file(oldBackup));
  const again = page.getByRole('button', { name: '确认导入' });
  if (await again.isEnabled()) await again.click();
  await page.reload();
  expect(await snapshot(page)).toEqual(restored);
});

test('an edit in another tab invalidates the preview, then wins the conflict when the import is confirmed again', async ({ page, context }) => {
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.clock.install({ time: new Date(iso) });
    await tab.goto('/');
  }
  await records(page).click();
  await page.getByLabel('导入备份', { exact: true }).setInputFiles(file(oldBackup));
  await expect(page.getByRole('region', { name: '导入预览' })).toBeVisible();
  await other.getByRole('button', { name: '周计划', exact: true }).click();
  const note = other.locator('#task-mon_1');
  await note.getByRole('button', { name: '添加学习难点...' }).click();
  await other.getByRole('textbox', { name: '学习笔记' }).fill('预览后本机刚写的笔记');
  await other.getByRole('button', { name: '保存笔记' }).click();
  await expect(note.getByRole('button', { name: '查看难点笔记' })).toBeFocused();
  const confirm = page.getByRole('button', { name: '确认导入' });
  await confirm.click();
  await expect(page.getByRole('alert')).toContainText('本地记录已变化');
  expect((await snapshot(page)).archives).toEqual({});
  await confirm.click();
  await expect(page.getByText(/备份已导入/)).toBeVisible();
  await expect(note.getByRole('button', { name: /撤销完成/ })).toBeVisible();
  const result = await snapshot(other);
  expect(result.progress.notes.mon_1).toBe('预览后本机刚写的笔记');
  expect(result.archives['2026-11-23'].notes.tue_2).toBe('上周先改写概述');
});

test('running out of browser storage during confirmation keeps the pre-import data exportable', async ({ page }) => {
  await page.clock.install({ time: new Date(iso) });
  await page.goto('/');
  await records(page).click();
  const before = await snapshot(page);
  await page.getByLabel('导入备份', { exact: true }).setInputFiles(file(oldBackup));
  await expect(page.getByRole('region', { name: '导入预览' })).toBeVisible();
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'ielts-zen-restore-v2') throw new DOMException('存储空间不足', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
  await page.getByRole('button', { name: '确认导入' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await snapshot(page)).toEqual(before);
  await page.reload();
  expect(await snapshot(page)).toEqual(before);
});

test('cards and records work from a static project subpath with external services blocked', async ({ page }) => {
  const base = 'http://127.0.0.1:4173';
  const production = new Set(['/', '/config.js', '/assets/app.css', '/assets/app.js']);
  await page.route('https://**/*', route => route.abort());
  await page.route(base + '/ielts-zen-app/**', async route => {
    const path = new URL(route.request().url()).pathname.slice('/ielts-zen-app'.length);
    if (!production.has(path)) return route.abort();
    return route.fulfill({ response: await route.fetch({ url: base + path }) });
  });
  await page.goto(base + '/ielts-zen-app/');
  await page.getByRole('region', { name: '学术类专项练习' }).getByRole('button', { name: /写作/ }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await records(page).click();
  await expect(page.getByText('尚无练习记录')).toBeVisible();
  await expect(page.getByLabel('导入备份', { exact: true })).toBeAttached();
});

test('a Monday backup from an ahead timezone becomes the active plan at local midnight', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-06T23:59:50-04:00') });
  await page.goto('/');
  await records(page).click();
  const east = { version: 2, progress: week('2026-12-07', {
    taskStatus: { mon_1: 'completed' }, notes: { mon_1: '上海周一记下的词组' }, streak: 1, lastActive: '2026-12-07',
  }), archives: {} };
  await page.getByLabel('导入备份', { exact: true }).setInputFiles(file(east));
  await page.getByRole('button', { name: '确认导入' }).click();
  await expect(page.getByText(/备份已导入/)).toBeVisible();
  const sunday = await snapshot(page);
  expect(sunday.progress.weekId).toBe('2026-11-30');
  expect(sunday.progress.streak).toBe(0);
  await page.clock.fastForward(11000);
  await page.getByRole('button', { name: '今日练习', exact: true }).click();
  await expect(page.getByRole('heading', { name: '听力实战', exact: true })).toBeVisible();
  const monday = await snapshot(page);
  expect(monday.progress.weekId).toBe('2026-12-07');
  expect(monday.progress.notes.mon_1).toBe('上海周一记下的词组');
  expect(monday.progress.streak).toBe(1);
  expect(monday.archives['2026-12-07']).toBeUndefined();
});
