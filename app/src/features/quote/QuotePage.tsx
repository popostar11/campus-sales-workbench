import { useMemo, useState } from 'react';
import { Copy, PackagePlus, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../store';
import { SYSTEMS, SYSTEM_KEYS } from '../../types';
import type { Product, SystemKey } from '../../types';
import { buildQuoteText, computeQuote, groupLines, maxDiscountForMargin } from '../../lib/calc';
import { pct, todayISO, wan, yuan } from '../../lib/format';
import { Badge, Btn, Card, Empty, Modal, SectionTitle } from '../../components/ui';

/** 系统分类色：暖棕主题里的一组低饱和暖色 + 一支灰蓝做区分。 */
const SYSTEM_COLOR: Record<SystemKey, string> = {
  video: '#6f4012',
  access: '#5f3f6d',
  network: '#1b4568',
  datacenter: '#8f4a0c',
  classroom: '#2a5c30',
  audio: '#7a3517',
  parking: '#97301c',
  other: '#5f4c3a',
};

export default function QuotePage() {
  const opportunities = useStore((s) => s.opportunities);
  const customers = useStore((s) => s.customers);
  const quotes = useStore((s) => s.quotes);
  const products = useStore((s) => s.products);
  const vendors = useStore((s) => s.vendors);
  const updateQuote = useStore((s) => s.updateQuote);
  const addLine = useStore((s) => s.addLine);
  const patchLine = useStore((s) => s.patchLine);
  const removeLine = useStore((s) => s.removeLine);
  const ensureQuote = useStore((s) => s.ensureQuote);

  const [oppId, setOppId] = useState(opportunities.find((o) => o.id === 'o1')?.id ?? opportunities[0]?.id ?? '');
  const [targetMargin, setTargetMargin] = useState(25);
  const [picker, setPicker] = useState<SystemKey | null>(null);
  const [pickerQ, setPickerQ] = useState('');
  const [copied, setCopied] = useState(false);

  const opp = opportunities.find((o) => o.id === oppId);
  const customer = opp ? customers.find((c) => c.id === opp.customerId) : undefined;
  const quote = quotes.find((q) => q.opportunityId === oppId);
  const totals = quote ? computeQuote(quote) : null;
  const bestDiscount = quote && totals ? maxDiscountForMargin(quote, targetMargin) : null;
  const groups = quote ? groupLines(quote.lines) : [];

  const pickerList = useMemo(() => {
    const q = pickerQ.trim().toLowerCase();
    return products
      .filter((p) => (picker ? p.system === picker : true))
      .filter((p) => (q ? `${p.name}${p.model}${p.vendorId}`.toLowerCase().includes(q) : true));
  }, [products, picker, pickerQ]);

  if (!opp) return <Empty text="还没有商机，先去商机看板建一个" />;

  const setNum = (key: 'laborPct' | 'servicePct' | 'discountPct', v: string) => {
    if (!quote) return;
    const n = Number(v);
    updateQuote(quote.id, { [key]: Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0 });
  };

  const addFromProduct = (p: Product) => {
    const quoteId = quote?.id ?? ensureQuote(opp.id);
    const vendor = vendors.find((v) => v.id === p.vendorId);
    addLine(quoteId, {
      system: p.system,
      name: p.name,
      brand: vendor?.name ?? '—',
      model: p.model,
      unit: p.unit,
      qty: 1,
      costPrice: p.costPrice,
      price: Math.round((p.listPrice * 0.85) / 10) * 10,
    });
    setPicker(null);
    setPickerQ('');
  };

  const addEmptyLine = (system: SystemKey) => {
    const quoteId = quote?.id ?? ensureQuote(opp.id);
    addLine(quoteId, { system, name: '新条目', brand: '', model: '', unit: '台', qty: 1, costPrice: 0, price: 0 });
  };

  const copyText = async () => {
    if (!quote || !totals) return;
    const text = buildQuoteText({
      customer: customer?.name ?? '',
      project: opp.name,
      version: quote.version,
      date: todayISO(),
      lines: quote.lines,
      totals,
      laborPct: quote.laborPct,
      servicePct: quote.servicePct,
      discountPct: quote.discountPct,
      taxRate: quote.taxRate,
    });
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex h-full gap-4 p-5">
      <div className="min-w-0 flex-1 overflow-y-auto pr-1">
        <div className="flex flex-wrap items-center gap-2">
          <select className="field w-72" value={oppId} onChange={(e) => setOppId(e.target.value)}>
            {opportunities.map((o) => (
              <option key={o.id} value={o.id}>
                {customers.find((c) => c.id === o.customerId)?.name} · {o.name}
              </option>
            ))}
          </select>
          {quote ? <Badge tone="cyan">{quote.version}</Badge> : null}
          <span className="ml-auto text-[13px] text-faint">
            成本口径：实际采购价 · 报价口径：厂商列表价 × 0.85
          </span>
        </div>

        {!quote || !totals ? (
          <Card className="mt-4 p-8">
            <Empty text="这个项目还没有报价单" />
            <div className="mt-2 flex justify-center">
              <Btn variant="primary" onClick={() => ensureQuote(opp.id)}>
                <Plus size={13} /> 新建报价单
              </Btn>
            </div>
          </Card>
        ) : (
          <>
            <Card className="mt-3 p-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[12.5px] text-faint">版本</span>
                  <input
                    className="field w-24"
                    value={quote.version}
                    onChange={(e) => updateQuote(quote.id, { version: e.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12.5px] text-faint">施工安装费 %</span>
                  <input
                    type="number"
                    className="field w-20"
                    value={quote.laborPct}
                    onChange={(e) => setNum('laborPct', e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12.5px] text-faint">集成服务费 %</span>
                  <input
                    type="number"
                    className="field w-20"
                    value={quote.servicePct}
                    onChange={(e) => setNum('servicePct', e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12.5px] text-faint">设备折扣 %</span>
                  <input
                    type="number"
                    className="field w-20"
                    value={quote.discountPct}
                    onChange={(e) => setNum('discountPct', e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12.5px] text-faint">税率</span>
                  <select
                    className="field w-24"
                    value={quote.taxRate}
                    onChange={(e) => updateQuote(quote.id, { taxRate: Number(e.target.value) })}
                  >
                    <option value={13}>13%</option>
                    <option value={9}>9%</option>
                    <option value={6}>6%</option>
                    <option value={3}>3%</option>
                  </select>
                </label>
                <div className="ml-auto flex gap-1">
                  <Btn variant="outline" size="sm" onClick={() => setPicker(SYSTEM_KEYS[0] ?? null)}>
                    <PackagePlus size={13} /> 从产品库添加
                  </Btn>
                  <Btn variant="outline" size="sm" onClick={() => addEmptyLine('other')}>
                    <Plus size={13} /> 空行
                  </Btn>
                </div>
              </div>
            </Card>

            <Card className="mt-3 overflow-hidden">
              <table className="w-full border-collapse text-[14px]">
                <thead>
                  <tr className="border-b border-line bg-ink2/70 text-[13px] text-faint">
                    <th className="px-2 py-2 text-left font-normal">名称</th>
                    <th className="w-24 px-1 py-2 text-left font-normal">品牌</th>
                    <th className="w-28 px-1 py-2 text-left font-normal">型号</th>
                    <th className="w-12 px-1 py-2 text-left font-normal">单位</th>
                    <th className="w-14 px-1 py-2 text-right font-normal">数量</th>
                    <th className="w-24 px-1 py-2 text-right font-normal">成本单价</th>
                    <th className="w-24 px-1 py-2 text-right font-normal">报价单价</th>
                    <th className="w-24 px-2 py-2 text-right font-normal">金额</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                {groups.map((g) => {
                  const groupSum = g.lines.reduce((s, l) => s + l.qty * l.price, 0);
                  const groupCost = g.lines.reduce((s, l) => s + l.qty * l.costPrice, 0);
                  const gm = groupSum > 0 ? ((groupSum - groupCost) / groupSum) * 100 : 0;
                  return (
                    <tbody key={g.system}>
                      <tr className="border-b border-line/70 bg-fg/3">
                        <td colSpan={9} className="px-2 py-1.5">
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-sm" style={{ background: SYSTEM_COLOR[g.system] }} />
                            <span className="text-[14px] font-medium" style={{ color: SYSTEM_COLOR[g.system] }}>
                              {SYSTEMS[g.system]}
                            </span>
                            <span className="num text-[12.5px] text-faint">
                              {g.lines.length} 项 · 设备 {wan(groupSum)} · 毛利 {pct(gm, 1)}
                            </span>
                            <Btn size="sm" variant="ghost" className="ml-auto" onClick={() => setPicker(g.system)}>
                              <Plus size={12} /> 加条目
                            </Btn>
                          </div>
                        </td>
                      </tr>
                      {g.lines.map((l) => (
                        <tr key={l.id} className="border-b border-line/40 hover:bg-fg/4">
                          <td className="px-1 py-0.5">
                            <input
                              className="cell-input"
                              value={l.name}
                              onChange={(e) => patchLine(quote.id, l.id, { name: e.target.value })}
                            />
                          </td>
                          <td className="px-1 py-0.5">
                            <input
                              className="cell-input"
                              value={l.brand}
                              onChange={(e) => patchLine(quote.id, l.id, { brand: e.target.value })}
                            />
                          </td>
                          <td className="px-1 py-0.5">
                            <input
                              className="cell-input"
                              value={l.model}
                              onChange={(e) => patchLine(quote.id, l.id, { model: e.target.value })}
                            />
                          </td>
                          <td className="px-1 py-0.5">
                            <input
                              className="cell-input w-10"
                              value={l.unit}
                              onChange={(e) => patchLine(quote.id, l.id, { unit: e.target.value })}
                            />
                          </td>
                          <td className="px-1 py-0.5">
                            <input
                              type="number"
                              className="cell-input num text-right"
                              value={l.qty}
                              onChange={(e) => patchLine(quote.id, l.id, { qty: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="px-1 py-0.5">
                            <input
                              type="number"
                              className="cell-input num text-right"
                              value={l.costPrice}
                              onChange={(e) => patchLine(quote.id, l.id, { costPrice: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="px-1 py-0.5">
                            <input
                              type="number"
                              className="cell-input num text-right text-cyan"
                              value={l.price}
                              onChange={(e) => patchLine(quote.id, l.id, { price: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="num px-2 py-0.5 text-right text-fg">{yuan(l.qty * l.price)}</td>
                          <td className="px-1 py-0.5">
                            <button
                              className="grid h-6 w-6 place-items-center rounded text-faint hover:bg-rose/10 hover:text-rose"
                              onClick={() => removeLine(quote.id, l.id)}
                              title="删除"
                            >
                              <Trash2 size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  );
                })}
              </table>

              {groups.length === 0 ? (
                <div className="p-6">
                  <Empty text="报价单是空的，从产品库加几条" />
                </div>
              ) : null}
            </Card>
          </>
        )}
      </div>

      {/* 右侧汇总 */}
      <aside className="w-[292px] shrink-0">
        {quote && totals ? (
          <Card className="p-3">
            <SectionTitle title="报价汇总" />
            <div className="space-y-1.5 text-[14px]">
              <Row label="设备小计" value={yuan(totals.equipment)} />
              {quote.discountPct > 0 ? (
                <>
                  <Row label={`折扣 -${pct(quote.discountPct)}`} value={`-${yuan(totals.equipment - totals.equipmentNet)}`} tone="rose" />
                  <Row label="折后设备" value={yuan(totals.equipmentNet)} />
                </>
              ) : null}
              <Row label={`施工费 ${pct(quote.laborPct)}`} value={yuan(totals.labor)} />
              <Row label={`服务费 ${pct(quote.servicePct)}`} value={yuan(totals.service)} />
              <div className="my-1.5 h-px bg-line" />
              <Row label="税前合计" value={yuan(totals.preTax)} />
              <Row label={`增值税 ${pct(quote.taxRate)}`} value={yuan(totals.tax)} />
            </div>

            <div className="mt-2 rounded-lg border border-cyan/25 bg-cyan/6 px-3 py-2">
              <div className="text-[12.5px] text-cyan">含税报价</div>
              <div className="num mt-0.5 text-[24px] leading-none font-semibold text-cyan">{yuan(totals.total)}</div>
              <div className="num mt-1 text-[12.5px] text-faint">≈ {wan(totals.total)}</div>
            </div>

            <div className="mt-3 space-y-1.5 text-[14px]">
              <Row label="成本合计" value={yuan(totals.cost)} />
              <Row
                label="毛利"
                value={yuan(totals.profit)}
                tone={totals.profit >= 0 ? 'emerald' : 'rose'}
              />
              <Row
                label="毛利率"
                value={pct(totals.marginPct, 1)}
                tone={totals.marginPct >= 20 ? 'emerald' : totals.marginPct >= 10 ? 'amber' : 'rose'}
              />
            </div>

            <div className="mt-3 rounded-lg border border-line bg-ink2/70 p-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[13px] text-faint">目标毛利率</span>
                <input
                  type="number"
                  className="field w-14 py-0.5 text-right"
                  value={targetMargin}
                  onChange={(e) => setTargetMargin(Math.max(0, Math.min(90, Number(e.target.value) || 0)))}
                />
                <span className="text-[13px] text-faint">%</span>
              </div>
              <div className="mt-1.5 text-[13.5px]">
                {bestDiscount === null ? (
                  <span className="text-rose">零折扣也达不到该毛利</span>
                ) : (
                  <span className="text-dim">
                    最多可让 <span className="num text-amber">{pct(bestDiscount, 1)}</span> 折扣
                    <span className="ml-1 text-faint">（高于此就赔）</span>
                  </span>
                )}
              </div>
            </div>

            <Btn variant="primary" className="mt-3 w-full" onClick={copyText}>
              <Copy size={13} /> {copied ? '已复制' : '复制报价文本'}
            </Btn>
          </Card>
        ) : (
          <Card className="p-4">
            <Empty text="选一个项目开始报价" />
          </Card>
        )}
      </aside>

      <Modal open={picker !== null} onClose={() => setPicker(null)} title={`从产品库添加${picker ? ` · ${SYSTEMS[picker]}` : ''}`}>
        <div className="mb-3 flex items-center gap-2">
          <select className="field" value={picker ?? ''} onChange={(e) => setPicker(e.target.value as SystemKey)}>
            {SYSTEM_KEYS.map((k) => (
              <option key={k} value={k}>
                {SYSTEMS[k]}
              </option>
            ))}
          </select>
          <input
            className="field w-56"
            placeholder="搜产品 / 型号"
            value={pickerQ}
            onChange={(e) => setPickerQ(e.target.value)}
          />
          <span className="ml-auto text-[13px] text-faint">{pickerList.length} 个产品</span>
        </div>
        <table className="w-full border-collapse text-[14px]">
          <thead>
            <tr className="border-b border-line text-[13px] text-faint">
              <th className="px-2 py-1.5 text-left font-normal">厂商</th>
              <th className="px-2 py-1.5 text-left font-normal">产品</th>
              <th className="px-2 py-1.5 text-left font-normal">型号</th>
              <th className="px-2 py-1.5 text-right font-normal">成本</th>
              <th className="px-2 py-1.5 text-right font-normal">列表价</th>
              <th className="px-2 py-1.5 text-right font-normal">交期</th>
            </tr>
          </thead>
          <tbody>
            {pickerList.map((p) => {
              const v = vendors.find((x) => x.id === p.vendorId);
              return (
                <tr
                  key={p.id}
                  onClick={() => addFromProduct(p)}
                  className="cursor-pointer border-b border-line/40 hover:bg-cyan/5"
                >
                  <td className="px-2 py-1.5 text-dim">{v?.name}</td>
                  <td className="px-2 py-1.5">{p.name}</td>
                  <td className="px-2 py-1.5 text-faint">{p.model}</td>
                  <td className="num px-2 py-1.5 text-right">{yuan(p.costPrice)}</td>
                  <td className="num px-2 py-1.5 text-right text-cyan">{yuan(p.listPrice)}</td>
                  <td className="num px-2 py-1.5 text-right text-faint">{p.leadDays} 天</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {pickerList.length === 0 ? <Empty text="没有匹配的产品" /> : null}
      </Modal>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'rose' | 'emerald' | 'amber' }) {
  const color = tone === 'rose' ? 'text-rose' : tone === 'emerald' ? 'text-emerald' : tone === 'amber' ? 'text-amber' : 'text-fg';
  return (
    <div className="flex items-center justify-between">
      <span className="text-faint">{label}</span>
      <span className={`num ${color}`}>{value}</span>
    </div>
  );
}
