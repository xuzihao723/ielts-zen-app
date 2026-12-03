import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { connectFirebase } from '../firebase-client.js';

function start(config, loadModule) {
  const sessions = [];
  const errors = [];
  const stop = connectFirebase(config, session => sessions.push(session), error => errors.push(error), loadModule);
  return { sessions, errors, stop };
}

function simulatedSdk() {
  const user = { uid: 'test-learner' };
  const sdk = {
    app: { initializeApp: () => ({}) },
    auth: {
      getAuth: () => ({}),
      signInAnonymously: async () => ({ user }),
      onAuthStateChanged: (_, listener) => { listener(user); return () => {}; },
    },
    firestore: { getFirestore: () => ({}), doc() {}, onSnapshot() {}, writeBatch() {} },
  };
  const loadModule = url => sdk[new URL(url).pathname.match(/firebase-(\w+)\.js$/)[1]];
  return { user, sdk, loadModule };
}

test('an unconfigured app never requests a Firebase module', async () => {
  const requests = [];
  const { sessions, errors, stop } = start(null, url => requests.push(url));
  await setImmediate();
  assert.deepEqual(requests, []);
  assert.deepEqual(sessions, []);
  assert.deepEqual(errors, []);
  stop();
});

for (const name of ['app', 'auth', 'firestore']) {
  test(`a blocked Firebase ${name} module reports local mode without opening a session`, async () => {
    const { loadModule } = simulatedSdk();
    const { sessions, errors, stop } = start({}, async url => {
      if (url.endsWith(`/firebase-${name}.js`)) throw new Error('Blocked request');
      return loadModule(url);
    });
    await setImmediate();
    assert.deepEqual(sessions, []);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /加载失败.*本地模式/);
    stop();
  });
}

test('initialization and sign-in failures leave the client in local mode', async () => {
  for (const [group, method, reason] of [
    ['app', 'initializeApp', /初始化失败/],
    ['auth', 'getAuth', /初始化失败/],
    ['firestore', 'getFirestore', /初始化失败/],
    ['auth', 'signInAnonymously', /登录失败/],
  ]) {
    const { sdk, loadModule } = simulatedSdk();
    const fail = () => { throw new Error('Unavailable'); };
    sdk[group][method] = method === 'signInAnonymously' ? async () => fail() : fail;
    const { sessions, errors, stop } = start({}, loadModule);
    await setImmediate();
    assert.deepEqual(sessions, []);
    assert.equal(errors.length, 1);
    assert.match(errors[0], reason);
    assert.match(errors[0], /本地模式/);
    stop();
  }
});

test('a signed-in client exposes Firestore and unsubscribes when the app closes', async () => {
  const { user, sdk, loadModule } = simulatedSdk();
  let emit;
  let unsubscribed = false;
  sdk.auth.onAuthStateChanged = (_, listener) => {
    emit = listener;
    listener(user);
    return () => { unsubscribed = true; };
  };
  const { sessions, errors, stop } = start({}, loadModule);
  await setImmediate();
  assert.deepEqual(errors, []);
  assert.equal(sessions[0].user, user);
  for (const method of ['doc', 'onSnapshot', 'writeBatch']) {
    assert.equal(sessions[0][method], sdk.firestore[method]);
  }
  emit(null);
  assert.equal(sessions[1], null);
  stop();
  assert.equal(unsubscribed, true);
  emit(user);
  assert.equal(sessions.length, 2);
});

test('closing the app while SDK requests are pending never opens a session', async () => {
  const { loadModule } = simulatedSdk();
  const pending = Promise.withResolvers();
  const { sessions, errors, stop } = start({}, async url => {
    await pending.promise;
    return loadModule(url);
  });
  stop();
  pending.resolve();
  await setImmediate();
  assert.deepEqual(sessions, []);
  assert.deepEqual(errors, []);
});
