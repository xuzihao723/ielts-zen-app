const sampleIndex = 'https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test';
const listeningFiles = 'https://ielts.org/cdn/computer-delivered-sample-tests-listening/ielts-listening-computer-delivered-multiple-choice-one-answer-';
const formatPages = 'https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-';
const readingChoices = { TRUE: '符合原文', FALSE: '与原文矛盾', 'NOT GIVEN': '原文信息不足' };
const listeningChoices = { A: 'A', B: 'B', C: 'C' };
const academicDrill = {
  examType: 'IELTS Academic', version: 1, scope: '专项', reviewedOn: '2026-12-03',
  reviewRule: '默认 3 天后重练，也可以选择其他日期或结束复习。新记录决定这张卡的下一次复习时间。',
};

export const PRACTICE_CARDS = [
  {
    ...academicDrill, id: 'listen-judy-research', planTaskId: 'mon_2', skill: '听力',
    title: 'Judy 与导师讨论研究', taskType: 'Part 3 单项选择', topic: '伦敦东区的生活史', minutes: 15,
    instruction: '打开 IELTS 官方题目，先听一遍 Judy 和导师、同学的讨论。在官方页面读题，将每题从上到下的三个选项依次记为 A、B、C，在这里记录选择。需要重听时，可打开同题音频。',
    completionCriteria: '记录 3 个选择，核对答案，并留下 1 处错因或听写订正。',
    sources: [
      { kind: 'task', label: '官方题目与录音', url: 'https://ielts.inspera.com/player/?assessmentRunId=189697549&context=exam' },
      { kind: 'audio', label: '单独打开同题音频', url: 'https://ielts.inspera.com/file/cil/content_item_53239007_189693860/audio?cacheable=true&assessmentRunId=189697549' },
      { kind: 'key', label: '官方答案（PDF）', url: listeningFiles + 'answer-key.pdf' },
      { kind: 'transcript', label: '官方听力文本（PDF）', url: listeningFiles + 'transcript.pdf' },
      { kind: 'index', label: 'IELTS 官方样题目录', url: sampleIndex },
    ],
    questions: [
      { key: 'q1', choices: listeningChoices, correct: 'A' },
      { key: 'q2', choices: listeningChoices, correct: 'C' },
      { key: 'q3', choices: listeningChoices, correct: 'B' },
    ],
    errorLabel: '错因或听写',
    reviewPrompt: '重听最不确定的一题，记下让你改选的词句，或听写一句后对照文本订正。全对时也可以记录排除干扰项的依据。',
  },
  {
    ...academicDrill, id: 'read-marie-curie', planTaskId: 'tue_3', skill: '阅读',
    title: '从原文判断居里夫人的经历', taskType: '判断题（True / False / Not Given）', topic: '居里夫人的求学与获奖经历', minutes: 15,
    instruction: '读 IELTS 官方短文，判断第 1–3 题。任选一题写下题号和相关段落，摘一个短语或用自己的话概括依据。如果原文信息不足，写清缺了哪项信息。',
    completionCriteria: '记录 3 个判断，为其中一题标出原文依据，核对后写出订正理由。',
    sources: [
      { kind: 'task', label: '官方原文与判断题', url: 'https://ielts.inspera.com/player/?assessmentRunId=189698592&context=exam' },
      { kind: 'paper', label: '同题 PDF（第 12–13 页）', url: 'https://ielts.org/cdn/Sample-tests/ielts-academic-reading-sample-tasks-2023.pdf#page=12' },
      { kind: 'key', label: '官方答案（PDF）', url: 'https://ielts.org/cdn/computer-delivered-sample-tests-academic-reading/ielts-academic-reading-computer-delivered-identifying-information-true-flase-not-given-answer-key.pdf' },
      { kind: 'index', label: 'IELTS 官方样题目录', url: sampleIndex },
    ],
    questions: [
      { key: 'q1', choices: readingChoices, correct: 'FALSE' },
      { key: 'q2', choices: readingChoices, correct: 'NOT GIVEN' },
      { key: 'q3', choices: readingChoices, correct: 'TRUE' },
    ],
    errorLabel: '订正或辨析',
    reviewPrompt: '挑一题写下原判断与核对后的理由。全对时，解释为什么最不确定的那题可以排除另两种判断。',
  },
  {
    ...academicDrill, id: 'write-library-visits', planTaskId: 'tue_2', skill: '写作',
    title: '两家图书馆的到访趋势', taskType: 'Task 1 图表概述', topic: '公共图书馆的使用变化', minutes: 15,
    instruction: '根据下图用一到两句英文写出概述。先保留初稿，再按自查要点写一版改稿，并说明你具体改了什么。',
    completionCriteria: '保留概述初稿和改写，写出至少一项具体改动。',
    chart: {
      caption: '两家图书馆的月均到访人次（千人次，自拟数据）',
      columns: ['年份', 'West Library', 'East Library'],
      rows: [[2015, 18, 30], [2020, 25, 26], [2025, 36, 22]],
    },
    sources: [{ kind: 'format', label: 'IELTS 官方写作题型说明', url: formatPages + 'writing' }],
    criteria: [
      '沿年份检查两家馆各自的变化方向，再比较首年和末年的相对高低。',
      '读一遍概述，确认读者能看出主要变化，比较对象和时态都清楚。',
    ],
    errorField: 'change',
    reviewPrompt: '从初稿中挑一个具体问题，在改稿中解决它，并说明你改动的词句或比较关系。',
  },
  {
    ...academicDrill, id: 'speak-useful-skill', planTaskId: 'wed_2', skill: '口语',
    title: '讲述别人教会你的一项技能', taskType: 'Part 2 个人陈述', topic: '学习一项实用技能', minutes: 10,
    instruction: '按自拟题卡准备 1 分钟，再用英语讲 1–2 分钟。可以只用文字记下提纲和复盘。想回听时，可自行使用手机录音。',
    completionCriteria: '留下提纲或作答，标出一处停顿，并写出换一种说法。',
    cue: {
      prompt: 'Describe a useful skill that someone taught you.',
      points: ['Who taught you?', 'Where did you practise?', 'How do you use the skill now?', 'Explain what made it difficult at first.'],
    },
    sources: [{ kind: 'format', label: 'IELTS 官方口语题型说明', url: formatPages + 'speaking' }],
    criteria: [
      '听者能否从一个具体例子听出你学了什么、遇到什么困难？',
      '回想卡住的那一刻，用熟悉的词重新说一遍，再把后半句接上。',
    ],
    errorField: 'pause',
    reviewPrompt: '记下一个停顿或犹豫的位置，再写出一条能接着说下去的英文表达。说得顺畅时也可以选一句试着换种说法。',
  },
];

