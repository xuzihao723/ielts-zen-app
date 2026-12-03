import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRACTICE_CARDS, dueReviews, gradePractice, practiceAnswerLabel, practiceAnswerText, practiceHistoryFields,
  reviewDateFor, speakingMillisecondsLeft,
} from '../practice-content.js';

const [listening, reading, writing, speaking] = PRACTICE_CARDS;

test('four versioned Academic drills link to their plan tasks, materials and review instructions', () => {
  assert.deepEqual(PRACTICE_CARDS.map(card => [card.skill, card.planTaskId]), [
    ['听力', 'mon_2'], ['阅读', 'tue_3'], ['写作', 'tue_2'], ['口语', 'wed_2'],
  ]);
  assert.equal(new Set(PRACTICE_CARDS.map(card => card.id)).size, 4);
  for (const card of PRACTICE_CARDS) {
    assert.ok(Number.isInteger(card.version) && card.version > 0);
    assert.equal(card.scope, '专项');
    assert.equal(card.examType, 'IELTS Academic');
    assert.match(card.reviewedOn, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(card.completionCriteria && card.reviewRule);
    assert.ok(card.title && card.taskType && card.topic && card.minutes > 0 && card.reviewPrompt);
    assert.ok(card.sources.length && card.sources.every(source => new URL(source.url).protocol === 'https:'));
  }
  assert.equal(listening.minutes, 15);
  assert.ok(listening.sources.some(s => s.kind === 'audio'));
  assert.ok(listening.sources.some(s => s.kind === 'transcript'));
  assert.ok(listening.sources.some(s => s.kind === 'key'));
  assert.ok(reading.sources.some(s => s.kind === 'paper'));
  assert.ok(reading.sources.some(s => s.kind === 'key'));
  assert.deepEqual(Object.entries(listening.questions[0].choices), [['A', 'A'], ['B', 'B'], ['C', 'C']]);
});

test('objective drills score the actual selected answers; writing and speaking have no numeric grade', () => {
  assert.deepEqual(gradePractice(listening, { q1: 'A', q2: 'C', q3: 'B' }), { correct: 3, total: 3 });
  assert.deepEqual(gradePractice(listening, { q1: 'B', q2: 'B', q3: 'C' }), { correct: 0, total: 3 });
  assert.deepEqual(gradePractice(reading, { q1: 'FALSE', q2: 'TRUE', q3: 'TRUE' }), { correct: 2, total: 3 });
  assert.deepEqual(gradePractice(reading, { q1: 'FALSE', q2: 'NOT GIVEN', q3: 'TRUE' }), { correct: 3, total: 3 });
  assert.equal(gradePractice(writing, {}), null);
  assert.equal(gradePractice(speaking, {}), null);
});

test('review options use calendar days and accept only real future dates for a custom reminder', () => {
  assert.equal(reviewDateFor('2026-12-30', 'three'), '2027-01-02');
  assert.equal(reviewDateFor('2028-02-27', 'three'), '2028-03-01');
  assert.equal(reviewDateFor('2028-02-28', 'custom', '2028-02-29'), '2028-02-29');
  assert.equal(reviewDateFor('2026-12-03', 'none', '2026-12-05'), null);
  for (const invalid of ['', '2026-12-02', '2026-12-03', '2027-02-29']) {
    assert.throws(() => reviewDateFor('2026-12-03', 'custom', invalid), RangeError);
  }
});

test('a new attempt supersedes old due dates even when the new attempt has no review date', () => {
  const old = { id: 'a', cardId: listening.id, createdAt: 1, reviewDate: '2026-11-20' };
  const retry = { ...old, id: 'b', createdAt: 3, reviewDate: null };
  assert.deepEqual(dueReviews([retry, old], '2026-12-03'), []);
  const future = { ...retry, reviewDate: '2026-12-04' };
  assert.deepEqual(dueReviews([old, future], '2026-12-03'), []);
  assert.deepEqual(dueReviews([old, future], '2026-12-04'), [future]);
});

test('only available cards due today or earlier appear, oldest review first, without changing history', () => {
  const today = { id: 'a', cardId: reading.id, createdAt: 2, reviewDate: '2026-12-03' };
  const overdue = { id: 'b', cardId: writing.id, createdAt: 3, reviewDate: '2026-12-02' };
  const retired = { ...overdue, cardId: 'retired' };
  const attempts = Object.freeze([today, retired, overdue]);
  assert.deepEqual(dueReviews(attempts, '2026-12-03'), [overdue, today]);
  assert.deepEqual(dueReviews([], '2026-12-03'), []);
});

test('history expands known choices and preserves drafts and values from other content versions', () => {
  assert.equal(practiceAnswerLabel('original'), '概述初稿');
  assert.equal(practiceAnswerLabel('q2'), '第 2 题');
  assert.equal(practiceAnswerLabel('custom'), 'custom');
  assert.equal(practiceAnswerText(listening.id, 'q1', 'A', 1), 'A');
  assert.match(practiceAnswerText(reading.id, 'q1', 'FALSE', 1), /^FALSE\b.+/);
  assert.equal(practiceAnswerText(listening.id, 'q1', 'A', 7), 'A');
  assert.equal(practiceAnswerText(writing.id, 'original', 'Line one\nLine two', 1), 'Line one\nLine two');
  assert.equal(practiceAnswerText('retired', 'q2', 'B', 1), 'B');
});

test('a correction that happens to match a selected letter keeps its own label in history', () => {
  const listeningFields = practiceHistoryFields(listening, { cardVersion: 1, answers: { q1: 'A' }, error: 'A' });
  assert.deepEqual(listeningFields, [['第 1 题', 'A'], ['错因或听写', 'A']]);
  const writingFields = practiceHistoryFields(writing, { cardVersion: 1, answers: { change: '补上比较' }, error: '补上比较' });
  assert.deepEqual(writingFields, [['具体改动', '补上比较']]);
});

test('fractional seconds survive pauses so short speaking segments accumulate', () => {
  const first = speakingMillisecondsLeft({ deadline: 120000 }, 650);
  const paused = speakingMillisecondsLeft({ deadline: null, leftMs: first }, 1000);
  const second = speakingMillisecondsLeft({ deadline: 1000 + paused }, 1650);
  assert.equal(second, 118700);
  assert.equal(Math.floor((120000 - second) / 1000), 1);
});
