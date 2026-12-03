'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FILTERS, PRI_LABEL, SORTS, TASKS_KEY,
  compareTasks, countTasks, doneLabel, dueLabel, isVisible, loadPrefs, loadTasks, longDate,
  newId, sampleTasks, savePrefs, saveTasks, todayStr,
  type Filter, type Priority, type Sort, type Task,
} from '@/lib/todo';

type Toast = { msg: string; restore: Task[] } | null;

export default function TodoApp() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [today, setToday] = useState('');
  const [filter, setFilter] = useState<Filter>('open');
  const [sort, setSort] = useState<Sort>('due');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [justId, setJustId] = useState<string | null>(null);
  const [linger, setLinger] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<Toast>(null);

  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [pri, setPri] = useState<Priority>(2);

  const titleRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const lingerTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // 初回：ブラウザの保存データと表示設定を読み込む
  useEffect(() => {
    setTasks(loadTasks());
    const p = loadPrefs();
    if (p.filter) setFilter(p.filter);
    if (p.sort) setSort(p.sort);
    setToday(todayStr());
    setReady(true);

    // 日付が変わったときのために 1 分ごとに今日を更新
    const tick = setInterval(() => setToday(todayStr()), 60000);
    // 別タブでの変更を反映
    const onStorage = (e: StorageEvent) => { if (e.key === TASKS_KEY) setTasks(loadTasks()); };
    window.addEventListener('storage', onStorage);
    return () => { clearInterval(tick); window.removeEventListener('storage', onStorage); };
  }, []);

  useEffect(() => { if (ready) setSaveFailed(!saveTasks(tasks)); }, [tasks, ready]);
  useEffect(() => { if (ready) savePrefs(filter, sort); }, [filter, sort, ready]);

  // キーボード：N で新規、/ で検索
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input,select,textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); titleRef.current?.focus(); }
      else if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => () => { clearTimeout(lingerTimer.current); clearTimeout(toastTimer.current); }, []);

  const n = useMemo(() => countTasks(tasks, today), [tasks, today]);
  const shown = useMemo(
    () => tasks.filter(x => isVisible(x, filter, q.trim(), today, linger)).sort(compareTasks(sort, linger)),
    [tasks, filter, q, today, linger, sort],
  );

  const showToast = useCallback((msg: string, restore: Task[]) => {
    setToast({ msg, restore });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  }, []);

  const changeFilter = (f: Filter) => { setFilter(f); setLinger(new Set()); };

  function addTask(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) { titleRef.current?.focus(); return; }
    const task: Task = { id: newId(), title: t.slice(0, 200), done: false, due, pri, created: Date.now(), doneAt: 0 };
    setTasks(prev => [...prev, task]);
    setTitle(''); setDue(''); setPri(2);
    titleRef.current?.focus();
    // 今の絞り込みでは見えないタスクなら「すべて」に切り替える
    if (!isVisible(task, filter, q, today, linger)) { changeFilter('all'); setQ(''); }
  }

  function toggle(x: Task) {
    const done = !x.done;
    if (done) {
      setJustId(x.id);
      setTimeout(() => setJustId(cur => (cur === x.id ? null : cur)), 600);
    }
    setLinger(prev => new Set(prev).add(x.id));
    clearTimeout(lingerTimer.current);
    lingerTimer.current = setTimeout(() => setLinger(new Set()), 1600);
    setTasks(prev => prev.map(t => (t.id === x.id ? { ...t, done, doneAt: done ? Date.now() : 0 } : t)));
  }

  function remove(ids: string[], msg: string) {
    const gone = tasks.filter(t => ids.includes(t.id));
    setTasks(prev => prev.filter(t => !ids.includes(t.id)));
    showToast(msg, gone);
  }

  function undo() {
    if (!toast) return;
    const restore = toast.restore;
    setTasks(prev => [...prev, ...restore.filter(r => !prev.some(p => p.id === r.id))]);
    setToast(null);
    clearTimeout(toastTimer.current);
  }

  function saveEdit(id: string, patch: Pick<Task, 'title' | 'due' | 'pri'>) {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, ...patch } : t)));
    setEditing(null);
  }

  const counts: Record<Filter, number> = { open: n.open, today: n.today, all: n.all, done: n.done };

  return (
    <>
      <header className="top">
        <div className="wrap">
          <div>
            <h1>やること</h1>
            <p className="today">{today && longDate(new Date())}</p>
          </div>
          <div className="prog">
            <div className="num">
              {n.done}<small>/ {n.all} 件 完了</small>
            </div>
            <div className="bar"><i style={{ width: `${n.all ? (n.done / n.all) * 100 : 0}%` }} /></div>
            <div className="chips">
              {n.over > 0 && <span className="hot">期限切れ {n.over} 件</span>}
              {n.tod > 0 && <span>今日が期限 {n.tod} 件</span>}
            </div>
          </div>
        </div>
      </header>

      <main className="wrap">
        <form className="add" onSubmit={addTask} autoComplete="off">
          <input ref={titleRef} className="in title" value={title} onChange={e => setTitle(e.target.value)}
            placeholder="新しいタスクを入力して Enter" maxLength={200} aria-label="新しいタスク" />
          <input className="in" type="date" value={due} onChange={e => setDue(e.target.value)} aria-label="期限" />
          <PrioritySelect value={pri} onChange={setPri} />
          <button className="btn main" disabled={!ready}>追加</button>
        </form>

        <div className="tools">
          <div className="tabs" role="group" aria-label="表示の絞り込み">
            {FILTERS.map(([k, label]) => (
              <button key={k} type="button" className="tab" aria-pressed={filter === k} onClick={() => changeFilter(k)}>
                {label}<b>{counts[k]}</b>
              </button>
            ))}
          </div>
          <div className="find">
            <input ref={searchRef} className="in" type="search" placeholder="検索" aria-label="タスクを検索"
              value={q} onChange={e => setQ(e.target.value.trimStart())}
              onKeyDown={e => { if (e.key === 'Escape') setQ(''); }} />
            <select aria-label="並び順" value={sort} onChange={e => setSort(e.target.value as Sort)}>
              {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
        </div>

        <ul className="list">
          {shown.map(x =>
            x.id === editing ? (
              <EditRow key={x.id} task={x} onSave={p => saveEdit(x.id, p)} onCancel={() => setEditing(null)} />
            ) : (
              <TaskRow key={x.id} task={x} today={today} just={x.id === justId}
                onToggle={() => toggle(x)} onEdit={() => setEditing(x.id)}
                onDelete={() => remove([x.id], `「${x.title}」を削除しました`)} />
            ),
          )}
          {shown.length === 0 && (
            <EmptyState ready={ready} total={n.all} open={n.open} filter={filter} q={q.trim()}
              onSample={() => setTasks(prev => [...prev, ...sampleTasks(todayStr())])} />
          )}
        </ul>

        <div className="foot">
          <p className={saveFailed ? 'err' : ''}>
            {saveFailed ? 'このブラウザでは保存できません（プライベートモードなど）。' : 'このブラウザに保存しています。'}
          </p>
          <p className="hint"><kbd>N</kbd>新規 <kbd>/</kbd>検索</p>
          <button type="button" className="linkbtn" disabled={!n.done}
            onClick={() => remove(tasks.filter(t => t.done).map(t => t.id), `完了済み ${n.done} 件を削除しました`)}>
            完了済みを削除（{n.done}）
          </button>
        </div>
      </main>

      <div className={`toast${toast ? ' show' : ''}`} role="status">
        <span>{toast?.msg}</span>
        <button type="button" onClick={undo}>元に戻す</button>
      </div>
    </>
  );
}

