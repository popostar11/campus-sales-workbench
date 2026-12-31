import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useStore } from '../../store';
import { STANCES, STANCE_COLOR } from '../../types';
import type { Contact, Customer } from '../../types';
import { wan } from '../../lib/format';
import { Badge, Btn, Card, Empty, Field, Modal, SectionTitle } from '../../components/ui';

const CUSTOMER_TYPES = ['本科', '高职', '开放大学'] as const;
const BUDGET_LEVELS = ['A', 'B', 'C'] as const;

const blankCustomer = (): Omit<Customer, 'id'> => ({
  name: '',
  campus: '',
  city: '',
  type: '本科',
  budgetLevel: 'B',
});

export default function CustomersPage() {
  const customers = useStore((s) => s.customers);
  const opportunities = useStore((s) => s.opportunities);
  const contacts = useStore((s) => s.contacts);
  const addCustomer = useStore((s) => s.addCustomer);
  const updateCustomer = useStore((s) => s.updateCustomer);
  const removeCustomer = useStore((s) => s.removeCustomer);

  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Omit<Customer, 'id'>>(blankCustomer());

  const closeForm = () => {
    setFormOpen(false);
    setEditId(null);
  };
  const openNew = () => {
    setEditId(null);
    setDraft(blankCustomer());
    setFormOpen(true);
  };
  const openEdit = (c: Customer) => {
    setEditId(c.id);
    setDraft({ name: c.name, campus: c.campus, city: c.city, type: c.type, budgetLevel: c.budgetLevel });
    setFormOpen(true);
  };
  const save = () => {
    const name = draft.name.trim();
    if (!name) return;
    const payload = { ...draft, name, campus: draft.campus.trim(), city: draft.city.trim() };
    if (editId) updateCustomer(editId, payload);
    else addCustomer(payload);
    closeForm();
  };
  const remove = (c: Customer) => {
    const oppCount = opportunities.filter((o) => o.customerId === c.id).length;
    const contactCount = contacts.filter((x) => x.customerId === c.id).length;
    if (oppCount > 0) {
      window.alert(`「${c.name}」下还有 ${oppCount} 个商机，请先把这些商机改挂到别的客户或删除后，再删除该客户。`);
      return;
    }
    const extra = contactCount > 0 ? `，同时会删除该客户名下的 ${contactCount} 位联系人` : '';
    if (!window.confirm(`确定删除客户「${c.name}」吗${extra}？此操作不可撤销。`)) return;
    removeCustomer(c.id);
  };

  const list = useMemo(() => {
    const key = q.trim().toLowerCase();
    return customers.filter((c) =>
      key ? `${c.name}${c.campus}${c.city}`.toLowerCase().includes(key) : true,
    );
  }, [customers, q]);

  const related = (id: string) => {
    const opps = opportunities.filter((o) => o.customerId === id);
    return {
      count: opps.length,
      amount: opps.reduce((s, o) => s + o.amount, 0),
      people: contacts.filter((x) => x.customerId === id),
    };
  };

  return (
    <div className="space-y-4 p-5">
      <SectionTitle
        title="客户"
        desc="客户是甲方学校；一个客户下可以挂多个商机。这里维护学校档案，商机在「商机看板」里推进。"
        right={
          <Btn variant="primary" size="sm" onClick={openNew}>
            <Plus size={13} /> 新增客户
          </Btn>
        }
      />

      <div className="flex items-center gap-2">
        <div className="relative">
          <Search size={13} className="absolute top-1/2 left-2 -translate-y-1/2 text-faint" />
          <input
            className="field w-56 pl-7"
            placeholder="搜学校 / 校区 / 城市"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="text-[13px] text-faint">
          {list.length} 个客户 · 共 {customers.length} 个
        </div>
      </div>

      {list.length === 0 ? (
        <Card className="p-6">
          <Empty text={customers.length === 0 ? '还没有客户，点右上角「新增客户」建一个' : '没有匹配的客户'} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const r = related(c.id);
            return (
              <Card key={c.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[16px] font-semibold">{c.name}</h3>
                      <Badge tone={c.budgetLevel === 'A' ? 'amber' : c.budgetLevel === 'B' ? 'cyan' : 'dim'}>
                        预算 {c.budgetLevel}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[13px] text-faint">
                      {[c.city, c.campus].filter(Boolean).join(' · ') || '未填校区 / 城市'}
                    </div>
                  </div>
                  <Badge tone="violet">{c.type}</Badge>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-line pt-2 text-[13px]">
                  <span className="text-faint">
                    商机 <span className="num text-dim">{r.count}</span> 个
                    {r.amount > 0 ? <span className="num ml-1 text-cyan">· {wan(r.amount)}</span> : null}
                  </span>
                  <span className="flex items-center gap-1 text-faint">
                    <Users size={12} /> <span className="num text-dim">{r.people.length}</span> 位联系人
                  </span>
                </div>

                {r.people.length > 0 ? (
                  <div className="mt-2 space-y-1.5 border-t border-line pt-2">
                    {r.people.map((k: Contact) => (
                      <div key={k.id} className="flex items-start gap-2">
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                          style={{ background: STANCE_COLOR[k.stance] }}
                          title={STANCES[k.stance]}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[13.5px] text-fg">{k.name}</span>
                            <span className="text-[12.5px] text-dim">{k.title}</span>
                            <Badge tone={k.stance === 'blocker' ? 'rose' : k.stance === 'champion' ? 'emerald' : 'dim'}>
                              {STANCES[k.stance]}
                            </Badge>
                          </div>
                          <div className="mt-0.5 text-[12.5px] text-faint">
                            {[k.org, k.phone].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="mt-2 flex justify-end gap-1">
                  <Btn size="sm" title="编辑客户" onClick={() => openEdit(c)}>
                    <Pencil size={12} /> 编辑
                  </Btn>
                  <Btn size="sm" variant="danger" title="删除客户" onClick={() => remove(c)}>
                    <Trash2 size={12} /> 删除
                  </Btn>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <SectionTitle
        title=""
        desc="删除客户会同时删除其联系人；若名下还有商机，需先把商机改挂或删除。"
      />

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editId ? '编辑客户' : '新增客户'}
        width="max-w-xl"
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="客户名称" className="col-span-2">
            <input
              className="field w-full"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="如：江州理工大学"
              autoFocus
            />
          </Field>
          <Field label="城市">
            <input
              className="field w-full"
              value={draft.city}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              placeholder="如：江州市"
            />
          </Field>
          <Field label="校区">
            <input
              className="field w-full"
              value={draft.campus}
              onChange={(e) => setDraft({ ...draft, campus: e.target.value })}
              placeholder="如：云湖校区"
            />
          </Field>
          <Field label="学校类型">
            <select
              className="field w-full"
              value={draft.type}
              onChange={(e) => setDraft({ ...draft, type: e.target.value as Customer['type'] })}
            >
              {CUSTOMER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="预算体量">
            <select
              className="field w-full"
              value={draft.budgetLevel}
              onChange={(e) => setDraft({ ...draft, budgetLevel: e.target.value as Customer['budgetLevel'] })}
            >
              {BUDGET_LEVELS.map((l) => (
                <option key={l} value={l}>{l} 类</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Btn onClick={closeForm}>取消</Btn>
          <Btn variant="primary" onClick={save} disabled={!draft.name.trim()}>保存</Btn>
        </div>
      </Modal>
    </div>
  );
}
