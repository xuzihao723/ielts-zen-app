import { emptyProgress, localDateId, STORAGE_KEY } from './zen-core.js';

export const RESTORE_KEY = 'ielts-zen-restore-v2';
const ARCHIVES_KEY = 'ielts-zen-archives';
const fields = ['taskStatus', 'notes', 'dailyMoods', 'extraTasks', 'attempts'];
const weekKeys = new Set([...fields, 'weekId', 'streak', 'lastActive', 'updatedAt', 'archivedAt', 'fieldBaseline', 'fieldVersions']);
const attemptKeys = new Set(['id', 'cardId', 'cardVersion', 'skill', 'taskType', 'scope', 'title', 'date', 'createdAt', 'reviewDate', 'correct', 'total', 'feedback', 'error', 'answers']);

function requireValue(condition, path) {
  if (!condition) throw new Error('备份中的 ' + path + ' 无效，请检查文件。');
}

function object(value, path) {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value), path);
  return value;
}

function integer(value, path, minimum = 0) {
  requireValue(Number.isSafeInteger(value) && value >= minimum, path);
  return value;
}

function validId(id) {
  return typeof id === 'string' && /^[\w.:-]{1,160}$/.test(id) && !(id in Object.prototype) && id !== 'prototype';
}

function dayId(value, path) {
  requireValue(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), path);
  const time = Date.parse(value + 'T00:00:00Z');
  requireValue(Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value, path);
  return value;
}

function weekId(value, legacy) {
  const day = dayId(value, '周次');
  const date = new Date(day + 'T00:00:00Z');
  const weekday = date.getUTCDay();
  if (weekday === 1) return day;
  // The original Firebase client converted a local Monday to a UTC date.
  requireValue(legacy && (weekday === 0 || weekday === 2), '周次（周一日期）');
  date.setUTCDate(date.getUTCDate() + (1 - weekday));
  return date.toISOString().slice(0, 10);
}

function timestamp(value, path) {
  if (typeof value === 'string') {
    requireValue(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(value), path);
    dayId(value.slice(0, 10), path);
    value = Date.parse(value);
  }
  integer(value, path);
  requireValue(value <= 253402300799999, path); // Last instant expressible by the four-digit calendar format.
  return value;
}

function activityDay(value) {
  if (value == null) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return dayId(value, '打卡日期');
  if (typeof value === 'string' && /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) [A-Za-z]{3} \d\d \d{4}$/.test(value)) {
    const date = new Date(value);
    requireValue(date.toDateString() === value, '打卡日期');
    return localDateId(date);
  }
  return localDateId(new Date(timestamp(value, '打卡日期')));
}

function checkFieldId(field, id) {
  requireValue(validId(id), field + ' 记录编号');
  if (field === 'dailyMoods' || field === 'extraTasks') requireValue(/^[1-7]$/.test(id), field + ' 星期编号');
}

function checkAttempt(value, id, monday) {
  const a = object(value, '练习记录');
  requireValue(Object.keys(a).every(key => attemptKeys.has(key)), '练习字段');
  requireValue(a.id === id && validId(a.cardId), '练习编号');
  integer(a.cardVersion, '题卡版本', 1);
  requireValue(['听力', '阅读', '写作', '口语'].includes(a.skill), '练习科目');
  for (const key of ['taskType', 'scope', 'title', 'error']) requireValue(typeof a[key] === 'string' && a[key].trim(), key);
  const date = dayId(a.date, '练习日期');
  const offset = (Date.parse(date) - Date.parse(monday)) / 86400000;
  requireValue(offset >= 0 && offset < 7, '练习所属周');
  requireValue(typeof a.createdAt === 'number', '练习时间');
  timestamp(a.createdAt, '练习时间');
  if (a.reviewDate !== null) requireValue(dayId(a.reviewDate, '复习日期') > date, '复习日期');
  if (a.skill === '听力' || a.skill === '阅读') {
    integer(a.correct, '答对题数');
    integer(a.total, '总题数', 1);
    requireValue(a.correct <= a.total, '答对题数');
    requireValue(!Object.hasOwn(a, 'feedback'), '听读结果');
  } else {
    requireValue(!Object.hasOwn(a, 'correct') && !Object.hasOwn(a, 'total'), '写说结果');
    requireValue(['自评', '教师反馈'].includes(a.feedback), '反馈来源');
  }
  for (const [key, answer] of Object.entries(object(a.answers, '练习作答'))) {
    requireValue(validId(key) && typeof answer === 'string', '作答字段');
  }
  return { ...a, answers: { ...a.answers } };
}

