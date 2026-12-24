import { useState } from 'react';
import { CONTACT_CATEGORIES } from '../../shared/types';
import { matches, useApp, whatsapp } from '../lib';
import { Button, Card, Chips, DeleteButton, Empty, FormModal, Mono, PageHead, ResidentsOnly, Search } from '../ui';

const FILTERS = ['All', ...CONTACT_CATEGORIES] as const;

function ContactForm() {
  const { act } = useApp();
  return (
    <FormModal
      title="Add Verified Contact"
      submit="Save Contact"
      fields={[
        { name: 'category', label: 'Category', type: 'select', options: CONTACT_CATEGORIES },
        { name: 'name', label: 'Name', required: true, half: true, max: 80 },
        { name: 'role', label: 'Role / Designation', required: true, half: true, max: 80, placeholder: 'e.g. Hostel Superintendent, Chowki' },
        { name: 'phone', label: 'Phone Number', required: true, half: true, max: 30, placeholder: '+91 ...' },
        { name: 'location', label: 'Desk / Timings (Optional)', half: true, max: 120, placeholder: 'e.g. 2101 Office · 9 AM–5 PM' },
      ]}
      onSubmit={(v) => act('POST', '/api/contacts', v, 'Contact saved to directory')}
    />
  );
}

export function Contacts() {
  const { ledger, hrepMode, openModal, copy } = useApp();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState('');
  const contacts = ledger.private?.contacts;
  const shown = contacts?.filter((c) => (filter === 'All' || c.category === filter) && matches(query, c.name, c.role, c.phone, c.location, c.category));
  const add = () => openModal(<ContactForm />);

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow="Verified Hostel Numbers"
        title="Ram Bhawan Directory"
        intro={<>Chowki (<Mono>1111</Mono>), Office (<Mono>2101</Mono>), Supri, Warden, Cleaners, Electricians, Attendants &amp; Dhobis.</>}
        actions={hrepMode && <Button look="primary" onClick={add}>+ Add Verified Contact</Button>}
      />

      {!shown ? <ResidentsOnly what="Directory entries" /> : (
        <>
          <div className="flex flex-col md:flex-row justify-between gap-3">
            <Chips options={FILTERS} value={filter} onChange={setFilter} />
            <Search value={query} onChange={setQuery} placeholder="Search name, role, phone..." />
          </div>

          {shown.length === 0 ? (
            contacts?.length ? <Empty title="No contacts match your search" /> : (
              <Empty title="No contacts added yet" action={hrepMode && <Button look="primary" onClick={add}>+ Add First Contact</Button>}>
                To avoid displaying fake numbers, the directory starts blank. Enable HRep Console to add verified RM staff &amp; emergency numbers.
              </Empty>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {shown.map((c) => {
                const chat = whatsapp(c.phone);
                return (
                  <Card key={c.id} className="p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-terracotta uppercase">{c.category}</span>
                        {hrepMode && <DeleteButton path={`/api/contacts/${c.id}`} what={c.name} />}
                      </div>
                      <h3 className="text-base font-semibold text-ink mt-1">{c.name}</h3>
                      <p className="text-xs text-muted">{c.role}</p>
                      <p className="font-mono text-sm text-ink font-medium mt-2.5">{c.phone}</p>
                      {c.location && <p className="text-xs text-muted mt-1">Desk / Hours: {c.location}</p>}
                    </div>
                    <div className="mt-4 pt-3 border-t border-hairline flex items-center gap-3 text-xs">
                      <a href={`tel:${c.phone}`} className="px-3 py-1 rounded bg-ink text-paper font-medium">Call</a>
                      <Button look="small" onClick={() => copy(c.phone, 'Phone number copied')}>Copy</Button>
                      {chat && <a href={chat} target="_blank" rel="noopener" className="text-moss hover:underline">WhatsApp</a>}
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
