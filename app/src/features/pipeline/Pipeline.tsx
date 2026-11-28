import { useState } from 'react';
import { Search } from 'lucide-react';
import { useStore } from '../../store';
import { STAGES, STAGE_COLOR, STAGE_KEYS } from '../../types';
import type { Opportunity, Stage } from '../../types';
import { daysFromToday, dueLabel, wan } from '../../lib/format';
import { Progress } from '../../components/ui';

export default function Pipeline({ onOpen }: { onOpen: (id: string) => void }) {
  const opportunities = useStore((s) => s.opportunities);
  const customers = useStore((s) => s.customers);
  const setStage = useStore((s) => s.setStage);

  const [q, setQ] = useState('');
  const [owner, setOwner] = useState('全部');
  const [brand, setBrand] = useState('全部');
  const [floor, setFloor] = useState(0);
  const [dragOver, setDragOver] = useState<Stage | null>(null);

  const names = (o: Opportunity) => customers.find((c) => c.id === o.customerId)?.name ?? '';
  const brands = [...new Set(opportunities.flatMap((o) => [...o.competitors, ...o.ourBrands]))].sort();
  const owners = [...new Set(opportunities.map((o) => o.owner))].sort();

  const filtered = opportunities.filter((o) => {
    if (q && !`${names(o)}${o.name}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (owner !== '全部' && o.owner !== owner) return false;
    if (brand !== '全部' && ![...o.competitors, ...o.ourBrands].includes(brand)) return false;
    if (o.amount < floor) return false;
    return true;
  });

  const amountById = new Map(filtered.map((o) => [o.id, o]));
  const totalAmount = filtered.reduce((s, o) => s + o.amount, 0);

  return (
    <div className="flex h-full flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={13} className="absolute top-1/2 left-2 -translate-y-1/2 text-faint" />
          <input
            className="field w-52 pl-7"
            placeholder="学校 / 项目名"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <select className="field" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="全部">全部负责人</option>
          {owners.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>

        <select className="field" value={brand} onChange={(e) => setBrand(e.target.value)}>
          <option value="全部">全部品牌</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <select className="field" value={floor} onChange={(e) => setFloor(Number(e.target.value))}>
          <option value={0}>不限金额</option>
          <option value={5_000_000}>500 万以上</option>
          <option value={10_000_000}>1000 万以上</option>
          <option value={20_000_000}>2000 万以上</option>
        </select>

        <div className="ml-auto text-[13px] text-faint">
          {filtered.length} 个项目 · 合计 <span className="num text-dim">{wan(totalAmount)}</span>
          <span className="ml-2 text-faint">拖动卡片改阶段</span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-1">
        {STAGE_KEYS.map((stage) => {
          const list = filtered.filter((o) => o.stage === stage);
          const sum = list.reduce((s, o) => s + o.amount, 0);
          const isOver = dragOver === stage;

          return (
            <div
              key={stage}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(stage);
              }}
              onDragLeave={() => setDragOver((cur) => (cur === stage ? null : cur))}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain');
                const opp = amountById.get(id);
                if (opp && opp.stage !== stage) setStage(id, stage);
                setDragOver(null);
              }}
              className={`flex w-[238px] shrink-0 flex-col rounded-xl border transition-colors ${
                isOver ? 'border-cyan/70 bg-cyan/5' : 'border-line bg-panel/60'
              }`}
            >
              <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                <span className="h-2 w-2 rounded-full" style={{ background: STAGE_COLOR[stage] }} />
                <span className="text-[14px] font-medium">{STAGES[stage]}</span>
                <span className="num text-[13px] text-faint">{list.length}</span>
                <span className="num ml-auto text-[13px] text-dim">{wan(sum)}</span>
              </div>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
                {list.map((o) => {
                  const d = daysFromToday(o.nextDate);
                  return (
                    <article
                      key={o.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', o.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => onOpen(o.id)}
                      className="cursor-pointer rounded-lg border border-line bg-panel2 p-2.5 transition-colors hover:border-cyan/50 hover:bg-panel2/70 active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate text-[13px] text-dim">{names(o)}</span>
                        <span className="num shrink-0 text-[13.5px] font-semibold text-cyan">{wan(o.amount)}</span>
                      </div>
                      <h4 className="mt-1 line-clamp-2 text-[14.5px] leading-snug text-fg">{o.name}</h4>

                      <div className="mt-1.5 flex items-center gap-1.5">
                        <span className="num text-[12px] text-faint">胜率 {o.winRate}%</span>
                        <div className="w-10">
                          <Progress value={o.winRate} color={o.winRate >= 60 ? '#2a5c30' : o.winRate >= 30 ? '#8a4a08' : '#7a6248'} />
                        </div>
                        <span className="ml-auto rounded bg-fg/5 px-1 py-0.5 text-[12px] text-faint">{o.owner}</span>
                      </div>

                      {o.competitors.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {o.competitors.slice(0, 2).map((c) => (
                            <span key={c} className="rounded border border-rose/20 bg-rose/8 px-1 py-0.5 text-[12px] text-rose">
                              {c}
                            </span>
                          ))}
                          {o.competitors.length > 2 ? (
                            <span className="text-[12px] text-faint">+{o.competitors.length - 2}</span>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="mt-1.5 flex items-center gap-1 border-t border-line/70 pt-1.5">
                        <span className="truncate text-[12.5px] text-faint">{o.nextAction}</span>
                        <span
                          className={`ml-auto shrink-0 text-[12px] ${
                            d < 0 ? 'text-rose' : d === 0 ? 'text-amber' : 'text-faint'
                          }`}
                        >
                          {dueLabel(o.nextDate)}
                        </span>
                      </div>
                    </article>
                  );
                })}

                {list.length === 0 ? (
                  <div className="grid h-16 place-items-center rounded-lg border border-dashed border-line text-[13px] text-faint">
                    拖到这里
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
