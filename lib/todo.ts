export type Priority = 1 | 2 | 3;

export type Task = {
  id: string;
  title: string;
  done: boolean;
  /** 期限（YYYY-MM-DD、なしは空文字） */
  due: string;
  pri: Priority;
  created: number;
  doneAt: number;
};

export type Filter = 'open' | 'today' | 'all' | 'done';
export type Sort = 'due' | 'pri' | 'new';

export const FILTERS: [Filter, string][] = [
  ['open', '未完了'],
  ['today', '今日まで'],
  ['all', 'すべて'],
  ['done', '完了'],
];
export const SORTS: [Sort, string][] = [
  ['due', '期限が近い順'],
  ['pri', '優先度順'],
  ['new', '新しい順'],
];
export const PRI_LABEL: Record<Priority, string> = { 3: '高', 2: '中', 1: '低' };

const WD = '日月火水木金土';
const pad = (n: number) => String(n).padStart(2, '0');

/* 日付はすべてローカル時刻で扱う（toISOString は UTC になるので使わない） */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => ymd(new Date());
const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const md = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`;
export const longDate = (d: Date) => `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`;

export function dueLabel(s: string, today: string) {
  if (s === today) return '今日';
  if (s === addDays(today, 1)) return '明日';
  if (s === addDays(today, -1)) return '昨日';
  return md(parse(s));
}
export function doneLabel(ms: number, today: string) {
  const d = new Date(ms);
  return ymd(d) === today ? `今日 ${d.getHours()}:${pad(d.getMinutes())}` : md(d);
}

export const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** 保存データを検証して Task に整える。不正なら null */
export function clean(o: unknown): Task | null {
  if (!o || typeof o !== 'object') return null;
  const r = o as Record<string, unknown>;
  const title = String(r.title ?? '').trim().slice(0, 200);
  if (!title || !r.id) return null;
  const pri = [1, 2, 3].includes(r.pri as number) ? (r.pri as Priority) : 2;
  const due = typeof r.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.due) ? r.due : '';
  return { id: String(r.id), title, done: !!r.done, due, pri, created: Number(r.created) || 0, doneAt: Number(r.doneAt) || 0 };
}

/* 保存（localStorage） */
export const TASKS_KEY = 'todo.tasks.v1';
const PREFS_KEY = 'todo.prefs.v1';

export function loadTasks(): Task[] {
  try {
    const a = JSON.parse(localStorage.getItem(TASKS_KEY) || '[]');
    return Array.isArray(a) ? a.map(clean).filter((t): t is Task => t !== null) : [];
  } catch {
    return [];
  }
}
/** 保存できたら true */
export function saveTasks(tasks: Task[]): boolean {
  try {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}
export function loadPrefs(): { filter?: Filter; sort?: Sort } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return {
      filter: FILTERS.some(([k]) => k === p.filter) ? p.filter : undefined,
      sort: SORTS.some(([k]) => k === p.sort) ? p.sort : undefined,
    };
  } catch {
    return {};
  }
}
export function savePrefs(filter: Filter, sort: Sort) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ filter, sort }));
  } catch {}
}

/* 集計・絞り込み・並び替え */
export function countTasks(tasks: Task[], today: string) {
  let open = 0, done = 0, over = 0, tod = 0;
  for (const x of tasks) {
    if (x.done) { done++; continue; }
    open++;
    if (x.due && x.due < today) over++;
    else if (x.due === today) tod++;
  }
  return { open, done, over, tod, today: over + tod, all: tasks.length };
}

export function isVisible(x: Task, filter: Filter, q: string, today: string, linger: Set<string>) {
  if (q && !x.title.toLowerCase().includes(q.toLowerCase())) return false;
  if (linger.has(x.id)) return true; // 直前に切り替えたタスクは少しの間その場に残す
  if (filter === 'open') return !x.done;
  if (filter === 'done') return x.done;
  if (filter === 'today') return !x.done && !!x.due && x.due <= today;
  return true;
}

export function compareTasks(sort: Sort, linger: Set<string>) {
  const isDone = (x: Task) => x.done && !linger.has(x.id);
  return (a: Task, b: Task) => {
    if (isDone(a) !== isDone(b)) return isDone(a) ? 1 : -1;
    if (isDone(a)) return b.doneAt - a.doneAt;
    const du = (a.due || '9999').localeCompare(b.due || '9999');
    const pr = b.pri - a.pri;
    const cr = a.created - b.created;
    if (sort === 'pri') return pr || du || cr;
    if (sort === 'new') return b.created - a.created;
    return du || pr || cr;
  };
}

export function sampleTasks(today: string): Task[] {
  const now = Date.now();
  const t = (title: string, due: string, pri: Priority, created: number, done = false): Task => ({
    id: newId() + created, title, due, pri, created, done, doneAt: done ? now - 3600000 : 0,
  });
  return [
    t('請求書を経理に送る', today, 3, now - 4),
    t('週次ミーティングの資料をまとめる', addDays(today, 1), 2, now - 3),
    t('図書館の本を返す', addDays(today, -1), 2, now - 2),
    t('歯医者の予約を取る', '', 1, now - 1),
    t('会議室を予約する', '', 2, now - 5, true),
  ];
}
