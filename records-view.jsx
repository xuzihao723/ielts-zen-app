import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Download, Upload } from 'lucide-react';
import { PRACTICE_CARDS, practiceHistoryFields } from './practice-content.js';
import { getReportWeeks, hasRawScore, summarizeWeek } from './weekly-report.js';

function BackupPanel({ onExport, onPreview, onRestore }) {
  const [selection, setSelection] = useState(null);
  const [phase, setPhase] = useState('idle');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const backupHeading = useRef(null);
  const fileInput = useRef(null);
  const request = useRef(0);
  const restoring = useRef(false);
  useEffect(() => () => { request.current++; }, []);

  async function selectFile(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!file || restoring.current) return;
    const ticket = ++request.current;
    setSelection(null);
    setNotice('');
    setError('');
    setPhase('reading');
    try {
      const text = await file.text();
      if (ticket !== request.current) return;
      const plan = onPreview(text);
      setSelection({ text, plan, name: file.name, ticket });
      setNotice('备份已读取，请核对导入预览。');
    } catch (issue) {
      if (ticket === request.current) setError(issue?.message || '无法读取文件，请选择 JSON 备份重试。');
    } finally {
      if (ticket === request.current) setPhase('idle');
    }
  }

  function cancel() {
    if (restoring.current) return;
    request.current++;
    setSelection(null);
    setPhase('idle');
    setError('');
    setNotice('已取消导入。');
    fileInput.current?.focus();
  }

  async function confirm() {
    if (!selection || restoring.current || selection.ticket !== request.current) return;
    restoring.current = true;
    setPhase('restoring');
    setError('');
    setNotice('');
    try {
      const applied = await onRestore(selection.text, selection.plan);
      if (selection.ticket !== request.current) return;
      if (!applied) throw new Error('备份尚未导入，请重新核对预览。');
      setSelection(null);
      const { added, conflicts, activityChange } = selection.plan;
      const count = added ? `，新增 ${added} 条记录` : '';
      const kept = conflicts ? ` ${conflicts} 处冲突已保留本地内容。` : '';
      const activity = activityChange ? ` 连续打卡已恢复为 ${activityChange.to.streak} 天。` : '';
      setNotice(`备份已导入${count}。${kept}${activity}`);
      backupHeading.current?.focus({ preventScroll: true });
    } catch (issue) {
      if (selection.ticket !== request.current) return;
      setError(issue?.message || '导入失败，请重新核对预览后重试。');
      try {
        setSelection({ ...selection, plan: onPreview(selection.text) });
      } catch {
        setSelection(null);
      }
    } finally {
      restoring.current = false;
      if (selection.ticket === request.current) setPhase('idle');
    }
  }

  const plan = selection?.plan;
  return (
    <section className="records-panel records-backup" aria-labelledby="backup-heading">
      <h2 id="backup-heading" tabIndex={-1} ref={backupHeading}>备份与恢复</h2>
      <p className="records-subtle">导出或恢复所有周次的学习记录。</p>
      <div className="records-actions">
        <button type="button" className="records-action" onClick={onExport}><Download size={16} aria-hidden="true" />导出备份</button>
        <label className="records-action records-upload">
          <Upload size={16} aria-hidden="true" />导入备份
          <input ref={fileInput} type="file" accept=".json,application/json" disabled={phase === 'restoring'} onChange={selectFile} />
        </label>
      </div>
      <p role="status" className={selection && notice ? 'sr-only' : 'records-status'}>{phase === 'reading' ? '正在读取备份…' : phase === 'restoring' ? '正在导入备份…' : notice}</p>
      {error && <p className="records-error" role="alert">{error}</p>}
      {phase === 'reading' && <button type="button" className="text-action" onClick={cancel}>取消导入</button>}
      {plan && (
        <section className="records-preview" aria-labelledby="import-preview-title">
          <h3 id="import-preview-title">导入预览</h3>
          <p className="records-filename">{selection.name}</p>
          <p>预计新增 <strong>{plan.added}</strong> 条记录，冲突 <strong>{plan.conflicts}</strong> 处。</p>
          {plan.activityChange && <dl className="records-activity-change" aria-label="打卡摘要变更">
            <div><dt>连续打卡</dt><dd>{plan.activityChange.from.streak} 天 → {plan.activityChange.to.streak} 天</dd></div>
            <div><dt>最近打卡日期</dt><dd>{plan.activityChange.from.lastActive || '暂无'} → {plan.activityChange.to.lastActive || '暂无'}</dd></div>
          </dl>}
          <ul className="records-preview-weeks" aria-label="备份中的周次" tabIndex={plan.weeks.length > 4 ? 0 : undefined}>
            {plan.weeks.map(week => (
              <li key={week.weekId}>
                <time dateTime={week.weekId}>{week.weekId}</time>
                <span>任务状态 {week.tasks} 条 · 练习 {week.attempts} 次</span>
                <span>新增 {week.added} 条 · 冲突 {week.conflicts} 处</span>
              </li>
            ))}
          </ul>
          <p>确认后补入缺少的记录。同一条记录有冲突时，保留本地内容。</p>
          {plan.changed === false && <p>这份备份没有可补入的内容。</p>}
          <div className="records-actions">
            <button type="button" className="primary-action" disabled={phase === 'restoring' || plan.changed === false} onClick={confirm}>确认导入</button>
            <button type="button" className="text-action" disabled={phase === 'restoring'} onClick={cancel}>取消导入</button>
          </div>
        </section>
      )}
    </section>
  );
}

