import { describe, expect, it } from 'vitest';
import type { Opportunity, QuoteLine, Task } from '../types';
import { computeKpis, computeQuote, maxDiscountForMargin, groupLines, stageStats } from './calc';

const lines: QuoteLine[] = [
  { id: 'l1', system: 'video', name: '筒机', brand: '海康', model: 'DS-2CD', unit: '台', qty: 2, costPrice: 700, price: 1000 },
  { id: 'l2', system: 'network', name: '核心交换机', brand: '华为', model: 'S6730', unit: '台', qty: 1, costPrice: 4000, price: 5000 },
];

const base = { lines, laborPct: 10, servicePct: 5, discountPct: 0, taxRate: 13 };

describe('computeQuote', () => {
  it('设备额 = Σ 数量×单价，施工/服务按设备额计', () => {
    const t = computeQuote(base);
    expect(t.equipment).toBe(7000);
    expect(t.labor).toBe(700);
    expect(t.service).toBe(350);
    expect(t.preTax).toBe(8050);
    expect(t.tax).toBe(1046.5);
    expect(t.total).toBe(9096.5);
  });

  it('成本来自采购价，毛利 = 税前 − 成本', () => {
    const t = computeQuote(base);
    expect(t.cost).toBe(5400);
    expect(t.profit).toBe(2650);
    expect(t.marginPct).toBeCloseTo(32.92, 2);
  });

  it('折扣只作用于设备，施工/服务随之等比下降', () => {
    const t = computeQuote({ ...base, discountPct: 10 });
    expect(t.equipmentNet).toBe(6300);
    expect(t.labor).toBe(630);
    expect(t.service).toBe(315);
    expect(t.preTax).toBe(7245);
  });

  it('空报价不产生 NaN 与负数毛利', () => {
    const t = computeQuote({ ...base, lines: [] });
    expect(t.total).toBe(0);
    expect(t.marginPct).toBe(0);
    expect(Number.isNaN(t.profit)).toBe(false);
  });

  it('税额跟着税率走（9% 专票）', () => {
    const t = computeQuote({ ...base, taxRate: 9 });
    expect(t.tax).toBeCloseTo(724.5, 2);
    expect(t.total).toBeCloseTo(8774.5, 2);
  });
});

describe('maxDiscountForMargin', () => {
  it('目标毛利率 20% → 最多可让 16.15% 折扣', () => {
    const d = maxDiscountForMargin(base, 20);
    expect(d).not.toBeNull();
    expect(d as number).toBeCloseTo(16.15, 1);

    // 用反推出的折扣回算，毛利率应贴近 20%
    const t = computeQuote({ ...base, discountPct: d as number });
    expect(t.marginPct).toBeCloseTo(20, 1);
  });

  it('目标毛利率低于当前毛利 → 折扣空间更大（约 25.47%）', () => {
    const d = maxDiscountForMargin(base, 10) as number;
    expect(d).toBeCloseTo(25.47, 2);
    expect(computeQuote({ ...base, discountPct: d }).marginPct).toBeCloseTo(10, 1);
  });

  it('目标毛利率高到不可能 → null', () => {
    expect(maxDiscountForMargin(base, 90)).toBeNull();
  });

  it('空报价不崩', () => {
    expect(maxDiscountForMargin({ ...base, lines: [] }, 20)).toBeNull();
  });
});

describe('stageStats', () => {
  it('按阶段聚合数量与金额，加权 = 金额×胜率', () => {
    const opps = [
      { stage: 'bidding', amount: 1_000_000, winRate: 50 },
      { stage: 'bidding', amount: 2_000_000, winRate: 20 },
      { stage: 'lead', amount: 500_000, winRate: 0 },
    ] as Opportunity[];
    const stats = stageStats(opps);
    const bidding = stats.find((s) => s.stage === 'bidding');
    expect(bidding?.count).toBe(2);
    expect(bidding?.amount).toBe(3_000_000);
    expect(bidding?.weighted).toBe(900_000);
    expect(stats).toHaveLength(7);
  });
});

describe('computeKpis', () => {
  const today = '2026-11-01';
  const opps = [
    { stage: 'bidding', amount: 1_000_000, winRate: 50 },
    { stage: 'won', amount: 800_000, winRate: 100 },
    { stage: 'delivery', amount: 200_000, winRate: 100 },
    { stage: 'payment', amount: 300_000, winRate: 100 },
  ] as Opportunity[];
  const tasks = [
    { due: '2026-10-30', done: false },
    { due: '2026-10-20', done: true },
    { due: '2026-11-05', done: false },
  ] as Task[];

  it('在跟金额只算 线索~投标，加权按胜率', () => {
    const k = computeKpis(opps, tasks, today);
    expect(k.activeAmount).toBe(1_000_000);
    expect(k.weightedAmount).toBe(500_000);
    expect(k.biddingCount).toBe(1);
  });

  it('中标未回款 = 中标 + 实施，逾期任务只算未完成', () => {
    const k = computeKpis(opps, tasks, today);
    expect(k.wonNotPaid).toBe(1_000_000);
    expect(k.paid).toBe(300_000);
    expect(k.overdueTasks).toBe(1);
  });
});

describe('groupLines', () => {
  it('按系统定义顺序分组，空组不出现', () => {
    const g = groupLines(lines);
    expect(g.map((x) => x.system)).toEqual(['video', 'network']);
    expect(g[0]?.lines).toHaveLength(1);
  });
});
