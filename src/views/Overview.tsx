import { useEffect, useState } from 'react';
import { fmtDate, fmtDateTime, isToday, useApp } from '../lib';
import { Button, Card, FormModal, Mono, PageHead, StatusPill } from '../ui';
import { ComplaintForm, QrPoster } from './Complaints';

const RADIUS = 64;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** The wall-clock time in India, in the shape date inputs expect. */
const toIndiaInput = (iso: string | null, length: 10 | 16) =>
  iso ? new Date(Date.parse(iso) + IST_OFFSET_MS).toISOString().slice(0, length) : '';
const fromIndiaInput = (local: string) => (local ? new Date(`${local}+05:30`).toISOString() : '');

export function FumigationForm() {
  const { ledger, act, closeModal } = useApp();
  const { nextAt, lastAt, note } = ledger.fumigation;
  return (
    <FormModal
      title="Schedule Hostel Fumigation"
      submit="Save Schedule"
      fields={[
        { name: 'nextAt', label: 'Next Fumigation Date & Time (IST)', type: 'datetime-local', value: toIndiaInput(nextAt, 16) },
        { name: 'lastAt', label: 'Last Completed Date', type: 'date', value: toIndiaInput(lastAt, 10) },
        { name: 'note', label: 'Instructions / EMS Note', value: note, max: 300, placeholder: 'e.g. Keep rooms unlocked between 2–4 PM; GF first then FF' },
      ]}
      onSubmit={(v) => act('PUT', '/api/fumigation', {
        nextAt: fromIndiaInput(String(v.nextAt)),
        // Noon keeps the date the same in any nearby timezone.
        lastAt: v.lastAt ? fromIndiaInput(`${v.lastAt}T12:00`) : '',
        note: v.note,
      }, 'Fumigation countdown updated')}
      extra={
        <Button look="link" onClick={async () => {
          if (await act('PUT', '/api/fumigation', { nextAt: '', lastAt: '', note: '' }, 'Fumigation schedule cleared')) closeModal();
        }}>Clear Schedule</Button>
      }
    />
  );
}

function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const left = Math.max(0, Date.parse(target) - now);
  const units = [
    ['Days', Math.floor(left / 86_400_000)],
    ['Hrs', Math.floor(left / 3_600_000) % 24],
    ['Min', Math.floor(left / 60_000) % 60],
    ['Sec', Math.floor(left / 1000) % 60],
  ] as const;

  return (
    <>
      <div className="grid grid-cols-4 gap-2 text-center">
        {units.map(([label, value]) => (
          <div key={label} className="p-3 rounded-lg bg-paper border border-hairline">
            <div className={`font-mono text-2xl font-semibold ${label === 'Sec' ? 'text-terracotta' : 'text-ink'}`}>{String(value).padStart(2, '0')}</div>
            <div className="text-[10px] font-mono uppercase text-muted mt-0.5">{label}</div>
          </div>
        ))}
      </div>
      <p className="font-mono text-xs text-muted mt-3">
        {left ? `Scheduled: ${fmtDateTime(target)}` : 'Fumigation window reached — HRep can log completion and schedule next drive.'}
      </p>
    </>
  );
}