function normalizeWeek(raw, archiveId, legacy) {
  object(raw, '每周数据');
  requireValue(Object.keys(raw).every(key => weekKeys.has(key)), '每周字段');
  const monday = weekId(Object.hasOwn(raw, 'weekId') ? raw.weekId : archiveId, legacy);
  if (archiveId !== undefined) requireValue(monday === weekId(archiveId, legacy), '归档周次');
  const out = { weekId: monday };
  for (const field of fields) {
    out[field] = {};
    if (!Object.hasOwn(raw, field)) continue;
    for (const [id, value] of Object.entries(object(raw[field], field))) {
      checkFieldId(field, id);
      if (field === 'attempts') out[field][id] = checkAttempt(value, id, monday);
      else if (field === 'taskStatus') {
        requireValue([null, 'completed', 'skipped', 'pending'].includes(value), '任务状态');
        out[field][id] = value === 'pending' ? null : value;
      } else {
        requireValue(typeof value === 'string', field);
        out[field][id] = value;
      }
    }
  }
  out.streak = Object.hasOwn(raw, 'streak') ? integer(raw.streak, '连续打卡天数') : 0;
  out.lastActive = activityDay(raw.lastActive);
  for (const key of ['updatedAt', 'fieldBaseline']) {
    if (Object.hasOwn(raw, key)) out[key] = timestamp(raw[key], key);
  }
  if (Object.hasOwn(raw, 'archivedAt')) out.archivedAt = new Date(timestamp(raw.archivedAt, '归档时间')).toISOString();
  if (Object.hasOwn(raw, 'fieldVersions')) {
    out.fieldVersions = {};
    for (const [name, value] of Object.entries(object(raw.fieldVersions, '字段版本'))) {
      const [field, id, ...extra] = name.split('/');
      requireValue(fields.includes(field) && !extra.length, '字段版本');
      checkFieldId(field, id);
      out.fieldVersions[name] = timestamp(value, '字段版本');
    }
  }
  return out;
}

function normalizeArchives(raw, legacy) {
  const archives = {};
  for (const [id, data] of Object.entries(object(raw, '周归档'))) {
    const week = normalizeWeek(data, id, legacy);
    archives[week.weekId] = unionArchiveCopies(archives[week.weekId], week);
  }
  return archives;
}

function normalizeBackup(raw, legacyDates) {
  object(raw, '文件结构');
  const version = Object.hasOwn(raw, 'version') ? raw.version : 1;
  if (version !== 1 && version !== 2) throw new Error('不支持此备份版本，请选择版本 1 或 2 的备份。');
  const legacy = legacyDates || version === 1;
  const progress = normalizeWeek(raw.progress, undefined, legacy);
  const archives = normalizeArchives(raw.archives, legacy);
  const merged = includeActiveArchive(progress, archives[progress.weekId]);
  delete archives[progress.weekId];
  return { version: 2, progress: merged, archives };
}

export function makeBackup(progress, archives) {
  return normalizeBackup({ version: 2, progress, archives }, true);
}

function checkWeeks(backup, today) {
  // A real export from UTC+14 can already contain Monday while this device is on Sunday.
  const east = new Date(today.getTime() + 14 * 3600000);
  east.setUTCDate(east.getUTCDate() - (east.getUTCDay() + 6) % 7);
  const latest = east.toISOString().slice(0, 10);
  requireValue(backup.progress.weekId <= latest && Object.keys(backup.archives).every(id => id <= latest), '未来周次');
}

export function parseBackup(raw, today = new Date()) {
  requireValue(typeof raw === 'string', '文件内容');
  let value;
  try { value = JSON.parse(raw.replace(/^\uFEFF/, '')); }
  catch { throw new Error('无法读取 JSON，请选择完整的学习备份文件。'); }
  const backup = normalizeBackup(value);
  checkWeeks(backup, today);
  return backup;
}

function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

function *entries(week) {
  for (const field of fields) {
    for (const id of Object.keys(week[field] || {})) yield [field, id];
  }
  // An explicit revision without a value is a deletion in a versioned copy.
  for (const name of Object.keys(week.fieldVersions || {})) {
    const [field, id] = name.split('/');
    if (fields.includes(field) && !Object.hasOwn(week[field] || {}, id)) yield [field, id];
  }
}

function hasEntry(week, field, id) {
  return Object.hasOwn(week[field] || {}, id) || Object.hasOwn(week.fieldVersions || {}, field + '/' + id);
}

function revision(week, field, id) {
  return week.fieldVersions?.[field + '/' + id] ?? week.fieldBaseline ?? week.updatedAt ?? 0;
}

function copyWeek(week) {
  const copy = { ...week };
  for (const field of fields) copy[field] = { ...week[field] };
  if (week.fieldVersions) copy.fieldVersions = { ...week.fieldVersions };
  return copy;
}

