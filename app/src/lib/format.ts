/** 纯展示格式化。全部纯函数，不做 IO。 */

const DAY = 86_400_000;

/** 'YYYY-MM-DD' 按本地时区解析，避免 UTC 偏移导致差一天 */
export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function toISO(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDays(iso: string, n: number): string {
  const dt = parseISO(iso);
  dt.setDate(dt.getDate() + n);
  return toISO(dt);
}

/** 正数=还剩几天，0=今天，负数=已逾期 */
export function daysFromToday(iso: string, today = todayISO()): number {
  return Math.round((parseISO(iso).getTime() - parseISO(today).getTime()) / DAY);
}

/** 金额 → 「1,280万 / 12.5万 / 8,600」 */
export function wan(yuan: number): string {
  const w = yuan / 10000;
  if (w >= 1000) return `${Math.round(w).toLocaleString('zh-CN')}万`;
  if (w >= 10) return `${trimZero(w.toFixed(1))}万`;
  return `${trimZero(w.toFixed(2))}万`;
}

export function yuan(n: number): string {
  return `¥${Math.round(n).toLocaleString('zh-CN')}`;
}

export function pct(n: number, digits = 0): string {
  return `${n.toFixed(digits)}%`;
}

/** '2026-11-06' → '11-06' */
export function shortDate(iso: string): string {
  return iso.slice(5);
}

/** '2026-11-06' → '11月6日' */
export function cnDate(iso: string): string {
  const dt = parseISO(iso);
  return `${dt.getMonth() + 1}月${dt.getDate()}日`;
}

/** '2026-11-06' → '2026年11月6日'（商机资料等需要明确年份的位置用） */
export function cnDateFull(iso: string): string {
  const dt = parseISO(iso);
  return `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日`;
}

export function weekday(iso: string): string {
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][parseISO(iso).getDay()] ?? '';
}

/** 距离文案：逾期 3 天 / 今天 / 6 天后 */
export function dueLabel(iso: string, today = todayISO()): string {
  const d = daysFromToday(iso, today);
  if (d === 0) return '今天';
  if (d > 0) return `${d} 天后`;
  return `逾期 ${-d} 天`;
}

function trimZero(s: string): string {
  return s.replace(/\.0$/, '').replace(/(\.\d)0$/, '$1');
}
