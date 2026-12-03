import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { connectFirebase } from './firebase-client.js';
import Dashboard from './dashboard.jsx';
import NoteDialog from './note-dialog.jsx';
import WeeklyPlan from './weekly-plan.jsx';
import { WEEK_TASKS } from './study-plan.js';
import {
  BookOpen, LayoutDashboard, CalendarCheck, Edit3, Download,
  Save, Trash2,
  Moon, Sun, Timer, Play, Pause, RotateCcw,
  CloudRain, Coffee, Waves
} from 'lucide-react';

import { STORAGE_KEY, FIELD_PREFIX, emptyProgress, localDateId, readProgress, saveProgressField, mergeStoredFields, mergeProgressCopies, refreshProgressWeek, rolloverProgress, remainingSeconds, withNoteLock } from './zen-core.js';

// ==========================================
// ⚠️ 部署配置区域
// ==========================================
const config = window.IELTS_ZEN_CONFIG || {};

function readStored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function loadProgress(fallback) {
  try { return readProgress(localStorage, fallback); }
  catch { return fallback || emptyProgress(); }
}
const initialProgress = loadProgress();

const sounds = [
  { id: 'rain', label: '雨声', Icon: CloudRain },
  { id: 'cafe', label: '咖啡馆', Icon: Coffee },
  { id: 'noise', label: '白噪音', Icon: Waves },
];
const navigation = [
  { tab: 'dashboard', label: '今日', name: '今日练习', Icon: LayoutDashboard },
  { tab: 'planner', label: '计划', name: '周计划', Icon: CalendarCheck },
  { tab: 'timer', label: '专注', name: '专注时钟', Icon: Timer },
  { tab: 'canvas', label: '手绘', name: '手绘板', Icon: Edit3 },
];

function focusDestination(id) {
  const target = document.getElementById(id || 'screen-main');
  target?.focus({ preventScroll: true });
  if (id) target?.scrollIntoView({ block: target.matches('textarea') ? 'center' : 'start' });
  else window.scrollTo(0, 0);
}

  const Sketchpad = ({ isDarkMode }) => {
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [ctx, setCtx] = useState(null);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        // 扩展高度至 550px
        canvas.height = 550 * dpr;

        const context = canvas.getContext('2d');
        context.scale(dpr, dpr);
        context.lineCap = 'round';
        // 根据暗黑模式切换画笔颜色
        context.strokeStyle = isDarkMode ? '#a5b4fc' : '#4f46e5';
        context.lineWidth = 3;

        // 根据暗黑模式切换背景颜色
        context.fillStyle = isDarkMode ? '#1e293b' : '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        setCtx(context);
      }
    }, []);

    useEffect(() => { if (ctx) ctx.strokeStyle = isDarkMode ? '#a5b4fc' : '#4f46e5'; }, [ctx, isDarkMode]);

    const getCoordinates = (e) => {
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      if (e.touches && e.touches.length > 0) {
        return { offsetX: e.touches[0].clientX - rect.left, offsetY: e.touches[0].clientY - rect.top };
      }
      return { offsetX: e.nativeEvent.offsetX, offsetY: e.nativeEvent.offsetY };
    };

    const startDrawing = (e) => { if (!ctx) return; const { offsetX, offsetY } = getCoordinates(e); ctx.beginPath(); ctx.moveTo(offsetX, offsetY); setIsDrawing(true); };
    const draw = (e) => { if (!isDrawing || !ctx) return; e.preventDefault(); const { offsetX, offsetY } = getCoordinates(e); ctx.lineTo(offsetX, offsetY); ctx.stroke(); };
    const stopDrawing = () => { if (!ctx) return; ctx.closePath(); setIsDrawing(false); };
    const clearCanvas = () => { if (!ctx || !canvasRef.current) return; ctx.fillStyle = isDarkMode ? '#1e293b' : '#ffffff'; ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height); };
    const exportCanvas = () => { if (!canvasRef.current) return; const link = document.createElement('a'); link.download = 'ielts-zen-sketch.png'; link.href = canvasRef.current.toDataURL('image/png'); link.click(); };

    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">手绘板</h1>
          <p className="text-slate-600 dark:text-slate-300 text-sm">草稿保留在本次打开的页面中，可导出为 PNG。</p>
        </header>

        <div className="bg-white/80 dark:bg-slate-800 p-2 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden touch-none relative">
          <canvas
            ref={canvasRef}
            className="w-full h-[550px] cursor-crosshair rounded-2xl border border-dashed border-slate-200 dark:border-slate-600"
            onMouseDown={startDrawing} onMouseMove={draw} onMouseUp={stopDrawing} onMouseLeave={stopDrawing}
            onTouchStart={startDrawing} onTouchMove={draw} onTouchEnd={stopDrawing}
          />
          <div className="absolute bottom-6 right-6 flex gap-3">
            <button aria-label="清空画布" onClick={clearCanvas} className="p-4 bg-white/90 dark:bg-slate-700/90 backdrop-blur rounded-2xl shadow-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-600 transition-transform active:scale-95 border border-slate-100 dark:border-slate-600">
              <Trash2 size={24} />
            </button>
            <button aria-label="下载画布" onClick={exportCanvas} className="p-4 bg-indigo-600 rounded-2xl shadow-xl text-white hover:bg-indigo-700 transition-transform active:scale-95">
              <Save size={24} />
            </button>
          </div>
        </div>
      </div>
    );
  };


