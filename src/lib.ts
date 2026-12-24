import { createContext, useContext, type ReactNode } from 'react';
import type { Ledger, Me } from '../shared/types';

export const VIEWS = ['overview', 'manifesto', 'complaints', 'map', 'hsr', 'exchange', 'services', 'contacts'] as const;
export type View = (typeof VIEWS)[number];
export const SERVICE_TABS = ['notices', 'vending', 'lostfound', 'hub'] as const;
export type ServiceTab = (typeof SERVICE_TABS)[number];

export interface AppContext {
  me: Me | null;
  ledger: Ledger;
  /** Console switched on and the viewer is an HRep: show manifesto, ticket, notice, vending and directory controls. */
  hrepMode: boolean;
  /** Console switched on and the viewer is an HSR or HRep: show sports gear controls. */
  hsrMode: boolean;
  go: (view: View, tab?: ServiceTab) => void;
  /** Calls the API, refreshes the ledger and shows `done` as a toast. Shows the error and returns false on failure. */
  act: (method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown, done?: string) => Promise<boolean>;
  toast: (message: string) => void;
  copy: (text: string, done: string) => void;
  openModal: (content: ReactNode) => void;
  closeModal: () => void;
  /** True if the viewer is a verified resident. Otherwise opens the sign-in dialog and returns false. */
  ensureResident: () => boolean;
}

export const Ctx = createContext<AppContext | null>(null);
export function useApp(): AppContext {
  const value = useContext(Ctx);
  if (!value) throw new Error('useApp outside provider');
  return value;
}

export class ApiError extends Error {}

export async function request<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const isFile = body instanceof Blob;
  const response = await fetch(path, {
    method,
    headers: body === undefined || isFile ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : isFile ? body : JSON.stringify(body),
  }).catch(() => { throw new ApiError("Can't reach the server. Check your connection."); });
  if (!response.ok) {
    const problem = await response.json().catch(() => null) as { error?: string } | null;
    throw new ApiError(problem?.error ?? `Request failed (${response.status})`);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const IST = { timeZone: 'Asia/Kolkata' } as const;
export const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { ...IST, day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const fmtDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { ...IST, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Not logged';
export const isToday = (iso: string | null) => !!iso && fmtDate(iso) === fmtDate(new Date().toISOString());

/** wa.me link, or null if the text has no full phone number in it. */
export function whatsapp(contact: string): string | null {
  const digits = contact.replace(/\D/g, '');
  return digits.length < 10 ? null : `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
}

export const matches = (query: string, ...fields: string[]) => fields.join(' ').toLowerCase().includes(query.trim().toLowerCase());
