import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useStore } from '../../store';
import { STAGES, STAGE_KEYS, STANCES, STANCE_COLOR } from '../../types';
import type { Contact, Stage } from '../../types';
import { computeQuote } from '../../lib/calc';
import { cnDateFull, pct, todayISO, wan, yuan } from '../../lib/format';
import { Badge, Btn, Drawer, Empty, Field, Modal, SectionTitle } from '../../components/ui';
import TaskItem from '../../components/TaskItem';

const CONTACT_ROLES = ['校方领导', '信息中心', '基建处', '保卫处', '设计院', '总包', '招标代理'] as const;
const CONTACT_STANCES = ['champion', 'support', 'neutral', 'blocker'] as const;

const blankContact = (customerId: string): Omit<Contact, 'id'> => ({
  customerId,
  name: '',
  title: '',
  org: '',
  role: '信息中心',
  stance: 'neutral',
  phone: '',
  note: '',
});

export default function OpportunityDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const opportunities = useStore((s) => s.opportunities);
  const customers = useStore((s) => s.customers);
  const contacts = useStore((s) => s.contacts);
  const tasks = useStore((s) => s.tasks);
  const quotes = useStore((s) => s.quotes);
  const setStage = useStore((s) => s.setStage);
  const addLog = useStore((s) => s.addLog);
  const updateOpportunity = useStore((s) => s.updateOpportunity);
  const addContact = useStore((s) => s.addContact);
  const updateContact = useStore((s) => s.updateContact);
  const toggleTask = useStore((s) => s.toggleTask);

  const [draft, setDraft] = useState('');
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [contactDraft, setContactDraft] = useState<Omit<Contact, 'id'>>(blankContact(''));
  const [detailOpen, setDetailOpen] = useState(false);

  const closeContactForm = () => {
    setContactFormOpen(false);
    setEditingContact(null);
  };
  const openNewContact = (customerId: string) => {
    setEditingContact(null);
    setContactDraft(blankContact(customerId));
    setContactFormOpen(true);
  };
  const openEditContact = (c: Contact) => {
    setEditingContact(c);
    setContactDraft({ customerId: c.customerId, name: c.name, title: c.title, org: c.org, role: c.role, stance: c.stance, phone: c.phone, note: c.note });
    setContactFormOpen(true);
  };
  const saveContact = () => {
    if (!contactDraft.name.trim()) return;
    const payload = { ...contactDraft, name: contactDraft.name.trim() };
    if (editingContact) updateContact(editingContact.id, payload);
    else addContact(payload);
    closeContactForm();
  };

  const opp = opportunities.find((o) => o.id === id);
  if (!opp) return null;

  const customer = customers.find((c) => c.id === opp.customerId);
  const keyPeople = contacts.filter((c) => c.customerId === opp.customerId);
  const linked = tasks.filter((t) => t.opportunityId === opp.id);
  const quote = quotes.find((q) => q.opportunityId === opp.id);
  const quoteVersions = quotes.filter((q) => q.opportunityId === opp.id).map((q) => q.version);
  const totals = quote ? computeQuote(quote) : null;
  const logs = [...opp.logs].sort((a, b) => (a.at < b.at ? 1 : -1));

  const submitLog = () => {
    const t = draft.trim();
    if (!t) return;
    addLog(opp.id, t);
    setDraft('');
  };

  return (
    <Drawer open onClose={onClose} title={opp.name} subtitle={`${customer?.name ?? ''} · ${customer?.campus ?? ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="field"
          value={opp.stage}
          onChange={(e) => setStage(opp.id, e.target.value as Stage)}
        >
          {STAGE_KEYS.map((s) => (
            <option key={s} value={s}>
              {STAGES[s]}
            </option>
          ))}
        </select>
        <span className="num text-[22px] font-semibold text-cyan">{wan(opp.amount)}</span>
        <Badge tone={opp.winRate >= 60 ? 'emerald' : opp.winRate >= 30 ? 'amber' : 'dim'}>
          胜率 {opp.winRate}%
        </Badge>
        <Btn size="sm" variant="outline" className="ml-auto" onClick={() => setDetailOpen(true)}>
          <Pencil size={12} /> 编辑商机资料
        </Btn>
      </div>
      <div className="mt-1.5 text-[13px] text-faint">更新于 {cnDateFull(opp.updatedAt)}</div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg border border-line bg-ink2/60 p-3 text-[14px]">
        <div>
          <dt className="text-[12.5px] text-faint">客户</dt>
          <dd className="mt-0.5">{customer?.name}</dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-faint">校区 / 项目类型</dt>
          <dd className="mt-0.5">
            {customer?.campus} · {customer?.type}
          </dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-faint">预计招标</dt>
          <dd className="mt-0.5">{opp.tenderDate ?? '未确定'}</dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-faint">负责人</dt>
          <dd className="mt-0.5">{opp.owner}</dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-faint">竞品品牌</dt>
          <dd className="mt-1 flex flex-wrap gap-1">
            {opp.competitors.length === 0 ? <span className="text-faint">无</span> : null}
            {opp.competitors.map((c) => (
              <Badge key={c} tone="rose">
                {c}
              </Badge>
            ))}
          </dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-faint">我方品牌</dt>
          <dd className="mt-1 flex flex-wrap gap-1">
            {opp.ourBrands.length === 0 ? <span className="text-faint">未定</span> : null}
            {opp.ourBrands.map((c) => (
              <Badge key={c} tone="cyan">
                {c}
              </Badge>
            ))}
          </dd>
        </div>
      </dl>

      <div className="mt-4 rounded-lg border border-line bg-ink2/60 p-3">
        <div className="text-[12.5px] text-faint">下一步动作</div>
        <input
          className="field mt-1.5 w-full"
          value={opp.nextAction}
          onChange={(e) => updateOpportunity(opp.id, { nextAction: e.target.value })}
        />
        <input
          type="date"
          className="field mt-2"
          value={opp.nextDate}
          onChange={(e) => updateOpportunity(opp.id, { nextDate: e.target.value })}
        />
      </div>

      <div className="mt-5">
        <SectionTitle
          title="关键人"
          desc={`${keyPeople.length} 人 · 决定项目走向`}
          right={
            <Btn size="sm" variant="outline" onClick={() => openNewContact(opp.customerId)}>
              <Plus size={12} /> 新增关键人
            </Btn>
          }
        />
        {keyPeople.length === 0 ? (
          <Empty text="还没有录入关键人" />
        ) : (
          <div className="space-y-1.5">
            {keyPeople.map((k) => (
              <div key={k.id} className="flex items-start gap-2.5 rounded-md border border-line bg-panel px-2.5 py-2">
                <span
                  className="mt-1 h-2 w-2 shrink-0 rounded-full"
                  style={{ background: STANCE_COLOR[k.stance] }}
                  title={STANCES[k.stance]}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[14px] text-fg">{k.name}</span>
                    <span className="text-[13px] text-dim">{k.title}</span>
                    <Badge tone={k.stance === 'blocker' ? 'rose' : k.stance === 'champion' ? 'emerald' : 'dim'}>
                      {STANCES[k.stance]}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-[13px] text-faint">
                    {k.org} · {k.phone}
                  </div>
                  {k.note ? <div className="mt-0.5 text-[13px] text-faint">{k.note}</div> : null}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Btn size="sm" title="编辑" onClick={() => openEditContact(k)}>
                    <Pencil size={12} />
                  </Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5">
        <SectionTitle title="跟进记录" right={<span className="text-[13px] text-faint">{logs.length} 条</span>} />
        <div className="rounded-md border border-line bg-ink2/60 p-2">
          <textarea
            className="h-14 w-full resize-none bg-transparent text-[14px] outline-none"
            placeholder="记一笔：谁说了什么、承诺了什么、下一步…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submitLog();
            }}
          />
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-faint">Ctrl + Enter 保存</span>
            <Btn size="sm" variant="primary" onClick={submitLog}>
              添加记录
            </Btn>
          </div>
        </div>
        <div className="mt-2 space-y-2 border-l border-line pl-3">
          {logs.map((l) => (
            <div key={l.id} className="relative">
              <span className="absolute top-1.5 -left-[17px] h-1.5 w-1.5 rounded-full bg-line2" />
              <div className="text-[13px] text-faint">{l.at}</div>
              <div className="mt-0.5 text-[14px] leading-relaxed text-fg">{l.text}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <SectionTitle title="关联待办" right={<span className="text-[13px] text-faint">{linked.filter((t) => !t.done).length} 条未完成</span>} />
        {linked.length === 0 ? (
          <Empty text="这个项目还没有待办" />
        ) : (
          <div className="space-y-0.5">
            {linked.map((t) => (
              <TaskItem key={t.id} task={t} onToggle={() => toggleTask(t.id)} />
            ))}
          </div>
        )}
      </div>

      <div className="mt-5">
        <SectionTitle title="报价" desc={quoteVersions.length > 1 ? `${quoteVersions.length} 个版本：${quoteVersions.join(' / ')}` : undefined} />
        {!quote || !totals ? (
          <Empty text="还没有这个项目的报价单" />
        ) : (
          <div className="rounded-lg border border-line bg-ink2/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[14px] text-dim">版本 {quote.version}</span>
              <span className="text-[13px] text-faint">
                折扣 {pct(quote.discountPct)} · 税 {pct(quote.taxRate)}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[12.5px] text-faint">含税报价</div>
                <div className="num mt-0.5 text-[15px] text-fg">{wan(totals.total)}</div>
              </div>
              <div>
                <div className="text-[12.5px] text-faint">毛利</div>
                <div className="num mt-0.5 text-[15px] text-emerald">{yuan(totals.profit)}</div>
              </div>
              <div>
                <div className="text-[12.5px] text-faint">毛利率</div>
                <div className="num mt-0.5 text-[15px] text-emerald">{pct(totals.marginPct, 1)}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 border-t border-line pt-3 text-[12.5px] text-faint">
        项目 ID：{opp.id} · 今天 {todayISO()}
      </div>

      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title="编辑商机资料" width="max-w-xl">
        <div className="grid grid-cols-2 gap-3">
          <Field label="项目名称" className="col-span-2">
            <input className="field w-full" value={opp.name} onChange={(e) => updateOpportunity(opp.id, { name: e.target.value })} />
          </Field>
          <Field label="客户">
            <select className="field w-full" value={opp.customerId} onChange={(e) => updateOpportunity(opp.id, { customerId: e.target.value })}>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="负责人">
            <input className="field w-full" value={opp.owner} onChange={(e) => updateOpportunity(opp.id, { owner: e.target.value })} />
          </Field>
          <Field label="金额（元）">
            <input type="number" className="field w-full" value={opp.amount} onChange={(e) => updateOpportunity(opp.id, { amount: Number(e.target.value) || 0 })} />
          </Field>
          <Field label="胜率 %">
            <input type="number" className="field w-full" value={opp.winRate} onChange={(e) => updateOpportunity(opp.id, { winRate: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} />
          </Field>
          <Field label="预计招标日">
            <input type="date" className="field w-full" value={opp.tenderDate ?? ''} onChange={(e) => updateOpportunity(opp.id, { tenderDate: e.target.value || undefined })} />
          </Field>
          <Field label="竞品品牌（逗号分隔）">
            <input className="field w-full" value={opp.competitors.join(', ')} onChange={(e) => updateOpportunity(opp.id, { competitors: e.target.value.split(/[,，、]/).map((x) => x.trim()).filter(Boolean) })} />
          </Field>
          <Field label="我方品牌（逗号分隔）">
            <input className="field w-full" value={opp.ourBrands.join(', ')} onChange={(e) => updateOpportunity(opp.id, { ourBrands: e.target.value.split(/[,，、]/).map((x) => x.trim()).filter(Boolean) })} />
          </Field>
        </div>
        <div className="mt-4 flex justify-end">
          <Btn variant="primary" onClick={() => setDetailOpen(false)}>完成</Btn>
        </div>
      </Modal>

      <Modal open={contactFormOpen} onClose={closeContactForm} title={editingContact ? '编辑关键人' : '新增关键人'} width="max-w-xl">
        <div className="grid grid-cols-2 gap-3">
          <Field label="姓名">
            <input className="field w-full" value={contactDraft.name} onChange={(e) => setContactDraft({ ...contactDraft, name: e.target.value })} />
          </Field>
          <Field label="职务">
            <input className="field w-full" value={contactDraft.title} onChange={(e) => setContactDraft({ ...contactDraft, title: e.target.value })} placeholder="如：主任" />
          </Field>
          <Field label="单位 / 部门">
            <input className="field w-full" value={contactDraft.org} onChange={(e) => setContactDraft({ ...contactDraft, org: e.target.value })} placeholder="如：信息中心" />
          </Field>
          <Field label="角色">
            <select className="field w-full" value={contactDraft.role} onChange={(e) => setContactDraft({ ...contactDraft, role: e.target.value as Contact['role'] })}>
              {CONTACT_ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="立场">
            <select className="field w-full" value={contactDraft.stance} onChange={(e) => setContactDraft({ ...contactDraft, stance: e.target.value as Contact['stance'] })}>
              {CONTACT_STANCES.map((s) => (
                <option key={s} value={s}>{STANCES[s]}</option>
              ))}
            </select>
          </Field>
          <Field label="电话">
            <input className="field w-full" value={contactDraft.phone} onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })} />
          </Field>
          <Field label="备注" className="col-span-2">
            <input className="field w-full" value={contactDraft.note} onChange={(e) => setContactDraft({ ...contactDraft, note: e.target.value })} />
          </Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Btn onClick={closeContactForm}>取消</Btn>
          <Btn variant="primary" onClick={saveContact} disabled={!contactDraft.name.trim()}>保存</Btn>
        </div>
      </Modal>
    </Drawer>
  );
}
