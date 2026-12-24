import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { parseRMLocation } from '../../shared/rm';
import { COMPLAINT_CATEGORIES, TICKET_STEPS, type Complaint } from '../../shared/types';
import { fmtDateTime, matches, useApp } from '../lib';
import { Button, Card, Chips, DeleteButton, Empty, FormModal, ModalFrame, PageHead, Search, StatusPill, VoteButton } from '../ui';

const STATUSES = ['All', ...TICKET_STEPS] as const;

export function Complaints() {
  const { ledger, openModal, ensureResident } = useApp();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('All');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');

  const tickets = ledger.complaints.filter((c) =>
    (status === 'All' || c.status === status)
    && (category === 'All' || c.category === category)
    && matches(query, c.ticketId, c.title, c.location, c.description, c.category));
  const file = () => { if (ensureResident()) openModal(<ComplaintForm />); };

  return (
    <div className="space-y-6">
      <PageHead eyebrow="Manifesto #19 · Public Ticket Ledger" title="Complaints & Live Tracker"
        intro={<>Every issue receives a permanent <span className="font-mono text-xs text-ink">RM-{new Date().getFullYear()}-XXXX</span> ticket visible to all residents.</>}
        actions={<>
          <Button onClick={() => openModal(<QrPoster />)}>Print QR Poster</Button>
          <Button look="primary" onClick={file}>+ File Complaint</Button>
        </>} />

      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <Chips options={STATUSES} value={status} onChange={setStatus} />
        <div className="flex flex-wrap gap-2 text-xs">
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="bg-surface border border-hairline rounded-lg px-2.5 py-1.5 text-ink">
            {['All', ...COMPLAINT_CATEGORIES].map((c) => <option key={c}>{c}</option>)}
          </select>
          <Search value={query} onChange={setQuery} placeholder="Search ticket ID, room, T-wing..." />
        </div>
      </div>

      {tickets.length === 0 ? (
        <Empty title="No tickets in this view" action={<Button look="primary" onClick={file}>+ File First Complaint</Button>}>
          File a real issue for any RM room (<span className="font-mono">11xx/21xx/31xx/41xx</span>), washroom (<span className="font-mono">T-1</span>–<span className="font-mono">T-12</span>), or <span className="font-mono">QT-1/QT-2</span>.
        </Empty>
      ) : (
        <div className="space-y-3.5">{tickets.map((c) => <Ticket key={c.id} ticket={c} />)}</div>
      )}
    </div>
  );
}

