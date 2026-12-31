export type View = 'dashboard' | 'pipeline' | 'customers' | 'quote' | 'vendors' | 'assets' | 'tasks';

/**
 * 下钻预置筛选（软筛选）：从今日工作台跳过来时预置的过滤口径，
 * 目标页可手动清除。跟在 hash 后面传：`#pipeline?scope=active`。
 */
export type Scope = 'active' | 'bidding' | 'won' | 'tender-soon' | 'stale' | 'overdue';

export const SCOPE_LABEL: Record<Scope, string> = {
  active: '在跟商机',
  bidding: '在投标段',
  won: '中标未回款',
  'tender-soon': '临近投标',
  stale: '需要推进',
  overdue: '已逾期待办',
};
