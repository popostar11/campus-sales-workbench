import { ArrowRight, CalendarClock, Flame } from 'lucide-react';
import { useStore } from '../../store';
import { computeKpis, stageStats } from '../../lib/calc';
import { daysFromToday, shortDate, todayISO, wan } from '../../lib/format';
import { STAGES, STAGE_COLOR } from '../../types';
import { Badge, Btn, Card, Empty, SectionTitle, StatCard } from '../../components/ui';
import TaskItem from '../../components/TaskItem';
import type { Scope, View } from '../../nav';

export default function Dashboard({
  onOpen,
  goto,
}: {
  onOpen: (id: string) => void;
  goto: (v: View, s?: Scope) => void;
}) {
  const opportunities = useStore((s) => s.opportunities);
  const tasks = useStore((s) => s.tasks);
  const customers = useStore((s) => s.customers);
  const toggleTask = useStore((s) => s.toggleTask);
  const today = todayISO();

  const kpis = computeKpis(opportunities, tasks, today);
  const stats = stageStats(opportunities);
  const maxStage = Math.max(...stats.map((s) => s.amount), 1);

  const customerOf = (id: string) => customers.find((c) => c.id === id);
  const oppName = (id?: string) => (id ? opportunities.find((o) => o.id === id)?.name : undefined);

  const openTasks = tasks.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due));
  const topTasks = openTasks.slice(0, 6);

  const tenders = opportunities
    .filter((o) => o.tenderDate && ['tender', 'bidding'].includes(o.stage))
    .filter((o) => {
      const d = daysFromToday(o.tenderDate as string);
      return d >= 0 && d <= 30;
    })
    .sort((a, b) => (a.tenderDate ?? '').localeCompare(b.tenderDate ?? ''));

  const stale = opportunities
    .filter((o) => ['lead', 'solution', 'tender', 'bidding'].includes(o.stage))
    .filter((o) => daysFromToday(o.nextDate) <= 1)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate));

  return (
    <div className="space-y-4 p-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="在跟商机额"
          value={wan(kpis.activeAmount)}
          hint={`${opportunities.filter((o) => ['lead', 'solution', 'tender', 'bidding'].includes(o.stage)).length} 个项目在推进`}
          onClick={() => goto('pipeline', 'active')}
        />
        <StatCard label="加权商机额" value={wan(kpis.weightedAmount)} color="text-cyan" hint="按胜率折算" onClick={() => goto('pipeline', 'active')} />
        <StatCard label="在投标段" value={String(kpis.biddingCount)} unit="个" color="text-amber" hint="本周最需要盯" onClick={() => goto('pipeline', 'bidding')} />
        <StatCard label="中标未回款" value={wan(kpis.wonNotPaid)} color="text-emerald" hint="中标 + 实施中" onClick={() => goto('pipeline', 'won')} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <SectionTitle
            title="今日待办"
            desc="按截止时间排序，勾掉即生效"
            right={
              <Btn size="sm" variant="ghost" onClick={() => goto('tasks')}>
                全部 <ArrowRight size={12} />
              </Btn>
            }
          />
          {topTasks.length === 0 ? (
            <Empty text="没有未完成的待办，清空了" />
          ) : (
            <div className="-mx-1 space-y-0.5">
              {topTasks.map((t) => (
                <TaskItem
                  key={t.id}
                  task={t}
                  oppName={oppName(t.opportunityId)}
                  onToggle={() => toggleTask(t.id)}
                  onOpenOpp={() => t.opportunityId && onOpen(t.opportunityId)}
                />
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <SectionTitle
            title="临近投标"
            desc="30 天内开标"
            right={
              tenders.length > 0 ? (
                <Btn size="sm" variant="ghost" onClick={() => goto('pipeline', 'tender-soon')}>
                  全部 <ArrowRight size={12} />
                </Btn>
              ) : (
                <CalendarClock size={14} className="text-faint" />
              )
            }
          />
          {tenders.length === 0 ? (
            <Empty text="近 30 天没有开标项目" />
          ) : (
            <div className="space-y-2">
              {tenders.map((o) => {
                const d = daysFromToday(o.tenderDate as string);
                return (
                  <button
                    key={o.id}
                    onClick={() => onOpen(o.id)}
                    className="flex w-full items-center gap-3 rounded-md border border-line bg-ink2/60 px-2.5 py-2 text-left hover:border-cyan/40"
                  >
                    <div className="num w-10 shrink-0 text-center">
                      <div className="text-[15px] font-semibold text-fg">{shortDate(o.tenderDate as string)}</div>
                      <div className={`text-[12px] ${d <= 7 ? 'text-amber' : 'text-faint'}`}>{d === 0 ? '今天' : `${d} 天`}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] text-fg">{o.name}</div>
                      <div className="truncate text-[13px] text-faint">{customerOf(o.customerId)?.name}</div>
                    </div>
                    <div className="num shrink-0 text-[13px] text-dim">{wan(o.amount)}</div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <SectionTitle title="商机漏斗" desc="金额与数量（未加权）" />
          <div className="space-y-2.5 pt-1">
            {stats.map((s) => (
              <div key={s.stage} className="flex items-center gap-3">
                <div className="w-9 shrink-0 text-[13px]" style={{ color: STAGE_COLOR[s.stage] }}>
                  {STAGES[s.stage]}
                </div>
                <div className="h-4 flex-1 overflow-hidden rounded bg-fg/8">
                  <div
                    className="h-full rounded transition-all"
                    style={{
                      width: `${Math.max(2, (s.amount / maxStage) * 100)}%`,
                      background: s.amount > 0 ? STAGE_COLOR[s.stage] : 'transparent',
                      opacity: 0.75,
                    }}
                  />
                </div>
                <div className="num w-16 shrink-0 text-right text-[13px] text-dim">{wan(s.amount)}</div>
                <div className="num w-7 shrink-0 text-right text-[13px] text-faint">{s.count}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <SectionTitle
            title="需要推进"
            desc="下一步动作已到期"
            right={
              stale.length > 0 ? (
                <Btn size="sm" variant="ghost" onClick={() => goto('pipeline', 'stale')}>
                  全部 <ArrowRight size={12} />
                </Btn>
              ) : (
                <Flame size={14} className="text-rose" />
              )
            }
          />
          {stale.length === 0 ? (
            <Empty text="所有商机的下一步都在未来" />
          ) : (
            <div className="space-y-2">
              {stale.map((o) => {
                const d = daysFromToday(o.nextDate);
                return (
                  <button
                    key={o.id}
                    onClick={() => onOpen(o.id)}
                    className="w-full rounded-md border border-line bg-ink2/60 px-2.5 py-2 text-left hover:border-rose/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14px] text-fg">{customerOf(o.customerId)?.name}</span>
                      <Badge tone={d < 0 ? 'rose' : 'amber'}>{d < 0 ? `逾期 ${-d} 天` : d === 0 ? '今天' : '明天'}</Badge>
                    </div>
                    <div className="mt-0.5 truncate text-[13px] text-faint">{o.nextAction}</div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
