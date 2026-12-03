import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock, ExternalLink, RotateCcw } from 'lucide-react';
import {
  PRACTICE_CARDS, REVIEW_OPTIONS, addCalendarDays, gradePractice, newestAttemptFirst,
  practiceAnswerLabel, practiceAnswerText, practiceHistoryFields, reviewDateFor, speakingMillisecondsLeft,
} from './practice-content.js';

function ResourceLinks({ sources }) {
  return <div className="drill-links">{sources.map(source => (
    <a key={source.kind} href={source.url} target="_blank" rel="noopener noreferrer">
      {source.label}<ExternalLink size={14} aria-hidden="true" />
    </a>
  ))}</div>;
}

function Material({ card }) {
  const chart = card.chart;
  const largest = chart && Math.max(...chart.rows.flatMap(row => row.slice(1)));
  return (
    <section className="drill-material" aria-labelledby="drill-material-heading">
      <h2 id="drill-material-heading">{chart ? '读图' : card.cue ? '口语题卡' : '练习材料'}</h2>
      <p>{card.instruction}</p>
      {chart && <table className="drill-chart">
        <caption>{chart.caption}</caption>
        <thead><tr>{chart.columns.map((name, index) => <th key={name} scope="col" lang={index ? 'en' : undefined}>{name}</th>)}</tr></thead>
        <tbody>{chart.rows.map(([year, ...values]) => <tr key={year}>
          <th scope="row">{year}</th>
          {values.map((value, index) => <td key={index}>
            <span>{value}</span><i aria-hidden="true" style={{ width: (100 * value / largest) + '%' }} />
          </td>)}
        </tr>)}</tbody>
      </table>}
      {card.cue && <div className="drill-cue" lang="en">
        <h3>{card.cue.prompt}</h3><ul>{card.cue.points.map(point => <li key={point}>{point}</li>)}</ul>
      </div>}
      <ResourceLinks sources={card.sources.filter(source => ['task', 'audio', 'paper', 'format'].includes(source.kind))} />
      <details className="drill-source-details">
        <summary>来源与完成要求</summary>
        <p>{card.examType} · 版本 {card.version} · 最近核对 {card.reviewedOn}</p>
        <p>{card.completionCriteria}</p>
        {card.sources.some(source => source.kind === 'index') && <ResourceLinks sources={card.sources.filter(source => source.kind === 'index')} />}
      </details>
    </section>
  );
}

function TextField({ name, label = practiceAnswerLabel(name), hint, rows = 3 }) {
  const id = 'drill-field-' + name;
  return <div className="drill-field">
    <label htmlFor={id}>{label}</label>
    {hint && <p id={id + '-hint'}>{hint}</p>}
    <textarea id={id} name={name} rows={rows} required aria-describedby={hint ? id + '-hint' : undefined} />
  </div>;
}

function CheckCriteria({ items }) {
  return <div className="drill-criteria">
    <h3>自查要点</h3>
    <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>
  </div>;
}

function SpeakingTimer() {
  const [clock, setClock] = useState({ phase: 'ready', leftMs: 60000, deadline: null, done: false });
  const [now, setNow] = useState(Date.now);
  const left = Math.ceil(speakingMillisecondsLeft(clock, now) / 1000);
  const hasStarted = clock.phase !== 'ready';
  const speaking = clock.phase === 'talk';
  const running = clock.deadline !== null;

  useEffect(() => {
    if (clock.deadline === null) return;
    const deadline = clock.deadline;
    function tick() {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) {
        setClock(previous => previous.deadline === deadline ? { ...previous, leftMs: 0, deadline: null, done: true } : previous);
      }
    }
    const interval = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', tick); };
  }, [clock.deadline]);

  function start(phase, leftMs) {
    const current = Date.now();
    setNow(current);
    setClock({ phase, leftMs, deadline: current + leftMs, done: false });
  }
  function stop(done) {
    const leftMs = speakingMillisecondsLeft(clock, Date.now());
    setClock({ ...clock, leftMs, deadline: null, done: done || leftMs === 0 });
  }
  const message = !hasStarted ? '准备 1 分钟，陈述最多 2 分钟。'
    : clock.done ? (speaking ? '陈述已结束。' : '准备时间到，可以开始陈述。')
      : running ? (speaking ? '正在陈述' : '正在准备') : '计时已暂停';

  return <section className="drill-clock" aria-label="口语计时">
    <div><h3>口语计时</h3><span role="timer" aria-label="口语剩余时间">
      {Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')}
    </span></div>
    <p role="status">{message}</p>
    <div className="drill-clock-actions">
      {!hasStarted && <button type="button" onClick={() => start('prep', 60000)}>开始准备计时</button>}
      {(!speaking || clock.done) && <button type="button" onClick={() => start('talk', 120000)}>{speaking ? '重新陈述' : '开始陈述计时'}</button>}
      {hasStarted && !clock.done && (running
        ? <button type="button" onClick={() => stop(false)}>暂停计时</button>
        : <button type="button" onClick={() => start(clock.phase, clock.leftMs)}>继续计时</button>)}
      {speaking && !clock.done && <button type="button" onClick={() => stop(true)}>结束陈述</button>}
    </div>
    {speaking && <input type="hidden" name="timing" value={(120 - left) + ' 秒'} />}
  </section>;
}

