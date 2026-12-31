import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useStore } from '../../store';
import type { Asset } from '../../types';
import { daysFromToday, todayISO } from '../../lib/format';
import { Badge, Btn, Card, Empty, Field, Modal, StatCard } from '../../components/ui';

const CATEGORIES = ['全部', '资质', '业绩', '授权', '检测报告'] as const;
const EDIT_CATEGORIES = ['资质', '业绩', '授权', '检测报告'] as const;

const blankAsset = (): Omit<Asset, 'id'> => ({
  name: '',
  category: '资质',
  issuer: '',
  expiresAt: '',
  note: '',
});

export default function AssetsPage() {
  const assets = useStore((s) => s.assets);
  const addAsset = useStore((s) => s.addAsset);
  const updateAsset = useStore((s) => s.updateAsset);
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>('全部');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [draft, setDraft] = useState<Omit<Asset, 'id'>>(blankAsset());

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };
  const openNew = () => {
    setEditing(null);
    setDraft({ ...blankAsset(), category: cat === '全部' ? '资质' : cat });
    setFormOpen(true);
  };
  const openEdit = (a: Asset) => {
    setEditing(a);
    setDraft({ name: a.name, category: a.category, issuer: a.issuer, expiresAt: a.expiresAt ?? '', note: a.note });
    setFormOpen(true);
  };
  const save = () => {
    const name = draft.name.trim();
    if (!name) return;
    const payload = { ...draft, name, expiresAt: draft.expiresAt || undefined, note: draft.note.trim() };
    if (editing) updateAsset(editing.id, payload);
    else addAsset(payload);
    closeForm();
  };

  const sorted = [...assets].sort((a, b) => (a.expiresAt ?? '9999').localeCompare(b.expiresAt ?? '9999'));
  const list = sorted.filter((a) => (cat === '全部' ? true : a.category === cat));

  const expired = assets.filter((a) => a.expiresAt && daysFromToday(a.expiresAt) < 0).length;
  const soon = assets.filter((a) => {
    if (!a.expiresAt) return false;
    const d = daysFromToday(a.expiresAt);
    return d >= 0 && d <= 30;
  }).length;

  return (
    <div className="space-y-4 p-5">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="资料总数" value={String(assets.length)} unit="份" hint="资质 / 业绩 / 授权 / 检测" />
        <StatCard label="30 天内到期" value={String(soon)} unit="份" color="text-amber" hint="提前续，别卡在投标前" />
        <StatCard label="已过期" value={String(expired)} unit="份" color={expired > 0 ? 'text-rose' : 'text-fg'} hint="不能用于投标" />
      </div>

      <div className="flex items-center gap-1">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`rounded-md border px-2.5 py-1 text-[13.5px] transition-colors ${
              cat === c
                ? 'border-cyan/40 bg-cyan/10 text-cyan'
                : 'border-line text-dim hover:border-line2 hover:text-fg'
            }`}
          >
            {c}
            <span className="num ml-1 text-[12px] text-faint">
              {c === '全部' ? assets.length : assets.filter((a) => a.category === c).length}
            </span>
          </button>
        ))}
        <Btn variant="primary" size="sm" className="ml-auto" onClick={openNew}>
          <Plus size={13} /> 新增资料
        </Btn>
      </div>

      <Card className="overflow-hidden">
        <table className="w-full border-collapse text-[14px]">
          <thead>
            <tr className="border-b border-line bg-ink2/70 text-[13px] text-faint">
              <th className="px-3 py-2 text-left font-normal">名称</th>
              <th className="w-20 px-2 py-2 text-left font-normal">类别</th>
              <th className="px-2 py-2 text-left font-normal">颁发 / 出具</th>
              <th className="w-28 px-2 py-2 text-left font-normal">有效期至</th>
              <th className="w-32 px-2 py-2 text-left font-normal">状态</th>
              <th className="px-3 py-2 text-left font-normal">备注</th>
              <th className="w-16 px-2 py-2 text-right font-normal">操作</th>
            </tr>
          </thead>
          <tbody>
            {list.map((a) => {
              const d = a.expiresAt ? daysFromToday(a.expiresAt) : null;
              const tone = d === null ? 'dim' : d < 0 ? 'rose' : d <= 30 ? 'amber' : 'emerald';
              const text = d === null ? '长期有效' : d < 0 ? `已过期 ${-d} 天` : d === 0 ? '今天到期' : `${d} 天后到期`;
              return (
                <tr key={a.id} className="border-b border-line/40 hover:bg-fg/4">
                  <td className="px-3 py-2">{a.name}</td>
                  <td className="px-2 py-2">
                    <Badge tone={a.category === '授权' ? 'violet' : a.category === '资质' ? 'cyan' : 'dim'}>
                      {a.category}
                    </Badge>
                  </td>
                  <td className="px-2 py-2 text-faint">{a.issuer}</td>
                  <td className="num px-2 py-2 text-faint">{a.expiresAt ?? '—'}</td>
                  <td className="px-2 py-2">
                    <Badge tone={tone}>{text}</Badge>
                  </td>
                  <td className="px-3 py-2 text-faint">{a.note || '—'}</td>
                  <td className="px-2 py-2 text-right">
                    <Btn size="sm" title="编辑" onClick={() => openEdit(a)}>
                      <Pencil size={12} />
                    </Btn>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length === 0 ? <Empty text="这个类别下没有资料" /> : null}
      </Card>

      <p className="text-[13px] text-faint">
        今天 {todayISO()}。到期提醒按「剩余天数」算：30 天内黄色，过期红色。投标前先看这一页。
      </p>

      <Modal open={formOpen} onClose={closeForm} title={editing ? '编辑资料' : '新增资料'} width="max-w-xl">
        <div className="grid grid-cols-2 gap-3">
          <Field label="资料名称" className="col-span-2">
            <input className="field w-full" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="如：ISO9001 质量管理体系认证" />
          </Field>
          <Field label="类别">
            <select className="field w-full" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as Asset['category'] })}>
              {EDIT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="颁发 / 出具单位">
            <input className="field w-full" value={draft.issuer} onChange={(e) => setDraft({ ...draft, issuer: e.target.value })} />
          </Field>
          <Field label="有效期至（留空=长期有效）">
            <input type="date" className="field w-full" value={draft.expiresAt ?? ''} onChange={(e) => setDraft({ ...draft, expiresAt: e.target.value })} />
          </Field>
          <Field label="备注">
            <input className="field w-full" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </Field>
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[12px] text-faint">保存后到期提醒即时生效</span>
          <div className="flex gap-2">
            <Btn onClick={closeForm}>取消</Btn>
            <Btn variant="primary" onClick={save} disabled={!draft.name.trim()}>保存</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
