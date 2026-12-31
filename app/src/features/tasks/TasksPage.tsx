import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useStore } from '../../store';
import { PRIORITIES } from '../../types';
import type { Priority, Task } from '../../types';
import { daysFromToday, todayISO } from '../../lib/format';
import { Btn, Card, Empty, SectionTitle } from '../../components/ui';
import TaskItem from '../../components/TaskItem';
import { SCOPE_LABEL } from '../../nav';

export default function TasksPage({
  onOpen,
  initialScope,
}: {
  onOpen: (id: string) => void;
  initialScope?: string;
}) {
  const tasks = useStore((s) => s.tasks);
  const opportunities = useStore((s) => s.opportunities);
  const customers = useStore((s) => s.customers);
  const addTask = useStore((s) => s.addTask);
  const toggleTask = useStore((s) => s.toggleTask);

  const [title, setTitle] = useState('');
  const [due, setDue] = useState(todayISO());
  const [priority, setPriority] = useState<Priority>('mid');
  const [oppId, setOppId] = useState('');
  // 从今日工作台「逾期待办」卡下钻：只看已逾期（软筛选，可清除）
  const [onlyOverdue, setOnlyOverdue] = useState(initialScope === 'overdue');

  const oppName = (id?: string) => {
    if (!id) return undefined;
    const o = opportunities.find((x) => x.id === id);
    if (!o) return undefined;
    return `${customers.find((c) => c.id === o.customerId)?.name ?? ''} · ${o.name}`;
  };

  const submit = () => {
    const t = title.trim();
    if (!t) return;
    addTask({ title: t, due, priority, done: false, opportunityId: oppId || undefined });
    setTitle('');
  };

  const open = tasks.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due));
  const groups: { key: string; label: string; tone: string; items: Task[] }[] = [
    { key: 'overdue', label: '已逾期', tone: 'text-rose', items: open.filter((t) => daysFromToday(t.due) < 0) },
    { key: 'today', label: '今天', tone: 'text-amber', items: open.filter((t) => daysFromToday(t.due) === 0) },
    {
      key: 'week',
      label: '未来 7 天',
      tone: 'text-dim',
      items: open.filter((t) => {
        const d = daysFromToday(t.due);
        return d > 0 && d <= 7;
      }),
    },
    {
      key: 'later',
      label: '更晚',
      tone: 'text-faint',
      items: open.filter((t) => daysFromToday(t.due) > 7),
    },
    { key: 'done', label: '已完成', tone: 'text-faint', items: tasks.filter((t) => t.done) },
  ];
  const shown = onlyOverdue ? groups.filter((g) => g.key === 'overdue') : groups;

  return (
    <div className="space-y-4 p-5">
      {onlyOverdue ? (
        <div>
          <button
            onClick={() => setOnlyOverdue(false)}
            title="点击清除预置筛选"
            className="inline-flex items-center gap-1 rounded-md border border-rose/40 bg-rose/10 px-2 py-1 text-[13px] text-rose transition-colors hover:border-rose/70"
          >
            筛选：{SCOPE_LABEL.overdue} <X size={11} />
          </button>
        </div>
      ) : null}
      <Card className="p-3">
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-[260px] flex-1 flex-col gap-1">
            <span className="text-[12.5px] text-faint">待办内容</span>
            <input
              className="field"
              placeholder="例：把技术标第 3 章参数发给某主任确认"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12.5px] text-faint">截止</span>
            <input type="date" className="field" value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12.5px] text-faint">优先级</span>
            <select className="field" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {(Object.keys(PRIORITIES) as Priority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITIES[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-[220px] flex-col gap-1">
            <span className="text-[12.5px] text-faint">关联商机（可选）</span>
            <select className="field" value={oppId} onChange={(e) => setOppId(e.target.value)}>
              <option value="">不关联</option>
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {customers.find((c) => c.id === o.customerId)?.name} · {o.name}
                </option>
              ))}
            </select>
          </label>
          <Btn variant="primary" onClick={submit}>
            <Plus size={13} /> 添加
          </Btn>
        </div>
      </Card>

      {shown.map((g) => (
        <div key={g.key}>
          <SectionTitle
            title={g.label}
            right={<span className={`num text-[13px] ${g.tone}`}>{g.items.length}</span>}
          />
          {g.items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line px-3 py-3 text-[13px] text-faint">
              空
            </div>
          ) : (
            <Card className="p-1.5">
              {g.items.map((t) => (
                <TaskItem
                  key={t.id}
                  task={t}
                  oppName={oppName(t.opportunityId)}
                  onToggle={() => toggleTask(t.id)}
                  onOpenOpp={() => t.opportunityId && onOpen(t.opportunityId)}
                />
              ))}
            </Card>
          )}
        </div>
      ))}

      {tasks.length === 0 ? <Empty text="还没有待办" /> : null}
    </div>
  );
}