function ObjectiveFields({ card }) {
  return <>
    <div className="drill-choices">{card.questions.map(question => (
      <div className="drill-field" key={question.key}>
        <label htmlFor={'drill-' + question.key}>{practiceAnswerLabel(question.key)}</label>
        <select id={'drill-' + question.key} name={question.key} defaultValue="" required>
          <option value="" disabled>请选择</option>
          {Object.keys(question.choices).map(value => <option key={value} value={value}>
            {practiceAnswerText(card.id, question.key, value, card.version)}
          </option>)}
        </select>
      </div>
    ))}</div>
    {card.skill === '阅读' && <TextField name="evidence" hint="写下题号，以及原文中支持、反驳或不足以判断的线索。" />}
  </>;
}

function SubjectiveFields({ card }) {
  return <>
    {card.chart ? <>
      <TextField name="original" rows={4} />
      <CheckCriteria items={card.criteria} />
      <TextField name="rewrite" rows={4} />
      <TextField name="change" hint={card.reviewPrompt} />
    </> : <>
      <SpeakingTimer />
      <TextField name="outline" rows={4} />
      <CheckCriteria items={card.criteria} />
      <TextField name="pause" hint={card.reviewPrompt} rows={2} />
      <TextField name="rephrase" rows={2} />
    </>}
    <div className="drill-field">
      <label htmlFor="drill-feedback">反馈来源</label>
      <select id="drill-feedback" name="feedback" defaultValue="自评"><option>自评</option><option>教师反馈</option></select>
    </div>
  </>;
}

function CheckedAnswers({ card, answers }) {
  const heading = useRef(null);
  const { correct, total } = gradePractice(card, answers);
  useEffect(() => { heading.current?.focus(); }, []);
  return <div className="drill-score">
    <h3 ref={heading} tabIndex={-1}>答对 {correct} / {total} 题</h3>
    <ol>{card.questions.map(question => {
      const answer = answers[question.key];
      const isCorrect = answer === question.correct;
      return <li key={question.key}>
        <strong>{practiceAnswerLabel(question.key)}</strong>
        <span>{isCorrect ? '答对' : '答错'} · 你的选择 {answer}{!isCorrect && ' · 正确答案 ' + question.correct}</span>
      </li>;
    })}</ol>
    {answers.evidence && <div className="drill-evidence"><strong>你的原文依据</strong><p>{answers.evidence}</p></div>}
    <ResourceLinks sources={card.sources.filter(source => ['key', 'transcript'].includes(source.kind))} />
  </div>;
}

