import { useState } from 'react';
import { LOST_FOUND_TYPES, MACHINES, NOTICE_CATEGORIES, STOCK_LEVELS, type VendingItem } from '../../shared/types';
import { fmtDate, fmtDateTime, SERVICE_TABS, useApp, type ServiceTab } from '../lib';
import { Button, Card, Chips, DeleteButton, Empty, Eyebrow, FormModal, Pill, ResidentsOnly, StatusPill, VoteButton } from '../ui';
import { BorrowModal } from './Sports';

const LF_FILTERS = ['All', ...LOST_FOUND_TYPES, 'Resolved'] as const;
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function Services({ tab }: { tab: ServiceTab }) {
  const { ledger, go } = useApp();
  const lostFound = ledger.private?.lostFound;
  const labels: Record<ServiceTab, string> = {
    notices: `Digital Noticeboard (${ledger.notices.length})`,
    vending: `Vending Restock (${ledger.vending.length})`,
    lostfound: lostFound ? `Lost & Found (${lostFound.length})` : 'Lost & Found',
    hub: 'Air Pump & Initiatives',
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-hairline">
        <Eyebrow>Bhawan Daily Utilities</Eyebrow>
        <h2 className="font-editorial text-3xl font-medium text-ink mt-1">Notices, Vending, Lost & Found & Hub</h2>
      </div>
      <Chips options={SERVICE_TABS} labels={labels} value={tab} onChange={(t) => go('services', t)} />
      {tab === 'notices' && <Notices />}
      {tab === 'vending' && <Vending />}
      {tab === 'lostfound' && <LostAndFound />}
      {tab === 'hub' && <Hub />}
    </div>
  );
}

