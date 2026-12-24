import { useEffect, useRef, useState } from 'react';
import { parseRMLocation, TWINGS, type TWingInfo } from '../../shared/rm';
import { CURTAIN_STATES, type MapSlot, type TWing } from '../../shared/types';
import { fmtDateTime, isToday, useApp } from '../lib';
import { Button, Card, Chips, DeleteButton, Eyebrow, FormModal, Mono, PageHead, Pill } from '../ui';
import { ComplaintForm } from './Complaints';
import { FloorPlan } from './FloorPlan';

const SLOT_LABELS: Record<MapSlot, string> = { combined: 'Combined Plan', gf: 'Ground Floor (11xx/21xx)', ff: 'First Floor (31xx/41xx)' };
const FILTERS = ['All', 'GF', 'FF', 'Water'] as const;
const FILTER_LABELS = { All: 'All 12 Ts', GF: 'Ground (T-1–T-6)', FF: 'First (T-7–T-12)', Water: 'Water Cooler Ts (6)' };
const MAX_WIDTH = 1400;

async function toJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_WIDTH / image.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d')!;
  // JPEG has no transparency; without this, clear areas turn black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode failed'))), 'image/jpeg', 0.86));
}

export function MapAndWashrooms() {
  const { ledger, hrepMode, act, toast, openModal, ensureResident } = useApp();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const [slot, setSlot] = useState<MapSlot>('combined');
  const [zoom, setZoom] = useState(100);
  const [showTLabels, setShowTLabels] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const dialog = useRef<HTMLDialogElement>(null);

  const lookup = parseRMLocation(selected || query);
  const active = (selected || lookup?.code || '').toUpperCase();
  const uploaded = ledger.maps[slot];

  async function upload(file: File) {
    const jpeg = await toJpeg(file).catch(() => null);
    if (jpeg) await act('PUT', `/api/maps/${slot}`, jpeg, 'Floor plan screenshot saved');
    else toast("Couldn't read that image");
  }

  useEffect(() => {
    if (!hrepMode) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (!file) return;
      e.preventDefault();
      void upload(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  useEffect(() => { if (fullscreen) dialog.current?.showModal(); }, [fullscreen]);

  const plan = (floor: 'gf' | 'ff') => <FloorPlan floor={floor} active={active} showTLabels={showTLabels} onSelect={setSelected} />;
  const canvas = (
    <div className="w-max" style={{ zoom: zoom / 100 }}>
      {uploaded ? (
        <img src={`/api/maps/${slot}?v=${encodeURIComponent(uploaded)}`} alt="Uploaded Ram Bhawan Floor Plan" className="max-w-none rounded border border-hairline" style={{ width: 980 }} />
      ) : slot === 'combined' ? (
        <>
          <div className="text-center mb-3" style={{ fontFamily: "'Times New Roman', Georgia, serif" }}>
            <div style={{ fontWeight: 700, fontSize: 16, letterSpacing: '0.5px' }}>RAM BHAWAN</div>
            <div style={{ fontWeight: 700, fontSize: 14, marginTop: 2 }}>CAPACITY = 400 (180 SS, 110 DS)</div>
          </div>
          {plan('gf')}
          <div className="rm-floor-divider" style={{ width: 960 }} />
          {plan('ff')}
        </>
      ) : plan(slot)}
    </div>
  );

  const washrooms = TWINGS
    .filter((t) => filter === 'All' || (filter === 'Water' ? t.hasWater : t.floor === (filter === 'GF' ? 'Ground Floor' : 'First Floor')))
    .flatMap((info) => {
      const state = ledger.twings.find((t) => t.id === info.id);
      return state ? [{ ...info, ...state }] : [];
    });
  const tool = 'px-2.5 py-1.5 rounded-md border border-hairline bg-surface text-ink hover:bg-stoneSoft';

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <PageHead eyebrow="Official Hostel_Layout.pdf · Page 18" title="Ram Bhawan Floor Map & Room Finder"
          intro={<>Click any room or <span className="font-mono text-xs text-ink">WR</span> cell to inspect details{hrepMode && <>, or paste (<span className="font-mono text-xs">Ctrl+V</span>) / upload a direct PNG override</>}.</>}
          actions={<input type="search" aria-label="Find room" value={query} onChange={(e) => { setQuery(e.target.value); setSelected(''); }}
            placeholder="Find room (e.g. 2134, 3158, T-5)..." className="bg-surface border border-hairline rounded-lg px-3 py-2 font-mono text-xs text-ink w-64" />} />

        {lookup && (
          <Card className="border-terracotta/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold text-terracotta">{lookup.code}</span>
                <span className="text-xs font-medium text-ink">{lookup.floor} · {lookup.type}</span>
              </div>
              <p className="text-xs text-muted">Wing: <span className="text-ink">{lookup.wing}</span> · Nearest Washroom: <Mono>{lookup.nearestT}</Mono></p>
            </div>
            <div className="flex items-center gap-2">
              <Button look="primary" onClick={() => { if (ensureResident()) openModal(<ComplaintForm location={lookup.code} />); }}>File Ticket for {lookup.code}</Button>
              <Button onClick={() => { setSelected(''); setQuery(''); }}>Clear</Button>
            </div>
          </Card>
        )}

        <Card className="overflow-hidden">
          <div className="px-4 py-3 bg-paper border-b border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
            <Chips options={['combined', 'gf', 'ff']} value={slot} onChange={setSlot} labels={SLOT_LABELS} />
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" aria-pressed={showTLabels} onClick={() => setShowTLabels(!showTLabels)} className={`${tool} font-mono text-[11px]`}>T-Labels: {showTLabels ? 'On' : 'Off'}</button>
              <button type="button" aria-label="Zoom out" onClick={() => setZoom(Math.max(60, zoom - 15))} className={`${tool} font-mono`}>-</button>
              <span className="font-mono text-[11px] text-muted w-10 text-center">{zoom}%</span>
              <button type="button" aria-label="Zoom in" onClick={() => setZoom(Math.min(145, zoom + 15))} className={`${tool} font-mono`}>+</button>
              <button type="button" onClick={() => setFullscreen(true)} className={tool}>Fullscreen</button>
              {hrepMode && (
                <>
                  <label className={`${tool} focus-within:outline-2 focus-within:outline-terracotta`}>
                    Upload PNG
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void upload(file);
                    }} />
                  </label>
                  {uploaded && <DeleteButton path={`/api/maps/${slot}`} what="the uploaded floor plan picture" label="Use Vector Plan" />}
                </>
              )}
            </div>
          </div>
          <div className="p-4 overflow-auto max-h-[640px] bg-white">{canvas}</div>
        </Card>

        {fullscreen && (
          <dialog ref={dialog} onClose={() => setFullscreen(false)} className="m-auto w-[calc(100%-2rem)] max-w-6xl bg-paper border border-hairline rounded-xl shadow-2xl p-5 backdrop:bg-ink/50">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-hairline">
              <h3 className="font-editorial text-xl font-medium text-ink">Ram Bhawan Official Floor Plan (Fullscreen)</h3>
              <Button onClick={() => dialog.current?.close()}>Close</Button>
            </div>
            <div className="mt-4 overflow-auto max-h-[76vh] bg-white p-4 rounded-lg border border-hairline">{canvas}</div>
          </dialog>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-hairline">
          <div>
            <Eyebrow>Washroom Maintenance · T-1 to T-12</Eyebrow>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-ink mt-1">Cleaner’s Schedule & Washroom Ledger</h2>
          </div>
          <Chips options={FILTERS} value={filter} onChange={setFilter} labels={FILTER_LABELS} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {washrooms.map((t) => <Washroom key={t.id} wing={t} />)}
        </div>
      </section>
    </div>
  );
}

function Washroom({ wing: t }: { wing: TWingInfo & TWing }) {
  const { hrepMode, act, openModal, ensureResident } = useApp();
  const done = isToday(t.lastCleanedAt);
  const rows = [
    ['Cleaner:', t.cleaner || <span className="text-muted italic">Unassigned</span>],
    ['Shift Timings:', <Mono>{[t.morningSlot, t.afternoonSlot].filter(Boolean).join(' / ') || 'Not set'}</Mono>],
    ['Last Cleaned:', <Mono>{fmtDateTime(t.lastCleanedAt)}</Mono>],
    ['PVC Curtain / Supri:', <Mono>{t.pvcCurtain} · {t.supriVerified ? 'Verified' : 'Unverified'}</Mono>],
  ] as const;

  return (
    <Card className="p-4 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-semibold text-ink">{t.id}</span>
              {t.hasWater && <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-ink/5 text-ink border border-hairline">Water Cooler</span>}
            </div>
            <p className="text-xs text-muted mt-0.5">{t.floor} · {t.wing}</p>
          </div>
          <Pill tone={done ? 'good' : 'plain'}>{done ? 'Cleaned Today' : 'Pending Log'}</Pill>
        </div>
        <div className="mt-3 pt-3 border-t border-hairline text-xs space-y-1.5">
          <div className="flex justify-between gap-2">
            <span className="text-muted">Serves Rooms:</span>
            <span className="font-mono text-[11px] text-ink text-right">{t.rooms}</span>
          </div>
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-2">
              <span className="text-muted">{label}</span>
              <span className="text-ink text-right">{value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between gap-2">
        <Button look="link" className="font-medium"
          onClick={() => { if (ensureResident()) openModal(<ComplaintForm location={t.id} category="Washroom / T-Wing" title={`${t.id} needs cleaning / inspection`} />); }}>
          Flag {t.id} Unclean
        </Button>
        {hrepMode && (
          <div className="flex items-center gap-2">
            <Button look="smallDark" onClick={() => void act('POST', `/api/twings/${t.id}/clean`, undefined, `${t.id} marked cleaned & verified`)}>Log Clean</Button>
            <Button look="small" onClick={() => openModal(
              <FormModal title={`Edit ${t.id} Roster`} submit="Save Roster"
                fields={[
                  { name: 'cleaner', label: 'Assigned Cleaner Name', value: t.cleaner, max: 80, placeholder: 'e.g. Rajesh Ji' },
                  { name: 'morningSlot', label: 'Morning Shift', value: t.morningSlot, max: 30, half: true, placeholder: 'e.g. 8:00 AM' },
                  { name: 'afternoonSlot', label: 'Afternoon Shift', value: t.afternoonSlot, max: 30, half: true, placeholder: 'e.g. 3:30 PM' },
                  { name: 'pvcCurtain', label: 'PVC Strip Curtain', type: 'select', options: CURTAIN_STATES, value: t.pvcCurtain, half: true },
                  { name: 'supriVerified', label: 'Supri Inspected', type: 'checkbox', value: t.supriVerified, half: true },
                ]}
                onSubmit={(values) => act('PATCH', `/api/twings/${t.id}`, values, `${t.id} roster saved`)} />,
            )}>Edit</Button>
          </div>
        )}
      </div>
    </Card>
  );
}