function takeEntry(target, source, field, id, version) {
  if (Object.hasOwn(source[field] || {}, id)) target[field][id] = source[field][id];
  else delete target[field][id];
  target.fieldBaseline ??= target.updatedAt ?? 0;
  target.fieldVersions ??= {};
  target.fieldVersions[field + '/' + id] = version;
  target.updatedAt = Math.max(target.updatedAt || 0, version);
}

function keepActivity(target, source, keepLocalStreak = false) {
  const current = activityDay(target.lastActive);
  const other = activityDay(source.lastActive);
  if (other && (!current || other > current)) {
    target.lastActive = other;
    target.streak = source.streak || 0;
  } else if (current === other && (!keepLocalStreak || !current)) target.streak = Math.max(target.streak || 0, source.streak || 0);
}

// The atomic snapshot is a durable baseline. A normal save can overlay it one
// entry at a time, even when a different tab raced a write to the old document.
function overlayWeek(snapshot, live, includeOlderEntries = false) {
  if (!snapshot || !live) return live || snapshot;
  if (snapshot.weekId !== live.weekId) return snapshot.weekId > live.weekId ? snapshot : live;
  const merged = copyWeek(snapshot);
  for (const [field, id] of entries(live)) {
    const version = revision(live, field, id);
    if (hasEntry(snapshot, field, id)) {
      if (version <= revision(snapshot, field, id)) continue;
    } else if (!includeOlderEntries && version < (snapshot.fieldBaseline ?? 0)) continue;
    takeEntry(merged, live, field, id, version);
  }
  if (live.updatedAt !== undefined) merged.updatedAt = Math.max(merged.updatedAt || 0, live.updatedAt);
  if (live.archivedAt) merged.archivedAt = live.archivedAt;
  keepActivity(merged, live);
  return merged;
}

export function unionArchiveCopies(local, remote) {
  return overlayWeek(local, remote, true);
}

function includeActiveArchive(progress, archive) {
  if (!progress || !archive) return progress;
  const result = unionArchiveCopies(progress, archive);
  delete result.archivedAt;
  return result;
}

export function planRestore(current, incoming, today = new Date()) {
  const local = normalizeBackup(current, true);
  const imported = normalizeBackup(incoming);
  checkWeeks(imported, today);
  const available = { ...local.archives, [local.progress.weekId]: local.progress };
  const additions = { ...imported.archives, [imported.progress.weekId]: imported.progress };
  const blank = emptyProgress(today);
  const activeWeek = local.progress.weekId > blank.weekId ? local.progress.weekId : blank.weekId;
  const attemptWeeks = new Map();
  for (const week of Object.values(available)) {
    for (const [field, id] of entries(week)) if (field === 'attempts') attemptWeeks.set(id, week.weekId);
  }
  const weeks = [];
  let added = 0;
  let conflicts = 0;
  for (const id of Object.keys(additions).sort().reverse()) {
    const source = additions[id];
    const previous = available[id] || { ...blank, weekId: id };
    const merged = copyWeek(previous);
    const stats = { weekId: id, tasks: Object.keys(source.taskStatus).length, attempts: Object.keys(source.attempts).length, added: 0, conflicts: 0 };
    for (const [field, key] of entries(source)) {
      if (field === 'attempts' && attemptWeeks.has(key) && attemptWeeks.get(key) !== id) {
        stats.conflicts++;
      } else if (hasEntry(previous, field, key)) {
        if (!equal(previous[field][key], source[field][key])) stats.conflicts++;
      } else {
        // Restore is a local edit. A file from a fast clock must not mask a
        // racing journal on this device, or resurrect an older suppressed one.
        const version = Math.max(today.getTime(), (previous.updatedAt || 0) + 1, (previous.fieldBaseline || 0) + 1);
        takeEntry(merged, source, field, key, version);
        if (field === 'attempts') attemptWeeks.set(key, id);
        stats.added++;
      }
    }
    keepActivity(merged, source, true);
    if (!merged.archivedAt && source.archivedAt) merged.archivedAt = source.archivedAt;
    available[id] = merged;
    added += stats.added;
    conflicts += stats.conflicts;
    weeks.push(stats);
  }
  const progress = copyWeek(available[activeWeek] || blank);
  delete progress.archivedAt;
  const archives = {};
  for (const [id, week] of Object.entries(available)) {
    if (id === activeWeek) continue;
    archives[id] = week;
    if (id < activeWeek && !week.archivedAt && !local.archives[id] && !imported.archives[id]) {
      archives[id] = { ...week, archivedAt: today.toISOString() };
    }
    if (id < activeWeek) keepActivity(progress, week, true);
  }
  const backup = { version: 2, progress, archives };
  const changedArchives = Object.keys(archives).filter(id => !equal(archives[id], local.archives[id])).sort();
  const result = { backup, weeks, added, conflicts, changedArchives, changed: !equal(local, backup) };
  const from = { streak: local.progress.streak, lastActive: local.progress.lastActive };
  const to = { streak: progress.streak, lastActive: progress.lastActive };
  if (!equal(from, to)) result.activityChange = { from, to };
  return result;
}