function ReviewSchedule({ today, rule }) {
  const [mode, setMode] = useState('three');
  return <div className="drill-schedule">
    <div className="drill-field">
      <label htmlFor="drill-review">复习安排</label>
      <select id="drill-review" name="review" value={mode} onChange={event => setMode(event.target.value)} aria-describedby="drill-review-hint">
        {Object.entries(REVIEW_OPTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <p id="drill-review-hint">{mode === 'three' ? '下次复习 ' + addCalendarDays(today, 3) : rule}</p>
    </div>
    {mode === 'custom' && <div className="drill-field">
      <label htmlFor="drill-review-date">复习日期</label>
      <input id="drill-review-date" name="customDate" type="date" required min={addCalendarDays(today, 1)} />
    </div>}
  </div>;
}

function newAttemptId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  // getRandomValues is also available to the app on plain HTTP origins.
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function AttemptForm({ card, today, previous, onSave, onSaved }) {
  const [checked, setChecked] = useState(null);
  const [failure, setFailure] = useState('');
  const checking = card.questions && !checked;

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    for (const field of form.querySelectorAll('textarea[required]')) {
      if (!field.value.trim()) {
        field.setCustomValidity('请填写这一项。');
        field.reportValidity();
        field.setCustomValidity('');
        return;
      }
    }
    const { review, customDate, feedback, error, ...formAnswers } = Object.fromEntries(new FormData(form));
    if (checking) { setChecked(formAnswers); return; }
    let reviewDate;
    try { reviewDate = reviewDateFor(today, review, customDate); }
    catch { setFailure('请选择今天之后的有效复习日期。'); return; }
    const answers = checked || formAnswers;
    const attempt = {
      id: newAttemptId(), cardId: card.id, cardVersion: card.version, title: card.title,
      skill: card.skill, taskType: card.taskType, scope: card.scope,
      date: today, createdAt: Math.max(Date.now(), (previous?.createdAt || 0) + 1), reviewDate, answers,
      error: checked ? error : answers[card.errorField],
      ...(checked ? gradePractice(card, answers) : { feedback }),
    };
    try { if (onSave(attempt)) { onSaved(attempt); return; } }
    catch { /* The form keeps its inputs available for another save. */ }
    setFailure('这次记录还未保存，填写内容仍在本页。请重试。');
  }

  return <form className="drill-form" aria-labelledby="drill-form-heading" onSubmit={submit} autoComplete="off">
    <h2 id="drill-form-heading">{checked ? '核对与订正' : previous ? '本次复练' : '本次作答'}</h2>
    {checking && <ObjectiveFields card={card} />}
    {checked && <>
      <CheckedAnswers card={card} answers={checked} />
      <TextField name="error" label={card.errorLabel} hint={card.reviewPrompt} />
    </>}
    {!card.questions && <SubjectiveFields card={card} />}
    {!checking && <ReviewSchedule today={today} rule={card.reviewRule} />}
    {failure && <p className="drill-failure" role="alert">{failure}</p>}
    <button type="submit" className="primary-action">
      {checking ? '核对答案' : '保存练习记录'}{checking ? <ArrowRight size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
    </button>
  </form>;
}

function AttemptHistory({ card, attempts, savedId }) {
  return <section className="drill-history" aria-label="练习记录">
    <h2>练习记录</h2>
    {attempts.map((attempt, index) => <details key={attempt.id} open={attempt.id === savedId || index === 1}>
      <summary>
        第 {attempts.length - index} 次 · <time dateTime={attempt.date}>{attempt.date}</time>
        <span>{Number.isInteger(attempt.correct) ? '答对 ' + attempt.correct + ' / ' + attempt.total + ' 题' : attempt.feedback}</span>
      </summary>
      <dl>{practiceHistoryFields(card, attempt).map(([label, value]) => <div key={label}>
        <dt>{label}</dt><dd>{value}</dd>
      </div>)}
        <div><dt>复习安排</dt><dd>{attempt.reviewDate || '不安排复习'}</dd></div>
      </dl>
    </details>)}
  </section>;
}

function PracticeCard({ card, attempts, today, onSave, onBack }) {
  const [saved, setSaved] = useState(null);
  const receipt = useRef(null);
  const entry = useRef(null);
  const history = attempts.filter(attempt => attempt.cardId === card.id);
  if (saved && !history.some(attempt => attempt.id === saved.id)) history.push(saved);
  history.sort(newestAttemptFirst);
  const previous = history[0];
  useEffect(() => { if (saved) receipt.current?.focus(); }, [saved]);

  return <div className="drill-page">
    <header className="view-heading">
      <h1 ref={entry} tabIndex={-1}>{card.title}</h1>
      <button type="button" className="text-action" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />返回</button>
    </header>
    <div className="drill-meta">
      <span className="skill-name">{card.skill}</span>
      <span>{card.taskType} · {card.scope}</span>
      <span><Clock size={15} aria-hidden="true" />预计 {card.minutes} 分钟</span>
    </div>
    {saved ? <>
      <section className="drill-receipt">
        <h2 ref={receipt} tabIndex={-1}>练习记录已保存</h2>
        <p>{saved.reviewDate ? '下次复习 ' + saved.reviewDate : '本次未安排下次复习。'}</p>
        <button type="button" className="primary-action" onClick={() => { setSaved(null); entry.current?.focus(); }}>
          <RotateCcw size={16} aria-hidden="true" />再练一次
        </button>
      </section>
      <AttemptHistory card={card} attempts={history} savedId={saved.id} />
    </> : <>
      <Material card={card} />
      {previous && <aside className="drill-previous" aria-label="上次复盘">
        <h2>上次复盘</h2><small>第 {history.length} 次 · {previous.date}</small>
        <p>{previous.error || '本次可重新独立作答。'}</p>
      </aside>}
      <AttemptForm card={card} today={today} previous={previous} onSave={onSave} onSaved={setSaved} />
    </>}
  </div>;
}

export default function PracticeView({ cardId, attempts = [], today, onSave, onBack }) {
  const card = PRACTICE_CARDS.find(item => item.id === cardId);
  if (!card) return <div className="view-heading"><h1>未找到这张练习卡</h1><button className="text-action" onClick={onBack}>返回</button></div>;
  return <PracticeCard key={card.id} card={card} attempts={attempts} today={today} onSave={onSave} onBack={onBack} />;
}
