import { WEEK_TASKS } from './study-plan.js';
import { getWeekId, localDateId } from './zen-core.js';

const taskInfo = new Map(WEEK_TASKS.flatMap(day => day.tasks.map(task => [task.id, {
  title: task.title, dayName: day.dayName,
}])));
const objectiveSkills = new Set(['听力', '阅读']);
const collator = new Intl.Collator('zh-CN');

export function getReportWeeks(progress, archives, today) {
  const date = new Date(today + 'T12:00:00');
  const currentWeek = getWeekId(date);
  date.setDate(date.getDate() - 7);
  const previousWeek = getWeekId(date);
  const progressWeek = progress?.weekId || currentWeek;
  const ids = new Set([currentWeek, previousWeek, progressWeek, ...Object.keys(archives || {})]);

  return [...ids].sort().reverse().map(weekId => {
    const monday = new Date(weekId + 'T12:00:00');
    // Some older archives use the original storage key as their only date.
    // Retain it even when it does not identify a local Monday.
    let weekEnd = '';
    if (monday.getDay() === 1) {
      monday.setDate(monday.getDate() + 6);
      weekEnd = localDateId(monday);
    }
    return {
      weekId, weekEnd,
      relative: weekId === currentWeek ? '本周' : weekId === previousWeek ? '上周' : '',
      data: progress && weekId === progressWeek ? progress : archives?.[weekId],
    };
  });
}

function savedText(value) {
  return typeof value === 'string' && value.trim() ? value : '';
}

export function hasRawScore(attempt) {
  return objectiveSkills.has(attempt.skill)
    && Number.isInteger(attempt.total) && attempt.total > 0 && Number.isInteger(attempt.correct)
    && attempt.correct >= 0 && attempt.correct <= attempt.total;
}

function groupAttempts(attempts) {
  const groups = new Map();
  for (const attempt of attempts) {
    const { skill, taskType, scope } = attempt;
    const key = JSON.stringify([skill, taskType, scope]);
    if (!groups.has(key)) {
      groups.set(key, {
        skill, taskType, scope, count: 0, correct: 0, total: 0,
        missingScores: 0, selfReviews: 0, teacherReviews: 0, missingFeedback: 0,
      });
    }
    const group = groups.get(key);
    group.count++;
    if (hasRawScore(attempt)) {
      group.correct += attempt.correct;
      group.total += attempt.total;
    } else if (objectiveSkills.has(skill)) group.missingScores++;
    if (attempt.feedback === '自评') group.selfReviews++;
    else if (attempt.feedback === '教师反馈') group.teacherReviews++;
    else if (skill === '写作' || skill === '口语') group.missingFeedback++;
  }
  return [...groups.values()].sort((a, b) => collator.compare(a.skill, b.skill)
    || collator.compare(a.taskType, b.taskType) || collator.compare(a.scope, b.scope));
}

function repeatedCards(attempts) {
  // History is newest first. Each earlier entry moves the starting point of its comparison.
  const cards = new Map();
  for (const attempt of attempts) {
    const key = JSON.stringify([attempt.cardId, attempt.cardVersion, attempt.skill, attempt.taskType, attempt.scope]);
    const repeated = cards.get(key);
    if (repeated) {
      repeated.first = attempt;
      repeated.count++;
    } else {
      cards.set(key, { first: attempt, latest: attempt, count: 1 });
    }
  }
  return [...cards.values()].filter(item => item.count > 1);
}

export function summarizeWeek(week) {
  const { taskStatus = {}, notes = {}, dailyMoods = {}, extraTasks = {}, attempts: savedAttempts = {} } = week || {};
  const ids = new Set([...taskInfo.keys(), ...Object.keys(taskStatus), ...Object.keys(notes)]);
  const tasks = [];
  for (const id of ids) {
    const status = taskStatus[id];
    const note = savedText(notes[id]);
    if (status === 'completed' || status === 'skipped' || note) {
      tasks.push({ id, ...(taskInfo.get(id) || { title: id, dayName: '' }), status, note });
    }
  }
  const reflections = WEEK_TASKS.map(({ dayId, dayName }) => ({
    dayId, dayName, mood: savedText(dailyMoods[dayId]), reflection: savedText(extraTasks[dayId]),
  })).filter(day => day.mood || day.reflection);
  const attempts = Object.values(savedAttempts).filter(item => item && typeof item === 'object');
  attempts.sort((a, b) => savedText(b.date).localeCompare(savedText(a.date)) || b.createdAt - a.createdAt
    || savedText(b.id).localeCompare(savedText(a.id)));
  const reviews = attempts.filter(item => item.reviewDate).sort((a, b) => a.reviewDate.localeCompare(b.reviewDate));

  return {
    tasks, reflections, attempts, reviews, groups: groupAttempts(attempts), repeats: repeatedCards(attempts),
    completed: tasks.filter(task => task.status === 'completed').length,
    skipped: tasks.filter(task => task.status === 'skipped').length,
    hasRecords: Boolean(tasks.length || reflections.length || attempts.length),
  };
}
