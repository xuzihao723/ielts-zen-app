import { expect, test } from '@playwright/test';

// Serve just the Firebase interfaces the app consumes, keeping remote state across reloads.
const scripts = {
  app: 'export const initializeApp = () => ({});',
  auth: `export const getAuth = () => ({});
    export const signInAnonymously = async () => {};
    export const onAuthStateChanged = (_,callback) => { callback({uid:'learner'}); return () => {}; };`,
  firestore: `export const getFirestore = () => ({});
    export const doc = (_, ...path) => path.join('/');
    export const onSnapshot = (ref,_,callback) => {
      window.emitSnapshot = () => {
        const data=JSON.parse(localStorage.getItem('test-cloud') || '{}')[ref];
        callback({ metadata:{fromCache:false,hasPendingWrites:false}, exists:()=>!!data, data:()=>data });
      };
      queueMicrotask(window.emitSnapshot);
      return () => {};
    };
    export const writeBatch = () => {
      const writes = {};
      return { set(path, value) {writes[path]=value;}, async commit() {
        if(localStorage.getItem('test-deny')) throw new Error('permission-denied');
        const saved=JSON.parse(localStorage.getItem('test-cloud') || '{}');
        localStorage.setItem('test-cloud', JSON.stringify({...saved,...writes}));
      }};
    };`,
};

test('an offline archive survives reload and an unacknowledged cloud write stays failed until retry', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2026-12-07T12:00:00') });
  await context.route('**/config.js', route => route.fulfill({ contentType: 'text/javascript', body: 'window.IELTS_ZEN_CONFIG={firebase:{projectId:"fixture"}}' }));
  let offline = true;
  await context.route('https://www.gstatic.com/firebasejs/**', route => {
    if (offline) return route.abort();
    const name = route.request().url().match(/firebase-(\w+)\.js$/)[1];
    return route.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: scripts[name] });
  });
  await page.addInitScript(() => {
    if (localStorage.getItem('test-cloud')) return;
    const old = { weekId:'2026-11-30', taskStatus:{}, notes:{sun_1:'原笔记',tue_2:'只在云端的写作笔记'}, extraTasks:{}, dailyMoods:{}, lastActive:null, streak:0, updatedAt:10 };
    localStorage.setItem('test-cloud',JSON.stringify({ 'users/learner/learningData/progress':old }));
    localStorage.setItem('ielts-zen-progress-v1', JSON.stringify({ ...old, notes:{sun_1:'离线补记的错因'}, updatedAt:20 }));
    localStorage.setItem('test-deny','true');
  });
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('云端组件加载失败');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ielts-zen-archives'))?.['2026-11-30']?.notes.sun_1)).toBe('离线补记的错因');
  offline = false;
  await page.reload();
  await expect(page.getByRole('status')).toContainText('失败');
  await page.evaluate(() => window.emitSnapshot());
  await expect(page.getByRole('status')).toContainText('失败');
  await page.evaluate(() => localStorage.removeItem('test-deny'));
  await page.getByRole('button', { name: '重试云同步' }).click();
  await expect(page.getByRole('status')).toContainText('云端已连接');
  const cloud = await page.evaluate(() => JSON.parse(localStorage.getItem('test-cloud')));
  expect(cloud['users/learner/archives/2026-11-30'].notes.sun_1).toBe('离线补记的错因');
  expect(cloud['users/learner/archives/2026-11-30'].notes.tue_2).toBe('只在云端的写作笔记');
  expect(cloud['users/learner/learningData/progress'].weekId).toBe('2026-12-07');
});
