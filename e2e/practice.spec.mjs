import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ timezoneId: 'America/Halifax', viewport: { width: 390, height: 844 } });
const home = page => page.getByRole('button', { name: '今日练习', exact: true });

async function checkInWithNote(page, taskId, text) {
  await page.getByRole('button', { name: '周计划', exact: true }).click();
  const task = page.locator('#task-' + taskId);
  await task.getByRole('button', { name: /完成任务/ }).click();
  await task.getByRole('button', { name: '添加学习难点...' }).click();
  await page.getByRole('textbox', { name: '学习笔记' }).fill(text);
  await page.getByRole('button', { name: '保存笔记' }).click();
  await expect(task.getByRole('button', { name: '查看难点笔记' })).toBeFocused();
  await home(page).click();
}

test('reading, writing and timed or text-only speaking preserve their distinct answers and feedback', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T12:00:00-04:00') });
  await page.goto('/');
  const library = page.getByRole('region', { name: '学术类专项练习' });
  for (const skill of ['阅读', '写作', '口语']) {
    await library.getByRole('button', { name: new RegExp(skill) }).click();
    if (skill === '阅读') {
      for (const [index, value] of ['FALSE', 'NOT GIVEN', 'TRUE'].entries()) {
        await page.getByLabel('第 ' + (index + 1) + ' 题', { exact: true }).selectOption(value);
      }
      await page.getByLabel('原文依据', { exact: true }).fill('第一段提到两次获奖，逐一核对共同获奖人。');
      await page.getByRole('button', { name: '核对答案' }).click();
      await page.getByLabel('订正或辨析', { exact: true }).fill('信息缺失时选 NOT GIVEN。');
    } else if (skill === '写作') {
      await page.getByLabel('概述初稿', { exact: true }).fill('Visits changed at both libraries.');
      await page.getByLabel('概述改写', { exact: true }).fill('Overall, the two libraries followed different trends.');
      await page.getByLabel('具体改动', { exact: true }).fill('在概述中并列比较两个趋势。');
      await page.getByLabel('反馈来源', { exact: true }).selectOption('教师反馈');
    } else {
      await page.getByRole('button', { name: '开始准备计时' }).click();
      await page.clock.fastForward(61000);
      await page.getByRole('button', { name: '开始陈述计时' }).click();
      await page.clock.fastForward(32000);
      await page.getByRole('button', { name: '结束陈述' }).click();
      await page.getByLabel('口语提纲或作答', { exact: true }).fill('A friend taught me to bake.');
      await page.getByLabel('停顿位置', { exact: true }).fill('解释配方时停顿。');
      await page.getByLabel('换一种说法', { exact: true }).fill('Let me describe the steps in order.');
    }
    if (skill === '写作') {
      await page.getByLabel('复习安排', { exact: true }).selectOption('custom');
      await page.getByLabel('复习日期', { exact: true }).fill('2026-12-15');
    } else {
      await page.getByLabel('复习安排', { exact: true }).selectOption('none');
    }
    await page.getByRole('button', { name: '保存练习记录' }).click();
    await expect(page.getByRole('region', { name: '练习记录' })).toBeVisible();
    await home(page).click();
  }
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出学习数据备份' }).click();
  const { progress } = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  const attempts = Object.values(progress.attempts);
  expect(attempts).toHaveLength(3);
  expect(attempts.find(a => a.skill === '阅读')).toMatchObject({ correct: 3, total: 3, answers: { q2: 'NOT GIVEN' } });
  expect(attempts.find(a => a.skill === '写作')).toMatchObject({ reviewDate: '2026-12-15', feedback: '教师反馈', answers: { original: 'Visits changed at both libraries.', rewrite: 'Overall, the two libraries followed different trends.' } });
  expect(attempts.find(a => a.skill === '口语')).toMatchObject({ feedback: '自评', answers: { pause: '解释配方时停顿。', rephrase: 'Let me describe the steps in order.' } });
  await page.getByRole('button', { name: '学习记录与周报' }).click();
  await expect(page.getByText(/教师反馈/).first()).toBeVisible();
});

