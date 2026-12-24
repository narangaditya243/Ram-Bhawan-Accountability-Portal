import { useState } from 'react';
import { parseRMLocation } from '../../shared/rm';
import { EXCHANGE_TYPES, type ExchangeItem } from '../../shared/types';
import { fmtDate, matches, useApp, whatsapp } from '../lib';
import { Button, Card, Chips, DeleteButton, Empty, FormModal, PageHead, Pill, ResidentsOnly, Search, type Tone } from '../ui';

const FILTERS = ['All', ...EXCHANGE_TYPES, 'Closed'] as const;
const TYPE_TONES: Record<string, Tone> = { Sell: 'bad', Lend: 'good', Free: 'good' };

export function Exchange() {
  const { me, ledger, hrepMode, act, copy, openModal, ensureResident } = useApp();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState('');
  const items = ledger.private?.exchange;

  const filtered = items?.filter((x) =>
    (filter === 'Closed' ? x.closed : !x.closed && (filter === 'All' || x.type === filter))
    && matches(query, x.title, x.details, x.room, x.type, x.price));

  const post = () => {
    if (!ensureResident()) return;
    openModal(
      <FormModal title="Post to RM Exchange" submit="Publish Listing" onSubmit={(v) => act('POST', '/api/exchange', v, 'Listing posted to RM Exchange')}
        fields={[
          { name: 'type', label: 'Listing Type', type: 'select', options: EXCHANGE_TYPES, required: true, half: true },
          { name: 'price', label: 'Price / Terms (Optional)', max: 60, half: true, placeholder: 'e.g. ₹250, Free, Return by Sun' },
          { name: 'title', label: 'Item Title', required: true, max: 100, placeholder: 'e.g. 5m LAN Cable, Electric Iron, Table Lamp' },
          { name: 'details', label: 'Details (Optional)', type: 'textarea', max: 1000, placeholder: 'Condition, pickup time, urgency...' },
          { name: 'room', label: 'Your RM Room', required: true, max: 20, half: true, value: me?.room ?? '', placeholder: 'e.g. 1142 or 2134' },
          { name: 'contact', label: 'Phone / Contact', required: true, max: 60, half: true, placeholder: '+91 ... or Rm knock' },
        ]} />,
    );
  };

  const toggle = (x: ExchangeItem) =>
    void act('PATCH', `/api/exchange/${x.id}`, { closed: !x.closed }, x.closed ? 'Listing reopened' : 'Listing marked done');

  return (
    <div className="space-y-6">
      <PageHead eyebrow="RM Peer Essentials Board" title="Buy / Sell / Lend Inside RM"
        intro="Borrow an iron, find a LAN cable, or sell a table lamp/bucket before vacating — strictly within Ram Bhawan."
        actions={<Button look="primary" onClick={post}>+ Post Listing</Button>} />

      {!filtered ? <ResidentsOnly what="Listings" /> : (
        <>
          <div className="flex flex-col md:flex-row justify-between gap-3">
            <Chips options={FILTERS} value={filter} onChange={setFilter} />
            <Search value={query} onChange={setQuery} placeholder="Search LAN cable, iron, lamp, room..." />
          </div>

          {filtered.length === 0 ? (
            <Empty title="No listings in this category" action={<Button look="primary" onClick={post}>+ Post First Listing</Button>}>
              Need something urgently in RM or lending an essential? Post it here with your room number.
            </Empty>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((x) => {
                const floor = parseRMLocation(x.room)?.floor;
                const chat = whatsapp(x.contact);
                return (
                  <Card key={x.id} className="p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Pill tone={x.closed ? 'plain' : TYPE_TONES[x.type] ?? 'warn'}>{x.closed ? 'Closed' : x.type}</Pill>
                        <span className="text-[11px] font-mono text-muted">{fmtDate(x.createdAt)}</span>
                      </div>
                      <h3 className="text-base font-semibold text-ink mt-2">{x.title}</h3>
                      {x.price && <p className="font-mono text-sm font-medium text-terracotta mt-0.5">{x.price}</p>}
                      {x.details && <p className="text-xs text-muted mt-1.5 leading-relaxed">{x.details}</p>}
                      <div className="mt-3 pt-2.5 border-t border-hairline text-[11px] font-mono text-muted space-y-0.5">
                        <p>Room: <span className="text-ink font-medium">{x.room}</span>{floor && ` (${floor})`}</p>
                        <p>Contact: <span className="text-ink">{x.contact}</span></p>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Button look="small" onClick={() => copy(x.contact, 'Contact copied')}>Copy</Button>
                        {chat && <a href={chat} target="_blank" rel="noopener" className="text-moss hover:underline">WhatsApp</a>}
                      </div>
                      {(x.mine || hrepMode) && (
                        <div className="flex items-center gap-2">
                          <Button look="quiet" onClick={() => toggle(x)}>{x.closed ? 'Reopen' : 'Mark Done'}</Button>
                          <DeleteButton path={`/api/exchange/${x.id}`} what={x.title} />
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
