import test from 'node:test';
import assert from 'node:assert/strict';
import { getReportWeeks, summarizeWeek } from '../weekly-report.js';

function attempt(id, changes = {}) {
  return {
    id, cardId: 'reading', cardVersion: 1, skill: '阅读', taskType: '判断题', scope: '专项',
    title: '定位原文', date: '2026-12-01', createdAt: 1, reviewDate: null, answers: {}, error: '',
    ...changes,
  };
}

test('the previous calendar week is selectable across the year boundary with no archive', () => {
  const progress = { taskStatus: { wed_1: 'completed' } };
  const weeks = getReportWeeks(progress, {}, '2025-01-01');
  assert.deepEqual(weeks.map(({ weekId, relative }) => [weekId, relative]), [
    ['2024-12-30', '本周'], ['2024-12-23', '上周'],
  ]);
  assert.equal(weeks[0].data, progress);
  assert.equal(summarizeWeek(weeks[1].data).hasRecords, false);
});

test('an older archive stays selectable by its stored key even if its payload lacks a week ID', () => {
  const legacy = { notes: { mon_1: '记住搭配' } };
  const weeks = getReportWeeks({ weekId: '2026-11-30' }, { '2026-11-02': legacy }, '2026-12-06');
  assert.deepEqual(weeks.map(week => week.weekId), ['2026-11-30', '2026-11-23', '2026-11-02']);
  assert.equal(weeks[2].data, legacy);
  assert.equal(summarizeWeek(legacy).attempts.length, 0);
});

test('task counts exclude cleared statuses, retain note-only tasks and pair moods with reflections', () => {
  const report = summarizeWeek({
    taskStatus: { mon_1: 'completed', tue_1: 'skipped', thu_2: null },
    notes: { mon_1: '保留搭配', tue_2: '图表开头', wed_1: ' ' },
    dailyMoods: { 2: '😊' }, extraTasks: { 2: '明天复习', 5: '周五小结', 6: '' },
  });
  assert.equal(report.completed, 1);
  assert.equal(report.skipped, 1);
  assert.deepEqual(report.tasks.map(({ title, note }) => [title, note]), [
    ['词汇拓展', '保留搭配'], ['词汇复习', ''], ['小作文 (Task 1)', '图表开头'],
  ]);
  assert.deepEqual(report.reflections.map(({ dayName, mood, reflection }) => [dayName, mood, reflection]), [
    ['星期二', '😊', '明天复习'], ['星期五', '', '周五小结'],
  ]);
  assert.equal(report.hasRecords, true);
  assert.equal(summarizeWeek({ notes: { mon_2: '\n' }, taskStatus: { mon_1: null }, streak: 5 }).hasRecords, false);
});

test('raw results are added only within the same skill, task type and scope', () => {
  const report = summarizeWeek({ attempts: {
    a: attempt('a', { correct: 7, total: 10 }), b: attempt('b', { correct: 0, total: 2 }),
    c: attempt('c', { scope: '整套', correct: 28, total: 40 }),
    d: attempt('d', { taskType: '配对题', correct: 2, total: 5 }),
    e: attempt('e', { skill: '听力', correct: 1, total: 3 }),
    pending: attempt('pending'),
  } });
  const counts = report.groups.map(({ skill, taskType, scope, count, correct, total }) =>
    [skill, taskType, scope, count, correct, total]);
  assert.deepEqual(counts.sort(), [
    ['阅读', '判断题', '专项', 3, 7, 12], ['阅读', '判断题', '整套', 1, 28, 40],
    ['阅读', '配对题', '专项', 1, 2, 5], ['听力', '判断题', '专项', 1, 1, 3],
  ].sort());
  assert.equal(report.groups.find(group => group.count === 3).missingScores, 1);
  assert.equal(report.hasRecords, true);
});

test('subjective attempts distinguish self-assessment and teacher feedback without inventing a score', () => {
  const writing = { skill: '写作', taskType: 'Task 1', scope: '专项' };
  const report = summarizeWeek({ attempts: {
    a: attempt('a', { ...writing, feedback: '自评', correct: 2, total: 3 }),
    b: attempt('b', { ...writing, feedback: '教师反馈' }),
    c: attempt('c', { ...writing, feedback: '教师反馈' }),
    d: attempt('d', writing),
  } });
  assert.equal(report.groups.length, 1);
  const [group] = report.groups;
  assert.equal(group.count, 4);
  assert.equal(group.total, 0);
  assert.equal(group.selfReviews, 1);
  assert.equal(group.teacherReviews, 2);
  assert.equal(group.missingFeedback, 1);
});

test('attempt history preserves full answers and review dates have their own chronological order', () => {
  const answers = { original: 'First paragraph\nSecond paragraph', rewrite: 'Edited paragraph' };
  const attempts = {
    a: attempt('a', { date: '2026-11-30', reviewDate: '2026-12-04', answers }),
    b: attempt('b', { date: '2026-12-01', reviewDate: '2026-12-03', createdAt: 4 }),
    c: attempt('c', { date: '2026-12-01', createdAt: 5 }),
  };
  const report = summarizeWeek({ attempts });
  assert.deepEqual(report.attempts.map(item => item.id), ['c', 'b', 'a']);
  assert.deepEqual(report.reviews.map(item => item.id), ['b', 'a']);
  assert.deepEqual(report.attempts[2].answers, answers);
  assert.deepEqual(Object.keys(attempts), ['a', 'b', 'c']);
});

test('weekly comparisons use the first and most recent attempt on the same card, version and scope', () => {
  const report = summarizeWeek({ attempts: {
    first: attempt('first', { date: '2026-11-30', correct: 1, total: 3 }),
    second: attempt('second', { correct: 2, total: 3, createdAt: 10 }),
    latest: attempt('latest', { correct: 3, total: 3, createdAt: 11 }),
    anotherCard: attempt('anotherCard', { cardId: 'other', correct: 0, total: 3 }),
    newEdition: attempt('newEdition', { cardVersion: 2, correct: 0, total: 3 }),
    full: attempt('full', { scope: '整套', correct: 28, total: 40 }),
  } });
  assert.equal(report.repeats.length, 1);
  const [repeat] = report.repeats;
  assert.equal(repeat.count, 3);
  assert.deepEqual([repeat.first.id, repeat.latest.id], ['first', 'latest']);
});
