import { expect, test } from '@playwright/test';

const firebaseScript = /^https:\/\/www\.gstatic\.com\/firebasejs\//;
const planner = page => page.getByRole('button', { name: '周计划', exact: true });
const task = (page, prefix) => page.getByRole('button', { name: new RegExp('^' + prefix + '.*：') });

async function openPlanner(page) {
  await page.goto('/');
  await planner(page).click();
}

for (const configured of [false, true]) {
  test(configured ? 'blocked Firebase SDK falls back to local progress' : 'local mode starts without third-party scripts or Firebase requests', async ({ page, context }) => {
    const attempts = [];
    await context.route('https://**/*', route => {
      if (firebaseScript.test(route.request().url())) attempts.push(route.request().url());
      return route.abort();
    });
    if (configured) {
      await context.route('**/config.js', route => route.fulfill({
        contentType: 'text/javascript',
        body: 'window.IELTS_ZEN_CONFIG = {firebase: { projectId: "test-project" }};',
      }));
    }
    await openPlanner(page);
    await expect(page.getByRole('status')).toContainText(configured ? '云端组件加载失败' : '本地模式');
    if (configured) await expect.poll(() => attempts.length).toBeGreaterThan(0);
    await task(page, '词汇拓展').click();
    await page.getByRole('button', { name: '添加学习难点...' }).first().click();
    await page.getByRole('textbox', { name: '学习笔记', exact: true }).fill('Remember the plural.');
    await page.getByRole('button', { name: '保存笔记' }).click();
    await page.reload();
    await planner(page).click();
    await expect(task(page, '词汇拓展')).toHaveAccessibleName(/已完成$/);
    await expect(page.getByText(/Remember the plural/)).toBeVisible();
    if (!configured) expect(attempts).toHaveLength(0);
  });
}

test('the planner is usable while a configured Firebase SDK is still loading', async ({ page, context }) => {
  await context.route('**/config.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'window.IELTS_ZEN_CONFIG = {firebase: { projectId: "test-project" }};',
  }));
  const gate = Promise.withResolvers();
  await context.route(firebaseScript, async route => {
    await gate.promise;
    await route.abort();
  });
  try {
    await openPlanner(page);
    await expect(page.getByRole('status')).toContainText('正在连接云端');
    await task(page, '词汇拓展').click();
    await expect(task(page, '词汇拓展')).toHaveAccessibleName(/已完成$/);
  } finally {
    gate.resolve();
  }
  await expect(page.getByRole('status')).toContainText('云端组件加载失败');
});

test('two tabs retain independent changes after refresh and update each other', async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([openPlanner(page), openPlanner(other)]);
  await task(page, '词汇拓展').click();
  await other.getByRole('button', { name: '今日复盘 & 心情' }).first().click();
  await other.getByRole('button', { name: '心情 😊' }).click();

  await expect(task(other, '词汇拓展')).toHaveAccessibleName(/已完成$/);
  await page.getByRole('button', { name: '今日复盘 & 心情' }).first().click();
  await expect(page.getByRole('button', { name: '心情 😊' })).toHaveAttribute('aria-pressed', 'true');

  await Promise.all([task(page, '听力实战').click(), task(other, '词汇复习').click()]);
  for (const tab of [other, page]) {
    await tab.reload();
    await planner(tab).click();
    for (const prefix of ['词汇拓展', '听力实战', '词汇复习']) {
      await expect(task(tab, prefix)).toHaveAccessibleName(/已完成$/);
    }
    await tab.getByRole('button', { name: '今日复盘 & 心情' }).first().click();
    await expect(tab.getByRole('button', { name: '心情 😊' })).toHaveAttribute('aria-pressed', 'true');
  }
});

test('a conflicting note keeps the saved text and the other tab’s draft for review', async ({ page, context }) => {
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await openPlanner(tab);
    await tab.getByRole('button', { name: '添加学习难点...' }).first().click();
  }
  await page.getByRole('textbox', { name: '学习笔记', exact: true }).fill('First draft');
  await other.getByRole('textbox', { name: '学习笔记', exact: true }).fill('Second draft');
  await page.getByRole('button', { name: '保存笔记' }).click();
  await other.getByRole('button', { name: '保存笔记' }).click();
  await expect(other.getByRole('alert')).toContainText('First draft');
  await expect(other.getByRole('textbox', { name: '学习笔记', exact: true })).toHaveValue('Second draft');
  await other.getByRole('button', { name: '确认以当前草稿保存' }).click();
  await expect(page.getByText('"Second draft"', { exact: true })).toBeVisible();
});
