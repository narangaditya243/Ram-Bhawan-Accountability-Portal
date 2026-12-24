import { useState, type ButtonHTMLAttributes, type FormEvent, type ReactNode } from 'react';
import { useApp } from './lib';

const BUTTONS = {
  primary: 'px-4 py-2 rounded-lg bg-terracotta text-paper font-medium hover:bg-terracotta/90',
  dark: 'px-4 py-2 rounded-lg bg-ink text-paper font-medium hover:bg-ink/90',
  outline: 'px-3.5 py-2 rounded-lg border border-hairline bg-surface text-ink hover:bg-stoneSoft',
  small: 'px-2.5 py-1 rounded border border-hairline bg-paper text-ink hover:bg-stoneSoft',
  smallDark: 'px-2.5 py-1 rounded bg-ink text-paper font-medium hover:bg-ink/90',
  link: 'text-terracotta hover:underline',
  quiet: 'text-muted hover:text-ink',
};

export function Button({ look = 'outline', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof BUTTONS }) {
  return <button type="button" className={`text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${BUTTONS[look]} ${className}`} {...props} />;
}

const TONES = {
  good: 'bg-moss/10 text-moss border-moss/30',
  warn: 'bg-ochre/10 text-ochre border-ochre/30',
  bad: 'bg-terracotta/10 text-terracotta border-terracotta/30',
  ink: 'bg-ink/5 text-ink border-ink/20',
  plain: 'bg-stoneSoft text-muted border-hairline',
};
export type Tone = keyof typeof TONES;
export const Pill = ({ tone, children }: { tone: Tone; children: ReactNode }) =>
  <span className={`shrink-0 font-mono text-[11px] px-2.5 py-0.5 rounded-full border ${TONES[tone]}`}>{children}</span>;

const STATUS_TONES: Record<string, Tone> = {
  Completed: 'good', 'In Progress': 'warn', 'Not Started': 'plain',
  Logged: 'bad', Acknowledged: 'ink', Resolved: 'good',
  'In Stock': 'good', Low: 'warn', Empty: 'bad',
};
export const StatusPill = ({ status }: { status: string }) => <Pill tone={STATUS_TONES[status] ?? 'plain'}>{status}</Pill>;

export const Card = ({ className = '', children }: { className?: string; children: ReactNode }) =>
  <div className={`bg-surface border border-hairline rounded-xl ${className}`}>{children}</div>;

export const Eyebrow = ({ children }: { children: ReactNode }) =>
  <p className="font-mono text-[11px] uppercase tracking-widest text-terracotta font-semibold">{children}</p>;

export const Mono = ({ children }: { children: ReactNode }) => <span className="font-mono text-ink">{children}</span>;

export function PageHead({ eyebrow, title, intro, actions }: { eyebrow: ReactNode; title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-hairline">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="font-editorial text-3xl font-medium tracking-tight text-ink mt-1 text-balance">{title}</h2>
        {intro && <p className="text-sm text-muted mt-1.5 max-w-2xl">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function Chips<T extends string>({ options, value, onChange, labels }: { options: readonly T[]; value: T; onChange: (v: T) => void; labels?: Partial<Record<T, string>> }) {
  return (
    <div className="flex flex-wrap gap-1.5 text-xs">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)}
          className={`px-3 py-1.5 rounded-md border transition-colors ${o === value ? 'bg-ink text-paper border-ink' : 'bg-surface text-muted border-hairline hover:text-ink'}`}>
          {labels?.[o] ?? o}
        </button>
      ))}
    </div>
  );
}

export const Search = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) =>
  <input type="search" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
    className="bg-surface border border-hairline rounded-lg px-3 py-2 text-xs text-ink w-full sm:w-64" />;

export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="bg-surface border border-dashed border-hairline rounded-xl p-10 text-center space-y-2">
    <p className="font-editorial text-xl text-ink">{title}</p>
    {children && <p className="text-xs text-muted max-w-md mx-auto">{children}</p>}
    {action && <div className="pt-2">{action}</div>}
  </div>
);

/** Shown in place of anything with names, rooms or phone numbers when the viewer isn't a verified resident. */
export function ResidentsOnly({ what }: { what: string }) {
  const { ensureResident } = useApp();
  return <Empty title="Residents only" action={<Button look="primary" onClick={ensureResident}>Sign in</Button>}>{what} include names, rooms and phone numbers, so only verified Ram Bhawan residents can see them.</Empty>;
}