const answerLabels = {
  q1: '第 1 题', q2: '第 2 题', q3: '第 3 题', evidence: '原文依据',
  original: '概述初稿', rewrite: '概述改写', change: '具体改动',
  outline: '口语提纲或作答', pause: '停顿位置', rephrase: '换一种说法', timing: '陈述用时',
};

export function practiceAnswerLabel(key) {
  return Object.hasOwn(answerLabels, key) ? answerLabels[key] : key;
}

export function practiceAnswerText(cardId, key, value, version) {
  const card = PRACTICE_CARDS.find(item => item.id === cardId);
  if (!card || (version != null && version !== card.version)) return value;
  const choices = card.questions?.find(question => question.key === key)?.choices;
  return choices && Object.hasOwn(choices, value) && choices[value] !== value ? value + ' · ' + choices[value] : value;
}

export function practiceHistoryFields(card, attempt) {
  const answers = attempt.answers || {};
  const fields = Object.entries(answers).map(([key, value]) => [
    practiceAnswerLabel(key), practiceAnswerText(card.id, key, value, attempt.cardVersion),
  ]);
  if (attempt.error && (!card.errorField || answers[card.errorField] !== attempt.error)) {
    fields.push([card.errorLabel || '复盘', attempt.error]);
  }
  return fields;
}

export function speakingMillisecondsLeft(clock, now) {
  return clock.deadline === null ? clock.leftMs : Math.max(0, clock.deadline - now);
}

export function gradePractice(card, answers) {
  if (!card.questions) return null;
  return {
    correct: card.questions.filter(question => answers[question.key] === question.correct).length,
    total: card.questions.length,
  };
}

export const REVIEW_OPTIONS = { three: '3 天后复习', custom: '自选日期', none: '不安排复习' };

export function addCalendarDays(date, days) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function reviewDateFor(today, mode, date) {
  if (mode === 'none') return null;
  if (mode === 'three') return addCalendarDays(today, 3);
  if (mode === 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(date) && date > today && addCalendarDays(date, 0) === date) return date;
  throw new RangeError('请选择今天之后的有效日期。');
}

export function newestAttemptFirst(a, b) {
  return b.createdAt - a.createdAt || b.id.localeCompare(a.id);
}

export function dueReviews(attempts, today) {
  const latest = new Map();
  for (const attempt of attempts) {
    if (!PRACTICE_CARDS.some(card => card.id === attempt.cardId)) continue;
    const previous = latest.get(attempt.cardId);
    if (!previous || newestAttemptFirst(attempt, previous) < 0) latest.set(attempt.cardId, attempt);
  }
  return [...latest.values()]
    .filter(attempt => attempt.reviewDate && attempt.reviewDate <= today)
    .sort((a, b) => a.reviewDate.localeCompare(b.reviewDate) || a.cardId.localeCompare(b.cardId));
}
