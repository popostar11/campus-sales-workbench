import { Check, X } from 'lucide-react';
import type { Task } from '../types';
import { PRIORITIES } from '../types';
import { daysFromToday, dueLabel } from '../lib/format';

const PRIORITY_COLOR = { high: 'bg-rose', mid: 'bg-amber', low: 'bg-faint' } as const;

export default function TaskItem({
  task,
  oppName,
  onToggle,
  onOpenOpp,
  onRemove,
}: {
  task: Task;
  oppName?: string;
  onToggle: () => void;
  onOpenOpp?: () => void;
  onRemove?: () => void;
}) {
  const d = daysFromToday(task.due);
  const dueClass = task.done
    ? 'text-faint'
    : d < 0
      ? 'text-rose'
      : d === 0
        ? 'text-amber'
        : d <= 7
          ? 'text-dim'
          : 'text-faint';

  return (
    <div className="group flex items-start gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-fg/5">
      <button
        onClick={onToggle}
        title={task.done ? '标记未完成' : '标记完成'}
        className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors ${
          task.done ? 'border-emerald/60 bg-emerald/20 text-emerald' : 'border-line2 text-transparent hover:border-cyan'
        }`}
      >
        <Check size={10} strokeWidth={3} />
      </button>

      <div className="min-w-0 flex-1">
        <div className={`text-[14.5px] leading-snug ${task.done ? 'text-faint line-through' : 'text-fg'}`}>
          {task.title}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[13px]">
          {oppName ? (
            <button className="max-w-[190px] truncate text-faint hover:text-cyan" onClick={onOpenOpp}>
              {oppName}
            </button>
          ) : (
            <span className="text-faint">通用</span>
          )}
          <span className={dueClass}>· {dueLabel(task.due)}</span>
          <span className="ml-auto flex items-center gap-1 text-[12px] text-faint">
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${PRIORITY_COLOR[task.priority]}`} />
            {PRIORITIES[task.priority]}
          </span>
          {onRemove ? (
            <button
              onClick={onRemove}
              title="删除"
              className="grid h-4 w-4 place-items-center rounded text-transparent hover:bg-rose/10 hover:text-rose group-hover:text-faint"
            >
              <X size={11} />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
