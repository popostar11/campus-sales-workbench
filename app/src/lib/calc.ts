/** 报价与漏斗相关的纯算法。UI 不写判断逻辑，全部在这里 + 单测覆盖。 */

import type { Opportunity, Quote, QuoteLine, Stage, Task } from '../types';
import { STAGE_KEYS, SYSTEM_KEYS, SYSTEMS } from '../types';
import { yuan } from './format';

export interface QuoteTotals {
  equipment: number;
  equipmentNet: number;
  labor: number;
  service: number;
  preTax: number;
  tax: number;
  total: number;
  cost: number;
  profit: number;
  marginPct: number;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function lineAmount(line: Pick<QuoteLine, 'qty' | 'price'>): number {
  return line.qty * line.price;
}

export function lineCost(line: Pick<QuoteLine, 'qty' | 'costPrice'>): number {
  return line.qty * line.costPrice;
}

type QuoteParams = Pick<Quote, 'lines' | 'laborPct' | 'servicePct' | 'discountPct' | 'taxRate'>;

export function computeQuote(q: QuoteParams): QuoteTotals {
  const equipment = q.lines.reduce((s, l) => s + lineAmount(l), 0);
  const cost = q.lines.reduce((s, l) => s + lineCost(l), 0);
  const equipmentNet = equipment * (1 - q.discountPct / 100);
  const labor = equipmentNet * (q.laborPct / 100);
  const service = equipmentNet * (q.servicePct / 100);
  const preTax = equipmentNet + labor + service;
  const tax = preTax * (q.taxRate / 100);
  const total = preTax + tax;
  const profit = preTax - cost;
  const marginPct = preTax > 0 ? (profit / preTax) * 100 : 0;

  return {
    equipment: round2(equipment),
    equipmentNet: round2(equipmentNet),
    labor: round2(labor),
    service: round2(service),
    preTax: round2(preTax),
    tax: round2(tax),
    total: round2(total),
    cost: round2(cost),
    profit: round2(profit),
    marginPct: round2(marginPct),
  };
}

/**
 * 目标毛利率 → 可给的最大设备折扣（超过就达不到目标毛利）。
 * preTax = E·k·(1-d)，k = 1 + (施工% + 服务%)/100
 * 令 profit/preTax = m ⇔ C = preTax·(1-m) ⇒ d = 1 - C / (E·k·(1-m))
 * 无解（即便零折扣也达不到）返回 null。
 */
export function maxDiscountForMargin(q: QuoteParams, targetMarginPct: number): number | null {
  const equipment = q.lines.reduce((s, l) => s + lineAmount(l), 0);
  const cost = q.lines.reduce((s, l) => s + lineCost(l), 0);
  const k = 1 + (q.laborPct + q.servicePct) / 100;
  const m = targetMarginPct / 100;
  const preTaxNoDiscount = equipment * k;

  if (preTaxNoDiscount <= 0 || m >= 1) return null;

  const d = 100 * (1 - cost / (preTaxNoDiscount * (1 - m)));
  if (d < 0) return null;
  return round2(Math.min(100, d));
}

export interface StageStat {
  stage: Stage;
  count: number;
  amount: number;
  weighted: number;
}

export function stageStats(opps: Opportunity[]): StageStat[] {
  return STAGE_KEYS.map((stage) => {
    const list = opps.filter((o) => o.stage === stage);
    const amount = list.reduce((s, o) => s + o.amount, 0);
    const weighted = list.reduce((s, o) => s + (o.amount * o.winRate) / 100, 0);
    return { stage, count: list.length, amount, weighted: round2(weighted) };
  });
}

export interface Kpis {
  /** 在跟（线索~投标）总额 */
  activeAmount: number;
  /** 加权金额 = Σ 金额 × 胜率 */
  weightedAmount: number;
  /** 在投标段数 */
  biddingCount: number;
  /** 已中标未回款（中标 + 实施） */
  wonNotPaid: number;
  /** 已回款 */
  paid: number;
  overdueTasks: number;
}

const ACTIVE: Stage[] = ['lead', 'solution', 'tender', 'bidding'];

export function computeKpis(opps: Opportunity[], tasks: Task[], today: string): Kpis {
  const active = opps.filter((o) => ACTIVE.includes(o.stage));
  return {
    activeAmount: active.reduce((s, o) => s + o.amount, 0),
    weightedAmount: round2(active.reduce((s, o) => s + (o.amount * o.winRate) / 100, 0)),
    biddingCount: opps.filter((o) => o.stage === 'bidding').length,
    wonNotPaid: opps.filter((o) => o.stage === 'won' || o.stage === 'delivery').reduce((s, o) => s + o.amount, 0),
    paid: opps.filter((o) => o.stage === 'payment').reduce((s, o) => s + o.amount, 0),
    overdueTasks: tasks.filter((t) => !t.done && t.due < today).length,
  };
}

/** 按系统分组，保持系统定义顺序，空组丢弃 */
export function groupLines(lines: QuoteLine[]): { system: QuoteLine['system']; lines: QuoteLine[] }[] {
  return SYSTEM_KEYS.filter((s) => lines.some((l) => l.system === s)).map((system) => ({
    system,
    lines: lines.filter((l) => l.system === system),
  }));
}

/** 生成可直接贴到微信/邮件的纯文本报价单 */
export function buildQuoteText(args: {
  customer: string;
  project: string;
  version: string;
  date: string;
  lines: QuoteLine[];
  totals: QuoteTotals;
  laborPct: number;
  servicePct: number;
  discountPct: number;
  taxRate: number;
}): string {
  const t = args.totals;
  const out: string[] = [];
  out.push(`【报价单】${args.customer} · ${args.project}`);
  out.push(`${args.version} · ${args.date}`);
  out.push('');

  for (const g of groupLines(args.lines)) {
    out.push(`—— ${SYSTEMS[g.system]} ——`);
    g.lines.forEach((l, i) => {
      out.push(
        `${i + 1}. ${l.name} ${l.brand} ${l.model} ${l.qty}${l.unit} × ${yuan(l.price)} = ${yuan(l.qty * l.price)}`,
      );
    });
    out.push(`小计：${yuan(g.lines.reduce((s, l) => s + l.qty * l.price, 0))}`);
    out.push('');
  }

  out.push(`设备小计：${yuan(t.equipment)}`);
  if (args.discountPct > 0) out.push(`设备折扣：-${args.discountPct}% → ${yuan(t.equipmentNet)}`);
  out.push(`施工安装费（${args.laborPct}%）：${yuan(t.labor)}`);
  out.push(`集成服务费（${args.servicePct}%）：${yuan(t.service)}`);
  out.push(`税前合计：${yuan(t.preTax)}`);
  out.push(`增值税（${args.taxRate}%）：${yuan(t.tax)}`);
  out.push(`含税报价：${yuan(t.total)}`);
  return out.join('\n');
}
