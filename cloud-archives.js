const prefix = 'ielts-zen-archive-upload:';

// Acknowledge individual requests. A second tab may queue the same week while a write is in flight.
export function queueArchiveUpload(storage, weekId) {
  const token = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const key = prefix + weekId + '/' + token;
  storage.setItem(key, weekId);
  return { key, weekId };
}

export function archiveUploads(storage) {
  const requests = [];
  for (let i = 0; storage && i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(prefix)) requests.push({ key, weekId: storage.getItem(key) });
  }
  return requests;
}

export function acknowledgeUploads(storage, requests) {
  for (const { key } of requests) storage.removeItem(key);
}
