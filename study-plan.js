// 静态数据：周计划任务库
export const WEEK_TASKS = [
  { dayId: 1, dayName: '星期一', en: 'Monday', tasks: [
    { id: 'mon_1', type: '词汇', title: '词汇拓展', detail: '结合语境，学习并背诵 60 个新单词。', minutes: 45 },
    { id: 'mon_2', type: '听力', title: '听力实战', detail: '完成 1-2 套雅思听力真题，重点进行错题精听。', minutes: 90 }
  ]},
  { dayId: 2, dayName: '星期二', en: 'Tuesday', tasks: [
    { id: 'tue_1', type: '词汇', title: '词汇复习', detail: '根据记忆曲线，复习并新背诵 60 个单词。', minutes: 45 },
    { id: 'tue_2', type: '写作', title: '小作文 (Task 1)', detail: '练习图表描述，注意数据对比句型。', minutes: 20 },
    { id: 'tue_3', type: '阅读', title: '阅读练习', detail: '计时完成 1 个雅思阅读 Section，圈出长难句。', minutes: 20 }
  ]},
  { dayId: 3, dayName: '星期三', en: 'Wednesday', tasks: [
    { id: 'wed_1', type: '听力', title: '专项提升', detail: '针对薄弱题型（如地图题、配对题）进行突破。', minutes: 30 },
    { id: 'wed_2', type: '口语', title: '口语对练', detail: '与搭档进行 Part 1 & 2 模拟对话，录音并回顾。', minutes: 25 }
  ]},
  { dayId: 4, dayName: '星期四', en: 'Thursday', tasks: [
    { id: 'thu_1', type: '词汇', title: '综合复习', detail: '盘点回顾本周前三天积累的所有生词。', minutes: 25 },
    { id: 'thu_2', type: '写作', title: '大作文 (Task 2)', detail: '练习议论文写作，构建清晰逻辑框架。', minutes: 40 }
  ]},
  { dayId: 5, dayName: '星期五', en: 'Friday', tasks: [
    { id: 'fri_1', type: '调整', title: '缓冲休息日', detail: '整理本周错题集，轻松翻阅笔记，为周末蓄力。', minutes: 20 }
  ]},
  { dayId: 6, dayName: '星期六', en: 'Saturday', tasks: [
    { id: 'sat_1', type: '模拟', title: '全真模拟', detail: '自选一套完整真题（听、说、读、写）严格限时完成。', minutes: 180 },
    { id: 'sat_2', type: '词汇', title: '周末巩固', detail: '背诵并默写本周核心错词 100 个，加深肌肉记忆。', minutes: 45 }
  ]},
  { dayId: 7, dayName: '星期日', en: 'Sunday', tasks: [
    { id: 'sun_1', type: '复盘', title: '深度复盘', detail: '精读周六模考阅读错题，分析错因及同义替换。', minutes: 35 },
    { id: 'sun_2', type: '词汇', title: '词汇冲刺', detail: '继续背单词，挑战进阶高频词汇 50 个。', minutes: 40 }
  ]}
];

export const TOTAL_TASKS = WEEK_TASKS.reduce((acc, curr) => acc + curr.tasks.length, 0);

export const taskColors = {
  '词汇': 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  '听力': 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  '写作': 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
  '阅读': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  '口语': 'bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300',
  '调整': 'bg-slate-200 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300',
  '模拟': 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  '复盘': 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
};
