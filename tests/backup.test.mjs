import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../zen-core.js';
import * as api from '../backup.js';
const today = new Date(2026, 11, 3, 12);
const monday = '2026-11-30';
const lastWeek = '2026-11-23';
const priorWeek = '2026-11-16';
const week = (weekId = monday, data = {}) => ({ weekId, taskStatus: {}, notes: {}, dailyMoods: {}, extraTasks: {}, attempts: {}, streak: 0, lastActive: null, ...data });
const backup = (progress = week(), archives = {}) => ({ version: 2, progress, archives });
const parse = value => api.parseBackup(JSON.stringify(value), today);
const plan = (local, incoming) => api.planRestore(local, incoming, today);
const attempt = (data = {}) => ({ id: 'a-1', cardId: 'read-marie-curie', cardVersion: 1, skill: '阅读', taskType: '判断题', scope: '专项', title: '阅读训练', date: '2026-12-03', createdAt: Date.parse('2026-12-03T12:00Z'), reviewDate: '2026-12-06', correct: 2, total: 3, error: '区分 False 和 Not Given', answers: { q1: 'True', evidence: 'Para 3' }, ...data });

function memoryStorage() {
  const data = new Map();
  return { get length() { return data.size; }, key: i => [...data.keys()][i], getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

test('exports a versioned portable document and round-trips every learning field', () => {
  const progress = week(monday, { taskStatus: { mon_1: null }, notes: { mon_1: '粘贴的笔记\n第二行' }, attempts: { 'a-1': attempt() }, updatedAt: 150, fieldBaseline: 100, fieldVersions: { 'notes/mon_1': 130, 'attempts/a-1': 150 } });
  const archives = { [lastWeek]: week(lastWeek, { dailyMoods: { 2: '😊' }, extraTasks: { 2: '留存的复盘' }, archivedAt: '2026-11-30T04:00:00.000Z' }) };
  const emitted = api.makeBackup(progress, archives);
  assert.deepEqual(emitted, backup(progress, archives));
  assert.deepEqual(parse(emitted), emitted);
});

test('accepts real unversioned and v1 exports, archived weeks without an embedded id, and historical activity timestamps', () => {
  for (const version of [undefined, 1]) {
    const old = parse({ version, progress: { weekId: monday, taskStatus: { mon_1: null }, lastActive: 'Wed Dec 02 2026', streak: 4 }, archives: { [lastWeek]: { notes: { thu_1: '长笔记'.repeat(18000) }, archivedAt: '2026-11-30T11:11:12Z' } } });
    assert.equal(old.version, 2);
    assert.deepEqual(old.progress.attempts, {});
    assert.equal(old.progress.lastActive, '2026-12-02');
    assert.equal(old.progress.streak, 4);
    assert.equal(old.progress.taskStatus.mon_1, null);
    assert.equal(old.archives[lastWeek].weekId, lastWeek);
    assert.equal(old.archives[lastWeek].notes.thu_1.length, 54000);
  }
  const earlyWeek = parse({ progress: { weekId: monday }, archives: { '2026-11-22': { weekId: '2026-11-22', notes: { tue_1: 'UTC-shifted Monday' } } } });
  assert.equal(earlyWeek.archives[lastWeek].notes.tue_1, 'UTC-shifted Monday');
});

test('rejects unrecognized and malformed files, invalid dates, revisions, status and attempt payloads', () => {
  const withAttempt = data => backup(week(monday, { attempts: { 'a-1': attempt(data) } }));
  const invalid = [null, [], {}, { version: 3, progress: week(), archives: {} }, { ...backup(), version: '2' },
    { progress: null, archives: {} }, { progress: week(), archives: [] }, backup(week('2026-02-30')), backup(week('2026-11-25')),
    backup(week('2026-12-07')), backup(week(monday, { lastActive: '2026-02-30' })), backup(week(monday, { updatedAt: -1 })),
    backup(week(monday, { taskStatus: { mon_1: 'finished' } })), backup(week(monday, { notes: [] })), backup(week(monday, { notes: { mon_1: {} } })),
    backup(week(monday, { dailyMoods: { 8: '😊' } })), backup(week(monday, { fieldVersions: { 'notes/mon_1': 'never' } })),
    backup(week(monday, { fieldVersions: { 'notes/a/b': 6 } })), backup(week(monday, { fieldVersions: { 'unknown/k': 6 } })),
    backup(week(), { [lastWeek]: week(priorWeek) }), withAttempt({ id: 'other-id' }), withAttempt({ cardVersion: 0 }),
    withAttempt({ date: '2026-11-22' }), withAttempt({ createdAt: -1 }), withAttempt({ reviewDate: '2026-11-99' }), withAttempt({ correct: 4 }),
    withAttempt({ correct: 0.5 }), withAttempt({ total: 0 }), withAttempt({ answers: { q1: { text: 'nested' } } }), withAttempt({ feedback: 'AI score' }),
    backup(week(monday, { notes: JSON.parse('{"__proto__":"unsafe"}') }))];
  for (const sample of invalid) assert.throws(() => parse(sample), Error, JSON.stringify(sample));
  assert.throws(() => api.parseBackup('{', today), Error);
});

test('restores a real pretty-printed app export whose UTF-8 size exceeds five MiB', () => {
  const note = '练'.repeat(2 * 1024 * 1024);
  const original = api.makeBackup(week(monday, { notes: { tue_2: note } }), {});
  const raw = JSON.stringify(original, null, 2);
  assert.ok(Buffer.byteLength(raw, 'utf8') > 5 * 1024 * 1024);
  const storage = memoryStorage();
  api.applyRestore(storage, plan(backup(), api.parseBackup(raw, today)));
  const exportedAgain = api.makeBackup(core.readProgress(storage), api.readArchives(storage));
  assert.equal(exportedAgain.progress.notes.tue_2, note);
});

test('an explicit pending status from a legacy copy has the same meaning as an undone task', () => {
  const local = backup(week(monday, { taskStatus: { mon_1: null } }));
  const imported = parse({ progress: week(monday, { taskStatus: { mon_1: 'pending' } }), archives: {} });
  assert.equal(imported.progress.taskStatus.mon_1, null);
  assert.equal(plan(local, imported).conflicts, 0);
  assert.equal(plan(local, imported).changed, false);
});

test('practice outcomes match the skill and scheduled reviews follow the attempt', () => {
  const file = data => backup(week(monday, { attempts: { 'a-1': attempt(data) } }));
  for (const fields of [
    { skill: '写作', feedback: '自评' }, { skill: '口语', correct: undefined, total: undefined },
    { skill: '阅读', total: undefined, correct: undefined }, { skill: '听力', feedback: '教师反馈' },
    { reviewDate: '2026-12-03' }, { reviewDate: '2026-12-02' },
  ]) assert.throws(() => parse(file(fields)), Error);
  const futureCard = { cardId: 'older-card-set', cardVersion: 20, scope: '整套', skill: '口语', total: undefined, correct: undefined, feedback: '教师反馈' };
  assert.equal(parse(file(futureCard)).progress.attempts['a-1'].scope, '整套');
});

test('previews changed activity even without new field entries and keeps the local streak on the same day', () => {
  const local = backup(week(monday, { streak: 3, lastActive: '2026-12-01' }));
  const conflict = plan(local, backup(week(monday, { streak: 20, lastActive: '2026-12-01' })));
  assert.equal(conflict.changed, false);
  assert.equal(conflict.activityChange, undefined);
  const moreRecent = plan(local, backup(week(monday, { streak: 4, lastActive: '2026-12-02' })));
  assert.deepEqual(moreRecent.activityChange, { from: { streak: 3, lastActive: '2026-12-01' }, to: { streak: 4, lastActive: '2026-12-02' } });
  assert.equal(moreRecent.added, 0);
  const archived = plan(local, backup(week(lastWeek, { streak: 1, lastActive: lastWeek })));
  assert.deepEqual(archived.changedArchives, [lastWeek]);
  assert.equal(archived.activityChange, undefined);
});

test('a racing local edit to an imported entry wins even when the other device clock ran ahead', () => {
  const localVersion = today.getTime() - 1000;
  const original = week(monday, { notes: { mon_1: 'unchanged' }, updatedAt: localVersion });
  const incoming = backup(week(monday, { notes: { thu_1: 'file' }, updatedAt: today.getTime() + 86400000 }));
  const storage = memoryStorage();
  storage.setItem(core.STORAGE_KEY, JSON.stringify(original));
  const preview = plan(backup(original), incoming);
  storage.setItem(core.FIELD_PREFIX + 'notes/thu_1', JSON.stringify({ weekId: monday, updatedAt: today.getTime(), value: 'written during restore' }));
  api.applyRestore(storage, preview);
  assert.equal(core.readProgress(storage).notes.thu_1, 'written during restore');
});

test('preview is read-only, local conflicts and tombstones win, added revisions survive old per-entry writes', () => {
  const storage = memoryStorage();
  const current = backup(week(monday, { taskStatus: { mon_1: null }, notes: { mon_1: '本地', tue_2: '' }, updatedAt: 20, fieldBaseline: 15, fieldVersions: { 'taskStatus/mon_1': 20, 'notes/deleted': 17 } }));
  const incoming = backup(week(monday, { taskStatus: { mon_1: 'completed', tue_1: 'skipped' }, notes: { mon_1: '备份', tue_2: '已删除的文字', deleted: '先前内容', wed_1: '新增' }, updatedAt: 100, fieldBaseline: 1, fieldVersions: { 'notes/mon_1': 100 } }));
  storage.setItem(core.STORAGE_KEY, JSON.stringify(current.progress));
  storage.setItem(core.FIELD_PREFIX + 'notes/wed_1', JSON.stringify({ weekId: monday, updatedAt: 14, value: '已失效的旧日志' }));
  const before = structuredClone({ current, incoming });
  const preview = plan(current, incoming);
  assert.equal(preview.added, 2);
  assert.equal(preview.conflicts, 4);
  assert.equal(preview.changed, true);
  assert.deepEqual(preview.weeks, [{ weekId: monday, tasks: 2, attempts: 0, added: 2, conflicts: 4 }]);
  assert.equal(storage.getItem(api.RESTORE_KEY), null);
  assert.deepEqual({ current, incoming }, before);
  api.applyRestore(storage, preview);
  const restored = api.readRestoredProgress(storage, current.progress);
  assert.deepEqual(core.mergeStoredFields(storage, restored).notes, { mon_1: '本地', tue_2: '', wed_1: '新增' });
  assert.equal(restored.taskStatus.mon_1, null);
  assert.ok(restored.fieldVersions['notes/wed_1'] > 15);
  assert.equal(restored.fieldVersions['notes/deleted'], 17);
  assert.deepEqual(plan(preview.backup, incoming).backup, preview.backup);
  assert.equal(plan(preview.backup, incoming).changed, false);
});

test('files an old active week with historical archives, keeps local archives, and carries the latest activity and its matching streak', () => {
  const current = backup(week(monday, { notes: { thu_1: '本周' }, lastActive: '2026-12-02', streak: 2 }), { [lastWeek]: week(lastWeek, { notes: { mon_1: '本机' } }) });
  const incoming = backup(week(lastWeek, { notes: { mon_1: '另一份', tue_2: '合并' }, streak: 9, lastActive: '2026-11-27' }), { [priorWeek]: week(priorWeek, { extraTasks: { 3: '早期复盘' } }) });
  const result = plan(current, incoming);
  assert.deepEqual(result.weeks.map(entry => entry.weekId), [lastWeek, priorWeek]);
  assert.equal(result.backup.progress.weekId, monday);
  assert.deepEqual(result.backup.progress.notes, current.progress.notes);
  assert.equal(result.backup.progress.streak, 2);
  assert.equal(result.backup.archives[lastWeek].streak, 9);
  assert.deepEqual(result.backup.archives[lastWeek].notes, { mon_1: '本机', tue_2: '合并' });
  assert.deepEqual(result.backup.archives[priorWeek].extraTasks, { 3: '早期复盘' });
  assert.deepEqual(plan(result.backup, incoming).backup, result.backup);
  const emptyDevice = plan(backup(), incoming);
  assert.equal(emptyDevice.backup.progress.lastActive, '2026-11-27');
  assert.equal(emptyDevice.backup.progress.streak, 9);
});

test('unions attempt ids, deduplicates equal records independent of key order, and keeps a local attempt with a colliding id', () => {
  const localRecord = attempt();
  const current = backup(week(monday, { attempts: { 'a-1': localRecord } }));
  const repeated = attempt({ answers: { evidence: 'Para 3', q1: 'True' } });
  const second = attempt({ id: 'a-2', cardVersion: 4, reviewDate: null });
  const combined = plan(current, backup(week(monday, { attempts: { 'a-1': repeated, 'a-2': second } })));
  assert.equal(combined.added, 1);
  assert.equal(combined.conflicts, 0);
  assert.deepEqual(combined.backup.progress.attempts, { 'a-1': localRecord, 'a-2': second });
  const divergent = plan(combined.backup, backup(week(monday, { attempts: { 'a-1': attempt({ error: 'other' }) } })));
  assert.equal(divergent.conflicts, 1);
  assert.equal(divergent.changed, false);
  assert.deepEqual(divergent.backup.progress.attempts['a-1'], localRecord);
  const identityInAnotherWeek = plan(current, backup(week(lastWeek, { attempts: { 'a-1': attempt({ date: lastWeek }) } })));
  assert.equal(identityInAnotherWeek.conflicts, 1);
  assert.deepEqual(identityInAnotherWeek.backup.archives[lastWeek].attempts, {});
});

test('a quota error preserves the last successful restore, current cache, archives, and independent local edit', () => {
  const storage = memoryStorage();
  const original = week(monday, { notes: { thu_1: 'local' } });
  storage.setItem(core.STORAGE_KEY, JSON.stringify(original));
  storage.setItem('ielts-zen-archives', JSON.stringify({ [priorWeek]: week(priorWeek) }));
  const first = plan(backup(original), backup(week(monday, { notes: { tue_1: 'restored' } }), { [lastWeek]: week(lastWeek, { notes: { mon_1: 'archive' } }) }));
  api.applyRestore(storage, first);
  const priorSnapshot = storage.getItem(api.RESTORE_KEY);
  const recordKey = core.FIELD_PREFIX + 'notes/wed_1';
  storage.setItem(recordKey, JSON.stringify({ weekId: monday, updatedAt: 500, value: 'other tab' }));
  const next = plan(first.backup, backup(week(monday, { dailyMoods: { 3: '😊' } })));
  const keysWritten = [];
  storage.setItem = key => { keysWritten.push(key); throw Error('quota'); };
  assert.throws(() => api.applyRestore(storage, next), /quota/);
  assert.deepEqual(keysWritten, [api.RESTORE_KEY]);
  assert.equal(storage.getItem(api.RESTORE_KEY), priorSnapshot);
  assert.deepEqual(JSON.parse(storage.getItem(core.STORAGE_KEY)), original);
  assert.deepEqual(core.mergeStoredFields(storage, api.readRestoredProgress(storage, original)).notes, { thu_1: 'local', tue_1: 'restored', wed_1: 'other tab' });
  assert.deepEqual(Object.keys(api.readArchives(storage)).sort(), [priorWeek, lastWeek]);
  assert.deepEqual(api.readArchives(storage)[lastWeek].notes, { mon_1: 'archive' });
});

test('subsequent local revisions, rollover and archive writes take effect while older restored data stays accessible', () => {
  const storage = memoryStorage();
  assert.equal(api.readRestoredProgress(storage), undefined);
  const imported = plan(backup(), backup(week(monday, { taskStatus: { mon_1: 'completed' }, notes: { tue_1: 'restored' } })));
  api.applyRestore(storage, imported);
  const first = api.readRestoredProgress(storage);
  const newer = core.saveProgressField(null, first, 'notes', 'tue_1', 'newer');
  assert.deepEqual(api.readRestoredProgress(storage, newer).notes, newer.notes);
  const rolled = core.rolloverProgress(newer, new Date(2026, 11, 7, 11));
  storage.setItem('ielts-zen-archives', JSON.stringify({ [monday]: rolled.archive }));
  storage.setItem(core.STORAGE_KEY, JSON.stringify(rolled.progress));
  assert.deepEqual(api.readRestoredProgress(storage, rolled.progress).notes, {});
  assert.equal(api.readArchives(storage)[monday].notes.tue_1, 'newer');
  assert.equal(api.readArchives(storage)[monday].taskStatus.mon_1, 'completed');
});

test('archive merging preserves unique fields from a legacy cloud document even below the local baseline', () => {
  const local = week(lastWeek, { notes: { a: 'local', overlap: 'local wins tie' }, updatedAt: 30, fieldBaseline: 20, fieldVersions: { 'notes/overlap': 10, 'notes/removed': 20 } });
  const remote = week(lastWeek, { notes: { b: 'remote only', overlap: 'remote', removed: 'old' }, updatedAt: 10 });
  const merged = api.unionArchiveCopies(local, remote);
  assert.deepEqual(merged.notes, { a: 'local', overlap: 'local wins tie', b: 'remote only' });
  assert.equal(merged.fieldVersions['notes/removed'], 20);
  assert.equal(merged.fieldVersions['notes/b'], 10);
  const storage = memoryStorage();
  const installed = plan(backup(week(), { [lastWeek]: local }), backup(week(monday, { extraTasks: { 1: 'current change' } })));
  api.applyRestore(storage, installed);
  api.writeArchives(storage, { [lastWeek]: merged });
  assert.deepEqual(api.readArchives(storage)[lastWeek].notes, merged.notes);
});

test('large restored weeks can still be edited, rolled over and reloaded without paying twice for the snapshot', () => {
  const chars = 5 * 1024 * 1024;
  const storage = memoryStorage();
  storage.removeItem = () => {};
  const set = storage.setItem;
  storage.setItem = (key, value) => {
    let used = key.length + value.length;
    for (let index = 0; index < storage.length; index++) {
      const existing = storage.key(index);
      if (existing !== key) used += existing.length + storage.getItem(existing).length;
    }
    if (used > chars) throw Error('quota');
    set(key, value);
  };
  const note = '练'.repeat(3 * 1024 * 1024);
  const initial = plan(backup(), backup(week(monday, { notes: { thu_1: note } })));
  api.applyRestore(storage, initial);
  const changed = core.saveProgressField(storage, initial.backup.progress, 'notes', 'tue_1', '本周补记');
  assert.ok(storage.getItem(core.STORAGE_KEY).length < 2000);
  const nextMonday = new Date(2026, 11, 7, 11);
  const next = core.refreshProgressWeek(storage, changed, {}, nextMonday);
  assert.deepEqual(next.pending, {});
  assert.equal(core.readProgress(storage).weekId, '2026-12-07');
  assert.equal(api.readArchives(storage)[monday].notes.thu_1, note);
  assert.equal(api.readArchives(storage)[monday].notes.tue_1, '本周补记');
  const updated = core.saveProgressField(storage, next.progress, 'notes', 'tue_1', '新周记录');
  assert.deepEqual(core.readProgress(storage).notes, updated.notes);
  assert.ok(storage.getItem('ielts-zen-archives').length < 2000);
  const third = core.refreshProgressWeek(storage, updated, {}, new Date(2026, 11, 14, 12));
  assert.deepEqual(third.pending, {});
  assert.equal(api.readArchives(storage)['2026-12-07'].notes.tue_1, '新周记录');
});

test('sparse current/archived caches retain explicit tombstones and independent revisions', () => {
  const storage = memoryStorage();
  const initial = plan(backup(), backup(week(monday, { notes: { tue_2: 'remove' } })));
  api.applyRestore(storage, initial);
  const saved = initial.backup.progress;
  const deleted = { ...saved, notes: {}, fieldVersions: { 'notes/tue_2': saved.updatedAt + 1 }, updatedAt: saved.updatedAt + 1 };
  api.writeProgressCache(storage, deleted);
  assert.deepEqual(core.readProgress(storage).notes, {});
  const archived = { ...deleted, archivedAt: '2026-12-07T12:00:00.000Z' };
  api.writeArchives(storage, { [monday]: archived });
  api.writeProgressCache(storage, week('2026-12-07'));
  assert.deepEqual(api.readArchives(storage)[monday].notes, {});
  assert.equal(api.readArchives(storage)[monday].fieldVersions['notes/tue_2'], saved.updatedAt + 1);
});

test('a Shanghai legacy UTC Sunday and its active local Monday are combined for the planner and exported only once', () => {
  const storage = memoryStorage();
  const current = week(monday, { notes: { mon_1: '本周本机' }, updatedAt: 50 });
  const legacyArchive = { '2026-11-29': { notes: { mon_1: '较早的记录', mon_2: '早晨的专项' }, taskStatus: { mon_2: 'completed' }, updatedAt: 10, archivedAt: '2026-11-30T03:00:00.000Z' } };
  storage.setItem(core.STORAGE_KEY, JSON.stringify(current));
  storage.setItem('ielts-zen-archives', JSON.stringify(legacyArchive));
  const progress = core.readProgress(storage);
  assert.deepEqual(progress.notes, { mon_1: '本周本机', mon_2: '早晨的专项' });
  assert.equal(progress.taskStatus.mon_2, 'completed');
  assert.equal(progress.archivedAt, undefined);
  const emitted = api.makeBackup(current, legacyArchive);
  assert.deepEqual(emitted.progress.notes, progress.notes);
  assert.deepEqual(emitted.archives, {});
  assert.deepEqual(parse(emitted), emitted);
});

test('a Monday backup from an eastern time zone waits for local Monday; a week beyond every time zone is rejected', () => {
  const previousTimeZone = process.env.TZ;
  process.env.TZ = 'America/Halifax';
  try {
    const sunday = new Date('2026-12-06T18:00:00Z'); // Monday in Shanghai.
    const next = new Date('2026-12-07T13:00:00Z');
    const fromShanghai = backup(week('2026-12-07', { notes: { mon_1: '周一早晨的记录' }, lastActive: '2026-12-07', streak: 3 }));
    const raw = JSON.stringify(fromShanghai);
    assert.throws(() => api.parseBackup(raw, new Date('2026-12-06T08:00:00Z')));
    const parsed = api.parseBackup(raw, sunday);
    const restored = api.planRestore(backup(), parsed, sunday);
    assert.deepEqual(restored.backup.progress.notes, {});
    assert.equal(restored.backup.progress.lastActive, null);
    assert.deepEqual(restored.backup.archives['2026-12-07'].notes, fromShanghai.progress.notes);
    const storage = memoryStorage();
    api.applyRestore(storage, restored);
    const rolled = core.refreshProgressWeek(storage, core.readProgress(storage), {}, next);
    assert.deepEqual(rolled.progress.notes, fromShanghai.progress.notes);
    assert.equal(rolled.progress.streak, 3);
    assert.deepEqual(core.readProgress(storage).notes, rolled.progress.notes);
    const exported = api.makeBackup(rolled.progress, api.readArchives(storage));
    assert.equal(exported.archives['2026-12-07'], undefined);
    assert.equal(exported.progress.weekId, '2026-12-07');
  } finally {
    if (previousTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousTimeZone;
  }
});
