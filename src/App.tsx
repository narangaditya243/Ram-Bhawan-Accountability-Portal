import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { StateResponse } from '../shared/types';
import { AccessModal, SignInModal } from './account';
import { ApiError, Ctx, request, SERVICE_TABS, VIEWS, type AppContext, type ServiceTab, type View } from './lib';
import { Button, Empty } from './ui';
import { Complaints, QrPoster } from './views/Complaints';
import { Contacts } from './views/Contacts';
import { Exchange } from './views/Exchange';
import { Manifesto } from './views/Manifesto';
import { MapAndWashrooms } from './views/MapAndWashrooms';
import { FumigationForm, Overview } from './views/Overview';
import { Services } from './views/Services';
import { Sports } from './views/Sports';

const REFRESH_MS = 60_000;
const SIGNIN_PROBLEMS: Record<string, string> = {
  failed: "Google sign-in didn't finish. Try again.",
  domain: 'Use your @pilani.bits-pilani.ac.in account.',
  busy: 'Too many sign-in attempts. Wait a minute.',
};

// Hash routes, so #complaints links and posters from the old page still work.
function readHash(): { view: View; tab: ServiceTab } {
  const [view, tab] = location.hash.slice(1).toLowerCase().split('/');
  return { view: VIEWS.find((v) => v === view) ?? 'overview', tab: SERVICE_TABS.find((t) => t === tab) ?? 'notices' };
}

