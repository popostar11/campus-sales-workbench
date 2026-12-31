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
  addOpportunity: (o: Omit<Opportunity, 'id' | 'updatedAt' | 'logs'>) => string;
  updateOpportunity: (id: string, patch: Partial<Opportunity>) => void;
  removeOpportunity: (id: string) => void;
  addLog: (oppId: string, text: string) => void;
  addCustomer: (c: Omit<Customer, 'id'>) => string;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  removeCustomer: (id: string) => void;
  addContact: (c: Omit<Contact, 'id'>) => string;
  updateContact: (id: string, patch: Partial<Contact>) => void;
  removeContact: (id: string) => void;
  addVendor: (v: Omit<Vendor, 'id'>) => string;
  updateVendor: (id: string, patch: Partial<Vendor>) => void;
  removeVendor: (id: string) => void;
  addProduct: (p: Omit<Product, 'id'>) => string;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  removeProduct: (id: string) => void;
  addAsset: (a: Omit<Asset, 'id'>) => string;
  updateAsset: (id: string, patch: Partial<Asset>) => void;
  removeAsset: (id: string) => void;
  addTask: (task: Omit<Task, 'id'>) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  updateQuote: (id: string, patch: Partial<Omit<Quote, 'id' | 'lines'>>) => void;
  ensureQuote: (oppId: string, version?: string) => string;
  cloneQuote: (quoteId: string, version: string) => string;
  removeQuote: (id: string) => void;
  addLine: (quoteId: string, line: Omit<QuoteLine, 'id'>) => void;
  patchLine: (quoteId: string, lineId: string, patch: Partial<QuoteLine>) => void;
  removeLine: (quoteId: string, lineId: string) => void;
  addOwner: (name: string) => void;
  addBrand: (name: string) => void;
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

      addOpportunity: (o) => {
        const id = uid('o');
        set((s) => ({
          opportunities: [...s.opportunities, { ...o, id, updatedAt: todayISO(), logs: [] }],
        }));
        return id;
      },

      updateOpportunity: (id, patch) =>
        set((s) => ({
          opportunities: s.opportunities.map((o) =>
            o.id === id ? { ...o, ...patch, updatedAt: todayISO() } : o,
          ),
        })),

      removeOpportunity: (id) =>
        set((s) => ({
          opportunities: s.opportunities.filter((o) => o.id !== id),
          quotes: s.quotes.filter((q) => q.opportunityId !== id),
          tasks: s.tasks.map((t) => (t.opportunityId === id ? { ...t, opportunityId: undefined } : t)),
        })),

      addLog: (oppId, text) =>
        set((s) => ({
          opportunities: s.opportunities.map((o) =>
            o.id === oppId
              ? { ...o, updatedAt: todayISO(), logs: [...o.logs, { id: uid('log'), at: todayISO(), text }] }
              : o,
          ),
        })),

      addCustomer: (c) => {
        const id = uid('c');
        set((s) => ({ customers: [...s.customers, { ...c, id }] }));
        return id;
      },
      updateCustomer: (id, patch) =>
        set((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      removeCustomer: (id) =>
        set((s) => ({
          customers: s.customers.filter((c) => c.id !== id),
          contacts: s.contacts.filter((c) => c.customerId !== id),
        })),

      addContact: (c) => {
        const id = uid('ct');
        set((s) => ({ contacts: [...s.contacts, { ...c, id }] }));
        return id;
      },
      updateContact: (id, patch) =>
        set((s) => ({ contacts: s.contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      removeContact: (id) => set((s) => ({ contacts: s.contacts.filter((c) => c.id !== id) })),

      addVendor: (v) => {
        const id = uid('v');
        set((s) => ({ vendors: [...s.vendors, { ...v, id }] }));
        return id;
      },
      updateVendor: (id, patch) =>
        set((s) => ({ vendors: s.vendors.map((v) => (v.id === id ? { ...v, ...patch } : v)) })),
      removeVendor: (id) =>
        set((s) => ({
          vendors: s.vendors.filter((v) => v.id !== id),
          products: s.products.filter((p) => p.vendorId !== id),
        })),

      addProduct: (p) => {
        const id = uid('p');
        set((s) => ({ products: [...s.products, { ...p, id }] }));
        return id;
      },
      updateProduct: (id, patch) =>
        set((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      removeProduct: (id) => set((s) => ({ products: s.products.filter((p) => p.id !== id) })),

      addAsset: (a) => {
        const id = uid('a');
        set((s) => ({ assets: [...s.assets, { ...a, id }] }));
        return id;
      },
      updateAsset: (id, patch) =>
        set((s) => ({ assets: s.assets.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
      removeAsset: (id) => set((s) => ({ assets: s.assets.filter((a) => a.id !== id) })),

      addTask: (task) => set((s) => ({ tasks: [...s.tasks, { ...task, id: uid('t') }] })),

      toggleTask: (id) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),

      removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),

      updateQuote: (id, patch) =>
        set((s) => ({ quotes: s.quotes.map((q) => (q.id === id ? { ...q, ...patch } : q)) })),

      ensureQuote: (oppId, version) => {
        const list = get().quotes.filter((q) => q.opportunityId === oppId);
        if (version) {
          const found = list.find((q) => q.version === version);
          if (found) return found.id;
        } else if (list.length > 0) {
          return list[0].id;
        }
        const id = uid('q');
        const quote: Quote = {
          id,
          opportunityId: oppId,
          version: version ?? 'V1',
          createdAt: todayISO(),
          lines: [],
          laborPct: 12,
          servicePct: 8,
          discountPct: 0,
          taxRate: 13,
        };
        set((s) => ({ quotes: [...s.quotes, quote] }));
        return id;
      },

      cloneQuote: (quoteId, version) => {
        const src = get().quotes.find((q) => q.id === quoteId);
        if (!src || get().quotes.some((q) => q.opportunityId === src.opportunityId && q.version === version)) {
          return '';
        }
        const id = uid('q');
        const copy: Quote = {
          ...src,
          id,
          version,
          createdAt: todayISO(),
          lines: src.lines.map((l) => ({ ...l, id: uid('line') })),
        };
        set((s) => ({ quotes: [...s.quotes, copy] }));
        return id;
      },

      removeQuote: (id) => set((s) => ({ quotes: s.quotes.filter((q) => q.id !== id) })),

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

      addOwner: (name) =>
        set((s) => (s.owners.includes(name) ? s : { owners: [...s.owners, name].sort() })),

      addBrand: (name) =>
        set((s) => (s.brands.includes(name) ? s : { brands: [...s.brands, name].sort() })),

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
          owners: s.owners,
          brands: s.brands,
        };
        return JSON.stringify(data, null, 2);
      },

      importJson: (text) => {
        try {
          const data = JSON.parse(text) as Partial<DataBundle>;
          const missing = REQUIRED_KEYS.filter((k) => !Array.isArray(data[k]));
          if (missing.length > 0) return { ok: false, error: `缺少字段：${missing.join('、')}` };

          const bundle = data as DataBundle;
          const ids = (arr: { id: string }[]) => new Set(arr.map((x) => x.id));
          const customerIds = ids(bundle.customers);
          const oppIds = ids(bundle.opportunities);
          const vendorIds = ids(bundle.vendors);
          const errors: string[] = [];

          bundle.opportunities.forEach((o) => {
            if (!customerIds.has(o.customerId)) errors.push(`商机「${o.name}」指向不存在的客户`);
          });
          bundle.contacts.forEach((c) => {
            if (!customerIds.has(c.customerId)) errors.push(`联系人「${c.name}」指向不存在的客户`);
          });
          bundle.products.forEach((p) => {
            if (!vendorIds.has(p.vendorId)) errors.push(`产品「${p.name}」指向不存在的厂商`);
          });
          bundle.quotes.forEach((q) => {
            if (!oppIds.has(q.opportunityId)) errors.push(`报价「${q.version}」指向不存在的商机`);
          });
          bundle.tasks.forEach((t) => {
            if (t.opportunityId && !oppIds.has(t.opportunityId)) errors.push(`待办「${t.title}」指向不存在的商机`);
          });

          if (errors.length > 0) {
            return { ok: false, error: `${errors[0]}${errors.length > 1 ? `（共 ${errors.length} 处，请检查 JSON）` : ''}` };
          }
          // 兼容旧版导出的 JSON（没有字典字段）：从商机去重补齐，保证 store 始终有 owners/brands
          const owners = Array.isArray(bundle.owners)
            ? bundle.owners
            : [...new Set(bundle.opportunities.map((o) => o.owner))].filter(Boolean);
          const brands = Array.isArray(bundle.brands)
            ? bundle.brands
            : [...new Set(bundle.opportunities.flatMap((o) => [...o.competitors, ...o.ourBrands]))].filter(Boolean);
          set({ ...bundle, owners, brands });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: e instanceof Error ? e.message : 'JSON 解析失败' };
        }
      },

      reset: () => set(createSeed()),
    }),
    {
      name: 'campus-sales-v1',
      version: 2,
      migrate: (persisted) => {
        const s = (persisted ?? {}) as Partial<DataBundle>;
        const opps = s.opportunities ?? [];
        return {
          ...s,
          owners: Array.isArray(s.owners)
            ? s.owners
            : [...new Set(opps.map((o) => o.owner))].filter(Boolean),
          brands: Array.isArray(s.brands)
            ? s.brands
            : [...new Set(opps.flatMap((o) => [...o.competitors, ...o.ourBrands]))].filter(Boolean),
        } as DataBundle;
      },
    },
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