test('a listening attempt is due across Monday, can be retried blind, and two weeks can be restored in a fresh browser', async ({ page, browser }) => {
  await page.clock.install({ time: new Date('2026-12-04T12:00:00-04:00') });
  await page.goto('/');
  await checkInWithNote(page, 'fri_1', '周五记下听力转折词。');
  const library = page.getByRole('region', { name: '学术类专项练习' });
  await expect(library.getByRole('button')).toHaveCount(4);
  await library.getByRole('button', { name: /听力/ }).click();
  await expect(page.getByRole('link', { name: /材料|题目/ }).first()).toHaveAttribute('href', /^https:\/\//);
  const answers = page.getByRole('combobox', { name: /^第\s?\d+\s?题$/ });
  for (const answer of await answers.all()) await answer.selectOption('A');
  await page.getByRole('button', { name: '核对答案' }).click();
  await page.getByLabel('错因或听写', { exact: true }).fill('第一次漏听了转折。');
  await page.getByLabel('复习安排', { exact: true }).selectOption('three');
  await page.getByRole('button', { name: '保存练习记录' }).click();
  await expect(page.getByRole('region', { name: '练习记录' })).toContainText('第一次漏听了转折。');
  await home(page).click();
  await page.clock.fastForward(3 * 86400000);
  const due = page.getByRole('region', { name: '待复习' });
  await expect(due).toContainText('第一次漏听了转折。');
  await due.getByRole('button', { name: /重练/ }).click();
  await expect(page.getByRole('region', { name: '练习记录' })).toHaveCount(0);
  for (const answer of await answers.all()) {
    await expect(answer).toHaveValue('');
    await answer.selectOption('B');
  }
  await page.getByRole('button', { name: '核对答案' }).click();
  await page.getByLabel('错因或听写', { exact: true }).fill('第二次听到了上下文提示。');
  await page.getByLabel('复习安排', { exact: true }).selectOption('none');
  await page.getByRole('button', { name: '保存练习记录' }).click();
  const history = page.getByRole('region', { name: '练习记录' });
  await expect(history).toContainText('第一次漏听了转折。');
  await expect(history).toContainText('第二次听到了上下文提示。');
  await home(page).click();
  await expect(due.getByRole('button', { name: /重练/ })).toHaveCount(0);
  await checkInWithNote(page, 'mon_2', '周一复练后补听定位词。');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出学习数据备份' }).click();
  const bytes = await readFile(await (await download).path());
  const exported = JSON.parse(bytes);
  expect(Object.values(exported.archives['2026-11-30'].attempts)[0].reviewDate).toBe('2026-12-07');
  expect(Object.values(exported.progress.attempts)[0].reviewDate).toBeNull();

  const clean = await browser.newContext({ timezoneId: 'America/Halifax' });
  try {
    const restored = await clean.newPage();
    await restored.clock.install({ time: new Date('2026-12-07T12:00:00-04:00') });
    await restored.goto('http://127.0.0.1:4173/');
    await restored.getByRole('button', { name: '学习记录与周报' }).click();
    await restored.getByLabel('导入备份', { exact: true }).setInputFiles({ name: 'two-weeks.json', mimeType: 'application/json', buffer: bytes });
    await restored.getByRole('button', { name: '确认导入' }).click();
    await restored.getByLabel('选择周次').selectOption('2026-11-30');
    await expect(restored.getByText(/第一次漏听了转折/).first()).toBeAttached();
    const reexport = restored.waitForEvent('download');
    await restored.getByRole('button', { name: '导出学习数据备份' }).click();
    const copy = JSON.parse(await readFile(await (await reexport).path(), 'utf8'));
    for (const key of ['attempts', 'taskStatus', 'notes', 'dailyMoods', 'extraTasks', 'streak', 'lastActive']) {
      expect(copy.archives['2026-11-30'][key]).toEqual(exported.archives['2026-11-30'][key]);
      expect(copy.progress[key]).toEqual(exported.progress[key]);
    }
  } finally {
    await clean.close();
  }
});