export function App() {
  const [data, setData] = useState<StateResponse | null>(null);
  const [offline, setOffline] = useState('');
  const [route, setRoute] = useState(readHash);
  const [consoleOn, setConsoleOn] = useState(false);
  const [modal, setModal] = useState<ReactNode>(null);
  const [message, setMessage] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await request<StateResponse>('GET', '/api/state'));
      setOffline('');
    } catch (err) {
      setOffline(err instanceof ApiError ? err.message : 'Could not load the ledger.');
    }
  }, []);

  useEffect(() => {
    void refresh();
    const problem = SIGNIN_PROBLEMS[new URLSearchParams(location.search).get('signin') ?? ''];
    if (problem) {
      setMessage(problem);
      history.replaceState(null, '', location.pathname + location.hash);
    }
    const onHash = () => { setRoute(readHash()); window.scrollTo(0, 0); };
    const refreshIfVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
    const timer = setInterval(refreshIfVisible, REFRESH_MS);
    window.addEventListener('hashchange', onHash);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal();
    if (!modal && dialog.current?.open) dialog.current.close();
  }, [modal]);

  if (!data) {
    return <main className="max-w-lg mx-auto p-8">{offline
      ? <Empty title="Couldn't load the ledger" action={<Button look="primary" onClick={() => void refresh()}>Try again</Button>}>{offline}</Empty>
      : <p className="text-sm text-muted text-center" role="status">Loading the ledger…</p>}</main>;
  }

  const { me, ledger } = data;
  const canConsole = !!me?.hsr;
  const shared = {
    me,
    hrepMode: consoleOn && !!me?.hrep,
    hsrMode: consoleOn && canConsole,
    go: (view: View, tab?: ServiceTab) => { location.hash = tab ? `${view}/${tab}` : view; },
    act: async (method, path, body, done) => {
      try {
        await request(method, path, body);
        await refresh();
        if (done) setMessage(done);
        return true;
      } catch (err) {
        setMessage(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
        return false;
      }
    },
    toast: setMessage,
    copy: (text: string, done: string) => { navigator.clipboard.writeText(text).then(() => setMessage(done), () => setMessage("Couldn't copy")); },
    openModal: setModal,
    closeModal: () => setModal(null),
    ensureResident: () => {
      if (me?.resident) return true;
      setModal(<SignInModal />);
      return false;
    },
  } satisfies Omit<AppContext, 'ledger'>;

  const page: Record<View, ReactNode> = {
    overview: <Overview />, manifesto: <Manifesto />, complaints: <Complaints />, map: <MapAndWashrooms />,
    hsr: <Sports />, exchange: <Exchange />, services: <Services tab={route.tab} />, contacts: <Contacts />,
  };
  const tabs: { id: View; label: string; badge?: string | number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'manifesto', label: 'Manifesto', badge: ledger ? `${ledger.promises.filter((p) => p.status === 'Completed').length}/${ledger.promises.length}` : undefined },
    { id: 'complaints', label: 'Complaints', badge: ledger?.complaints.filter((c) => c.status !== 'Resolved').length },
    { id: 'map', label: 'T-Wings & Map' },
    { id: 'hsr', label: 'HSR Sports' },
    { id: 'exchange', label: 'Buy / Sell / Lend', badge: ledger?.private?.exchange.filter((x) => !x.closed).length },
    { id: 'services', label: 'Notices & Services' },
    { id: 'contacts', label: 'Directory' },
  ];

  // With residents-only on, outsiders get no ledger; the sign-in dialog still needs a context, and never reads it.
  return (
    <Ctx value={{ ...shared, ledger: ledger as AppContext['ledger'] }}>
      <div className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur border-b border-hairline">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
              <a href="#overview" className="flex items-center gap-2.5 group">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-ink text-paper font-mono text-xs font-semibold group-hover:bg-terracotta transition-colors">RM</span>
                <span>
                  <span className="block font-editorial text-xl sm:text-2xl font-medium tracking-tight leading-none">Ram Bhawan Ledger</span>
                  <span className="block text-[11px] font-mono text-muted mt-1">BITS Pilani · 400 Cap (180 SS, 110 DS)</span>
                </span>
              </a>
              <div className="flex flex-wrap items-center gap-2">
                {offline && <span role="status" className="font-mono text-[11px] text-terracotta">Offline, showing the last copy</span>}
                {canConsole && <Button look={consoleOn ? 'dark' : 'outline'} aria-pressed={consoleOn} onClick={() => setConsoleOn(!consoleOn)}>{me?.hrep ? 'HRep' : 'HSR'} Console</Button>}
                <Button onClick={() => setModal(<SignInModal />)}>
                  {me ? `${me.hrep ? 'HRep' : me.hsr ? 'HSR' : me.room ? `Rm ${me.room}` : 'Verify room'} · ${me.email.split('@')[0]}` : 'Resident Sign In'}
                </Button>
              </div>
            </div>
            {ledger && (
              <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar -mb-px text-[13px]" aria-label="Portal sections">
                {tabs.map((t) => (
                  <a key={t.id} href={`#${t.id}`} aria-current={route.view === t.id ? 'page' : undefined}
                    className={`whitespace-nowrap px-3 py-2.5 border-b-2 flex items-center gap-1.5 ${route.view === t.id ? 'border-terracotta text-ink font-semibold' : 'border-transparent text-muted hover:text-ink hover:border-hairline'}`}>
                    {t.label}
                    {t.badge !== undefined && <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-stoneSoft text-muted">{t.badge}</span>}
                  </a>
                ))}
              </nav>
            )}
          </div>
          {shared.hsrMode && (
            <div className="bg-ink text-paper">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <p>{me?.hrep ? 'Console on: edit controls are showing on every page.' : 'Console on: you can manage sports gear and HSR contacts.'}</p>
                {me?.hrep && (
                  <div className="flex gap-2">
                    <Button look="smallDark" className="border border-white/25" onClick={() => setModal(<FumigationForm />)}>Set fumigation</Button>
                    <Button look="smallDark" className="border border-white/25" onClick={() => setModal(<AccessModal />)}>Access &amp; export</Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 sm:py-9">
          {ledger ? page[route.view] : (
            <Empty title="Ram Bhawan residents only" action={<Button look="primary" onClick={() => setModal(<SignInModal />)}>{me ? 'Verify your room' : 'Sign in'}</Button>}>
              Sign in with your BITS account and the join code posted at 1111 Chowki.
            </Empty>
          )}
        </main>

        <footer className="border-t border-hairline bg-surface/60 mt-10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted">
            <div>
              <p className="text-ink font-medium">Ram Bhawan (RM) Public Accountability Portal · BITS Pilani</p>
              <p className="mt-0.5">HRep manifesto: Atrey Raj Singh (<span className="font-mono">2025A4RM0205P</span>)</p>
            </div>
            <div className="sm:text-right">
              <p>Made by Aditya Narang</p>
              <Button look="link" className="mt-0.5" onClick={() => setModal(<QrPoster />)}>Print complaint QR</Button>
              {route.view === 'contacts' && <p className="mt-1 text-[8px]">Contribution by Abhiraj</p>}
            </div>
          </div>
        </footer>
      </div>

      <dialog ref={dialog} onClose={() => setModal(null)} onClick={(e) => { if (e.target === dialog.current) setModal(null); }}
        className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto bg-paper border border-hairline rounded-xl shadow-2xl backdrop:bg-ink/50">
        {modal}
      </dialog>
      <div role="status" popover="manual" ref={(el) => { if (el) { if (message) { el.hidePopover(); el.showPopover(); } else el.hidePopover(); } }}
        className="fixed inset-auto bottom-5 right-5 m-0 max-w-sm bg-ink text-paper text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg">{message}</div>
    </Ctx>
  );
}
