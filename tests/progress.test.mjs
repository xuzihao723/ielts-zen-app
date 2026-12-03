import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../zen-core.js';

function memoryStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index],
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}

test('concurrent whole-document cache writes cannot erase edits to independent entries', () => {
  const storage = memoryStorage();
  const initial = { ...core.emptyProgress(), notes: { tue_1: 'old note' }, updatedAt: 8 };
  storage.setItem(core.STORAGE_KEY, JSON.stringify(initial));
  const write = storage.setItem;
  let interrupted = false;
  storage.setItem = (key, value) => {
    if (key === core.STORAGE_KEY && !interrupted) {
      interrupted = true;
      core.saveProgressField(storage, initial, 'taskStatus', 'tue_1', 'completed');
      core.saveProgressField(storage, initial, 'dailyMoods', '2', 'happy');
    }
    write(key, value);
  };
  core.saveProgressField(storage, initial, 'taskStatus', 'mon_1', 'completed');
  const fresh = core.readProgress(storage, core.emptyProgress());
  assert.deepEqual(fresh.taskStatus, { mon_1: 'completed', tue_1: 'completed' });
  assert.deepEqual(fresh.dailyMoods, { 2: 'happy' });
  assert.deepEqual(fresh.notes, initial.notes);
  assert.equal(fresh.streak, 1);
});

test('independent practice attempts survive a stale cache, archive once, and leave the new week empty', () => {
  const storage = memoryStorage();
  const sunday = new Date(2026, 11, 6, 12);
  const base = core.emptyProgress(sunday);
  const first = { id: 'a', date: '2026-12-06', cardId: 'listening', reviewDate: '2026-12-09' };
  const second = { id: 'b', date: '2026-12-06', cardId: 'reading', reviewDate: null };
  core.saveProgressField(storage, base, 'attempts', first.id, first);
  core.saveProgressField(storage, base, 'attempts', second.id, second);
  storage.setItem(core.STORAGE_KEY, JSON.stringify(base));
  const sundayProgress = core.readProgress(storage, base);
  assert.deepEqual(sundayProgress.attempts, { a: first, b: second });
  assert.equal(sundayProgress.streak, 0);
  const next = core.refreshProgressWeek(storage, sundayProgress, {}, new Date(2026, 11, 7, 9));
  assert.deepEqual(next.progress.attempts, {});
  assert.deepEqual(JSON.parse(storage.getItem('ielts-zen-archives'))[base.weekId].attempts, { a: first, b: second });
  assert.equal(storage.getItem(core.FIELD_PREFIX + 'attempts/a'), null);
});

test('a stale incoming cloud snapshot cannot remove a local edit; a newer edit to the same field can replace it', () => {
  const storage = memoryStorage();
  const initial = core.emptyProgress();
  const local = core.saveProgressField(storage, initial, 'notes', 'mon_1', 'local note');
  assert.equal(core.mergeStoredFields(storage, initial).notes.mon_1, 'local note');
  const remote = { ...initial, notes: { mon_1: 'newer cloud note' }, updatedAt: local.updatedAt + 1 };
  assert.equal(core.mergeStoredFields(storage, remote).notes.mon_1, 'newer cloud note');
  const nextWeek = { ...initial, weekId: '2099-01-05' };
  assert.deepEqual(core.mergeStoredFields(storage, nextWeek).notes, {});
});

test('an already accepted cloud edit survives a newer document with a stale version of that entry', () => {
  const storage = memoryStorage();
  const local = core.saveProgressField(storage, core.emptyProgress(), 'notes', 'mon_1', 'first local note');
  const time = local.updatedAt;
  const accepted = { ...local, notes: { mon_1: 'accepted newer note' }, updatedAt: time + 2, fieldVersions: { 'notes/mon_1': time + 2 } };
  storage.setItem(core.STORAGE_KEY, JSON.stringify(accepted));
  const incoming = { ...local, dailyMoods: { 1: 'happy' }, updatedAt: time + 3, fieldVersions: { 'notes/mon_1': time - 1, 'dailyMoods/1': time + 3 } };
  const merged = core.readProgress(storage, incoming);
  assert.equal(merged.notes.mon_1, 'accepted newer note');
  assert.deepEqual(merged.dailyMoods, incoming.dailyMoods);
  assert.equal(merged.updatedAt, time + 3);
});

test('a later skip still remembers the check-in after a stale cache write', () => {
  const storage = memoryStorage();
  const initial = core.emptyProgress();
  const checked = core.saveProgressField(storage, initial, 'taskStatus', 'mon_1', 'completed');
  core.saveProgressField(storage, checked, 'taskStatus', 'mon_1', 'skipped');
  storage.setItem(core.STORAGE_KEY, JSON.stringify(initial));
  const restored = core.readProgress(storage, initial);
  assert.equal(restored.taskStatus.mon_1, 'skipped');
  assert.equal(restored.streak, 1);
  assert.equal(restored.lastActive, checked.lastActive);
});

test('failed archive or current-week writes retain both weeks until the next successful save', () => {
  const monday = new Date(2026, 9, 5, 12);
  for (const failingKey of ['ielts-zen-archives', core.STORAGE_KEY]) {
    const storage = memoryStorage();
    const old = { ...core.emptyProgress(new Date(2026, 8, 28)), notes: { sun_1: 'last week' } };
    storage.setItem(core.STORAGE_KEY, JSON.stringify(old));
    const save = storage.setItem;
    storage.setItem = (key, value) => { if (key === failingKey) throw Error('quota'); save(key, value); };
    assert.equal(core.readProgress(storage).weekId, old.weekId, 'cold start loads the legacy week');
    const rollover = core.refreshProgressWeek(storage, old, {}, monday);
    assert.equal(rollover.pending[old.weekId].notes.sun_1, 'last week');
    assert.equal(rollover.progress.weekId, '2026-10-05');
    assert.equal(core.readProgress(storage, rollover.progress).weekId, '2026-10-05');
    const inMemory = core.saveProgressField(null, rollover.progress, 'notes', 'mon_1', 'new week');
    storage.setItem = save;
    const retry = core.refreshProgressWeek(storage, inMemory, rollover.pending, monday);
    assert.deepEqual(retry.pending, {});
    assert.equal(core.readProgress(storage).notes.mon_1, 'new week');
    assert.equal(JSON.parse(storage.getItem('ielts-zen-archives'))[old.weekId].notes.sun_1, 'last week');
  }
});
