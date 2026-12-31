import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Square, X } from 'lucide-react';
import { useStore } from '../../store';
import { computeQuote } from '../../lib/calc';
import { STAGES } from '../../types';
import { daysFromToday, todayISO } from '../../lib/format';
import { Btn } from '../../components/ui';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const QUICK = ['这周最该盯哪个单子？', '江州理工这单怎么打？给 3 个动作', '按 25% 毛利，报价最多能让多少折扣？'];

/** 钉死请求的模型，避免上游映射变了、答得不一样。 */
const DEFAULT_MODEL = 'deepseek-chat';

/**
 * 两套运行环境：
 * - host：跑在 DSH 插件里，Key 由宿主持有，请求走同源 /dsh-workbench/api/chat；
 * - direct：单文件 HTML（file:// 或静态托管）没有宿主，浏览器直连 DeepSeek，
 *   Key 由使用者自己填，只存本机 localStorage，不上传、不写进文件。
 */
const DIRECT_URL = 'https://api.deepseek.com/chat/completions';
const KEY_STORAGE = 'campus-sales-ai-key';

const SYSTEM_PROMPT = [
  '你是「校园集成销售工作台」的内置助手。',
  '用户在做新建高校校区的智能化硬件与信息化硬件集成销售（安防、一卡通、网络、机房、智慧教室、广播等）。',
  '你会拿到一份当前工作台的数据快照：商机（阶段/金额/胜率/竞品/下一步）、待办、报价汇总、即将到期的资料。',
  '回答要求：',
  '1) 中文，先给结论，再给依据，最后给 1-3 个具体可执行的下一步动作；',
  '2) 金额一律换算成「万元」（例：1004 万），折扣用百分比；',
  '3) 只使用快照里的数据，不要编造客户名、金额、人名；数据不足就直说缺什么；',
  '4) 涉及报价时给出算式（设备 → 折后 → 施工/服务 → 税前 → 税 → 含税 → 毛利），便于用户核对；',
  '5) 不要输出代码块和 Markdown 表格，用短句和数字列表，方便贴在微信里。',
].join('\n');

/** 把工作台数据压成一段短快照，随每次提问一起发给宿主。 */
function buildContext(): string {
  const s = useStore.getState();
  const customerName = (id: string) => s.customers.find((c) => c.id === id)?.name ?? '';
  const today = todayISO();

  const opps = s.opportunities.map((o) => ({
    客户: customerName(o.customerId),
    项目: o.name,
    阶段: STAGES[o.stage],
    金额万: Math.round(o.amount / 10000),
    胜率: o.winRate,
    竞品: o.competitors.join('/') || '无',
    我方品牌: o.ourBrands.join('/') || '未定',
    下一步: o.nextAction,
    下一步日期: o.nextDate,
    负责人: o.owner,
  }));

  const tasks = s.tasks
    .filter((t) => !t.done)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 12)
    .map((t) => ({
      事: t.title,
      截止: t.due,
      剩余天: daysFromToday(t.due),
      优先级: t.priority,
      关联: s.opportunities.find((o) => o.id === t.opportunityId)?.name ?? '',
    }));

  const quotes = s.quotes.map((q) => {
    const t = computeQuote(q);
    return {
      项目: s.opportunities.find((o) => o.id === q.opportunityId)?.name ?? '',
      版本: q.version,
      设备万: Math.round(t.equipment / 10000),
      折扣: q.discountPct,
      施工费: q.laborPct,
      服务费: q.servicePct,
      税: q.taxRate,
      税前万: Math.round(t.preTax / 10000),
      含税万: Math.round(t.total / 10000),
      毛利万: Math.round(t.profit / 10000),
      毛利率: t.marginPct,
    };
  });

  const soon = s.assets
    .filter((a) => a.expiresAt)
    .map((a) => ({ 名称: a.name, 到期: a.expiresAt, 剩余天: daysFromToday(a.expiresAt as string) }))
    .filter((a) => a.剩余天 <= 45)
    .sort((a, b) => a.剩余天 - b.剩余天);

  return JSON.stringify({ 今天: today, 商机: opps, 未完成待办: tasks, 报价: quotes, 临近到期资料: soon }, null, 1);
}

