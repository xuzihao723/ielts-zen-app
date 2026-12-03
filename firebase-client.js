const sdkRoot = 'https://www.gstatic.com/firebasejs/11.6.1/';
const importModule = url => import(url);

export function connectFirebase(config, onSession, onError, loadModule = importModule) {
  if (!config) return () => {};

  let stopped = false;
  let unsubscribe;

  async function connect() {
    let message = '云端组件加载失败 · 已使用本地模式，请检查网络连接。';
    try {
      const [appSdk, authSdk, firestore] = await Promise.all(
        ['app', 'auth', 'firestore'].map(name => loadModule(`${sdkRoot}firebase-${name}.js`))
      );
      if (stopped) return;

      message = '云端初始化失败 · 已使用本地模式，请检查 Firebase 配置。';
      const app = appSdk.initializeApp(config);
      const auth = authSdk.getAuth(app);
      const db = firestore.getFirestore(app);

      message = '云端登录失败 · 已使用本地模式，请检查网络和匿名登录配置。';
      await authSdk.signInAnonymously(auth);
      if (stopped) return;

      const { doc, onSnapshot, writeBatch } = firestore;
      unsubscribe = authSdk.onAuthStateChanged(auth, user => {
        if (!stopped) onSession(user ? { user, db, doc, onSnapshot, writeBatch } : null);
      });
    } catch {
      if (!stopped) onError(message);
    }
  }

  connect();
  return () => {
    stopped = true;
    unsubscribe?.();
  };
}
