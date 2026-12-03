import React from 'react';
import { Check, CheckCircle2, ChevronDown, ChevronUp, Circle, Edit3, LocateFixed, SkipForward, Undo2 } from 'lucide-react';
import { WEEK_TASKS, taskColors } from './study-plan.js';
import { PRACTICE_CARDS } from './practice-content.js';

const moods = ['🤩', '😊', '😌', '😐', '😫', '🫠', '🤯'];
const states = {
  pending: { label: '待办', Icon: Circle },
  completed: { label: '已完成', Icon: CheckCircle2 },
  skipped: { label: '已跳过', Icon: SkipForward },
};

export default function WeeklyPlan({ todayId, taskStatus, notes, dailyMoods, extraTasks, expandedDays,
  onStatus, onNote, onExpand, onMood, onReflection, onReflectionBlur, onToday, onPractice }) {
  return (
    <div className="planner">
      <header className="view-heading"><h1>本周计划</h1><button className="text-action" onClick={onToday}><LocateFixed size={16} />定位今天</button></header>
      {WEEK_TASKS.map(day => {
        const expanded = !!expandedDays[day.dayId];
        const mood = dailyMoods[day.dayId];
        return (
          <section key={day.dayId} className="day-sheet" aria-labelledby={`day-${day.dayId}`}>
            <header>
              <h2 id={`day-${day.dayId}`} tabIndex={-1}>{day.dayName}<small lang="en">{day.en}</small></h2>
              {day.dayId === todayId && <span className="today-label">今天</span>}
            </header>
            {day.tasks.map(task => {
              const state = taskStatus[task.id] || 'pending';
              const { label, Icon: StateIcon } = states[state] || states.pending;
              const completed = state === 'completed';
              const skipped = state === 'skipped';
              const hasNote = !!notes[task.id]?.trim();
              const practice = PRACTICE_CARDS.find(card => card.planTaskId === task.id);
              return (
                <div key={task.id} id={`task-${task.id}`} role="group" aria-labelledby={`title-${task.id}`} tabIndex={-1}
                  className="task-row" data-state={state}>
                  <div className="task-meta">
                    <span className={`task-type ${taskColors[task.type]}`}>{task.type}</span>
                    <span>{task.minutes} 分钟</span><span className="task-state"><StateIcon size={13} aria-hidden="true" />{label}</span>
                  </div>
                  <h3 id={`title-${task.id}`}>{task.title}</h3>
                  <p className="task-detail">{task.detail}</p>
                  {practice && <button id={'plan-' + practice.id} className="plan-practice" onClick={event => onPractice(practice.id, event.currentTarget.id)}>打开{practice.skill}练习卡 · {practice.taskType}</button>}
                  <div className="task-actions">
                    {!skipped && (
                      <button className="task-primary" aria-label={`${task.title}，${completed ? '撤销完成' : '完成任务'}：${label}`}
                        onClick={() => onStatus(task.id, completed ? null : 'completed')}>
                        {completed ? <Undo2 size={15} /> : <Check size={15} />}{completed ? '撤销完成' : '完成任务'}
                      </button>
                    )}
                    {!completed && (
                      <button className={skipped ? 'task-primary' : 'task-skip'} aria-label={skipped ? `${task.title}，撤销跳过：${label}` : undefined}
                        onClick={() => onStatus(task.id, skipped ? null : 'skipped')}>
                        {skipped ? <Undo2 size={15} /> : <SkipForward size={14} />}{skipped ? '撤销跳过' : '跳过'}
                      </button>
                    )}
                    <button className="task-note" onClick={event => onNote(task, event.currentTarget)}>
                      <Edit3 size={14} />{hasNote ? '查看难点笔记' : '添加学习难点...'}
                    </button>
                  </div>
                  {hasNote && <p className="saved-note">"{notes[task.id]}"</p>}
                </div>
              );
            })}
            <div className="day-reflection">
              <button className="reflection-toggle" aria-expanded={expanded} aria-controls={`reflection-${day.dayId}`}
                onClick={() => onExpand(day.dayId)}>
                今日复盘 &amp; 心情 <span>{!expanded && mood}{expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
              </button>
              <div id={`reflection-${day.dayId}`} hidden={!expanded}>
                <p>今天的心情</p>
                <div className="mood-choices">
                  {moods.map(emoji => <button key={emoji} aria-label={`心情 ${emoji}`} aria-pressed={mood === emoji}
                    onClick={() => onMood(day.dayId, emoji)}>{emoji}</button>)}
                </div>
                <label htmlFor={`review-${day.dayId}`}>心得与补充任务</label>
                <textarea id={`review-${day.dayId}`} aria-label={`${day.dayName}复盘`} rows={2}
                  placeholder="记下今天的收获或想再练的一题。" value={extraTasks[day.dayId] || ''}
                  onChange={event => onReflection(day.dayId, event.target.value)} onBlur={onReflectionBlur} />
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