export default function AssistantPanel({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [servedModel, setServedModel] = useState<string | null>(null);
  const [mode, setMode] = useState<'unknown' | 'host' | 'direct'>('unknown');
  const [userKey, setUserKey] = useState('');
  const [keyDraft, setKeyDraft] = useState('');
  const [editingKey, setEditingKey] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 先探宿主：探得到就走宿主，探不到（file:// / 静态托管）就转浏览器直连模式。
  useEffect(() => {
    let alive = true;
    fetch('/dsh-workbench/api/health')
      .then((r) => {
        if (!r.ok) throw new Error('no host');
        return r.json();
      })
      .then((j: { hasKey?: boolean }) => {
        if (!alive) return;
        setMode('host');
        setHasKey(j?.hasKey === true);
      })
      .catch(() => {
        if (!alive) return;
        setMode('direct');
        setHasKey(true);
        let saved = '';
        try {
          saved = localStorage.getItem(KEY_STORAGE) ?? '';
        } catch {
          saved = '';
        }
        setUserKey(saved);
      });
    return () => {
      alive = false;
    };
  }, []);

  const saveKey = () => {
    const v = keyDraft.trim();
    if (v.length === 0) return;
    try {
      localStorage.setItem(KEY_STORAGE, v);
    } catch {
      /* 隐私模式下写不进去，本次会话仍可用 */
    }
    setUserKey(v);
    setEditingKey(false);
    setError(null);
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;

    const isDirect = mode === 'direct';
    const key = userKey.trim();
    if (isDirect && key.length === 0) {
      setEditingKey(true);
      setError('这个单文件版没有内置 Key。填入你自己的 DeepSeek API Key 就能用 AI（只存在这台电脑的浏览器里）。');
      return;
    }

    setError(null);
    setInput('');
    const next: Message[] = [...messages, { role: 'user', content: q }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let acc = '';

    try {
      const res = await fetch(isDirect ? DIRECT_URL : '/dsh-workbench/api/chat', {
        method: 'POST',
        headers: isDirect
          ? { 'content-type': 'application/json', authorization: `Bearer ${key}` }
          : { 'content-type': 'application/json' },
        body: JSON.stringify(
          isDirect
            ? {
                model: DEFAULT_MODEL,
                stream: true,
                messages: [
                  { role: 'system', content: `${SYSTEM_PROMPT}\n\n# 当前工作台数据快照\n${buildContext()}` },
                  ...next,
                ],
              }
            : { messages: next, context: buildContext(), model: DEFAULT_MODEL },
        ),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const info = (await res.json().catch(() => null)) as
          | { message?: string; error?: { message?: string } }
          | null;
        if (isDirect && res.status === 401) throw new Error('Key 无效或已过期，点上面的「更换」重新填一个。');
        if (res.status === 404 && !isDirect) {
          throw new Error('连不上 AI 接口：请从 DSH 左侧栏的「工作台」打开（本地 dev 端口没有这个接口）');
        }
        throw new Error(info?.error?.message ?? info?.message ?? `接口返回 ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') continue;
          try {
            const json = JSON.parse(data) as {
              model?: string;
              choices?: { delta?: { content?: string } }[];
            };
            // 上游每个 chunk 都带 model：记下真正在跑的模型，和请求的不一致就看出来
            if (typeof json.model === 'string' && json.model.length > 0) setServedModel(json.model);
            const delta = json.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta.length > 0) {
              acc += delta;
              setMessages((cur) => {
                const copy = [...cur];
                copy[copy.length - 1] = { role: 'assistant', content: acc };
                return copy;
              });
            }
          } catch {
            /* 分片不是完整 JSON，忽略 */
          }
        }
      }

      if (acc.length === 0) {
        setMessages((cur) => {
          const copy = [...cur];
          copy[copy.length - 1] = { role: 'assistant', content: '（没有返回内容，检查一下 API Key 或重试）' };
          return copy;
        });
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setError(e instanceof Error ? e.message : '请求失败');
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  return (
    <aside className="flex w-[392px] shrink-0 flex-col border-l border-line bg-panel">
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-line px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles size={15} className="shrink-0 text-cyan" />
          <span className="shrink-0 text-[15px] font-semibold">AI 助手</span>
          <span className="truncate text-[12px] text-faint">读你的工作台</span>
        </div>
        <Btn size="sm" onClick={onClose} title="关闭">
          <X size={14} />
        </Btn>
      </div>

      {mode === 'direct' ? (
        <div className="shrink-0 border-b border-line bg-ink2/50 px-4 py-2">
          {editingKey || userKey.length === 0 ? (
            <div className="space-y-1.5">
              <div className="text-[12.5px] text-dim">这个单文件版用你自己的 DeepSeek Key</div>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  className="field min-w-0 flex-1"
                  placeholder="sk-…"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveKey();
                  }}
                />
                <Btn variant="primary" size="sm" onClick={saveKey} disabled={keyDraft.trim().length === 0}>
                  保存
                </Btn>
              </div>
              <div className="text-[12px] leading-snug text-faint">
                只存在这台电脑的浏览器里，不写进文件、不上传；费用走你自己的账号。
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[12.5px] text-faint">
              <span className="truncate">用自己的 Key（{userKey.slice(0, 5)}…{userKey.slice(-4)}）</span>
              <button
                className="ml-auto shrink-0 underline hover:text-dim"
                onClick={() => {
                  setKeyDraft(userKey);
                  setEditingKey(true);
                }}
              >
                更换
              </button>
            </div>
          )}
        </div>
      ) : null}

      {hasKey === false ? (
        <div className="border-b border-amber/25 bg-amber/8 px-4 py-2 text-[13px] text-amber">
          没找到 DeepSeek 凭据，AI 暂不可用。配置 DEEPSEEK_API_KEY 后重开面板。
        </div>
      ) : null}

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-line bg-ink2/60 p-3 text-[14px] leading-relaxed text-dim">
              可以问它：某个单子怎么推、给客户发什么话、报价还能让多少、这周先干哪件事。
              <div className="mt-1 text-[13px] text-faint">它会读你工作台里的商机、待办、报价和资料到期情况。</div>
            </div>
            <div className="space-y-1.5">
              {QUICK.map((q) => (
                <button
                  key={q}
                  onClick={() => void send(q)}
                  className="w-full rounded-md border border-line bg-ink2/40 px-2.5 py-2 text-left text-[14px] text-dim hover:border-cyan/40 hover:text-fg"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div
              className={`max-w-[92%] rounded-lg px-3 py-2 text-[14.5px] leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-cyan/12 text-fg'
                  : 'border border-line bg-ink2/70 text-fg'
              }`}
            >
              {m.content.length === 0 ? <span className="text-faint">思考中…</span> : m.content}
            </div>
          </div>
        ))}

        {error ? (
          <div className="rounded-md border border-rose/30 bg-rose/8 px-3 py-2 text-[13.5px] text-rose">{error}</div>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-line p-3">
        <div className="flex items-end gap-2">
          <textarea
            className="h-[62px] flex-1 resize-none rounded-md border border-line bg-ink2 px-2.5 py-2 text-[14.5px] outline-none focus:border-cyan"
            placeholder="问点什么…（Enter 发送，Shift+Enter 换行）"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
          />
          {busy ? (
            <Btn
              variant="outline"
              onClick={() => {
                abortRef.current?.abort();
                setBusy(false);
              }}
              title="停止"
            >
              <Square size={12} />
            </Btn>
          ) : (
            <Btn variant="primary" onClick={() => void send(input)} disabled={input.trim().length === 0}>
              <Send size={13} />
            </Btn>
          )}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-faint">
          <span
            className={servedModel !== null && servedModel !== DEFAULT_MODEL ? 'text-amber' : ''}
            title={
              servedModel !== null && servedModel !== DEFAULT_MODEL
                ? `请求的是 ${DEFAULT_MODEL}，上游实际返回 ${servedModel}`
                : '请求与上游模型一致'
            }
          >
            模型 {servedModel ?? DEFAULT_MODEL}
          </span>
          <span className="text-faint">·</span>
          <span>{mode === 'direct' ? 'Key 在本机，数据直连 DeepSeek' : '数据在本机，回答由 DeepSeek 生成'}</span>
          {messages.length > 0 ? (
            <button className="ml-auto text-faint underline hover:text-dim" onClick={() => setMessages([])}>
              清空
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
