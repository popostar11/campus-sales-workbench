import { useState } from 'react';
import { useStore } from '../../store';
import { daysFromToday, todayISO } from '../../lib/format';
import { Badge, Card, Empty, StatCard } from '../../components/ui';

const CATEGORIES = ['全部', '资质', '业绩', '授权', '检测报告'] as const;

export default function AssetsPage() {
  const assets = useStore((s) => s.assets);
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>('全部');

  const sorted = [...assets].sort((a, b) => (a.expiresAt ?? '9999').localeCompare(b.expiresAt ?? '9999'));
  const list = sorted.filter((a) => (cat === '全部' ? true : a.category === cat));

  const expired = assets.filter((a) => a.expiresAt && daysFromToday(a.expiresAt) < 0).length;
  const soon = assets.filter((a) => {
    if (!a.expiresAt) return false;
    const d = daysFromToday(a.expiresAt);
    return d >= 0 && d <= 30;
  }).length;

  return (
    <div className="space-y-4 p-5">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="资料总数" value={String(assets.length)} unit="份" hint="资质 / 业绩 / 授权 / 检测" />
        <StatCard label="30 天内到期" value={String(soon)} unit="份" color="text-amber" hint="提前续，别卡在投标前" />
        <StatCard label="已过期" value={String(expired)} unit="份" color={expired > 0 ? 'text-rose' : 'text-fg'} hint="不能用于投标" />
      </div>

      <div className="flex items-center gap-1">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`rounded-md border px-2.5 py-1 text-[13.5px] transition-colors ${
              cat === c
                ? 'border-cyan/40 bg-cyan/10 text-cyan'
                : 'border-line text-dim hover:border-line2 hover:text-fg'
            }`}
          >
            {c}
            <span className="num ml-1 text-[12px] text-faint">
              {c === '全部' ? assets.length : assets.filter((a) => a.category === c).length}
            </span>
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <table className="w-full border-collapse text-[14px]">
          <thead>
            <tr className="border-b border-line bg-ink2/70 text-[13px] text-faint">
              <th className="px-3 py-2 text-left font-normal">名称</th>
              <th className="w-20 px-2 py-2 text-left font-normal">类别</th>
              <th className="px-2 py-2 text-left font-normal">颁发 / 出具</th>
              <th className="w-28 px-2 py-2 text-left font-normal">有效期至</th>
              <th className="w-32 px-2 py-2 text-left font-normal">状态</th>
              <th className="px-3 py-2 text-left font-normal">备注</th>
            </tr>
          </thead>
          <tbody>
            {list.map((a) => {
              const d = a.expiresAt ? daysFromToday(a.expiresAt) : null;
              const tone = d === null ? 'dim' : d < 0 ? 'rose' : d <= 30 ? 'amber' : 'emerald';
              const text = d === null ? '长期有效' : d < 0 ? `已过期 ${-d} 天` : d === 0 ? '今天到期' : `${d} 天后到期`;
              return (
                <tr key={a.id} className="border-b border-line/40 hover:bg-fg/4">
                  <td className="px-3 py-2">{a.name}</td>
                  <td className="px-2 py-2">
                    <Badge tone={a.category === '授权' ? 'violet' : a.category === '资质' ? 'cyan' : 'dim'}>
                      {a.category}
                    </Badge>
                  </td>
                  <td className="px-2 py-2 text-faint">{a.issuer}</td>
                  <td className="num px-2 py-2 text-faint">{a.expiresAt ?? '—'}</td>
                  <td className="px-2 py-2">
                    <Badge tone={tone}>{text}</Badge>
                  </td>
                  <td className="px-3 py-2 text-faint">{a.note || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length === 0 ? <Empty text="这个类别下没有资料" /> : null}
      </Card>

      <p className="text-[13px] text-faint">
        今天 {todayISO()}。到期提醒按「剩余天数」算：30 天内黄色，过期红色。投标前先看这一页。
      </p>
    </div>
  );
}
