'use client';
import { useSyncExternalStore } from 'react';
import { areas, type Area } from './areas';

// One small piece of state kept on the visitor's own phone. Nothing is sent anywhere.
const KEY = 'lahore-area';
let memory: string | null = null;
const subs = new Set<() => void>();
const read = () => {
  try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; }
};
export function setArea(id: string | null) {
  memory = id;
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch {}
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useArea(): Area | null {
  const id = useSyncExternalStore(subscribe, read, () => null);
  return areas.find((a) => a.id === id) ?? null;
}
const never = () => () => {};
/** False while the server's HTML is showing, true once the browser has taken over. */
export const useMounted = () => useSyncExternalStore(never, () => true, () => false);
