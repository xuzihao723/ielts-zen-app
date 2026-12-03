import React from 'react';
import { Archive, ArrowRight, CalendarDays, Check, Clock, Flame, NotebookPen } from 'lucide-react';
import { daysUntil } from './zen-core.js';
import { TOTAL_TASKS, WEEK_TASKS } from './study-plan.js';
import { PRACTICE_CARDS } from './practice-content.js';

function weekRange(today) {
  const monday = new Date(today);
  monday.setDate(today.getDate() - (today.getDay() + 6) % 7);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const short = date => (date.getMonth() + 1) + '.' + String(date.getDate()).padStart(2, '0');
  return short(monday) + ' – ' + short(sunday);
}

export default function Dashboard({ today, day, taskStatus, streak, examDate, due, onExamDate, onTask, onDay, onReview, onPractice, onRecords }) {
  const pending = day.tasks.filter(task => !['completed', 'skipped'].includes(taskStatus[task.id]));
  const [next, ...later] = pending;
  const count = (tasks, state) => tasks.filter(task => taskStatus[task.id] === state).length;
  const doneToday = count(day.tasks, 'completed');
  const doneThisWeek = WEEK_TASKS.reduce((total, item) => total + count(item.tasks, 'completed'), 0);
  const percent = Math.round(doneThisWeek / TOTAL_TASKS * 100);
  const daysLeft = daysUntil(examDate, today);

  return (
    <div className="dashboard">
      <header className="home-heading">
        <h1>今日练习</h1>
        <p><CalendarDays size={16} aria-hidden="true" />{today.getMonth() + 1}月{today.getDate()}日<span>{day.dayName}</span></p>
      </header>

      <div className="home-grid">
        <section aria-label="今日任务">
          <div className="practice-sheet">
            {next ? (
              <>
                <div className="practice-meta">
                  <span className="skill-name">{next.type}</span>
                  <span><Clock size={15} aria-hidden="true" />预计 {next.minutes} 分钟</span>
                </div>
                <h2>{next.title}</h2>
                <p className="practice-detail">{next.detail}</p>
                <div className="practice-actions">
                  <button className="primary-action" onClick={() => onTask(next.id)}>开始练习 <ArrowRight size={18} aria-hidden="true" /></button>
                  <span>今日剩余 {pending.length} 项</span>
                </div>
              </>
            ) : (
              <>
                <div className="practice-meta"><Check size={18} aria-hidden="true" />今日小结</div>
                <h2>{doneToday === day.tasks.length ? '今日练习已完成' : '今日没有待办'}</h2>
                <p className="practice-detail">完成 {doneToday} 项，跳过 {count(day.tasks, 'skipped')} 项。</p>
                <div className="practice-actions">
                  <button className="primary-action" onClick={onReview}>今日复盘 <NotebookPen size={18} aria-hidden="true" /></button>
                </div>
              </>
            )}
          </div>
          {later.length > 0 && (
            <div className="up-next">
              <h3>接下来</h3>
              <ul>
                {later.map(task => (
                  <li key={task.id}>
                    <button onClick={() => onTask(task.id)}>
                      <span>{task.title}</span><small>{task.minutes} 分钟</small><ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <section className="review-due" aria-labelledby="due-heading">
            <h2 id="due-heading">待复习 <small>{due.length} 项</small></h2>
            {due.length ? <ul>{due.map(attempt => (
              <li key={attempt.cardId}>
                <div><strong>{attempt.title}</strong><p>{attempt.error || attempt.taskType}</p><small>{attempt.reviewDate} 到期</small></div>
                <button id={'due-' + attempt.cardId} onClick={event => onPractice(attempt.cardId, event.currentTarget.id)}>重练<ArrowRight size={15} aria-hidden="true" /></button>
              </li>
            ))}</ul> : <p>暂无到期练习</p>}
          </section>
        </section>

        <section className="week-summary" aria-labelledby="week-heading">
          <div className="week-head"><h2 id="week-heading">本周进度</h2><span>{weekRange(today)}</span></div>
          <div className="week-total">
            <div><strong>{doneThisWeek}</strong><span> / {TOTAL_TASKS} 项已完成</span></div>
            <span className="week-percent">{percent}%</span>
          </div>
          <div className="progress-track" role="progressbar" aria-label="本周计划完成率" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <span style={{ transform: 'scaleX(' + percent / 100 + ')' }} />
          </div>
          <div className="week-days">
            {WEEK_TASKS.map(item => (
              <button key={item.dayId} className={item.dayId === day.dayId ? 'is-today' : ''}
                aria-label={`查看${item.dayName}的计划，完成 ${count(item.tasks, 'completed')} 项，共 ${item.tasks.length} 项`}
                aria-current={item.dayId === day.dayId ? 'date' : undefined}
                onClick={() => onDay(item.dayId)}>
                <span>{item.dayId === day.dayId ? '今天' : '周' + item.dayName.slice(-1)}</span>
                <small className="day-count" aria-hidden="true">{count(item.tasks, 'completed')}/{item.tasks.length}</small>
              </button>
            ))}
          </div>
          <div className="study-stat">
            <Flame size={19} aria-hidden="true" />
            <div><h3>连续打卡</h3><p>每天完成一项即可打卡</p></div>
            <strong>{streak} <small>天</small></strong>
          </div>
          <div className="study-stat exam-stat">
            <CalendarDays size={19} aria-hidden="true" />
            <div><label htmlFor="exam-date">考试日期</label><input id="exam-date" type="date" value={examDate} onChange={event => onExamDate(event.target.value)} /></div>
            {daysLeft !== null && <strong>{daysLeft > 0 ? <>{daysLeft} <small>天后</small></> : <small>考试日已到</small>}</strong>}
          </div>
          <button id="records-entry" className="records-entry" onClick={onRecords}><Archive size={17} aria-hidden="true" />学习记录与周报<ArrowRight size={15} aria-hidden="true" /></button>
        </section>
      </div>
      <section className="practice-library" aria-labelledby="library-heading">
        <h2 id="library-heading">学术类专项练习</h2>
        <div className="library-grid">
          {PRACTICE_CARDS.map(card => (
            <button key={card.id} id={'open-' + card.id} onClick={event => onPractice(card.id, event.currentTarget.id)}>
              <span className="library-meta"><strong>{card.skill}</strong><span>{card.minutes} 分钟</span></span>
              <span className="library-title">{card.title}<ArrowRight size={17} aria-hidden="true" /></span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
