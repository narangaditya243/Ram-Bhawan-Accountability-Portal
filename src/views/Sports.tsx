import { useState } from 'react';
import { GEAR_CONDITIONS, SPORTS, type Gear, type Loan } from '../../shared/types';
import { fmtDateTime, matches, useApp } from '../lib';
import { Button, Card, Chips, DeleteButton, Empty, FormModal, PageHead, Pill, Search, type Field } from '../ui';

const FILTERS = ['All', ...SPORTS] as const;

/** Residents borrow as themselves; reps in the console can name someone else. */
export function BorrowModal({ title, path, done }: { title: string; path: string; done: string }) {
  const { me, hsrMode, act } = useApp();
  const fields: Field[] = hsrMode ? [
    { name: 'name', label: 'Resident Name', max: 80, half: true, placeholder: me?.name },
    { name: 'room', label: 'RM Room Number', max: 20, half: true, placeholder: me?.room ?? 'e.g. 1142 or 3158' },
  ] : [];
  return (
    <FormModal title={title} fields={fields} submit="Confirm Issue"
      intro={hsrMode ? 'Leave blank to issue it to yourself.' : `This will be logged to you: ${me?.name}${me?.room ? `, Rm ${me.room}` : ''}.`}
      onSubmit={(values) => act('POST', path, values, done)} />
  );
}