function App() {
  // 核心状态
  const [cloudSession, setCloudSession] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dateId, setDateId] = useState(() => localDateId());
  const today = new Date(dateId + 'T12:00:00');
  const todayPlan = WEEK_TASKS[(today.getDay() + 6) % 7];
  const pendingFocus = useRef(null);
  const [canvasVisited, setCanvasVisited] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => readStored('ielts-zen-dark', false));
  const [syncStatus, setSyncStatus] = useState(config.firebase ? '正在连接云端 · 本地功能可用' : '本地模式 · 数据保存在此浏览器');
  const [storageError, setStorageError] = useState('');
  const [examDate, setExamDate] = useState(() => readStored('ielts-zen-exam', ''));
  const progressRef = useRef(initialProgress);
  const cloudReady = useRef(false);
  const cloudSessionRef = useRef(null);
  const cloudWrites = useRef(Promise.resolve());
  const pendingArchives = useRef({});
  const unsavedLocalArchives = useRef({});
  const rolloverInFlight = useRef(false);
  const timerDeadline = useRef(null);
  const aiRequest = useRef(null);

  // 学习数据状态
  const [taskStatus, setTaskStatus] = useState(initialProgress.taskStatus);
  const [notes, setNotes] = useState(initialProgress.notes);
  const [extraTasks, setExtraTasks] = useState(initialProgress.extraTasks);
  const [dailyMoods, setDailyMoods] = useState(initialProgress.dailyMoods);
  const [expandedDays, setExpandedDays] = useState({});
  const [streak, setStreak] = useState(initialProgress.streak);

  // UI 与 AI 交互状态
  const [noteModal, setNoteModal] = useState({ isOpen: false, taskId: null, text: '', taskType: '' });
  const [aiResponse, setAiResponse] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  // 专注时钟状态
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState('work'); // work, break
  const [activeSound, setActiveSound] = useState(null);
  const [soundError, setSoundError] = useState('');
  const audioRefs = useRef({});

  function visit(tab, targetId = null) {
    if (tab === 'canvas') setCanvasVisited(true);
    if (tab === activeTab) {
      focusDestination(targetId);
      return;
    }
    pendingFocus.current = { targetId };
    setActiveTab(tab);
  }

  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    focusDestination(pendingFocus.current.targetId);
    pendingFocus.current = null;
  }, [activeTab]);

  const applyProgress = (data) => {
    setTaskStatus(data.taskStatus || {}); setNotes(data.notes || {});
    setExtraTasks(data.extraTasks || {}); setDailyMoods(data.dailyMoods || {});
    setStreak(data.streak || 0);
  };

  const storeProgress = (data) => {
    if (Object.keys(unsavedLocalArchives.current).length) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); setStorageError(''); }
    catch { setStorageError('浏览器无法保存数据，请用「导出备份」保留学习记录。'); }
  };

  const checkLocalWeek = () => {
    let storage;
    try { storage = localStorage; } catch { /* storage access may be disabled */ }
    const wasPending = Object.keys(unsavedLocalArchives.current).length > 0;
    const { progress, archive, pending } = refreshProgressWeek(storage, progressRef.current, unsavedLocalArchives.current);
    progressRef.current = progress;
    unsavedLocalArchives.current = pending;
    if (archive) {
      pendingArchives.current[archive.weekId] = archive;
      applyProgress(progress);
      if (cloudReady.current) syncToCloud();
    }
    if (Object.keys(pending).length) {
      setStorageError('周归档尚未保存。上周归档和本周进度已留在此页，请在关闭前导出备份。');
      return false;
    }
    if (wasPending) setStorageError('');
    return true;
  };

  useEffect(() => {
    const refresh = event => {
      if (event.key === STORAGE_KEY || event.key?.startsWith(FIELD_PREFIX)) {
        checkLocalWeek();
        applyProgress(progressRef.current);
      }
      if (event.key === 'ielts-zen-dark') setIsDarkMode(readStored(event.key, false));
      if (event.key === 'ielts-zen-exam') setExamDate(readStored(event.key, ''));
    };
    window.addEventListener('storage', refresh);
    let nextCheck;
    const checkCalendar = () => {
      clearTimeout(nextCheck);
      setDateId(localDateId());
      checkLocalWeek();
      nextCheck = setTimeout(checkCalendar, 60000 - Date.now() % 60000);
    };
    const onVisible = () => { if (!document.hidden) checkCalendar(); };
    checkCalendar();
    applyProgress(progressRef.current);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', refresh);
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(nextCheck);
      aiRequest.current?.abort();
    };
  }, []);

  const updateSetting = (key, value, setter) => {
    setter(value);
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { setStorageError('浏览器无法保存设置，请检查存储权限。'); }
  };

  const exportProgress = () => {
    const archives = { ...readStored('ielts-zen-archives', {}), ...unsavedLocalArchives.current };
    const blob = new Blob([JSON.stringify({ progress: loadProgress(progressRef.current), archives }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'ielts-zen-backup.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  useEffect(() => {
    return connectFirebase(config.firebase, session => {
      cloudReady.current = false;
      cloudSessionRef.current = session;
      setCloudSession(session);
      if (!session) setSyncStatus('云端登录已断开 · 已使用本地模式。');
    }, setSyncStatus);
  }, []);

  useEffect(() => {
    // 初始化环境音
    audioRefs.current = {
        rain: new Audio('https://cdn.pixabay.com/download/audio/2021/08/04/audio_0625c1539c.mp3?filename=heavy-rain-nature-sounds-8186.mp3'),
        cafe: new Audio('https://cdn.pixabay.com/download/audio/2022/01/18/audio_d0a13f69d2.mp3?filename=cafe-background-noise-10-minutes-8014.mp3'),
        noise: new Audio('https://cdn.pixabay.com/download/audio/2022/03/15/audio_8e64593e7d.mp3?filename=white-noise-8117.mp3')
    };
    Object.values(audioRefs.current).forEach(audio => { audio.loop = true; audio.volume = 0.4; });

    return () => {
        Object.values(audioRefs.current).forEach(audio => { audio.pause(); audio.src = ''; });
    };
  }, []);

  // --- 2. 云端数据同步监听 ---
  useEffect(() => {
    if (!cloudSession) return;
    const { user, db, doc, onSnapshot, writeBatch } = cloudSession;
    const dataRef = doc(db, 'users', user.uid, 'learningData', 'progress');
    const unsubscribeData = onSnapshot(dataRef, { includeMetadataChanges: true }, async (docSnap) => {
      // A missing cache entry is not evidence that the server document is absent.
      if (docSnap.metadata.fromCache || docSnap.metadata.hasPendingWrites) {
        setSyncStatus('等待云端确认 · 本地数据已保留');
        return;
      }
      if (rolloverInFlight.current) return;
      try {
        if (!docSnap.exists()) {
          cloudReady.current = true;
          await syncToCloud();
          return;
        }
        const { progress, archive } = rolloverProgress(docSnap.data());
        if (archive) {
          rolloverInFlight.current = true;
          const batch = writeBatch(db);
          batch.set(doc(db, 'users', user.uid, 'archives', archive.weekId), archive);
          batch.set(dataRef, progress);
          await batch.commit();
          rolloverInFlight.current = false;
        }
        const local = loadProgress(progressRef.current);
        const localIsNewer = (local.updatedAt || 0) > (progress.updatedAt || 0);
        let merged = mergeProgressCopies({ ...emptyProgress(), ...progress }, local);
        try { merged = mergeStoredFields(localStorage, merged); } catch { /* memory-only mode */ }
        progressRef.current = merged;
        storeProgress(merged);
        applyProgress(merged);
        cloudReady.current = true;
        if (localIsNewer || Object.entries(merged.fieldVersions || {}).some(([name, version]) =>
          version > (progress.fieldVersions?.[name] ?? progress.fieldBaseline ?? progress.updatedAt ?? 0))) {
          await syncToCloud();
          return;
        }
        setSyncStatus(docSnap.metadata.fromCache ? '云端缓存 · 本地数据已保存' : '云端已连接 · 当前浏览器匿名账户');
      } catch {
        rolloverInFlight.current = false;
        setSyncStatus('云同步失败 · 本地数据已保留，请检查网络与安全规则');
      }
    }, () => { cloudReady.current = false; setSyncStatus('云同步不可用 · 本地数据已保留'); });
    return () => { cloudReady.current = false; unsubscribeData(); };
  }, [cloudSession]);

  // Use a deadline so background-tab throttling does not extend the session.
  useEffect(() => {
    if (!isTimerRunning) return;
    timerDeadline.current = Date.now() + timeLeft * 1000;
    const tick = () => {
      const seconds = remainingSeconds(timerDeadline.current);
      setTimeLeft(seconds);
      if (seconds === 0) {
        setIsTimerRunning(false);
      }
    };
    const interval = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', tick); };
  }, [isTimerRunning, timerMode]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const switchTimerMode = (mode, start = false) => {
    setTimerMode(mode);
    setIsTimerRunning(start);
    setTimeLeft(mode === 'work' ? 25 * 60 : 5 * 60);
  };

  const toggleSound = (soundType) => {
    setSoundError('');
    if (activeSound === soundType) {
      audioRefs.current[soundType].pause();
      setActiveSound(null);
    } else {
      if (activeSound) audioRefs.current[activeSound].pause();
      setActiveSound(soundType);
      audioRefs.current[soundType].play().catch(() => {
        setActiveSound(current => current === soundType ? null : current);
        setSoundError('环境音加载失败，请检查网络或选择其他声音。');
      });
    }
  };

  // --- 4. 核心交互同步逻辑 ---
  const syncToCloud = async () => {
    const session = cloudSessionRef.current;
    if (!session || !cloudReady.current) return;
    const { user: { uid }, db, doc, writeBatch } = session;
    const archives = { ...pendingArchives.current };
    const write = async () => {
      setSyncStatus('正在同步 · 本地数据已保存');
      const batch = writeBatch(db);
      for (const [weekId, archive] of Object.entries(archives)) batch.set(doc(db, 'users', uid, 'archives', weekId), archive);
      batch.set(doc(db, 'users', uid, 'learningData', 'progress'), loadProgress(progressRef.current));
      await batch.commit();
      for (const weekId of Object.keys(archives)) delete pendingArchives.current[weekId];
      setSyncStatus('云端已连接 · 当前浏览器匿名账户');
    };
    cloudWrites.current = cloudWrites.current.then(write).catch(() => setSyncStatus('云同步失败 · 本地数据已保留'));
    await cloudWrites.current;
  };

  const saveField = (field, key, value) => {
    const canPersist = checkLocalWeek();
    try {
      progressRef.current = saveProgressField(canPersist ? localStorage : null, progressRef.current, field, key, value);
      if (canPersist) setStorageError('');
    } catch {
      progressRef.current = saveProgressField(null, progressRef.current, field, key, value);
      setStorageError('浏览器无法保存数据，请用「导出备份」保留学习记录。');
    }
    applyProgress(progressRef.current);
  };

  const changeTaskStatus = (taskId, status) => {
    saveField('taskStatus', taskId, status);
    syncToCloud();
  };
  const handleExtraTaskChange = (dayId, text) => saveField('extraTasks', dayId, text);
  const handleExtraTaskBlur = () => syncToCloud();

  const handleMoodChange = (dayId, mood) => {
    saveField('dailyMoods', dayId, mood);
    syncToCloud();
  };

  const toggleDayExpansion = (dayId) => {
    setExpandedDays(prev => ({ ...prev, [dayId]: !prev[dayId] }));
  };

  function openNote(task, opener) {
    aiRequest.current?.abort();
    aiRequest.current = null;
    setIsAiLoading(false);
    setAiResponse('');
    const original = notes[task.id] || '';
    setNoteModal({ isOpen: true, taskId: task.id, taskTitle: task.title, taskType: task.type, original, text: original, opener });
  }

  const saveNote = async () => {
    if (!noteModal.taskId) return;
    try {
      await withNoteLock(noteModal.taskId, () => {
        checkLocalWeek();
        const latest = progressRef.current.notes[noteModal.taskId] || '';
        if (latest !== noteModal.original && latest !== noteModal.text) {
          setNoteModal(draft => ({ ...draft, original: latest, conflict: true }));
          return;
        }
        saveField('notes', noteModal.taskId, noteModal.text);
        syncToCloud();
        closeNote();
      });
    } catch {
      setNoteModal(draft => ({ ...draft, error: '笔记暂时无法保存，请保留或复制草稿后再试。' }));
    }
  };

  // AI keys live on a server; the browser sends only the requested note.
  const fetchGeminiAdvice = async (noteText, taskType) => {
    if (!noteText.trim() || !config.aiEndpoint) return;
    aiRequest.current?.abort();
    const controller = new AbortController();
    aiRequest.current = controller;
    setIsAiLoading(true); setAiResponse('');
    try {
      const response = await fetch(config.aiEndpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ note: noteText, taskType }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'AI 服务暂不可用');
      if (!data.text) throw new Error('AI 未返回文字，请换一种表达方式重试');
      if (aiRequest.current === controller) setAiResponse(data.text);
    } catch (error) {
      if (error.name !== 'AbortError' && aiRequest.current === controller) setAiResponse(`请求失败: ${error.message}`);
    } finally { if (aiRequest.current === controller) setIsAiLoading(false); }
  };
  const closeNote = () => {
    aiRequest.current?.abort(); aiRequest.current = null;
    setIsAiLoading(false); setAiResponse('');
    setNoteModal({ isOpen: false, taskId: null, text: '', taskType: '' });
  };

  const timerEnded = timeLeft === 0 && !isTimerRunning;
  const nextTimer = timerMode === 'work' ? { mode: 'break', label: '开始休息 5 分钟' } : { mode: 'work', label: '开始专注 25 分钟' };

  return (
    <div className={`zen-app${isDarkMode ? ' dark' : ''}`} data-timing={isTimerRunning ? 'running' : 'idle'}>
      <div className="ambient" aria-hidden="true">
        <i className="animate-blob" /><i className="animate-blob" /><i className="animate-blob" />
      </div>
      <header className="site-header page-width">
        <div className="wordmark"><span className="book-mark"><BookOpen size={21} strokeWidth={1.8} aria-hidden="true" /></span>IELTS ZEN.</div>
        <div className="sync-state" role="status">{syncStatus}</div>
        <div className="header-tools">
          <button className="export-action" onClick={exportProgress} aria-label="导出学习数据备份"><Download size={16} aria-hidden="true" /><span>导出备份</span></button>
          <button className="icon-action" aria-label={isDarkMode ? '切换亮色模式' : '切换暗色模式'} onClick={() => updateSetting('ielts-zen-dark', !isDarkMode, setIsDarkMode)}>
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>
      {storageError && <p className="storage-warning page-width" role="alert">{storageError}</p>}

      <main id="screen-main" tabIndex={-1} className={`page-width view-${activeTab}`}>
        {activeTab === 'dashboard' && <Dashboard today={today} day={todayPlan} taskStatus={taskStatus} streak={streak}
          examDate={examDate} onExamDate={value => updateSetting('ielts-zen-exam', value, setExamDate)}
          onTask={id => visit('planner', 'task-' + id)} onDay={id => visit('planner', 'day-' + id)}
          onReview={() => {
            setExpandedDays(previous => ({ ...previous, [todayPlan.dayId]: true }));
            visit('planner', 'review-' + todayPlan.dayId);
          }} />}
        {activeTab === 'planner' && <WeeklyPlan todayId={todayPlan.dayId} taskStatus={taskStatus}
          notes={notes} dailyMoods={dailyMoods} extraTasks={extraTasks} expandedDays={expandedDays}
          onStatus={changeTaskStatus} onNote={openNote} onExpand={toggleDayExpansion}
          onMood={handleMoodChange} onReflection={handleExtraTaskChange} onReflectionBlur={handleExtraTaskBlur}
          onToday={() => focusDestination('day-' + todayPlan.dayId)} />}
        {activeTab === 'timer' && (
          <div className="focus-view">
            <header className="view-heading"><h1>专注时钟</h1></header>
            <section className="timer-sheet" aria-label="计时器">
              <div className="timer-modes">
                <button aria-pressed={timerMode === 'work'} onClick={() => switchTimerMode('work')}>专注 25 分钟</button>
                <button aria-pressed={timerMode === 'break'} onClick={() => switchTimerMode('break')}>休息 5 分钟</button>
              </div>
              <div className="timer-digits" role="timer" aria-label="剩余时间">{formatTime(timeLeft)}</div>
              <div className="timer-message" aria-live="polite">
                {timerEnded ? (timerMode === 'work' ? '本轮专注已完成' : '休息结束') :
                  isTimerRunning ? (timerMode === 'work' ? '正在专注' : '正在休息') :
                    timeLeft < (timerMode === 'work' ? 1500 : 300) ? '计时已暂停' : ''}
              </div>
              <div className="timer-actions">
                <button className="primary-action" onClick={() => timerEnded ? switchTimerMode(nextTimer.mode, true) : setIsTimerRunning(!isTimerRunning)}>
                  {isTimerRunning ? <Pause size={17} /> : <Play size={17} />}
                  {timerEnded ? nextTimer.label : isTimerRunning ? '暂停计时' : '开始计时'}
                </button>
                <button className="icon-action" aria-label="重置计时" onClick={() => switchTimerMode(timerMode)}><RotateCcw size={18} /></button>
              </div>
            </section>
            <section className="sounds" aria-labelledby="sounds-heading">
              <h2 id="sounds-heading">环境音</h2>
              <div className="sound-choices">
                {sounds.map(({ id, label, Icon }) => <button key={id} aria-pressed={activeSound === id} onClick={() => toggleSound(id)}><Icon size={19} />{label}</button>)}
              </div>
              {soundError && <p role="status">{soundError}</p>}
            </section>
          </div>
        )}
        <div hidden={activeTab !== 'canvas'}>{canvasVisited && <Sketchpad isDarkMode={isDarkMode} />}</div>
      </main>

      <nav className="app-nav" aria-label="主导航">
        {navigation.map(({ tab, label, name, Icon }) => (
          <button key={tab} aria-label={name} aria-current={activeTab === tab ? 'page' : undefined} onClick={() => visit(tab)}>
            <Icon size={20} aria-hidden="true" /><span>{label}</span>
          </button>
        ))}
      </nav>

      {noteModal.isOpen && <NoteDialog note={noteModal} opener={noteModal.opener} onDismiss={closeNote}
        onSave={saveNote} onText={text => setNoteModal(draft => ({ ...draft, text }))}
        onAdvice={() => fetchGeminiAdvice(noteModal.text, noteModal.taskType)}
        aiEnabled={!!config.aiEndpoint} loading={isAiLoading} response={aiResponse} />}
    </div>
  );
}

const root = createRoot(document.getElementById('root'));
root.render(<App />);