function PrioritySelect({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <select aria-label="優先度" value={value} onChange={e => onChange(Number(e.target.value) as Priority)}>
      {([3, 2, 1] as Priority[]).map(p => <option key={p} value={p}>優先度 {PRI_LABEL[p]}</option>)}
    </select>
  );
}

function TaskRow({ task: x, today, just, onToggle, onEdit, onDelete }: {
  task: Task; today: string; just: boolean; onToggle: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const over = !x.done && !!x.due && x.due < today;
  const cls = ['task', `p${x.pri}`, x.done && 'done', over && 'over', !x.done && x.due === today && 'duetoday', just && x.done && 'just']
    .filter(Boolean).join(' ');
  return (
    <li className={cls}>
      <button className="chk" aria-pressed={x.done} aria-label={`${x.done ? '未完了に戻す' : '完了にする'}: ${x.title}`} onClick={onToggle}>
        <span className="stamp" aria-hidden="true">済</span>
      </button>
      <div>
        <span className="ttl" onDoubleClick={onEdit}>{x.title}</span>
        <div className="meta">
          {x.pri !== 2 && <span className="chip pri">優先度 {PRI_LABEL[x.pri]}</span>}
          {x.due && <span className="chip due">{over ? '期限切れ' : '期限'} {dueLabel(x.due, today)}</span>}
          {x.done && x.doneAt > 0 && <span>{doneLabel(x.doneAt, today)} 完了</span>}
        </div>
      </div>
      <div className="acts">
        <button className="ib" aria-label={`編集: ${x.title}`} onClick={onEdit}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
          </svg>
        </button>
        <button className="ib del" aria-label={`削除: ${x.title}`} onClick={onDelete}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
          </svg>
        </button>
      </div>
    </li>
  );
}

function EditRow({ task, onSave, onCancel }: {
  task: Task; onSave: (p: Pick<Task, 'title' | 'due' | 'pri'>) => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [due, setDue] = useState(task.due);
  const [pri, setPri] = useState<Priority>(task.pri);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);

  return (
    <li className="task editing" onKeyDown={e => { if (e.key === 'Escape') onCancel(); }}>
      <form className="editf" onSubmit={e => {
        e.preventDefault();
        const t = title.trim();
        if (t) onSave({ title: t.slice(0, 200), due, pri });
      }}>
        <input ref={ref} className="in title" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} aria-label="タスク名" required />
        <input className="in" type="date" value={due} onChange={e => setDue(e.target.value)} aria-label="期限" />
        <PrioritySelect value={pri} onChange={setPri} />
        <button className="btn main">保存</button>
        <button type="button" className="btn" onClick={onCancel}>取消</button>
      </form>
    </li>
  );
}

function EmptyState({ ready, total, open, filter, q, onSample }: {
  ready: boolean; total: number; open: number; filter: Filter; q: string; onSample: () => void;
}) {
  if (!ready) return <li className="empty">読み込み中…</li>;
  if (!total) return (
    <li className="empty">
      <strong>まだタスクがありません</strong>
      上の欄にやることを書いて Enter で追加できます。<br />
      <button type="button" className="btn" onClick={onSample}>サンプルを入れてみる</button>
    </li>
  );
  if (q) return <li className="empty"><strong>見つかりません</strong>「{q}」を含むタスクはありません。</li>;
  if (filter === 'done') return <li className="empty"><strong>完了したタスクはまだありません</strong>丸をクリックすると済の印が押されます。</li>;
  return (
    <li className="empty">
      <span className="bigstamp" aria-hidden="true">済</span>
      <strong>{filter === 'today' ? '今日までのタスクは片づきました' : 'すべて片づきました'}</strong>
      {open ? `残りは期限が先のタスク ${open} 件です。` : 'おつかれさまでした。'}
    </li>
  );
}
