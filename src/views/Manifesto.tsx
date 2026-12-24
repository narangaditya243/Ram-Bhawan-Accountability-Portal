import { useState } from 'react';
import { PROMISE_CATEGORIES, PROMISE_STATUSES, type PromiseItem } from '../../shared/types';
import { fmtDate, matches, useApp } from '../lib';
import { Button, Chips, Empty, FormModal, Mono, PageHead, Search, StatusPill, VoteButton } from '../ui';

const FILTERS = ['All', ...PROMISE_CATEGORIES] as const;

function PromiseForm({ item }: { item: PromiseItem }) {
  const { act } = useApp();
  return (
    <FormModal
      title={`Update Promise #${item.id}`}
      intro={<p className="bg-stoneSoft p-3 rounded-lg border border-hairline">{item.text}</p>}
      submit="Save Update"
      fields={[
        { name: 'status', label: 'Status', type: 'select', options: PROMISE_STATUSES, value: item.status },
        { name: 'note', label: 'Public Progress Note', type: 'textarea', value: item.note, max: 1000, placeholder: 'e.g. Purchase requisition approved by SWD; vendor delivery expected Friday' },
        { name: 'proofUrl', label: 'Proof Link (Google Drive photo / receipt / circular URL)', type: 'url', value: item.proofUrl, max: 500, placeholder: 'https://drive.google.com/...' },
      ]}
      onSubmit={(v) => act('PATCH', `/api/promises/${item.id}`, v, `Promise #${item.id} updated`)}
    />
  );
}

export function Manifesto() {
  const { ledger, hrepMode, openModal } = useApp();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState('');
  const { promises } = ledger;
  const completed = promises.filter((p) => p.status === 'Completed').length;
  const inProgress = promises.filter((p) => p.status === 'In Progress').length;
  const pct = promises.length ? Math.round((completed / promises.length) * 100) : 0;
  const shown = promises.filter((p) => (filter === 'All' || p.category === filter) && matches(query, p.text, p.category, p.note));
  const groups = [...new Set(shown.map((p) => p.category))];

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow="Official Election Manifesto · 2025A4RM0205P"
        title={`Atrey Raj Singh — ${promises.length} Promises`}
        intro={<>Strict Completion: <Mono>{pct}%</Mono> ({completed}/{promises.length} completed, {inProgress} in progress).</>}
        actions={<Search value={query} onChange={setQuery} placeholder="Search promises or notes..." />}
      />
      <Chips options={FILTERS} value={filter} onChange={setFilter} />

      {groups.length === 0 ? <Empty title="No manifesto promises match your search." /> : groups.map((category) => {
        const items = shown.filter((p) => p.category === category);
        return (
          <section key={category} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-xl font-medium text-ink">{category}</h3>
              <span className="font-mono text-[11px] text-muted">{items.filter((p) => p.status === 'Completed').length}/{items.length} done</span>
            </div>
            <div className="bg-surface border border-hairline rounded-xl divide-y divide-hairline">
              {items.map((item) => (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="font-mono text-xs text-muted mt-0.5 w-6 shrink-0">#{String(item.id).padStart(2, '0')}</span>
                    <div className="min-w-0">
                      <p className="text-sm text-ink leading-snug font-medium">{item.text}</p>
                      {item.note && <p className="text-xs text-muted mt-1.5 bg-paper border border-hairline rounded-md px-2.5 py-1.5">{item.note}</p>}
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-muted">
                        {item.proofUrl
                          ? <a href={item.proofUrl} target="_blank" rel="noopener" className="font-mono text-terracotta hover:underline">View Proof &#8599;</a>
                          : <span className="font-mono">No proof link attached</span>}
                        {item.updatedAt && <span className="font-mono">Updated {fmtDate(item.updatedAt)}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pl-9 sm:pl-0">
                    <StatusPill status={item.status} />
                    <div className="flex items-center gap-2">
                      <VoteButton kind="promise" item={item} label="Verify" />
                      {hrepMode && <Button look="smallDark" onClick={() => openModal(<PromiseForm item={item} />)}>Edit</Button>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