function GroupResults({ groups, repeats }) {
  return (
    <section className="records-panel" aria-labelledby="group-heading">
      <h2 id="group-heading">分项练习统计</h2>
      {groups.length === 0 ? <p className="records-subtle">尚无练习记录</p> : (
        <table className="records-results" aria-labelledby="group-heading">
          <thead><tr><th scope="col">科目与题型</th><th scope="col">范围</th><th scope="col">次数</th><th scope="col">原始结果 / 反馈</th></tr></thead>
          <tbody>{groups.map(group => (
            <tr key={JSON.stringify([group.skill, group.taskType, group.scope])}>
              <th scope="row"><strong>{group.skill}</strong><span>{group.taskType}</span></th>
              <td>{group.scope}</td><td>{group.count}</td>
              <td>
                {group.total > 0 && <span>答对 {group.correct}/{group.total}</span>}
                {group.missingScores > 0 && <span>未记录题数 {group.missingScores} 次</span>}
                {group.selfReviews > 0 && <span>自评 {group.selfReviews} 次</span>}
                {group.teacherReviews > 0 && <span>教师反馈 {group.teacherReviews} 次</span>}
                {group.missingFeedback > 0 && <span>未记录反馈来源 {group.missingFeedback} 次</span>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      )}
      {repeats.length > 0 && <>
        <h3 className="records-subheading">同卡重练</h3>
        <ul className="records-repeat-list">{repeats.map(({ first, latest, count }) => {
          let result = '';
          if (hasRawScore(first) && hasRawScore(latest) && first.total === latest.total) {
            result = `${first.correct}/${first.total} → ${latest.correct}/${latest.total}`;
          } else if (first.feedback && latest.feedback) {
            result = `${first.feedback} → ${latest.feedback}`;
          }
          return <li key={latest.id}>
            <strong>{latest.title}</strong><span>{count} 次</span>
            <p>周内首次与最近重练 {result && <b>{result}</b>}</p>
            <small><time dateTime={first.date}>{first.date}</time> 至 <time dateTime={latest.date}>{latest.date}</time></small>
          </li>;
        })}</ul>
      </>}
    </section>
  );
}

function AttemptHistory({ attempts }) {
  return (
    <section className="records-panel" aria-labelledby="attempt-heading">
      <h2 id="attempt-heading">练习明细</h2>
      {attempts.map(attempt => {
        const card = PRACTICE_CARDS.find(item => item.id === attempt.cardId && item.version === attempt.cardVersion)
          || { id: attempt.cardId, errorLabel: '错因与改进' };
        return <details className="records-attempt" key={attempt.id}>
          <summary>
            <span><span className="records-attempt-meta"><time dateTime={attempt.date}>{attempt.date}</time> · {attempt.skill} · {attempt.scope}</span>
              <strong>{attempt.title}</strong></span>
            <span className="records-outcome">{hasRawScore(attempt) ? `${attempt.correct}/${attempt.total}` : attempt.feedback}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <dl className="records-answer-list">
            <div><dt>题型</dt><dd>{attempt.taskType}</dd></div>
            {attempt.feedback && <div><dt>反馈来源</dt><dd>{attempt.feedback}</dd></div>}
            {practiceHistoryFields(card, attempt).map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
            <div><dt>当次约定复习日</dt><dd>{attempt.reviewDate ? <time dateTime={attempt.reviewDate}>{attempt.reviewDate}</time> : '未设置'}</dd></div>
          </dl>
        </details>;
      })}
    </section>
  );
}

function TaskNotes({ tasks, reflections }) {
  return (
    <section className="records-panel" aria-labelledby="task-notes-heading">
      <h2 id="task-notes-heading">周计划记录</h2>
      {tasks.length > 0 && <>
        <h3 className="records-subheading">任务与笔记</h3>
        <ul className="records-task-list">{tasks.map(task => (
          <li key={task.id}>
            <div className="records-task-line"><strong>{task.title}</strong><span>{task.dayName}</span>
              <span data-state={task.status}>{task.status === 'completed' ? '已完成' : task.status === 'skipped' ? '已跳过' : '待办'}</span></div>
            {task.note && <p className="records-saved-text"><span className="records-inline-label">难点笔记</span><span>{task.note}</span></p>}
          </li>
        ))}</ul>
      </>}
      {reflections.length > 0 && <>
        <h3 className="records-subheading">心情与复盘</h3>
        <ul className="records-task-list">{reflections.map(day => (
          <li key={day.dayId}>
            <div className="records-task-line"><strong>{day.dayName}</strong>{day.mood && <span>心情 {day.mood}</span>}</div>
            {day.reflection && <p className="records-saved-text">{day.reflection}</p>}
          </li>
        ))}</ul>
      </>}
    </section>
  );
}

function ReviewDates({ reviews }) {
  return (
    <section className="records-panel" aria-labelledby="review-dates-heading">
      <h2 id="review-dates-heading">练习时约定的复习日</h2>
      <ul className="records-review-list">{reviews.map(item => (
        <li key={item.id}>
          <time dateTime={item.reviewDate}>{item.reviewDate}</time><span>{item.title}</span>
        </li>
      ))}</ul>
    </section>
  );
}

export default function RecordsView({ progress, archives, today, onExport, onPreview, onRestore, onBack }) {
  const [selectedId, setSelectedId] = useState(null);
  const weeks = useMemo(() => getReportWeeks(progress, archives, today), [progress, archives, today]);
  const current = weeks.find(week => week.relative === '本周');
  const selected = weeks.find(week => week.weekId === selectedId) || current;
  const report = useMemo(() => summarizeWeek(selected.data), [selected.data]);

  return (
    <div className="records-view">
      <header className="view-heading"><h1>学习记录</h1><button type="button" className="text-action" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />返回今日</button></header>
      <div className="records-layout">
        <section className="records-overview" aria-labelledby="report-heading">
          <div className="records-week-heading">
            <div>
              <h2 id="report-heading">{selected.relative || '历史'}周报</h2>
              <p><time dateTime={selected.weekId}>{selected.weekId}</time>{selected.weekEnd && <> 至 <time dateTime={selected.weekEnd}>{selected.weekEnd}</time></>}</p>
            </div>
            <div className="records-selector"><label htmlFor="records-week">选择周次</label>
              <select id="records-week" value={selected.weekId} onChange={event => setSelectedId(event.target.value === current.weekId ? null : event.target.value)}>
                {weeks.map(week => <option key={week.weekId} value={week.weekId}>{week.relative && `${week.relative} · `}{week.weekId}</option>)}
              </select>
            </div>
          </div>
          <dl className="records-totals">
            <div><dt>已完成任务</dt><dd>{report.completed}<small>项</small></dd></div>
            <div><dt>已跳过任务</dt><dd>{report.skipped}<small>项</small></dd></div>
            <div><dt>练习次数</dt><dd>{report.attempts.length}<small>次</small></dd></div>
          </dl>
          {!report.hasRecords && <p className="records-empty">尚无练习记录</p>}
        </section>
        <BackupPanel onExport={onExport} onPreview={onPreview} onRestore={onRestore} />
        {report.hasRecords && <div className="records-details" key={selected.weekId}>
          <GroupResults groups={report.groups} repeats={report.repeats} />
          {report.reviews.length > 0 && <ReviewDates reviews={report.reviews} />}
          {report.attempts.length > 0 && <AttemptHistory attempts={report.attempts} />}
          {(report.tasks.length > 0 || report.reflections.length > 0) && <TaskNotes tasks={report.tasks} reflections={report.reflections} />}
        </div>}
      </div>
    </div>
  );
}
