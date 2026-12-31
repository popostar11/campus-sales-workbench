import { useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { useStore } from '../../store';
import { STAGES, STAGE_COLOR, STAGE_KEYS } from '../../types';
import type { Opportunity, Stage } from '../../types';
import { daysFromToday, dueLabel, todayISO, wan } from '../../lib/format';
import { Btn, Field, Modal, Progress } from '../../components/ui';
import { SCOPE_LABEL } from '../../nav';
import type { Scope } from '../../nav';

export default function Pipeline({
  onOpen,
  initialScope,
}: {
  onOpen: (id: string) => void;
  initialScope?: string;
}) {
  const opportunities = useStore((s) => s.opportunities);
  const customers = useStore((s) => s.customers);
  const setStage = useStore((s) => s.setStage);
  const addOpportunity = useStore((s) => s.addOpportunity);
  const addCustomer = useStore((s) => s.addCustomer);
  const ownerDict = useStore((s) => s.owners);
  const brandDict = useStore((s) => s.brands);
  const addOwner = useStore((s) => s.addOwner);
  const addBrand = useStore((s) => s.addBrand);

  const [q, setQ] = useState('');
  const [owner, setOwner] = useState('全部');
  const [brand, setBrand] = useState('全部');
  const [floor, setFloor] = useState(0);
  // 从今日工作台下钻带过来的预置筛选（软筛选，可手动清除）
  const [scope, setScope] = useState<string>(initialScope ?? '');
  const [dragOver, setDragOver] = useState<Stage | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  // E3：负责人/品牌「增加」弹窗
  const [dictModal, setDictModal] = useState<'owner' | 'brand' | null>(null);
  const [dictDraft, setDictDraft] = useState('');
  const [customerDraft, setCustomerDraft] = useState({
    name: '',
    campus: '',
    city: '',
    type: '本科' as '本科' | '高职' | '开放大学',
    budgetLevel: 'B' as 'A' | 'B' | 'C',
  });
  const [draft, setDraft] = useState({
    customerId: '',
    name: '',
    stage: 'lead' as Stage,
    amount: '',
    winRate: '30',
    tenderDate: '',
    competitors: '',
    ourBrands: '',
    nextAction: '',
    nextDate: todayISO(),
    owner: '',
  });

  const closeForm = () => {
    setFormOpen(false);
    setCustomerFormOpen(false);
  };
  const openNew = () => {
    setCustomerFormOpen(false);
    setCustomerDraft({ name: '', campus: '', city: '', type: '本科', budgetLevel: 'B' });
    setDraft({
      customerId: customers[0]?.id ?? '',
      name: '',
      stage: 'lead',
      amount: '',
      winRate: '30',
      tenderDate: '',
      competitors: '',
      ourBrands: '',
      nextAction: '',
      nextDate: todayISO(),
      owner: '',
    });
    setFormOpen(true);
  };
  const save = () => {
    if (!draft.name.trim() || !draft.customerId) return;
    const split = (s: string) => s.split(/[,，、]/).map((x) => x.trim()).filter(Boolean);
    const id = addOpportunity({
      customerId: draft.customerId,
      name: draft.name.trim(),
      stage: draft.stage,
      amount: Number(draft.amount) || 0,
      winRate: Math.max(0, Math.min(100, Number(draft.winRate) || 0)),
      tenderDate: draft.tenderDate || undefined,
      competitors: split(draft.competitors),
      ourBrands: split(draft.ourBrands),
      nextAction: draft.nextAction.trim(),
      nextDate: draft.nextDate,
      owner: draft.owner.trim() || '我',
    });
    closeForm();
    onOpen(id);
  };
  const createCustomer = () => {
    const name = customerDraft.name.trim();
    if (!name) return;
    const id = addCustomer({ ...customerDraft, name, campus: customerDraft.campus.trim(), city: customerDraft.city.trim() });
    setDraft((d) => ({ ...d, customerId: id }));
    setCustomerFormOpen(false);
    setCustomerDraft({ name: '', campus: '', city: '', type: '本科', budgetLevel: 'B' });
  };

  // E3：把新增值写进字典并立即选中该筛选项
  const openDict = (kind: 'owner' | 'brand') => {
    setDictDraft('');
    setDictModal(kind);
  };
  const saveDict = () => {
    const name = dictDraft.trim();
    if (!name || !dictModal) return;
    if (dictModal === 'owner') {
      addOwner(name);
      setOwner(name);
    } else {
      addBrand(name);
      setBrand(name);
    }
    setDictModal(null);
    setDictDraft('');
  };

  const names = (o: Opportunity) => customers.find((c) => c.id === o.customerId)?.name ?? '';
  // E3：下拉 = 字典 ∪ 商机去重
  const brands = [...new Set([...brandDict, ...opportunities.flatMap((o) => [...o.competitors, ...o.ourBrands])])].sort();
  const owners = [...new Set([...ownerDict, ...opportunities.map((o) => o.owner)])].sort();

  // 下钻口径：与今日工作台各 KPI/区块的统计口径保持一致（calc.ts computeKpis / Dashboard 过滤条件）
  const inScope = (o: Opportunity) => {
    switch (scope) {
      case 'active':
        return ['lead', 'solution', 'tender', 'bidding'].includes(o.stage);
      case 'bidding':
        return o.stage === 'bidding';
      case 'won':
        return o.stage === 'won' || o.stage === 'delivery';
      case 'tender-soon':
        return (
          ['tender', 'bidding'].includes(o.stage) &&
          !!o.tenderDate &&
          daysFromToday(o.tenderDate) >= 0 &&
          daysFromToday(o.tenderDate) <= 30
        );
      case 'stale':
        return ['lead', 'solution', 'tender', 'bidding'].includes(o.stage) && daysFromToday(o.nextDate) <= 1;
      default:
        return true;
    }
  };

  const filtered = opportunities.filter((o) => {
    if (!inScope(o)) return false;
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

        <select
          className="field"
          value={owner}
          onChange={(e) => {
            // E3：末项「＋ 增加负责人」是受控选项，点选时不改变真正筛选值，只弹窗
            if (e.target.value === '__add_owner__') {
              openDict('owner');
              return;
            }
            setOwner(e.target.value);
          }}
        >
          <option value="全部">全部负责人</option>
          {owners.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          <option value="__add_owner__">＋ 增加负责人</option>
        </select>

        <select
          className="field"
          value={brand}
          onChange={(e) => {
            // E3：末项「＋ 增加品牌」是受控选项，点选时不改变真正筛选值，只弹窗
            if (e.target.value === '__add_brand__') {
              openDict('brand');
              return;
            }
            setBrand(e.target.value);
          }}
        >
          <option value="全部">全部品牌</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
          <option value="__add_brand__">＋ 增加品牌</option>
        </select>

        <select className="field" value={floor} onChange={(e) => setFloor(Number(e.target.value))}>
          <option value={0}>不限金额</option>
          <option value={5_000_000}>500 万以上</option>
          <option value={10_000_000}>1000 万以上</option>
          <option value={20_000_000}>2000 万以上</option>
        </select>

        {scope ? (
          <button
            onClick={() => setScope('')}
            title="点击清除预置筛选"
            className="inline-flex items-center gap-1 rounded-md border border-cyan/40 bg-cyan/10 px-2 py-1 text-[13px] text-cyan transition-colors hover:border-cyan/70"
          >
            筛选：{SCOPE_LABEL[scope as Scope] ?? scope} <X size={11} />
          </button>
        ) : null}

        <Btn variant="primary" size="sm" className="ml-auto" onClick={openNew}>
          <Plus size={13} /> 新建商机
        </Btn>
        <div className="text-[13px] text-faint">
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
                          <Progress value={o.winRate} color={o.winRate >= 60 ? '#6be3a6' : o.winRate >= 30 ? '#ffce7a' : '#b9cfc6'} />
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

      <Modal open={formOpen} onClose={closeForm} title="新建商机" width="max-w-2xl">
        <div className="grid grid-cols-2 gap-3">
          <Field label="客户" className="col-span-2">
            <div className="flex gap-2">
              <select
                className="field flex-1"
                value={draft.customerId}
                onChange={(e) => setDraft({ ...draft, customerId: e.target.value })}
              >
                <option value="">请选择客户</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} · {c.campus}</option>
                ))}
              </select>
              <Btn size="md" variant="outline" onClick={() => setCustomerFormOpen((v) => !v)}>
                {customerFormOpen ? '收起' : '+ 新建客户'}
              </Btn>
            </div>
          </Field>
          {customerFormOpen ? (
            <div className="col-span-2 grid grid-cols-2 gap-3 rounded-lg border border-line bg-ink2/50 p-3">
              <Field label="客户名称">
                <input className="field w-full" value={customerDraft.name} onChange={(e) => setCustomerDraft({ ...customerDraft, name: e.target.value })} placeholder="如：江州理工大学" />
              </Field>
              <Field label="校区">
                <input className="field w-full" value={customerDraft.campus} onChange={(e) => setCustomerDraft({ ...customerDraft, campus: e.target.value })} placeholder="如：云湖校区" />
              </Field>
              <Field label="城市">
                <input className="field w-full" value={customerDraft.city} onChange={(e) => setCustomerDraft({ ...customerDraft, city: e.target.value })} />
              </Field>
              <Field label="院校类型">
                <select className="field w-full" value={customerDraft.type} onChange={(e) => setCustomerDraft({ ...customerDraft, type: e.target.value as '本科' | '高职' | '开放大学' })}>
                  <option value="本科">本科</option>
                  <option value="高职">高职</option>
                  <option value="开放大学">开放大学</option>
                </select>
              </Field>
              <Field label="预算体量">
                <select className="field w-full" value={customerDraft.budgetLevel} onChange={(e) => setCustomerDraft({ ...customerDraft, budgetLevel: e.target.value as 'A' | 'B' | 'C' })}>
                  <option value="A">A（大）</option>
                  <option value="B">B（中）</option>
                  <option value="C">C（小）</option>
                </select>
              </Field>
              <div className="flex items-end">
                <Btn variant="primary" size="md" onClick={createCustomer} disabled={!customerDraft.name.trim()}>
                  保存客户
                </Btn>
              </div>
            </div>
          ) : null}
          <Field label="项目名称" className="col-span-2">
            <input
              className="field w-full"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="如：智慧校园一期（安防+一卡通）"
            />
          </Field>
          <Field label="阶段">
            <select
              className="field w-full"
              value={draft.stage}
              onChange={(e) => setDraft({ ...draft, stage: e.target.value as Stage })}
            >
              {STAGE_KEYS.map((s) => (
                <option key={s} value={s}>{STAGES[s]}</option>
              ))}
            </select>
          </Field>
          <Field label="金额（元）">
            <input
              type="number"
              className="field w-full"
              value={draft.amount}
              onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
              placeholder="如：15000000"
            />
          </Field>
          <Field label="胜率 %">
            <input
              type="number"
              className="field w-full"
              value={draft.winRate}
              onChange={(e) => setDraft({ ...draft, winRate: e.target.value })}
            />
          </Field>
          <Field label="负责人">
            <input
              className="field w-full"
              value={draft.owner}
              onChange={(e) => setDraft({ ...draft, owner: e.target.value })}
              placeholder="留空默认为「我」"
            />
          </Field>
          <Field label="预计招标日">
            <input
              type="date"
              className="field w-full"
              value={draft.tenderDate}
              onChange={(e) => setDraft({ ...draft, tenderDate: e.target.value })}
            />
          </Field>
          <Field label="下一步到期日">
            <input
              type="date"
              className="field w-full"
              value={draft.nextDate}
              onChange={(e) => setDraft({ ...draft, nextDate: e.target.value })}
            />
          </Field>
          <Field label="竞品品牌（逗号分隔）">
            <input
              className="field w-full"
              value={draft.competitors}
              onChange={(e) => setDraft({ ...draft, competitors: e.target.value })}
              placeholder="海康, 大华"
            />
          </Field>
          <Field label="我方品牌（逗号分隔）">
            <input
              className="field w-full"
              value={draft.ourBrands}
              onChange={(e) => setDraft({ ...draft, ourBrands: e.target.value })}
            />
          </Field>
          <Field label="下一步动作" className="col-span-2">
            <input
              className="field w-full"
              value={draft.nextAction}
              onChange={(e) => setDraft({ ...draft, nextAction: e.target.value })}
              placeholder="如：约信息中心技术交流"
            />
          </Field>
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[12px] text-faint">客户不存在时可点「+ 新建客户」现建，创建后自动选中</span>
          <div className="flex gap-2">
            <Btn onClick={closeForm}>取消</Btn>
            <Btn variant="primary" onClick={save} disabled={!draft.name.trim() || !draft.customerId}>
              创建并打开
            </Btn>
          </div>
        </div>
      </Modal>

      {/* E3：新增负责人/品牌 */}
      <Modal
        open={dictModal !== null}
        onClose={() => setDictModal(null)}
        title={dictModal === 'owner' ? '增加负责人' : '增加品牌'}
        width="max-w-sm"
      >
        <Field label={dictModal === 'owner' ? '负责人姓名' : '品牌名称'}>
          <input
            className="field w-full"
            value={dictDraft}
            onChange={(e) => setDictDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') saveDict(); }}
            placeholder={dictModal === 'owner' ? '如：陈强的团队' : '如：大华'}
            autoFocus
          />
        </Field>
        <p className="mt-2 text-[12.5px] text-faint">新增后会写入字典并立即选中该筛选项，导出 JSON 时会一并保存。</p>
        <div className="mt-4 flex justify-end gap-2">
          <Btn onClick={() => setDictModal(null)}>取消</Btn>
          <Btn variant="primary" onClick={saveDict} disabled={!dictDraft.trim()}>保存</Btn>
        </div>
      </Modal>

    </div>
  );
}