// A single localStorage write commits every week. The old caches/journals
// remain usable after an interruption and keep their independent write keys.
export function applyRestore(storage, plan) {
  if (plan.changed) storage.setItem(RESTORE_KEY, JSON.stringify(plan.backup));
  return plan.backup;
}

let cachedRaw;
let cachedSnapshot;
function readSnapshot(storage) {
  const raw = storage?.getItem(RESTORE_KEY);
  if (!raw) return undefined;
  if (raw !== cachedRaw) {
    const snapshot = normalizeBackup(JSON.parse(raw));
    cachedRaw = raw;
    cachedSnapshot = snapshot;
  }
  return cachedSnapshot;
}

export function readRestoredProgress(storage, base) {
  const snapshot = readSnapshot(storage);
  if (base?.weekId) {
    const monday = weekId(base.weekId, true);
    if (monday !== base.weekId) base = { ...base, weekId: monday };
  }
  const current = overlayWeek(snapshot?.progress, base);
  if (!current) return current;
  // A historical local-UTC date or an export from another time zone can put
  // the active week in the archive. An unreadable archive cannot hide today's edits.
  let overlapping = snapshot?.archives[current.weekId];
  try { overlapping = unionArchiveCopies(overlapping, localArchives(storage)[current.weekId]); }
  catch { /* readArchives surfaces the error to a restore preview */ }
  return includeActiveArchive(current, overlapping);
}

// Keep the immutable restore snapshot in one place. Ordinary caches only need
// entries whose value, deletion, or individual revision changed since then.
function changesSince(baseline, week) {
  if (!baseline) return week;
  const delta = { weekId: week.weekId };
  for (const name of ['updatedAt', 'fieldBaseline', 'streak', 'lastActive', 'archivedAt']) {
    if (Object.hasOwn(week, name)) delta[name] = week[name];
  }
  for (const [field, id] of entries(week)) {
    const version = revision(week, field, id);
    if (hasEntry(baseline, field, id) && revision(baseline, field, id) === version
      && equal(baseline[field]?.[id], week[field]?.[id])) continue;
    if (Object.hasOwn(week[field] || {}, id)) {
      delta[field] ??= {};
      delta[field][id] = week[field][id];
    }
    delta.fieldVersions ??= {};
    delta.fieldVersions[field + '/' + id] = version;
  }
  return delta;
}

function savedWeek(snapshot, id) {
  return snapshot?.progress.weekId === id ? snapshot.progress : snapshot?.archives[id];
}

export function writeProgressCache(storage, progress) {
  if (!storage) return;
  const baseline = savedWeek(readSnapshot(storage), progress.weekId);
  storage.setItem(STORAGE_KEY, JSON.stringify(changesSince(baseline, progress)));
}

export function writeArchives(storage, archives) {
  const snapshot = readSnapshot(storage);
  if (!snapshot) {
    storage.setItem(ARCHIVES_KEY, JSON.stringify(archives));
    return;
  }
  const changes = {};
  for (const [id, week] of Object.entries(archives)) {
    if (equal(snapshot.archives[id], week)) continue;
    // Keep a calendar marker even when the archived snapshot week had no edits.
    changes[id] = changesSince(savedWeek(snapshot, id), week);
  }
  storage.setItem(ARCHIVES_KEY, JSON.stringify(changes));
}

let archiveRaw;
let archiveWeeks;
function localArchives(storage) {
  const raw = storage?.getItem(ARCHIVES_KEY);
  if (raw == null) return {};
  if (raw !== archiveRaw) {
    const normalized = normalizeArchives(JSON.parse(raw), true);
    archiveRaw = raw;
    archiveWeeks = normalized;
  }
  return archiveWeeks;
}

export function readArchives(storage) {
  const live = localArchives(storage);
  const snapshot = readSnapshot(storage);
  if (!snapshot) return { ...live };
  const archives = { ...snapshot.archives };
  // An older tab can roll over without knowing about the restore snapshot.
  // That week's restored entries must follow the ordinary cache into history.
  const previous = snapshot.progress;
  const stored = storage?.getItem(STORAGE_KEY);
  if (live[previous.weekId] || (stored && JSON.parse(stored)?.weekId > previous.weekId)) {
    archives[previous.weekId] = previous;
  }
  for (const [id, week] of Object.entries(live)) archives[id] = unionArchiveCopies(archives[id], week);
  return archives;
}