function Dial() {
  const { ledger, go } = useApp();
  const [weighted, setWeighted] = useState(false);
  const total = ledger.promises.length;
  const completed = ledger.promises.filter((p) => p.status === 'Completed').length;
  const inProgress = ledger.promises.filter((p) => p.status === 'In Progress').length;
  const pct = total ? Math.round(((completed + (weighted ? inProgress * 0.5 : 0)) / total) * 100) : 0;
  const counts = [
    ['Completed', completed, 'text-moss'],
    ['In Progress', inProgress, 'text-ochre'],
    ['Not Started', total - completed - inProgress, 'text-ink'],
  ] as const;

  return (
    <Card className="lg:col-span-7 p-6 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Manifesto Completion Dial</p>
          <h3 className="font-editorial text-2xl font-medium text-ink mt-0.5">{total} Verified Promises</h3>
        </div>
        <Button look="small" className="font-mono" onClick={() => setWeighted(!weighted)}>
          Mode: {weighted ? 'Weighted (50% IP)' : 'Strict Completed'}
        </Button>
      </div>

      <div className="my-6 flex flex-col sm:flex-row items-center gap-7">
        <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
          <svg className="w-40 h-40 -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
            <circle cx="80" cy="80" r={RADIUS} fill="none" strokeWidth="11" className="stroke-stoneSoft" />
            <circle cx="80" cy="80" r={RADIUS} fill="none" strokeWidth="11" strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE * (1 - pct / 100)} className="dial-arc stroke-terracotta" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-3xl font-semibold text-ink tracking-tight">{pct}%</span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted mt-0.5">{weighted ? 'Weighted' : 'Delivered'}</span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-3">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {counts.map(([label, count, color]) => (
              <div key={label} className="p-3 rounded-lg bg-paper border border-hairline">
                <p className={`font-mono text-xl font-semibold ${color}`}>{count}</p>
                <p className="text-[11px] text-muted mt-0.5">{label}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted leading-relaxed">
            Every promise begins at <Mono>0%</Mono> and updates only when verified status notes or proof links are published.
          </p>
        </div>
      </div>

      <div className="pt-4 border-t border-hairline flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">4 sections: Common Room, Washrooms, Infra, Initiatives</span>
        <Button look="link" onClick={() => go('manifesto')}>Inspect All {total} &rarr;</Button>
      </div>
    </Card>
  );
}

