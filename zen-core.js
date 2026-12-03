export const STORAGE_KEY = 'ielts-zen-progress-v1';
export const FIELD_PREFIX = STORAGE_KEY + ':field:';
const progressFields = new Set(['taskStatus', 'notes', 'extraTasks', 'dailyMoods']);

export function localDateId(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getWeekId(date = new Date()) {
  const monday = new Date(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return localDateId(monday);
}

export function emptyProgress(date = new Date()) {
  return { weekId: getWeekId(date), taskStatus: {}, notes: {}, extraTasks: {}, dailyMoods: {}, streak: 0, lastActive: null };
}

function applyField(progress, field, id, record) {
  const name = field + '/' + id;
  // Older snapshots only have a document timestamp. Keep that baseline for
  // untouched fields once the first individual revision is recorded.
  const baseline = progress.fieldBaseline ?? progress.updatedAt ?? 0;
  if (record.updatedAt < (progress.fieldVersions?.[name] ?? baseline)) return progress;
  const next = {
    ...progress,
    [field]: { ...progress[field], [id]: record.value },
    updatedAt: Math.max(progress.updatedAt || 0, record.updatedAt),
    fieldBaseline: baseline,
    fieldVersions: { ...progress.fieldVersions, [name]: record.updatedAt },
  };
  return keepLatestActivity(next, record.activity);
}

function keepLatestActivity(progress, other) {
  const otherDay = activeDay(other?.lastActive);
  if (!otherDay) return progress;
  const previousDay = activeDay(progress.lastActive);
  if (previousDay && previousDay > otherDay) return progress;
  const streak = previousDay === otherDay ? Math.max(progress.streak || 0, other.streak || 0) : other.streak;
  return { ...progress, streak, lastActive: otherDay };
}

export function mergeProgressCopies(a, b) {
  if (!a || !b) return a || b || emptyProgress();
  if (a.weekId !== b.weekId) return a.weekId > b.weekId ? a : b;
  const latest = (a.updatedAt || 0) >= (b.updatedAt || 0) ? a : b;
  if (!a.fieldVersions || !b.fieldVersions) return latest;
  // The later legacy baseline includes all fields, even those without an
  // individual revision. Overlay newer explicit revisions from the other copy.
  let result = a.fieldBaseline === b.fieldBaseline ? latest : a.fieldBaseline > b.fieldBaseline ? a : b;
  const other = result === a ? b : a;
  for (const [name, updatedAt] of Object.entries(other.fieldVersions)) {
    if (updatedAt <= (result.fieldVersions[name] ?? result.fieldBaseline ?? 0)) continue;
    const [field, id] = name.split('/');
    if (progressFields.has(field) && Object.hasOwn(other[field] || {}, id)) {
      result = applyField(result, field, id, { updatedAt, value: other[field][id] });
    }
  }
  return keepLatestActivity({ ...result, updatedAt: latest.updatedAt || 0 }, other);
}

// Each editable entry has its own durable key. A racing or interrupted write
// of the backwards-compatible document cache can always be reconstructed.
export function mergeStoredFields(storage, base) {
  let progress = base;
  for (let i = 0; storage && i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(FIELD_PREFIX)) continue;
    const [field, id] = key.slice(FIELD_PREFIX.length).split('/');
    if (!progressFields.has(field) || !id) continue;
    let record;
    try { record = JSON.parse(storage.getItem(key)); } catch { continue; }
    if (record?.weekId === base.weekId && Number.isFinite(record.updatedAt)) {
      progress = applyField(progress, field, id, record);
    }
  }
  return progress;
}

export function readProgress(storage, fallback) {
  let stored;
  try { stored = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null'); } catch { /* use the in-memory copy */ }
  const base = mergeProgressCopies(stored && { ...emptyProgress(), ...stored }, fallback);
  return mergeStoredFields(storage, base);
}

export function saveProgressField(storage, fallback, field, id, value) {
  const current = readProgress(storage, fallback);
  const record = { weekId: current.weekId, updatedAt: Math.max(Date.now(), (current.updatedAt || 0) + 1), value };
  if (field === 'taskStatus') {
    if (value === 'completed') record.activity = completionStreak(current.streak, current.lastActive);
    else if (current.lastActive) record.activity = { streak: current.streak, lastActive: current.lastActive };
  }
  storage?.setItem(FIELD_PREFIX + field + '/' + id, JSON.stringify(record));
  const next = applyField(current, field, id, record);
  storage?.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

// The comparison and save of a note must be one operation across tabs. For
// plain HTTP origins without Web Locks, IndexedDB can serialize the callbacks.
export async function withNoteLock(taskId, save) {
  if (globalThis.navigator?.locks) return navigator.locks.request(FIELD_PREFIX + 'notes/' + taskId, save);
  // No shared storage means edits live in this tab's in-memory copy.
  try { if (!globalThis.localStorage) return save(); } catch { return save(); }
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('ielts-zen-note-lock', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('notes');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('notes', 'readwrite');
      transaction.objectStore('notes').get(taskId).onsuccess = () => {
        try { save(); } catch (error) { transaction.abort(); reject(error); }
      };
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    };
  });
}

export function rolloverProgress(data, date = new Date()) {
  const weekId = getWeekId(date);
  if (!data.weekId || data.weekId >= weekId) return { progress: { ...data, weekId: data.weekId || weekId }, archive: null };
  return {
    archive: { ...data, archivedAt: date.toISOString() },
    progress: { ...data, weekId, taskStatus: {}, notes: {}, extraTasks: {}, dailyMoods: {}, fieldBaseline: 0, fieldVersions: {} },
  };
}

export function refreshProgressWeek(storage, previous, pending, date = new Date()) {
  let current;
  try { current = readProgress(storage, previous); } catch { current = previous; }
  const { progress, archive } = rolloverProgress(current, date);
  if (archive) pending = { ...pending, [archive.weekId]: archive };
  if (Object.keys(pending).length) {
    try {
      const archives = JSON.parse(storage.getItem('ielts-zen-archives') || '{}');
      for (const [week, item] of Object.entries(pending)) archives[week] = mergeProgressCopies(item, archives[week]);
      storage.setItem('ielts-zen-archives', JSON.stringify(archives));
      // Replace the old week only after its archive is durable. Retain both
      // in memory if either write fails so export and retry see all edits.
      storage.setItem(STORAGE_KEY, JSON.stringify(progress));
      pending = {};
    } catch { /* retry both writes on the next check */ }
  }
  return { progress, archive, pending };
}

function calendarDay(dateId) {
  const [year, month, day] = dateId.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86400000;
}

function activeDay(value) {
  if (!value) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : localDateId(new Date(value));
}

export function completionStreak(streak, lastActive, date = new Date()) {
  const today = localDateId(date);
  const previous = activeDay(lastActive);
  if (previous === today) return { streak, lastActive: today };
  const gap = previous ? calendarDay(today) - calendarDay(previous) : Infinity;
  return { streak: gap === 1 ? streak + 1 : 1, lastActive: today };
}

export function daysUntil(dateId, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateId || '')) return null;
  return Math.max(0, calendarDay(dateId) - calendarDay(localDateId(now)));
}

export function remainingSeconds(deadline, now = Date.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
