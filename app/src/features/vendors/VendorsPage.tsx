import { useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useStore } from '../../store';
import { SYSTEMS, SYSTEM_KEYS } from '../../types';
import type { SystemKey } from '../../types';
import { pct, yuan } from '../../lib/format';
import { Badge, Card, Empty, SectionTitle } from '../../components/ui';

export default function VendorsPage() {
  const vendors = useStore((s) => s.vendors);
  const products = useStore((s) => s.products);

  const [tab, setTab] = useState<'vendors' | 'products'>('vendors');
  const [system, setSystem] = useState<SystemKey | 'all'>('all');
  const [q, setQ] = useState('');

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
                  {v.level === '待授权' ? (
                    <ShieldAlert size={18} className="text-rose" />
                  ) : (
                    <ShieldCheck size={18} className="text-emerald" />
                  )}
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

                {v.note ? <div className="mt-2 text-[13px] text-faint">{v.note}</div> : null}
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
                    <td className="num px-3 py-1.5 text-right text-cyan">{yuan(p.listPrice)}</td>
                    <td className="num px-3 py-1.5 text-right text-emerald">{pct(m, 1)}</td>
                    <td className="num px-3 py-1.5 text-right text-faint">{p.leadDays} 天</td>
                    <td className="px-3 py-1.5 text-right">
                      {p.authorized ? (
                        <span className="text-emerald">可用</span>
                      ) : (
                        <span className="text-rose">无授权</span>
                      )}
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
    </div>
  );
}