function Fumigation() {
  const { ledger, hrepMode, openModal } = useApp();
  const { nextAt, lastAt, note } = ledger.fumigation;
  const edit = () => openModal(<FumigationForm />);

  return (
    <Card className="lg:col-span-5 p-6 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Next Hostel Fumigation</p>
          <h3 className="font-editorial text-2xl font-medium text-ink mt-0.5">Reverse Countdown</h3>
        </div>
        {hrepMode && <Button look="small" onClick={edit}>Set Date</Button>}
      </div>

      <div className="my-6">
        {nextAt ? (
          <>
            <Countdown target={nextAt} />
            {note && <p className="text-xs text-muted mt-1">{note}</p>}
          </>
        ) : (
          <div className="p-5 rounded-lg bg-paper border border-dashed border-hairline text-center space-y-2">
            <p className="font-mono text-sm text-ink">Next Drive Not Scheduled Yet</p>
            <p className="text-xs text-muted">Once confirmed with 2101 Office / EMS, set the date in HRep Console to activate the live countdown.</p>
            {hrepMode && <Button look="dark" onClick={edit}>Schedule Fumigation</Button>}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-hairline text-xs text-muted space-y-1">
        <div className="flex justify-between">
          <span>Last completed drive:</span>
          <Mono>{lastAt ? fmtDate(lastAt) : 'Not recorded'}</Mono>
        </div>
        <p className="text-[11px]">Route: GF (<span className="font-mono">11xx/21xx</span>) &rarr; <span className="font-mono">QT-1 &amp; QT-2</span> &rarr; FF (<span className="font-mono">31xx/41xx</span>). Cover food &amp; water bottles.</p>
      </div>
    </Card>
  );
}

export function Overview() {
  const { ledger, go, openModal, ensureResident } = useApp();
  const { complaints, notices, twings, vending, gear } = ledger;
  const open = complaints.filter((c) => c.status !== 'Resolved').length;
  const lowStock = vending.filter((i) => i.status !== 'In Stock').length;
  const gearUnits = gear.reduce((sum, g) => sum + g.totalQty, 0);
  const issuedUnits = gear.reduce((sum, g) => sum + g.issued, 0);
  const contacts = ledger.private?.contacts;
  const listings = ledger.private?.exchange.filter((x) => !x.closed);

  const kpis = [
    { label: 'Open Tickets', value: open, note: `${complaints.length - open} resolved overall`, onClick: () => go('complaints') },
    { label: 'T-Wings Cleaned Today', value: <>{twings.filter((t) => isToday(t.lastCleanedAt)).length} <span className="text-sm font-normal text-muted">/ {twings.length}</span></>, note: 'T-1 to T-12 live roster', onClick: () => go('map') },
    { label: 'Vending Alerts', value: <span className={lowStock ? 'text-terracotta' : undefined}>{lowStock}</span>, note: `${vending.length} tracked slots`, onClick: () => go('services', 'vending') },
    { label: 'Verified Contacts', value: contacts ? contacts.length : <span className="text-sm font-normal text-muted">Sign in to browse</span>, note: 'Chowki, Supri, Electrician, Dhobi', onClick: () => go('contacts') },
  ];

  return (
    <div className="space-y-7">
      <PageHead
        eyebrow="Public Accountability Ledger · Term 2025–26"
        title="Ram Bhawan (RM) Overview"
        intro={<>Transparent tracking of HRep <span className="text-ink font-medium">Atrey Raj Singh</span> (<span className="font-mono text-xs">2025A4RM0205P</span>)’s {ledger.promises.length}-point manifesto, live resident complaints, <span className="font-mono text-xs">T-1</span> to <span className="font-mono text-xs">T-12</span> sanitation, and bhawan utilities.</>}
        actions={<>
          <Button look="primary" onClick={() => { if (ensureResident()) openModal(<ComplaintForm />); }}>+ File Complaint</Button>
          <Button onClick={() => openModal(<QrPoster />)}>Print QR Poster</Button>
        </>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Dial />
        <Fumigation />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <button key={k.label} type="button" onClick={k.onClick} className="text-left bg-surface border border-hairline rounded-xl p-4 hover:border-ink/30 transition-colors">
            <p className="font-mono text-[11px] text-muted uppercase">{k.label}</p>
            <p className="font-mono text-2xl font-semibold text-ink mt-1">{k.value}</p>
            <p className="text-[11px] text-muted mt-1">{k.note}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <div className="flex items-center justify-between pb-3 border-b border-hairline">
            <h3 className="font-editorial text-xl font-medium text-ink">Recent Complaints</h3>
            <Button look="link" onClick={() => go('complaints')}>View Tracker &rarr;</Button>
          </div>
          {complaints.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-ink font-medium">No complaints filed yet</p>
              <p className="text-xs text-muted mt-1">Issues logged by residents appear here with a public <span className="font-mono">RM-YYYY-XXXX</span> ticket ID.</p>
            </div>
          ) : (
            <div className="divide-y divide-hairline mt-1">
              {complaints.slice(0, 4).map((c) => (
                <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-terracotta">{c.ticketId}</span>
                      <span className="text-[11px] font-mono text-muted">{c.location}</span>
                    </div>
                    <p className="text-sm font-medium text-ink truncate mt-0.5">{c.title}</p>
                  </div>
                  <StatusPill status={c.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between pb-3 border-b border-hairline">
            <h3 className="font-editorial text-xl font-medium text-ink">Digital Noticeboard</h3>
            <Button look="link" onClick={() => go('services', 'notices')}>All Notices &rarr;</Button>
          </div>
          {notices.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-ink font-medium">Noticeboard is clear</p>
              <p className="text-xs text-muted mt-1">Circulars from HRep, 2101 Office, R-B Mess, or EMS will be pinned here.</p>
            </div>
          ) : (
            <div className="divide-y divide-hairline mt-1">
              {notices.slice(0, 4).map((n) => (
                <div key={n.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase text-terracotta">{n.category}</span>
                    <span className="text-[11px] font-mono text-muted">{fmtDate(n.createdAt)}</span>
                  </div>
                  <p className="text-sm font-medium text-ink mt-0.5">{n.title}</p>
                  <p className="text-xs text-muted mt-0.5 line-clamp-2">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Hostel Sports Representatives</p>
            <h3 className="font-editorial text-xl font-medium text-ink mt-0.5">HSR Sports Inventory</h3>
            <p className="text-xs text-muted mt-1">{gearUnits} gear units tracked · {issuedUnits} currently issued · QT-1, QT-2, GF &amp; FF CR</p>
          </div>
          <Button className="shrink-0" onClick={() => go('hsr')}>Open Ledger &rarr;</Button>
        </Card>
        <Card className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Peer Essentials Board</p>
            <h3 className="font-editorial text-xl font-medium text-ink mt-0.5">Buy / Sell / Lend Inside RM</h3>
            <p className="text-xs text-muted mt-1">{listings ? `${listings.length} active resident listings` : 'Sign in to browse resident listings'} · LAN cables, irons, lamps, cycles, books</p>
          </div>
          <Button className="shrink-0" onClick={() => go('exchange')}>Browse RM &rarr;</Button>
        </Card>
      </div>
    </div>
  );
}