function Notices() {
  const { ledger, hrepMode, act, openModal } = useApp();
  const post = () => openModal(
    <FormModal title="Publish Notice" submit="Publish" onSubmit={(v) => act('POST', '/api/notices', v, 'Notice published')}
      fields={[
        { name: 'category', label: 'Category', type: 'select', options: NOTICE_CATEGORIES },
        { name: 'title', label: 'Headline', required: true, max: 140, placeholder: 'e.g. Overhead Tank Cleaning Tomorrow 11 AM–1 PM' },
        { name: 'body', label: 'Body', type: 'textarea', required: true, max: 4000 },
      ]} />,
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted">Official announcements for Ram Bhawan residents.</p>
        {hrepMode && <Button look="primary" onClick={post}>+ Post Notice</Button>}
      </div>
      {ledger.notices.length === 0 ? (
        <Empty title="No notices published yet">Enable HRep Console to post circulars.</Empty>
      ) : (
        <div className="space-y-3">
          {ledger.notices.map((n) => (
            <Card key={n.id} className="p-5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="uppercase text-terracotta font-semibold">{n.category}</span>
                <div className="flex items-center gap-3">
                  <span className="text-muted">{fmtDateTime(n.createdAt)}</span>
                  {hrepMode && <DeleteButton path={`/api/notices/${n.id}`} what={n.title} />}
                </div>
              </div>
              <h3 className="font-editorial text-xl font-medium text-ink mt-1">{n.title}</h3>
              <p className="text-sm text-muted mt-1.5 whitespace-pre-line leading-relaxed">{n.body}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Vending() {
  const { ledger, hrepMode, act, openModal, ensureResident } = useApp();

  const suggest = () => {
    if (!ensureResident()) return;
    openModal(
      <FormModal title="Request a Snack / Beverage" submit="Submit Request" onSubmit={(v) => act('POST', '/api/wishlist', v, 'Added to vending wishlist')}
        fields={[
          { name: 'machine', label: 'Machine', type: 'select', options: MACHINES },
          { name: 'name', label: 'Suggested Item', required: true, max: 80, placeholder: 'e.g. Protein Bar, Amul Kool, Cappuccino' },
        ]} />,
    );
  };
  const addSlot = () => openModal(
    <FormModal title="Add Vending Slot" submit="Add Slot" onSubmit={(v) => act('POST', '/api/vending', v, 'Vending slot added')}
      fields={[
        { name: 'machine', label: 'Machine', type: 'select', options: MACHINES },
        { name: 'name', label: 'Item Name', required: true, max: 80, half: true, placeholder: 'e.g. Cold Coffee, Lays Blue' },
        { name: 'price', label: 'Price (Optional)', max: 30, half: true, placeholder: 'e.g. ₹20' },
        { name: 'status', label: 'Current Stock Status', type: 'select', options: STOCK_LEVELS },
      ]} />,
  );
  const cycle = (v: VendingItem) => {
    const next = STOCK_LEVELS[(STOCK_LEVELS.findIndex((s) => s === v.status) + 1) % STOCK_LEVELS.length];
    void act('PATCH', `/api/vending/${v.id}`, { status: next });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">Track stock levels for GF Common Room Vending Machine & Chowki Coffee Machine (Manifesto #18).</p>
        <div className="flex gap-2">
          <Button onClick={suggest}>+ Request New Snack</Button>
          {hrepMode && <Button look="primary" onClick={addSlot}>+ Add Machine Slot</Button>}
        </div>
      </div>

      {ledger.vending.length === 0 ? (
        <Empty title="No vending machine items tracked yet">Add actual slots in HRep Console.</Empty>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ledger.vending.map((v) => (
            <Card key={v.id} className="p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-muted">{v.machine}</span>
                  <StatusPill status={v.status} />
                </div>
                <h3 className="text-base font-semibold text-ink mt-1.5">{v.name}</h3>
                {v.price && <p className="font-mono text-xs text-muted mt-0.5">{v.price}</p>}
              </div>
              <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between gap-2 text-xs">
                <VoteButton kind="vending" item={v} label="Request restock" />
                {hrepMode && (
                  <div className="flex items-center gap-2">
                    <Button look="small" onClick={() => cycle(v)}>Cycle Status</Button>
                    <DeleteButton path={`/api/vending/${v.id}`} what={v.name} label="×" />
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card className="p-5">
        <div className="flex items-center justify-between pb-3 border-b border-hairline">
          <h3 className="font-editorial text-xl font-medium text-ink">Resident Restock & Snack Wishlist</h3>
          <Button look="link" onClick={suggest}>+ Suggest Item</Button>
        </div>
        {ledger.wishlist.length === 0 ? (
          <p className="text-xs text-muted py-5 text-center">No snack/beverage suggestions yet.</p>
        ) : (
          <div className="divide-y divide-hairline mt-1 text-xs">
            {[...ledger.wishlist].sort((a, b) => b.votes - a.votes).map((w) => (
              <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">{w.name}</p>
                  <p className="text-[11px] text-muted">{w.machine}</p>
                </div>
                <div className="flex items-center gap-2">
                  <VoteButton kind="wishlist" item={w} label="+1" />
                  {hrepMode && <DeleteButton path={`/api/wishlist/${w.id}`} what={w.name} label="×" />}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function LostAndFound() {
  const { ledger, hrepMode, act, copy, openModal, ensureResident } = useApp();
  const [filter, setFilter] = useState<(typeof LF_FILTERS)[number]>('All');
  if (!ledger.private) return <ResidentsOnly what="Lost & Found reports" />;
  const list = ledger.private.lostFound.filter((x) => filter === 'All' || (filter === 'Resolved' ? x.resolved : !x.resolved && x.type === filter));

  const report = () => {
    if (!ensureResident()) return;
    openModal(
      <FormModal title="Report Lost or Found Item" submit="Post Report" onSubmit={(v) => act('POST', '/api/lost-found', v, 'Lost & Found report published')}
        fields={[
          { name: 'type', label: 'Type', type: 'select', options: LOST_FOUND_TYPES, half: true },
          { name: 'location', label: 'Location', required: true, max: 60, half: true, placeholder: 'e.g. T-5, QT-1, GF CR, R-B Mess' },
          { name: 'item', label: 'Item', required: true, max: 100, placeholder: 'e.g. Room Key, Casio Calculator, ID Card' },
          { name: 'details', label: 'Details (Optional)', type: 'textarea', max: 1000 },
          { name: 'contact', label: 'Contact (Room / Phone)', required: true, max: 60, placeholder: 'e.g. Rm 2134 / +91 ...' },
        ]} />,
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Chips options={LF_FILTERS} value={filter} onChange={setFilter} />
        <Button look="primary" onClick={report}>+ Report Lost / Found</Button>
      </div>
      {list.length === 0 ? (
        <Empty title="No Lost & Found reports here">Unclaimed items can also be handed over at <span className="font-mono text-ink">1111 Chowki Room</span>.</Empty>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((x) => (
            <Card key={x.id} className="p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <Pill tone={x.resolved ? 'plain' : x.type === 'Lost' ? 'bad' : 'good'}>{x.resolved ? 'Returned' : x.type}</Pill>
                  <span className="text-muted">{fmtDate(x.createdAt)}</span>
                </div>
                <h3 className="text-base font-semibold text-ink mt-2">{x.item}</h3>
                <p className="text-xs text-muted mt-1">Where: <span className="font-mono text-ink">{x.location}</span></p>
                {x.details && <p className="text-xs text-muted mt-1">{x.details}</p>}
                <p className="text-xs text-muted mt-2">Contact: <span className="font-mono text-ink">{x.contact}</span></p>
              </div>
              <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between gap-2 text-xs">
                <Button look="quiet" onClick={() => copy(x.contact, 'Contact copied')}>Copy Contact</Button>
                {(x.mine || hrepMode) && (
                  <div className="flex gap-2">
                    <Button look="link" onClick={() => void act('PATCH', `/api/lost-found/${x.id}`, { resolved: !x.resolved })}>{x.resolved ? 'Reopen' : 'Mark Returned'}</Button>
                    <DeleteButton path={`/api/lost-found/${x.id}`} what={x.item} label="×" />
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Hub() {
  const { ledger, hrepMode, hsrMode, act, openModal, ensureResident } = useApp();
  const { pumpOut, navmi } = ledger;
  const loan = ledger.private?.loans.find((l) => l.gearId === null && !l.returnedAt);
  const percent = navmi.goal > 0 ? Math.min(100, Math.round((navmi.raised / navmi.goal) * 100)) : 0;

  const borrow = () => {
    if (ensureResident()) openModal(<BorrowModal title="Borrow Communal Air Pump" path="/api/pump/loans" done="Air pump logged" />);
  };
  const update = () => openModal(
    <FormModal title="Update Ram Navmi Crowdfunding" submit="Save" onSubmit={(v) => act('PUT', '/api/navmi', v, 'Crowdfunding ledger updated')}
      fields={[
        { name: 'raised', label: 'Raised (₹)', type: 'number', value: navmi.raised, required: true, half: true },
        { name: 'goal', label: 'Target Goal (₹)', type: 'number', value: navmi.goal, required: true, half: true },
        { name: 'note', label: 'UPI / Transparency Ledger Note', type: 'textarea', max: 500, value: navmi.note },
      ]} />,
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <Card className="p-5 flex flex-col justify-between space-y-4">
        <div>
          <p className="font-mono text-[11px] uppercase text-muted">Manifesto #20</p>
          <h3 className="font-editorial text-2xl font-medium text-ink mt-0.5">Communal Cycle Air Pump</h3>
          <div className="mt-4 p-4 rounded-lg bg-paper border border-hairline space-y-1 text-xs">
            <p>Status: <strong className={`font-mono ${pumpOut ? 'text-ochre' : 'text-moss'}`}>{pumpOut ? 'Checked Out' : 'At 1111 Chowki'}</strong></p>
            {!pumpOut ? <p className="text-muted">Available for borrowing from 1111 Chowki Room.</p>
              : loan && <p>With: <span className="font-mono text-ink">Rm {loan.room}</span> ({loan.name}) since {fmtDateTime(loan.issuedAt)}</p>}
          </div>
        </div>
        <div className="flex gap-2">
          {!pumpOut && <Button look="dark" onClick={borrow}>Log Borrow</Button>}
          {loan && (loan.mine || hsrMode) && (
            <Button look="primary" onClick={() => void act('POST', `/api/loans/${loan.id}/return`, undefined, 'Air pump returned to 1111 Chowki')}>Mark Returned to 1111 Chowki</Button>
          )}
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase text-muted">Manifesto #21</p>
            <h3 className="font-editorial text-2xl font-medium text-ink mt-0.5">Ram Navmi Crowdfunding</h3>
          </div>
          {hrepMode && <Button look="small" onClick={update}>Update</Button>}
        </div>
        <div className="mt-4 space-y-2">
          <div className="flex justify-between text-xs font-mono">
            <span className="text-ink font-semibold">{rupees(navmi.raised)} raised</span>
            <span className="text-muted">Goal: {rupees(navmi.goal)}</span>
          </div>
          <div className="h-2 rounded-full bg-stoneSoft overflow-hidden">
            <div className="h-full bg-terracotta transition-all" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-xs text-muted">{navmi.note || 'Contribution details & transparent expense ledger will be published here before the drive.'}</p>
        </div>
      </Card>
    </div>
  );
}