export function ModalFrame({ title, children }: { title: string; children: ReactNode }) {
  const { closeModal } = useApp();
  return (
    <div className="p-6">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-hairline">
        <h3 className="font-editorial text-xl font-medium text-ink">{title}</h3>
        <Button look="quiet" onClick={closeModal}>Close</Button>
      </div>
      <div className="mt-4 text-xs">{children}</div>
    </div>
  );
}

export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'select' | 'number' | 'date' | 'datetime-local' | 'url' | 'checkbox';
  options?: readonly string[];
  value?: string | number | boolean;
  required?: boolean;
  placeholder?: string;
  max?: number;
  /** Shares a row with the next/previous half field. */
  half?: boolean;
  hint?: (value: string) => ReactNode;
}
export type FormValues = Record<string, string | number | boolean>;

/** A dialog built from a field list. Closes itself when onSubmit resolves to true. */
export function FormModal({ title, intro, fields, submit, onSubmit, extra }: {
  title: string; intro?: ReactNode; fields: Field[]; submit: string; onSubmit: (values: FormValues) => Promise<boolean>; extra?: ReactNode;
}) {
  const { closeModal } = useApp();
  const [values, setValues] = useState<FormValues>(() => Object.fromEntries(fields.map((f) =>
    [f.name, f.value ?? (f.type === 'checkbox' ? false : f.type === 'select' ? f.options?.[0] ?? '' : '')])));
  const [busy, setBusy] = useState(false);

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const out = Object.fromEntries(fields.map((f) => [f.name, f.type === 'number' ? Number(values[f.name]) : values[f.name]]));
    if (await onSubmit(out)) closeModal();
    else setBusy(false);
  }

  return (
    <ModalFrame title={title}>
      {intro && <div className="mb-4 text-muted leading-relaxed">{intro}</div>}
      <form onSubmit={send} className="space-y-4">
        <div className="grid grid-cols-2 gap-3.5">
          {fields.map((f) => {
            const common = { id: `f-${f.name}`, required: f.required, placeholder: f.placeholder, className: 'field' };
            const text = String(values[f.name]);
            const set = (value: string | boolean) => setValues((v) => ({ ...v, [f.name]: value }));
            const span = f.half ? 'col-span-2 sm:col-span-1' : 'col-span-2';
            if (f.type === 'checkbox') {
              return (
                <label key={f.name} className={`${span} flex items-center gap-2 text-ink`}>
                  <input type="checkbox" checked={!!values[f.name]} onChange={(e) => set(e.target.checked)} /> {f.label}
                </label>
              );
            }
            return (
              <div key={f.name} className={span}>
                <label htmlFor={common.id} className="block font-medium text-ink mb-1">{f.label}{f.required && ' *'}</label>
                {f.type === 'textarea' ? <textarea {...common} rows={3} maxLength={f.max} value={text} onChange={(e) => set(e.target.value)} />
                  : f.type === 'select' ? <select {...common} value={text} onChange={(e) => set(e.target.value)}>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>
                  : <input {...common} type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined} maxLength={f.max} value={text} onChange={(e) => set(e.target.value)} />}
                {f.hint && <p className="mt-1 font-mono text-[11px] text-moss">{f.hint(text)}</p>}
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2 pt-1">
          <div>{extra}</div>
          <div className="flex gap-2">
            <Button onClick={closeModal}>Cancel</Button>
            <Button look="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : submit}</Button>
          </div>
        </div>
      </form>
    </ModalFrame>
  );
}

/** Asks once before deleting. */
export function DeleteButton({ path, what, label = 'Delete' }: { path: string; what: string; label?: string }) {
  const { act } = useApp();
  return <Button look="link" onClick={() => { if (confirm(`Delete ${what}? This can't be undone.`)) void act('DELETE', path, undefined, 'Deleted'); }}>{label}</Button>;
}

/** One vote per resident; pressing again takes it back. */
export function VoteButton({ kind, item, label }: { kind: 'promise' | 'complaint' | 'vending' | 'wishlist'; item: { id: number; votes: number; voted: boolean }; label: string }) {
  const { act, ensureResident } = useApp();
  return (
    <Button look={item.voted ? 'smallDark' : 'small'} aria-pressed={item.voted} className="font-mono"
      onClick={() => { if (ensureResident()) void act('PUT', `/api/votes/${kind}/${item.id}`, { on: !item.voted }); }}>
      {label} ({item.votes})
    </Button>
  );
}