function Ticket({ ticket: c }: { ticket: Complaint }) {
  const { hrepMode, openModal } = useApp();
  const step = (TICKET_STEPS as readonly string[]).indexOf(c.status);
  const place = parseRMLocation(c.location);
  const tag = 'px-2 py-0.5 rounded bg-paper border border-hairline text-ink';

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 wrap-break-word">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="font-semibold text-terracotta">{c.ticketId}</span>
            <span className="text-muted">·</span>
            <span className={tag}>{c.category}</span>
            <span className={tag}>{c.location}{place && ` (${place.floor})`}</span>
            <span className="text-muted">{fmtDateTime(c.createdAt)}</span>
          </div>
          <h3 className="text-base font-semibold text-ink">{c.title}</h3>
          {c.description && <p className="text-xs text-muted leading-relaxed">{c.description}</p>}
          {c.reporter && <p className="text-[11px] text-muted">Reported by {c.reporter}</p>}
          {c.resolutionNote && <p className="text-xs text-moss bg-moss/5 border border-moss/20 rounded-md px-3 py-1.5 mt-2"><strong>HRep / Office Note:</strong> {c.resolutionNote}</p>}
        </div>
        <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
          <StatusPill status={c.status} />
          <div className="flex items-center gap-2">
            <VoteButton kind="complaint" item={c} label="Same issue" />
            {hrepMode && <Button look="smallDark" onClick={() => openModal(<TicketUpdate id={c.id} />)}>Update</Button>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 pt-3 border-t border-hairline">
        {TICKET_STEPS.map((name, i) => (
          <div key={name}>
            <div className={`h-1.5 rounded-full ${i > step ? 'bg-stoneSoft' : c.status === 'Resolved' ? 'bg-moss' : 'bg-terracotta'}`} />
            <p className={`font-mono text-[10px] mt-1 ${i <= step ? 'text-ink font-medium' : 'text-muted'}`}>{name}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function TicketUpdate({ id }: { id: number }) {
  const { ledger, act, closeModal } = useApp();
  const c = ledger.complaints.find((x) => x.id === id);
  // Deleting from inside the dialog leaves nothing to edit.
  useEffect(() => { if (!c) closeModal(); }, [c, closeModal]);
  if (!c) return null;

  return (
    <FormModal title={`Update ${c.ticketId}`} submit="Save"
      intro={<p className="text-ink font-medium">{c.title} <span className="font-mono text-muted">({c.location})</span></p>}
      fields={[
        { name: 'status', label: 'Ticket Status', type: 'select', options: TICKET_STEPS, value: c.status },
        { name: 'resolutionNote', label: 'Public Outcome / Action Note', type: 'textarea', value: c.resolutionNote, max: 1000, placeholder: 'e.g. Electrician informed at 10 AM; fixture replaced' },
      ]}
      extra={<DeleteButton path={`/api/complaints/${c.id}`} what={c.ticketId} label="Delete Ticket" />}
      onSubmit={(values) => act('PATCH', `/api/complaints/${c.id}`, values, `${c.ticketId} updated to ${values.status}`)} />
  );
}

export function ComplaintForm({ location, category, title }: { location?: string; category?: string; title?: string }) {
  const { me, act, go, ensureResident } = useApp();
  return (
    <FormModal title="File a Public Complaint" submit="Generate Ticket ID"
      fields={[
        { name: 'category', label: 'Category', type: 'select', options: COMPLAINT_CATEGORIES, value: category ?? COMPLAINT_CATEGORIES[0], required: true, half: true },
        {
          name: 'location', label: 'Room / T-Wing / Zone', value: location || me?.room || '', required: true, max: 60, half: true, placeholder: 'e.g. 2134, 3158, T-5, QT-1',
          hint: (value) => { const p = parseRMLocation(value); return p && `${p.floor} · ${p.type} · Nearest: ${p.nearestT}`; },
        },
        { name: 'title', label: 'Issue Summary', value: title, required: true, max: 140, placeholder: 'e.g. Water cooler near T-5 not cooling / Corridor tube light out' },
        { name: 'description', label: 'Details (Optional)', type: 'textarea', max: 2000, placeholder: 'Exact stall, pillar, timing, or how long it has been broken...' },
        {
          name: 'reporter', label: 'Reporter Name / Room (Optional)', max: 80, placeholder: 'Leave blank to post anonymously',
          hint: () => 'Leave blank to post anonymously. Your account is still recorded with the ticket, but the portal never shows it.',
        },
      ]}
      onSubmit={async (values) => {
        if (!ensureResident()) return false;
        const filed = await act('POST', '/api/complaints', values, 'Ticket created');
        if (filed) go('complaints');
        return filed;
      }} />
  );
}

export function QrPoster() {
  const { copy } = useApp();
  const url = `${location.origin}/#complaints`;
  const [qr, setQr] = useState('');
  useEffect(() => {
    void QRCode.toDataURL(url, { width: 336, margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1A1917', light: '#FFFFFF' } }).then(setQr);
  }, [url]);

  return (
    <ModalFrame title="Printable Complaint QR Poster">
      <div id="qr-print-area" className="bg-white border border-hairline print:border-2 print:border-ink rounded-xl p-6 text-center space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-widest text-terracotta font-semibold">Ram Bhawan (RM) · BITS Pilani</p>
        <h4 className="font-editorial text-2xl font-medium text-ink">Scan to File a Complaint</h4>
        <p className="text-xs text-muted max-w-xs mx-auto">Every issue receives a public tracking ID (<span className="font-mono">RM-YYYY-XXXX</span>) visible to all residents.</p>
        <div className="mx-auto my-4 w-fit p-3 bg-white border border-hairline rounded-lg">
          {qr ? <img src={qr} alt={`QR code for ${url}`} width={168} height={168} /> : <div className="size-[168px]" />}
        </div>
        <p className="font-mono text-[10px] text-muted break-all">{url}</p>
      </div>
      <div className="mt-4 flex items-center justify-end gap-2">
        <Button onClick={() => copy(url, 'Complaint link copied')}>Copy Link</Button>
        <Button look="dark" onClick={() => window.print()}>Print Poster</Button>
      </div>
    </ModalFrame>
  );
}
