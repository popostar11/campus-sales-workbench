import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Asset,
  Contact,
  Customer,
  DataBundle,
  LogEntry,
  Opportunity,
  Product,
  Quote,
  QuoteLine,
  Stage,
  Task,
  Vendor,
} from './types';
import { STAGES } from './types';
import { createSeed } from './seed';
import { todayISO } from './lib/format';

function uid(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

interface Actions {
  setStage: (id: string, stage: Stage) => void;
  updateOpportunity: (id: string, patch: Partial<Opportunity>) => void;
  addLog: (oppId: string, text: string) => void;
  addTask: (task: Omit<Task, 'id'>) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  updateQuote: (id: string, patch: Partial<Omit<Quote, 'id' | 'lines'>>) => void;
  ensureQuote: (oppId: string) => string;
  addLine: (quoteId: string, line: Omit<QuoteLine, 'id'>) => void;
  patchLine: (quoteId: string, lineId: string, patch: Partial<QuoteLine>) => void;
  removeLine: (quoteId: string, lineId: string) => void;
  exportJson: () => string;
  importJson: (text: string) => { ok: boolean; error?: string };
  reset: () => void;
}

export type Store = DataBundle & Actions;

const REQUIRED_KEYS: (keyof DataBundle)[] = [
  'vendors',
  'products',
  'customers',
  'contacts',
  'opportunities',
  'quotes',
  'tasks',
  'assets',
];

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...createSeed(),

      setStage: (id, stage) =>
        set((s) => ({
          opportunities: s.opportunities.map((o) =>
            o.id === id
              ? {
                  ...o,
                  stage,
                  updatedAt: todayISO(),
                  logs: [...o.logs, { id: uid('log'), at: todayISO(), text: `阶段变更为「${STAGES[stage]}」` }],
                }
              : o,
          ),
        })),

      updateOpportunity: (id, patch) =>
        set((s) => ({
          opportunities: s.opportunities.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        })),

      addLog: (oppId, text) =>
        set((s) => ({
          opportunities: s.opportunities.map((o) =>
            o.id === oppId
              ? { ...o, updatedAt: todayISO(), logs: [...o.logs, { id: uid('log'), at: todayISO(), text }] }
              : o,
          ),
        })),

      addTask: (task) => set((s) => ({ tasks: [...s.tasks, { ...task, id: uid('t') }] })),

      toggleTask: (id) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),

      removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),

      updateQuote: (id, patch) =>
        set((s) => ({ quotes: s.quotes.map((q) => (q.id === id ? { ...q, ...patch } : q)) })),

      ensureQuote: (oppId) => {
        const existing = get().quotes.find((q) => q.opportunityId === oppId);
        if (existing) return existing.id;
        const id = uid('q');
        const quote: Quote = {
          id,
          opportunityId: oppId,
          version: 'V1',
          lines: [],
          laborPct: 12,
          servicePct: 8,
          discountPct: 0,
          taxRate: 13,
        };
        set((s) => ({ quotes: [...s.quotes, quote] }));
        return id;
      },

      addLine: (quoteId, line) =>
        set((s) => ({
          quotes: s.quotes.map((q) =>
            q.id === quoteId ? { ...q, lines: [...q.lines, { ...line, id: uid('line') }] } : q,
          ),
        })),

      patchLine: (quoteId, lineId, patch) =>
        set((s) => ({
          quotes: s.quotes.map((q) =>
            q.id === quoteId
              ? { ...q, lines: q.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)) }
              : q,
          ),
        })),

      removeLine: (quoteId, lineId) =>
        set((s) => ({
          quotes: s.quotes.map((q) =>
            q.id === quoteId ? { ...q, lines: q.lines.filter((l) => l.id !== lineId) } : q,
          ),
        })),

      exportJson: () => {
        const s = get();
        const data: DataBundle = {
          vendors: s.vendors,
          products: s.products,
          customers: s.customers,
          contacts: s.contacts,
          opportunities: s.opportunities,
          quotes: s.quotes,
          tasks: s.tasks,
          assets: s.assets,
        };
        return JSON.stringify(data, null, 2);
      },

      importJson: (text) => {
        try {
          const data = JSON.parse(text) as Partial<DataBundle>;
          const missing = REQUIRED_KEYS.filter((k) => !Array.isArray(data[k]));
          if (missing.length > 0) return { ok: false, error: `缺少字段：${missing.join('、')}` };
          set(data as DataBundle);
          return { ok: true };
        } catch (e) {
          return { ok: false, error: e instanceof Error ? e.message : 'JSON 解析失败' };
        }
      },

      reset: () => set(createSeed()),
    }),
    { name: 'campus-sales-v1', version: 1 },
  ),
);

// 便于组件里按 id 取数据的弱类型选择器
export const pickCustomer = (customers: Customer[], id: string) => customers.find((c) => c.id === id);
export const pickVendor = (vendors: Vendor[], id: string) => vendors.find((v) => v.id === id);
export const pickProduct = (products: Product[], id: string) => products.find((p) => p.id === id);
export const pickContact = (contacts: Contact[], id: string) => contacts.find((c) => c.id === id);
export const pickQuote = (quotes: Quote[], oppId: string) => quotes.find((q) => q.opportunityId === oppId);
export const logsOf = (o: Opportunity): LogEntry[] => [...o.logs].sort((a, b) => (a.at < b.at ? 1 : -1));
export const assetsSorted = (assets: Asset[]) =>
  [...assets].sort((a, b) => (a.expiresAt ?? '9999').localeCompare(b.expiresAt ?? '9999'));
