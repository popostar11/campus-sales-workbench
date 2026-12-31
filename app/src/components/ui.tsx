import type { ReactNode } from 'react';
import { X } from 'lucide-react';

type Tone = 'cyan' | 'amber' | 'emerald' | 'rose' | 'violet' | 'dim';

const TONE: Record<Tone, string> = {
  cyan: 'text-cyan border-cyan/30 bg-cyan/10',
  amber: 'text-amber border-amber/30 bg-amber/10',
  emerald: 'text-emerald border-emerald/30 bg-emerald/10',
  rose: 'text-rose border-rose/30 bg-rose/10',
  violet: 'text-violet border-violet/30 bg-violet/10',
  dim: 'text-dim border-line2 bg-fg/5',
};

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-panel ${className}`}>{children}</div>;
}

export function SectionTitle({
  title,
  desc,
  right,
}: {
  title: string;
  desc?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-wide text-fg">
          <span className="inline-block h-3.5 w-1 rounded-full bg-cyan" />
          {title}
        </h2>
        {desc ? <p className="mt-1 pl-3 text-[14px] text-faint">{desc}</p> : null}
      </div>
      {right}
    </div>
  );
}

export function Badge({
  children,
  tone = 'dim',
  className = '',
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[13px] leading-none whitespace-nowrap ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Btn({
  children,
  onClick,
  variant = 'ghost',
  size = 'md',
  className = '',
  title,
  type = 'button',
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md';
  className?: string;
  title?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-md transition-colors select-none disabled:opacity-40 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-cyan text-ink font-semibold hover:bg-cyan/88',
    ghost: 'text-dim hover:text-fg hover:bg-fg/5',
    outline: 'border border-line2 text-dim hover:text-fg hover:border-cyan/50',
    danger: 'text-rose hover:bg-rose/10',
  };
  const sizes = { sm: 'h-6 px-2 text-[13px]', md: 'h-8 px-3 text-[14px]' };
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-[13px] text-faint">{label}</span>
      {children}
    </label>
  );
}

export function Progress({ value, color = '#ffffff' }: { value: number; color?: string }) {
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-fg/10">
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }}
      />
    </div>
  );
}

export function StatCard({
  label,
  value,
  unit,
  hint,
  color = 'text-fg',
  onClick,
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  color?: string;
  /** 传入即变成可点击卡片（下钻入口），hover 提示可跳转。 */
  onClick?: () => void;
}) {
  const inner = (
    <>
      <div className="text-[13px] text-faint">{label}</div>
      <div className={`num mt-1.5 text-[24px] leading-none font-semibold ${color}`}>
        {value}
        {unit ? <span className="ml-0.5 text-[14px] font-normal text-dim">{unit}</span> : null}
      </div>
      {hint ? <div className="mt-1.5 text-[13px] text-faint">{hint}</div> : null}
    </>
  );
  if (!onClick) return <Card className="px-4 py-3">{inner}</Card>;
  return (
    <button
      onClick={onClick}
      title={`查看${label}`}
      className="cursor-pointer rounded-xl border border-line bg-panel px-4 py-3 text-left transition-colors hover:border-cyan/50 hover:bg-panel/80"
    >
      {inner}
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-3xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04150e]/70 p-6" onClick={onClose}>
      <div
        className={`flex max-h-[86vh] w-full ${width} flex-col overflow-hidden rounded-xl border border-line2 bg-panel shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h3 className="text-[15px] font-semibold">{title}</h3>
          <Btn onClick={onClose} size="sm" title="关闭">
            <X size={14} />
          </Btn>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#04150e]/60" onClick={onClose}>
      <div
        className="flex h-full w-[600px] max-w-[92vw] flex-col border-l border-line2 bg-panel2 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3">
          <div>
            <h3 className="text-[17px] font-semibold">{title}</h3>
            {subtitle ? <p className="mt-0.5 text-[14px] text-faint">{subtitle}</p> : null}
          </div>
          <Btn onClick={onClose} size="sm" title="关闭">
            <X size={15} />
          </Btn>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="py-8 text-center text-[14px] text-faint">{text}</div>;
}

export function SearchInput({
  value,
  onChange,
  placeholder = '搜索…',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      className="field w-56"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