export function Sports() {
  const { ledger, hsrMode, act, copy, openModal, ensureResident } = useApp();
  const [sport, setSport] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState('');
  const { gear } = ledger;
  const reps = ledger.private?.reps;
  const loans = ledger.private?.loans ?? [];

  const issuedUnits = gear.reduce((sum, g) => sum + g.issued, 0);
  const availableUnits = Math.max(0, gear.reduce((sum, g) => sum + g.totalQty, 0) - issuedUnits);
  const repairCount = gear.filter((g) => g.condition === 'Needs Repair').length;
  const filtered = gear.filter((g) => (sport === 'All' || g.sport === sport) && matches(query, g.name, g.sport, g.storageRoom, g.condition));

  const log = loans
    .flatMap((l) => [
      { key: `${l.id}-out`, action: 'Issued', at: l.issuedAt, loan: l },
      ...(l.returnedAt ? [{ key: `${l.id}-in`, action: 'Returned', at: l.returnedAt, loan: l }] : []),
    ])
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 12);

  const addRep = () => openModal(
    <FormModal title="Add Hostel Sports Rep (HSR)" submit="Add HSR" onSubmit={(v) => act('POST', '/api/reps', v, 'HSR added')}
      fields={[
        { name: 'name', label: 'Name', required: true, max: 80, half: true },
        { name: 'room', label: 'RM Room', required: true, max: 20, half: true, placeholder: 'e.g. 2124' },
        { name: 'phone', label: 'Phone', required: true, max: 30, half: true, placeholder: '+91 ...' },
        { name: 'focus', label: 'Sport Focus (Optional)', max: 80, half: true, placeholder: 'e.g. Cricket / Badminton' },
      ]} />,
  );

  const addGear = () => openModal(
    <FormModal title="Add Sports Equipment" submit="Add to Inventory" onSubmit={(v) => act('POST', '/api/gear', v, 'Equipment added to HSR ledger')}
      fields={[
        { name: 'sport', label: 'Sport', type: 'select', options: SPORTS, required: true, half: true },
        { name: 'totalQty', label: 'Total Units', type: 'number', value: 1, required: true, half: true },
        { name: 'name', label: 'Equipment Name', required: true, max: 100, placeholder: 'e.g. Yonex Badminton Rackets, TT Paddles Set, Nivia Basketball' },
        { name: 'storageRoom', label: 'Storage Room / Desk', max: 60, half: true, placeholder: 'e.g. 1111 Chowki or HSR Rm 2124' },
        { name: 'condition', label: 'Condition', type: 'select', options: GEAR_CONDITIONS, half: true },
      ]} />,
  );

  const borrow = (g: Gear) => {
    if (ensureResident()) openModal(<BorrowModal title={`Issue: ${g.name}`} path={`/api/gear/${g.id}/loans`} done={`${g.name} issued`} />);
  };
  const giveBack = (l: Loan) => void act('POST', `/api/loans/${l.id}/return`, undefined, `${l.item} marked returned`);
  const setCondition = (g: Gear, condition: 'Good' | 'Needs Repair') => {
    if (ensureResident()) void act('PATCH', `/api/gear/${g.id}`, { condition }, `${g.name} marked ${condition}`);
  };

  return (
    <div className="space-y-6">
      <PageHead eyebrow="Hostel Sports Representatives · RPL & Daily Gear" title="HSR Sports Inventory"
        intro={<>Spaces: <span className="font-mono text-xs text-ink">QT-1</span> (Cricket/Sports), <span className="font-mono text-xs text-ink">QT-2</span> (Badminton/Basketball), <span className="font-mono text-xs text-ink">GF CR</span> (Foosball), <span className="font-mono text-xs text-ink">FF CR</span> (Table Tennis).</>}
        actions={hsrMode && <><Button onClick={addRep}>+ Add HSR Rep</Button><Button look="primary" onClick={addGear}>+ Add Sports Gear</Button></>} />

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-muted">Ram Bhawan HSRs on Duty</h3>
          {!reps && <Button look="link" onClick={ensureResident}>Sign in to see HSR contacts</Button>}
          {reps?.length === 0 && <span className="text-[11px] text-muted">No HSRs added yet — add via Console</span>}
        </div>
        {!!reps?.length && (
          <div className="flex flex-wrap gap-3">
            {reps.map((r) => (
              <div key={r.id} className="px-3 py-2 rounded-lg bg-paper border border-hairline text-xs flex items-center gap-3">
                <div>
                  <p className="font-medium text-ink">{r.name} <span className="font-mono text-[11px] text-muted">Rm {r.room}</span></p>
                  <p className="font-mono text-[11px] text-muted">{r.phone}{r.focus && ` · ${r.focus}`}</p>
                </div>
                <Button look="link" onClick={() => copy(r.phone, 'HSR number copied')}>Copy</Button>
                {hsrMode && <DeleteButton path={`/api/reps/${r.id}`} what={`HSR ${r.name}`} label="×" />}
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {([
          ['Gear Types', gear.length, 'text-ink'],
          ['Units Available', availableUnits, 'text-moss'],
          ['Issued Out', issuedUnits, 'text-ochre'],
          ['Needs Repair', repairCount, repairCount ? 'text-terracotta' : 'text-ink'],
        ] as const).map(([label, value, color]) => (
          <Card key={label} className="p-4">
            <p className="font-mono text-[11px] text-muted uppercase">{label}</p>
            <p className={`font-mono text-2xl font-semibold mt-1 ${color}`}>{value}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-col md:flex-row justify-between gap-3">
        <Chips options={FILTERS} value={sport} onChange={setSport} />
        <Search value={query} onChange={setQuery} placeholder="Search bats, TT paddles, balls..." />
      </div>

      {filtered.length === 0 ? (
        <Empty title={gear.length ? 'No matching gear' : 'No sports gear logged yet'}
          action={hsrMode && !gear.length && <Button look="primary" onClick={addGear}>+ Add First Gear Item</Button>}>
          HSRs can enable Console mode to add RM’s cricket bats, badminton rackets, TT paddles, basketballs, and storage rooms.
        </Empty>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((g) => {
            const available = Math.max(0, g.totalQty - g.issued);
            const out = loans.filter((l) => l.gearId === g.id && !l.returnedAt);
            return (
              <Card key={g.id} className="p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase text-terracotta font-medium">{g.sport}</span>
                    <Pill tone={g.condition === 'Good' ? 'good' : 'bad'}>{g.condition}</Pill>
                  </div>
                  <h3 className="text-base font-semibold text-ink mt-1.5">{g.name}</h3>
                  <p className="text-xs text-muted mt-1">Stored at: <span className="font-mono text-ink">{g.storageRoom || '1111 Chowki / HSR Rm'}</span></p>
                  <div className="mt-3 p-2.5 rounded-lg bg-paper border border-hairline flex items-center justify-between text-xs">
                    <span className="text-muted">Availability</span>
                    <span className={`font-mono font-semibold ${available ? 'text-moss' : 'text-terracotta'}`}>{available} / {g.totalQty} available</span>
                  </div>
                  {out.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      <p className="font-mono text-[10px] uppercase text-muted">Currently Issued To:</p>
                      {out.map((l) => (
                        <div key={l.id} className="flex items-center justify-between gap-2 text-xs bg-stoneSoft px-2.5 py-1.5 rounded">
                          <span><strong className="font-mono">Rm {l.room}</strong> · {l.name}</span>
                          {(l.mine || hsrMode) && <Button look="link" onClick={() => giveBack(l)}>Return</Button>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                  <Button look="dark" disabled={!available} onClick={() => borrow(g)}>Issue / Borrow</Button>
                  <div className="flex items-center gap-2">
                    {g.condition !== 'Needs Repair' && <Button look="quiet" onClick={() => setCondition(g, 'Needs Repair')}>Flag Damage</Button>}
                    {g.condition === 'Needs Repair' && hsrMode && <Button look="quiet" onClick={() => setCondition(g, 'Good')}>Mark Good</Button>}
                    {hsrMode && <DeleteButton path={`/api/gear/${g.id}`} what={g.name} />}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {log.length > 0 && (
        <Card className="p-5">
          <h3 className="font-editorial text-xl font-medium text-ink pb-3 border-b border-hairline">Issue & Return Accountability Log</h3>
          <div className="divide-y divide-hairline text-xs mt-1">
            {log.map(({ key, action, at, loan }) => (
              <div key={key} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className={`font-mono px-1.5 py-0.5 rounded mr-2 ${action === 'Returned' ? 'bg-moss/10 text-moss' : 'bg-ochre/10 text-ochre'}`}>{action}</span>
                  <strong className="text-ink">{loan.item}</strong> — <span className="font-mono">Rm {loan.room}</span> ({loan.name})
                </div>
                <span className="font-mono text-[11px] text-muted">{fmtDateTime(at)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
