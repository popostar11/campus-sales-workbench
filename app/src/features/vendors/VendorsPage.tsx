import { useMemo, useState } from 'react';
import { Pencil, Plus, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useStore } from '../../store';
import { SYSTEMS, SYSTEM_KEYS } from '../../types';
import type { Product, SystemKey, Vendor } from '../../types';
import { pct, yuan } from '../../lib/format';
import { Badge, Btn, Card, Empty, Field, Modal, SectionTitle } from '../../components/ui';

const VENDOR_LEVELS = ['总代', '金牌', '认证', '待授权'] as const;

const blankVendor = (): Omit<Vendor, 'id'> => ({
  name: '',
  systems: [SYSTEM_KEYS[0] ?? 'other'],
  level: '认证',
  contact: '',
  phone: '',
  note: '',
});

const blankProduct = (vendorId: string): Omit<Product, 'id'> => ({
  vendorId,
  name: '',
  model: '',
  system: 'video',
  unit: '台',
  listPrice: 0,
  costPrice: 0,
  leadDays: 0,
  authorized: true,
});

export default function VendorsPage() {
  const vendors = useStore((s) => s.vendors);
  const products = useStore((s) => s.products);
  const addVendor = useStore((s) => s.addVendor);
  const updateVendor = useStore((s) => s.updateVendor);
  const addProduct = useStore((s) => s.addProduct);
  const updateProduct = useStore((s) => s.updateProduct);

  const [tab, setTab] = useState<'vendors' | 'products'>('vendors');
  const [system, setSystem] = useState<SystemKey | 'all'>('all');
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editVendor, setEditVendor] = useState<Vendor | null>(null);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [vendorDraft, setVendorDraft] = useState<Omit<Vendor, 'id'>>(blankVendor());
  const [productDraft, setProductDraft] = useState<Omit<Product, 'id'>>(blankProduct(''));

  const closeForm = () => {
    setFormOpen(false);
    setEditVendor(null);
    setEditProduct(null);
  };
  const openNewVendor = () => {
    setEditVendor(null);
    setEditProduct(null);
    setVendorDraft(blankVendor());
    setFormOpen(true);
  };
  const openEditVendor = (v: Vendor) => {
    setEditVendor(v);
    setEditProduct(null);
    setVendorDraft({ name: v.name, systems: [...v.systems], level: v.level, contact: v.contact, phone: v.phone, note: v.note });
    setFormOpen(true);
  };
  const openNewProduct = () => {
    setEditProduct(null);
    setEditVendor(null);
    setProductDraft(blankProduct(vendors[0]?.id ?? ''));
    setFormOpen(true);
  };
  const openEditProduct = (p: Product) => {
    setEditProduct(p);
    setEditVendor(null);
    setProductDraft({ vendorId: p.vendorId, name: p.name, model: p.model, system: p.system, unit: p.unit, listPrice: p.listPrice, costPrice: p.costPrice, leadDays: p.leadDays, authorized: p.authorized });
    setFormOpen(true);
  };
  const saveVendor = () => {
    const name = vendorDraft.name.trim();
    if (!name || vendorDraft.systems.length === 0) return;
    const payload = { ...vendorDraft, name, note: vendorDraft.note.trim() };
    if (editVendor) updateVendor(editVendor.id, payload);
    else addVendor(payload);
    closeForm();
  };
  const saveProduct = () => {
    const name = productDraft.name.trim();
    if (!name || !productDraft.vendorId) return;
    const payload = { ...productDraft, name };
    if (editProduct) updateProduct(editProduct.id, payload);
    else addProduct(payload);
    closeForm();
  };

  const list = useMemo(() => {
    const key = q.trim().toLowerCase();
    return products
      .filter((p) => (system === 'all' ? true : p.system === system))
      .filter((p) => {
        const v = vendors.find((x) => x.id === p.vendorId);
        return key ? `${p.name}${p.model}${v?.name ?? ''}`.toLowerCase().includes(key) : true;
      });
  }, [products, vendors, system, q]);

  const marginOf = (listPrice: number, costPrice: number) => (listPrice > 0 ? ((listPrice - costPrice) / listPrice) * 100 : 0);

  return (
    <div className="space-y-4 p-5">
      <div className="flex items-center gap-1 rounded-lg border border-line bg-panel p-1 text-[14px]">
        {(
          [
            { k: 'vendors', t: `合作公司（${vendors.length}）` },
            { k: 'products', t: `产品库（${products.length}）` },
          ] as const
        ).map((x) => (
          <button
            key={x.k}
            onClick={() => setTab(x.k)}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              tab === x.k ? 'bg-cyan/12 text-cyan' : 'text-dim hover:text-fg'
            }`}
          >
            {x.t}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 pr-1">
          {tab === 'products' ? (
            <>
              <select
                className="field py-1"
                value={system}
                onChange={(e) => setSystem(e.target.value as SystemKey | 'all')}
              >
                <option value="all">全部系统</option>
                {SYSTEM_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {SYSTEMS[k]}
                  </option>
                ))}
              </select>
              <input
                className="field w-48 py-1"
                placeholder="搜产品 / 型号 / 厂商"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </>
          ) : null}
          <Btn
            variant="primary"
            size="sm"
            onClick={tab === 'vendors' ? openNewVendor : openNewProduct}
          >
            <Plus size={13} /> {tab === 'vendors' ? '新增公司' : '新增产品'}
          </Btn>
        </div>
      </div>

      {tab === 'vendors' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {vendors.map((v) => {
            const productsOf = products.filter((p) => p.vendorId === v.id);
            const avgMargin =
              productsOf.length === 0
                ? 0
                : productsOf.reduce((s, p) => s + marginOf(p.listPrice, p.costPrice), 0) / productsOf.length;
            return (
              <Card key={v.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[16px] font-semibold">{v.name}</h3>
                      <Badge tone={v.level === '待授权' ? 'rose' : v.level === '总代' ? 'violet' : 'cyan'}>{v.level}</Badge>
                    </div>
                    <div className="mt-1 text-[13px] text-faint">
                      {v.contact} · {v.phone}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {v.level === '待授权' ? (
                      <ShieldAlert size={18} className="text-rose" />
                    ) : (
                      <ShieldCheck size={18} className="text-emerald" />
                    )}
                    <Btn size="sm" title="编辑" onClick={() => openEditVendor(v)}>
                      <Pencil size={12} />
                    </Btn>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {v.systems.map((s) => (
                    <span key={s} className="rounded bg-fg/5 px-1.5 py-0.5 text-[12.5px] text-dim">
                      {SYSTEMS[s]}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-line pt-2 text-[13px]">
                  <span className="text-faint">
                    产品 <span className="num text-dim">{productsOf.length}</span> 个
                  </span>
                  <span className="text-faint">
                    平均毛利空间 <span className="num text-emerald">{pct(avgMargin, 1)}</span>
                  </span>
                </div>

                {v.note ? (
                  <div className={`mt-2 text-[13px] ${v.level === '待授权' ? 'text-rose' : 'text-faint'}`}>
                    {v.note}
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full border-collapse text-[14px]">
            <thead>
              <tr className="border-b border-line bg-ink2/70 text-[13px] text-faint">
                <th className="px-3 py-2 text-left font-normal">厂商</th>
                <th className="px-3 py-2 text-left font-normal">产品</th>
                <th className="px-3 py-2 text-left font-normal">型号</th>
                <th className="px-3 py-2 text-left font-normal">系统</th>
                <th className="px-3 py-2 text-right font-normal">成本价</th>
                <th className="px-3 py-2 text-right font-normal">列表价</th>
                <th className="px-3 py-2 text-right font-normal">毛利空间</th>
                <th className="px-3 py-2 text-right font-normal">交期</th>
                <th className="px-3 py-2 text-right font-normal">授权</th>
                <th className="w-16 px-2 py-2 text-right font-normal">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const v = vendors.find((x) => x.id === p.vendorId);
                const m = marginOf(p.listPrice, p.costPrice);
                return (
                  <tr key={p.id} className={`border-b border-line/40 hover:bg-fg/4 ${p.authorized ? '' : 'bg-rose/4'}`}>
                    <td className="px-3 py-1.5 text-dim">{v?.name}</td>
                    <td className="px-3 py-1.5">{p.name}</td>
                    <td className="px-3 py-1.5 text-faint">{p.model}</td>
                    <td className="px-3 py-1.5 text-faint">{SYSTEMS[p.system]}</td>
                    <td className="num px-3 py-1.5 text-right">{yuan(p.costPrice)}</td>
                    <td className="num px-3 py-1.5 text-right text-aqua">{yuan(p.listPrice)}</td>
                    <td className="num px-3 py-1.5 text-right text-emerald">{pct(m, 1)}</td>
                    <td className="num px-3 py-1.5 text-right text-faint">{p.leadDays} 天</td>
                    <td className="px-3 py-1.5 text-right">
                      {p.authorized ? (
                        <span className="text-emerald">可用</span>
                      ) : (
                        <span className="text-rose">无授权</span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right whitespace-nowrap">
                      <Btn size="sm" title="编辑" onClick={() => openEditProduct(p)}>
                        <Pencil size={12} />
                      </Btn>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.length === 0 ? <Empty text="没有匹配的产品" /> : null}
        </Card>
      )}

      <SectionTitle title="" desc="产品库的「成本价」按你实际采购价填，毛利才是真的；列表价只用来反推折扣。" />

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editProduct ? '编辑产品' : editVendor ? '编辑公司' : tab === 'vendors' ? '新增公司' : '新增产品'}
        width="max-w-2xl"
      >
        {tab === 'vendors' || editVendor ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="公司名称" className="col-span-2">
              <input
                className="field w-full"
                value={vendorDraft.name}
                onChange={(e) => setVendorDraft({ ...vendorDraft, name: e.target.value })}
                placeholder="如：海康威视"
              />
            </Field>
            <Field label="代理级别">
              <select
                className="field w-full"
                value={vendorDraft.level}
                onChange={(e) => setVendorDraft({ ...vendorDraft, level: e.target.value as Vendor['level'] })}
              >
                {VENDOR_LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </Field>
            <Field label="联系人">
              <input
                className="field w-full"
                value={vendorDraft.contact}
                onChange={(e) => setVendorDraft({ ...vendorDraft, contact: e.target.value })}
              />
            </Field>
            <Field label="电话">
              <input
                className="field w-full"
                value={vendorDraft.phone}
                onChange={(e) => setVendorDraft({ ...vendorDraft, phone: e.target.value })}
              />
            </Field>
            <Field label="覆盖系统（按住 Ctrl 多选）">
              <select
                multiple
                className="field h-20 w-full"
                value={vendorDraft.systems}
                onChange={(e) =>
                  setVendorDraft({
                    ...vendorDraft,
                    systems: Array.from(e.target.selectedOptions).map((o) => o.value as SystemKey),
                  })
                }
              >
                {SYSTEM_KEYS.map((k) => (
                  <option key={k} value={k}>{SYSTEMS[k]}</option>
                ))}
              </select>
            </Field>
            <Field label="备注" className="col-span-2">
              <input
                className="field w-full"
                value={vendorDraft.note}
                onChange={(e) => setVendorDraft({ ...vendorDraft, note: e.target.value })}
              />
            </Field>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="所属厂商">
              <select
                className="field w-full"
                value={productDraft.vendorId}
                onChange={(e) => setProductDraft({ ...productDraft, vendorId: e.target.value })}
              >
                <option value="">请选择</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </Field>
            <Field label="系统分类">
              <select
                className="field w-full"
                value={productDraft.system}
                onChange={(e) => setProductDraft({ ...productDraft, system: e.target.value as SystemKey })}
              >
                {SYSTEM_KEYS.map((k) => (
                  <option key={k} value={k}>{SYSTEMS[k]}</option>
                ))}
              </select>
            </Field>
            <Field label="产品名称" className="col-span-2">
              <input
                className="field w-full"
                value={productDraft.name}
                onChange={(e) => setProductDraft({ ...productDraft, name: e.target.value })}
                placeholder="如：星光级筒型摄像机"
              />
            </Field>
            <Field label="型号">
              <input
                className="field w-full"
                value={productDraft.model}
                onChange={(e) => setProductDraft({ ...productDraft, model: e.target.value })}
              />
            </Field>
            <Field label="单位">
              <input
                className="field w-full"
                value={productDraft.unit}
                onChange={(e) => setProductDraft({ ...productDraft, unit: e.target.value })}
              />
            </Field>
            <Field label="列表价（元）">
              <input
                type="number"
                className="field w-full"
                value={productDraft.listPrice}
                onChange={(e) => setProductDraft({ ...productDraft, listPrice: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="采购价（元）">
              <input
                type="number"
                className="field w-full"
                value={productDraft.costPrice}
                onChange={(e) => setProductDraft({ ...productDraft, costPrice: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="交期（天）">
              <input
                type="number"
                className="field w-full"
                value={productDraft.leadDays}
                onChange={(e) => setProductDraft({ ...productDraft, leadDays: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="授权状态">
              <select
                className="field w-full"
                value={productDraft.authorized ? 'yes' : 'no'}
                onChange={(e) => setProductDraft({ ...productDraft, authorized: e.target.value === 'yes' })}
              >
                <option value="yes">有授权</option>
                <option value="no">无授权</option>
              </select>
            </Field>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[12px] text-faint">
            {tab === 'vendors' || editVendor ? '覆盖系统可多选，用于报价器筛选' : '报价时默认取列表价 × 0.85'}
          </span>
          <div className="flex gap-2">
            <Btn onClick={closeForm}>取消</Btn>
            <Btn
              variant="primary"
              onClick={tab === 'vendors' || editVendor ? saveVendor : saveProduct}
              disabled={tab === 'vendors' || editVendor ? !vendorDraft.name.trim() : !productDraft.name.trim() || !productDraft.vendorId}
            >
              保存
            </Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
