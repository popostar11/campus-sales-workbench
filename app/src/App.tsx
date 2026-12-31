import { useRef, useState } from 'react';
import {
  Building2,
  Calculator,
  CheckSquare,
  Columns3,
  Download,
  FileBadge,
  GraduationCap,
  LayoutDashboard,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Scope, View } from './nav';
import { useStore } from './store';
import { cnDate, todayISO, weekday } from './lib/format';
import { Btn } from './components/ui';
import Dashboard from './features/dashboard/Dashboard';
import Pipeline from './features/pipeline/Pipeline';
import OpportunityDrawer from './features/pipeline/OpportunityDrawer';
import CustomersPage from './features/customers/CustomersPage';
import QuotePage from './features/quote/QuotePage';
import VendorsPage from './features/vendors/VendorsPage';
import AssetsPage from './features/assets/AssetsPage';
import TasksPage from './features/tasks/TasksPage';
import AssistantPanel from './features/assistant/AssistantPanel';

const NAV: { key: View; label: string; hint: string; icon: LucideIcon }[] = [
  { key: 'dashboard', label: '今日工作台', hint: '今天该干什么', icon: LayoutDashboard },
  { key: 'pipeline', label: '商机看板', hint: '项目推进到哪一步', icon: Columns3 },
  { key: 'customers', label: '客户', hint: '学校档案 / 联系人', icon: GraduationCap },
  { key: 'quote', label: '报价器', hint: '成本 / 折扣 / 毛利', icon: Calculator },
  { key: 'vendors', label: '合作公司与产品', hint: '厂商授权与价格', icon: Building2 },
  { key: 'assets', label: '招投标资料', hint: '资质 / 业绩 / 授权', icon: FileBadge },
  { key: 'tasks', label: '待办', hint: '别让商机冷掉', icon: CheckSquare },
];

const TITLES: Record<View, string> = {
  dashboard: '今日工作台',
  pipeline: '商机看板',
  customers: '客户',
  quote: '报价器',
  vendors: '合作公司与产品',
  assets: '招投标资料',
  tasks: '待办',
};

/** 单文件版（mode=file）停用 AI 助手：没有宿主可代持 Key，不该逼使用者自己填。 */
const AI_ON = !__WB_NO_AI__;

export default function App() {
  // 用 hash 记住当前页面，刷新不跳回首页；hash 可带 query 传预置筛选：`#pipeline?scope=active`
  const [view, setViewState] = useState<View>(() => {
    const h = window.location.hash.replace('#', '').split('?')[0];
    return (NAV.some((n) => n.key === h) ? h : 'dashboard') as View;
  });
  const [scope, setScopeState] = useState<string>(
    () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('scope') ?? '',
  );
  const setView = (v: View, s?: Scope) => {
    setViewState(v);
    setScopeState(s ?? '');
    window.location.hash = s ? `${v}?scope=${s}` : v;
  };
  const [detailId, setDetailId] = useState<string | null>(
    () => new URLSearchParams(window.location.search).get('open'),
  );
  const [aiOpen, setAiOpen] = useState(
    () => AI_ON && new URLSearchParams(window.location.search).get('ai') === '1',
  );
  const [toast, setToast] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportJson = useStore((s) => s.exportJson);
  const importJson = useStore((s) => s.importJson);
  const reset = useStore((s) => s.reset);
  const oppCount = useStore((s) => s.opportunities.length);
  const openTasks = useStore((s) => s.tasks.filter((t) => !t.done).length);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const onExport = () => {
    const blob = new Blob([exportJson()], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campus-sales-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('已导出 JSON');
  };

  const onImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = importJson(String(reader.result ?? ''));
      flash(res.ok ? '导入成功' : `导入失败：${res.error}`);
    };
    reader.readAsText(file, 'utf-8');
  };

  const onReset = () => {
    if (window.confirm('重置为示例数据？当前修改会丢失（建议先导出备份）。')) {
      reset();
      flash('已重置为示例数据');
    }
  };

  const Icon = NAV.find((n) => n.key === view)?.icon ?? LayoutDashboard;

  return (
    <div className="canvas flex h-screen overflow-hidden">
      {/* 左导航 */}
      <aside className="flex w-[210px] shrink-0 flex-col border-r border-line bg-ink2">
        <div className="px-4 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-md bg-cyan/15 text-cyan">
              <Building2 size={16} />
            </div>
            <div className="leading-tight">
              <div className="text-[15px] font-semibold tracking-wide">校园集成 · 工作台</div>
              <div className="text-[12px] text-faint">CAMPUS SALES DESK</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 px-2">
          {NAV.map((n) => {
            const active = n.key === view;
            const ItemIcon = n.icon;
            return (
              <button
                key={n.key}
                onClick={() => setView(n.key)}
                className={`group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors ${
                  active ? 'bg-cyan/12 text-cyan' : 'text-dim hover:bg-fg/5 hover:text-fg'
                }`}
              >
                <ItemIcon size={15} className={active ? 'text-cyan' : 'text-faint group-hover:text-dim'} />
                <span className="flex-1">
                  <span className="block text-[14.5px]">{n.label}</span>
                  <span className={`block text-[12px] ${active ? 'text-cyan' : 'text-faint'}`}>
                    {n.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-line px-4 py-3 text-[13px] text-faint">
          <div className="flex justify-between">
            <span>在跟商机</span>
            <span className="num text-dim">{oppCount}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>未完成待办</span>
            <span className="num text-dim">{openTasks}</span>
          </div>
          <div className="mt-3 text-[12px] leading-relaxed text-faint">
            本地存储 · 单人使用
            <br />
            数据在浏览器里，可导出备份
          </div>
        </div>
      </aside>

      {/* 主区 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-line bg-ink2/80 pl-5 pr-12 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <Icon size={16} className="text-cyan" />
            <h1 className="text-[16px] font-semibold">{TITLES[view]}</h1>
            <span className="text-[13px] text-faint">
              {cnDate(todayISO())} {weekday(todayISO())}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {AI_ON ? (
              <Btn
                onClick={() => setAiOpen((v) => !v)}
                size="sm"
                variant={aiOpen ? 'primary' : 'outline'}
                title="AI 助手"
              >
                <Sparkles size={13} /> AI
              </Btn>
            ) : null}
            <Btn onClick={onExport} size="sm" variant="outline">
              <Download size={13} /> 导出
            </Btn>
            <Btn onClick={() => fileRef.current?.click()} size="sm" variant="outline">
              <Upload size={13} /> 导入
            </Btn>
            <Btn onClick={onReset} size="sm" variant="ghost" title="重置为示例数据">
              <RotateCcw size={13} />
            </Btn>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImport(f);
                e.target.value = '';
              }}
            />
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-auto">
          {view === 'dashboard' && <Dashboard onOpen={setDetailId} goto={setView} />}
          {view === 'pipeline' && <Pipeline onOpen={setDetailId} initialScope={scope} />}
          {view === 'customers' && <CustomersPage />}
          {view === 'quote' && <QuotePage />}
          {view === 'vendors' && <VendorsPage />}
          {view === 'assets' && <AssetsPage />}
          {view === 'tasks' && <TasksPage onOpen={setDetailId} initialScope={scope} />}
        </main>
      </div>

      {AI_ON && aiOpen ? <AssistantPanel onClose={() => setAiOpen(false)} /> : null}

      <OpportunityDrawer id={detailId} onClose={() => setDetailId(null)} />

      {toast ? (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-cyan/30 bg-panel2 px-4 py-2 text-[14px] text-fg shadow-xl">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
