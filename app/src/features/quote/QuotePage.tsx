import { Fragment, useMemo, useState } from 'react';
import { Copy, GitCompareArrows, PackagePlus, Pencil, Plus, Printer } from 'lucide-react';
import { useStore } from '../../store';
import { SYSTEMS, SYSTEM_KEYS } from '../../types';
import type { Product, Quote, QuoteLine, SystemKey } from '../../types';
import { buildQuoteText, computeQuote, groupLines, maxDiscountForMargin } from '../../lib/calc';
import type { QuoteTotals } from '../../lib/calc';
import { pct, todayISO, wan, yuan } from '../../lib/format';
import { Btn, Card, Empty, Field, Modal, SectionTitle } from '../../components/ui';

/** 系统分类色：深绿底上提亮的一组浅色 + 一支浅蓝做区分。 */
const SYSTEM_COLOR: Record<SystemKey, string> = {
  video: '#9fe8c4',
  access: '#cbb0e8',
  network: '#8fc8f0',
  datacenter: '#ffc98a',
  classroom: '#6be3a6',
  audio: '#ffb49a',
  parking: '#ff9c86',
  other: '#c9d8d0',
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
  const ensureQuote = useStore((s) => s.ensureQuote);
  const cloneQuote = useStore((s) => s.cloneQuote);

  const [oppId, setOppId] = useState(opportunities[0]?.id ?? '');
  const [version, setVersion] = useState('');
  const [targetMargin, setTargetMargin] = useState(25);
  const [picker, setPicker] = useState<SystemKey | 'all' | null>(null);
  const [pickerQ, setPickerQ] = useState('');
  const [copied, setCopied] = useState(false);
  const [versionModal, setVersionModal] = useState<'new' | 'rename' | null>(null);
  const [versionDraft, setVersionDraft] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareVersion, setCompareVersion] = useState('');

  const opp = opportunities.find((o) => o.id === oppId);
  const customer = opp ? customers.find((c) => c.id === opp.customerId) : undefined;
  const myQuotes = quotes.filter((q) => q.opportunityId === oppId);
  const quote = version ? myQuotes.find((q) => q.version === version) : myQuotes[0];
  const totals = quote ? computeQuote(quote) : null;
  const bestDiscount = quote && totals ? maxDiscountForMargin(quote, targetMargin) : null;
  const groups = quote ? groupLines(quote.lines) : [];

  const nextVersion = () => {
    const nums = myQuotes
      .map((q) => /^V(\d+)$/.exec(q.version))
      .filter(Boolean)
      .map((m) => Number((m as RegExpExecArray)[1]));
    return `V${(nums.length ? Math.max(...nums) : 0) + 1}`;
  };
  const switchOpp = (id: string) => {
    setOppId(id);
    setVersion('');
    setCompareVersion('');
  };
  /** 版本撞名时自动追加序号：V2 → V2-2 → V2-3（蓝图 R4）。 */
  const dedupeVersion = (name: string) => {
    let v = name;
    let i = 2;
    while (myQuotes.some((q) => q.version === v)) {
      v = `${name}-${i}`;
      i += 1;
    }
    return v;
  };
  const saveVersion = () => {
    const raw = versionDraft.trim();
    if (!raw) return;
    const v = dedupeVersion(raw);
    if (versionModal === 'rename' && quote) {
      updateQuote(quote.id, { version: v });
      setVersion(v);
    } else if (versionModal === 'new') {
      const id = cloneQuote(quote?.id ?? '', v);
      if (id) setVersion(v);
      else if (!quote) {
        ensureQuote(oppId, v);
        setVersion(v);
      }
    }
    setVersionModal(null);
  };

  const pickerList = useMemo(() => {
    const q = pickerQ.trim().toLowerCase();
    return products
      .filter((p) => (picker && picker !== 'all' ? p.system === picker : true))
      .filter((p) => (q ? `${p.name}${p.model}${p.vendorId}`.toLowerCase().includes(q) : true));
  }, [products, picker, pickerQ]);

  if (!opp) {
    return (
      <div className="grid h-full place-items-center">
        <div className="text-center">
          <Empty text="还没有商机，先去「商机看板」建一个" />
        </div>
      </div>
    );
  }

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
          <select className="field w-64" value={oppId} onChange={(e) => switchOpp(e.target.value)}>
            {opportunities.map((o) => (
              <option key={o.id} value={o.id}>
                {customers.find((c) => c.id === o.customerId)?.name} · {o.name}
              </option>
            ))}
          </select>
          {quote ? (
            <>
              <select
                className="field w-40"
                value={quote.version}
                onChange={(e) => setVersion(e.target.value)}
                title="切换报价版本"
              >
                {myQuotes.map((q) => (
                  <option key={q.id} value={q.version}>{q.version}{q.createdAt ? ` · ${q.createdAt}` : ''}</option>
                ))}
              </select>
              <Btn size="sm" variant="outline" title="另存为新版本" onClick={() => {
                setVersionDraft(nextVersion());
                setVersionModal('new');
              }}>
                <Plus size={12} /> 另存
              </Btn>
              <Btn size="sm" title="重命名当前版本" onClick={() => {
                setVersionDraft(quote.version);
                setVersionModal('rename');
              }}>
                <Pencil size={12} />
              </Btn>
              <Btn size="sm" variant="outline" onClick={() => {
                setCompareVersion(myQuotes.find((q) => q.id !== quote.id)?.version ?? '');
                setCompareOpen(true);
              }} disabled={myQuotes.length <= 1}>
                <GitCompareArrows size={12} /> 对比
              </Btn>
            </>
          ) : null}
          <span className="ml-auto text-[13px] text-faint">
            成本口径：实际采购价 · 报价口径：厂商列表价 × 0.85
          </span>
        </div>

        {!quote || !totals ? (
          <Card className="mt-4 p-8">
            <Empty text="这个项目还没有报价单" />
            <div className="mt-2 flex justify-center">
              <Btn variant="primary" onClick={() => {
                ensureQuote(opp.id);
                setVersion('');
              }}>
                <Plus size={13} /> 新建报价单
              </Btn>
            </div>
          </Card>
        ) : (
          <>
            <Card className="mt-3 p-3">
              <div className="flex flex-wrap items-end gap-3">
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
                  <Btn variant="outline" size="sm" onClick={() => setPicker('all')}>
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
                  </tr>
                </thead>
                {groups.map((g) => {
                  const groupSum = g.lines.reduce((s, l) => s + l.qty * l.price, 0);
                  const groupCost = g.lines.reduce((s, l) => s + l.qty * l.costPrice, 0);
                  const gm = groupSum > 0 ? ((groupSum - groupCost) / groupSum) * 100 : 0;
                  return (
                    <tbody key={g.system}>
                      <tr className="border-b border-line/70 bg-fg/3">
                        <td colSpan={8} className="px-2 py-1.5">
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
                              className="cell-input num text-right text-aqua"
                              value={l.price}
                              onChange={(e) => patchLine(quote.id, l.id, { price: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="num px-2 py-0.5 text-right text-fg">{yuan(l.qty * l.price)}</td>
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
            <p className="mt-1.5 text-[12px] leading-relaxed text-faint">
              口径：毛利 = 税前合计 − 实际采购成本合计；施工费、服务费按折后设备额计提并计入税前合计。
            </p>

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
            <Btn variant="outline" className="mt-1.5 w-full" onClick={() => window.print()} title="调起系统打印，可另存为 PDF">
              <Printer size={13} /> 打印 / 存 PDF
            </Btn>
          </Card>
        ) : (
          <Card className="p-4">
            <Empty text="选一个项目开始报价" />
          </Card>
        )}
      </aside>

      <Modal open={picker !== null} onClose={() => setPicker(null)} title={`从产品库添加${picker === 'all' ? ' · 全部系统' : picker ? ` · ${SYSTEMS[picker]}` : ''}`}>
        <div className="mb-3 flex items-center gap-2">
          <select className="field" value={picker ?? 'all'} onChange={(e) => setPicker(e.target.value as SystemKey | 'all')}>
            <option value="all">全部系统</option>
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

      <Modal
        open={versionModal !== null}
        onClose={() => setVersionModal(null)}
        title={versionModal === 'rename' ? '重命名版本' : '另存为新版本'}
        width="max-w-md"
      >
        <Field label="版本名称">
          <input
            className="field w-full"
            value={versionDraft}
            onChange={(e) => setVersionDraft(e.target.value)}
            placeholder="如：V2 / 客户议价版"
            autoFocus
          />
        </Field>
        <p className="mt-2 text-[12.5px] text-faint">
          {versionModal === 'new' ? '会完整复制当前明细与参数，之后两版各自独立修改。' : '只改显示名，不影响报价数据。'}
          与已有版本重名时会自动追加序号（如 V2 → V2-2）。
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Btn onClick={() => setVersionModal(null)}>取消</Btn>
          <Btn variant="primary" onClick={saveVersion} disabled={!versionDraft.trim()}>
            保存
          </Btn>
        </div>
      </Modal>

      <Modal open={compareOpen} onClose={() => setCompareOpen(false)} title="报价版本对比" width="max-w-3xl">
        {quote && myQuotes.length > 1 ? (
          <>
            <div className="mb-3 flex items-center gap-2">
              <span className="text-[13px] text-faint">对比</span>
              <select className="field w-44" value={compareVersion} onChange={(e) => setCompareVersion(e.target.value)}>
                {myQuotes.filter((q) => q.id !== quote.id).map((q) => (
                  <option key={q.id} value={q.version}>{q.version}</option>
                ))}
              </select>
              <span className="text-[13px] text-faint">与当前 {quote.version}</span>
            </div>
            <CompareTable a={quote} b={myQuotes.find((q) => q.version === compareVersion) ?? myQuotes.find((q) => q.id !== quote.id)!} />
            <DetailCompare a={quote} b={myQuotes.find((q) => q.version === compareVersion) ?? myQuotes.find((q) => q.id !== quote.id)!} />
          </>
        ) : (
          <Empty text="至少要有两个版本才能对比" />
        )}
      </Modal>

      {/* 打印视图（M4）：屏幕上不可见，window.print() 时只渲染这块，供打印或另存 PDF。 */}
      {quote && totals ? (
        <div className="print-area">
          <h1 className="print-title">【报价单】{customer?.name} · {opp.name}</h1>
          <p className="print-sub">
            {quote.version} · {todayISO()} · 报价方：校园集成
          </p>
          <table className="print-table">
            <thead>
              <tr>
                <th>系统</th>
                <th>名称</th>
                <th>品牌</th>
                <th>型号</th>
                <th className="num">数量</th>
                <th className="num">单价</th>
                <th className="num">金额</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <Fragment key={g.system}>
                  <tr>
                    <td colSpan={7} className="print-group">{SYSTEMS[g.system]}</td>
                  </tr>
                  {g.lines.map((l) => (
                    <tr key={l.id}>
                      <td>{SYSTEMS[g.system]}</td>
                      <td>{l.name}</td>
                      <td>{l.brand}</td>
                      <td>{l.model}</td>
                      <td className="num">{l.qty}{l.unit}</td>
                      <td className="num">{yuan(l.price)}</td>
                      <td className="num">{yuan(l.qty * l.price)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={6} className="print-subtotal">{SYSTEMS[g.system]} 小计</td>
                    <td className="num print-subtotal">
                      {yuan(g.lines.reduce((s, l) => s + l.qty * l.price, 0))}
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
          <div className="print-totals">
            <div><span>设备小计</span><span>{yuan(totals.equipment)}</span></div>
            {quote.discountPct > 0 ? (
              <>
                <div><span>设备折扣 -{pct(quote.discountPct)}</span><span>-{yuan(totals.equipment - totals.equipmentNet)}</span></div>
                <div><span>折后设备</span><span>{yuan(totals.equipmentNet)}</span></div>
              </>
            ) : null}
            <div><span>施工安装费（{pct(quote.laborPct)}）</span><span>{yuan(totals.labor)}</span></div>
            <div><span>集成服务费（{pct(quote.servicePct)}）</span><span>{yuan(totals.service)}</span></div>
            <div><span>税前合计</span><span>{yuan(totals.preTax)}</span></div>
            <div><span>增值税（{pct(quote.taxRate)}）</span><span>{yuan(totals.tax)}</span></div>
            <div className="print-grand"><span>含税报价</span><span>{yuan(totals.total)}</span></div>
          </div>
          <p className="print-foot">
            成本口径：实际采购价；报价口径：厂商列表价 × 0.85。本报价单由校园集成销售工作台生成。
          </p>
        </div>
      ) : null}
    </div>
  );
}

function CompareTable({ a, b }: { a: Quote; b: Quote }) {
  const ta = computeQuote(a);
  const tb = computeQuote(b);
  const rows: { label: string; key: keyof QuoteTotals; fmt: 'money' | 'pct' | 'num' }[] = [
    { label: '设备小计', key: 'equipment', fmt: 'money' },
    { label: '折后设备', key: 'equipmentNet', fmt: 'money' },
    { label: '施工费', key: 'labor', fmt: 'money' },
    { label: '服务费', key: 'service', fmt: 'money' },
    { label: '税前合计', key: 'preTax', fmt: 'money' },
    { label: '增值税', key: 'tax', fmt: 'money' },
    { label: '含税报价', key: 'total', fmt: 'money' },
    { label: '成本合计', key: 'cost', fmt: 'money' },
    { label: '毛利', key: 'profit', fmt: 'money' },
    { label: '毛利率', key: 'marginPct', fmt: 'pct' },
  ];
  const fmtVal = (v: number, fmt: 'money' | 'pct' | 'num') =>
    fmt === 'money' ? yuan(v) : fmt === 'pct' ? pct(v, 1) : String(v);

  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <table className="w-full border-collapse text-[14px]">
        <thead>
          <tr className="border-b border-line bg-ink2/70 text-[13px] text-faint">
            <th className="px-3 py-2 text-left font-normal">指标</th>
            <th className="px-3 py-2 text-right font-normal">{a.version}</th>
            <th className="px-3 py-2 text-right font-normal">{b.version}</th>
            <th className="px-3 py-2 text-right font-normal">差异</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const va = ta[r.key];
            const vb = tb[r.key];
            const delta = (vb as number) - (va as number);
            const same = Math.abs(delta) < 0.005;
            return (
              <tr key={r.key} className="border-b border-line/40">
                <td className="px-3 py-1.5 text-faint">{r.label}</td>
                <td className="num px-3 py-1.5 text-right">{fmtVal(va as number, r.fmt)}</td>
                <td className="num px-3 py-1.5 text-right">{fmtVal(vb as number, r.fmt)}</td>
                <td className={`num px-3 py-1.5 text-right ${same ? 'text-faint' : 'text-amber'}`}>
                  {same ? '—' : `${delta > 0 ? '+' : ''}${r.fmt === 'pct' ? delta.toFixed(1) + 'pt' : yuan(delta)}`}
                </td>
              </tr>
            );
          })}
          <tr className="bg-ink2/40">
            <td className="px-3 py-1.5 text-faint">明细条数</td>
            <td className="num px-3 py-1.5 text-right">{a.lines.length}</td>
            <td className="num px-3 py-1.5 text-right">{b.lines.length}</td>
            <td className={`num px-3 py-1.5 text-right ${b.lines.length === a.lines.length ? 'text-faint' : 'text-amber'}`}>
              {b.lines.length - a.lines.length === 0 ? '—' : `${b.lines.length - a.lines.length > 0 ? '+' : ''}${b.lines.length - a.lines.length}`}
            </td>
          </tr>
        </tbody>
      </table>
      <div className="border-t border-line bg-ink2/30 px-3 py-2 text-[12px] text-faint">
        差异 = 右列 − 左列，正数表示右侧更高；毛利率差异以百分点（pt）计。
      </div>
    </div>
  );
}

/** 明细逐行高亮：按「系统+名称+型号」对齐两版明细，变动行高亮（蓝图 C 组）。 */
function DetailCompare({ a, b }: { a: Quote; b: Quote }) {
  type Agg = { line: QuoteLine; qty: number; amount: number };
  const keyOf = (l: QuoteLine) => `${l.system}|${l.name.trim()}|${l.model.trim()}`;
  const agg = (lines: QuoteLine[]) => {
    const m = new Map<string, Agg>();
    for (const l of lines) {
      const k = keyOf(l);
      const cur = m.get(k);
      if (cur) {
        cur.qty += l.qty;
        cur.amount += l.qty * l.price;
      } else {
        m.set(k, { line: l, qty: l.qty, amount: l.qty * l.price });
      }
    }
    return m;
  };

  const ma = agg(a.lines);
  const mb = agg(b.lines);
  const keys = [...new Set([...ma.keys(), ...mb.keys()])].sort((k1, k2) => {
    const s1 = SYSTEM_KEYS.indexOf((ma.get(k1) ?? mb.get(k1))!.line.system);
    const s2 = SYSTEM_KEYS.indexOf((ma.get(k2) ?? mb.get(k2))!.line.system);
    return s1 - s2 || k1.localeCompare(k2);
  });

  const rows = keys.map((k) => {
    const ra = ma.get(k);
    const rb = mb.get(k);
    const status: 'removed' | 'added' | 'changed' | 'same' = !rb
      ? 'removed'
      : !ra
        ? 'added'
        : ra.qty !== rb.qty || ra.line.price !== rb.line.price
          ? 'changed'
          : 'same';
    return { k, ra, rb, status };
  });
  const changed = rows.filter((r) => r.status !== 'same').length;

  const rowBg = {
    removed: 'bg-rose/10',
    added: 'bg-emerald/10',
    changed: 'bg-amber/10',
    same: '',
  } as const;
  const statusLabel = {
    removed: <span className="text-rose">当前版移除</span>,
    added: <span className="text-emerald">对比版新增</span>,
    changed: <span className="text-amber">有调整</span>,
    same: <span className="text-faint">—</span>,
  } as const;

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-line">
      <div className="flex items-center justify-between border-b border-line bg-ink2/70 px-3 py-2">
        <span className="text-[13.5px] font-medium">明细逐行对比</span>
        <span className="text-[12.5px] text-faint">
          按「系统 + 名称 + 型号」对齐 · {changed} 行有差异
        </span>
      </div>
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr className="border-b border-line text-[12.5px] text-faint">
            <th className="px-3 py-1.5 text-left font-normal">条目</th>
            <th className="px-2 py-1.5 text-right font-normal">{a.version}</th>
            <th className="px-2 py-1.5 text-right font-normal">{b.version}</th>
            <th className="px-3 py-1.5 text-right font-normal">状态</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const l = (r.ra ?? r.rb)!.line;
            const cell = (x: Agg | undefined) =>
              x ? `${x.qty}${l.unit} × ${yuan(x.line.price)} = ${yuan(x.amount)}` : '—';
            return (
              <tr key={r.k} className={`border-b border-line/40 ${rowBg[r.status]}`}>
                <td className="px-3 py-1.5">
                  <span className="text-faint">{SYSTEMS[l.system]} · </span>
                  {l.name}
                  {l.model ? <span className="text-faint">（{l.model}）</span> : null}
                </td>
                <td className="num px-2 py-1.5 text-right">{cell(r.ra)}</td>
                <td className="num px-2 py-1.5 text-right">{cell(r.rb)}</td>
                <td className="px-3 py-1.5 text-right text-[12.5px]">{statusLabel[r.status]}</td>
              </tr>
            );
          })}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={4} className="px-3 py-4 text-center text-faint">
                两版明细都是空的
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <div className="border-t border-line bg-ink2/30 px-3 py-2 text-[12px] text-faint">
        绿 = 对比版新增，红 = 当前版移除，黄 = 数量/单价有调整；同名条目数量与单价相同时视为未变动。
      </div>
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
