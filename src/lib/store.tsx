import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { State } from './market';
import { openSaved } from './migrate';
import { seedTemplates } from './samples';

/** Prototype storage: everything stays in this browser (IndexedDB). No server, no real EC. */
const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const r = indexedDB.open('espotz-designer-studio', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
let dbPromise: Promise<IDBDatabase> | null = null;
async function kv<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await (dbPromise ??= open());
  return new Promise((resolve, reject) => {
    const req = run(db.transaction('kv', mode).objectStore('kv'));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

const fresh = (): State => ({ templates: seedTemplates(), purchases: [], reports: [], organizerEc: 1000, customs: {}, credited: true });

interface Store {
  state: State;
  setState: (next: State | ((s: State) => State)) => void;
  saveAsset: (dataUrl: string) => string;
  /** Turns a stored image id into something an <img> can show. */
  asset: (id: string | null | undefined) => string | undefined;
  toast: (message: string, bad?: boolean) => void;
  reset: () => void;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [note, setNote] = useState<{ message: string; bad?: boolean } | null>(null);
  const timer = useRef<number>();
  /** Saving stays off until saved work has been read without errors, so a failed load can never wipe it. */
  const canSave = useRef(false);

  const toast = useCallback((message: string, bad?: boolean) => {
    setNote({ message, bad });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNote(null), 4500);
  }, []);

  useEffect(() => {
    Promise.all([kv<State | undefined>('readonly', s => s.get('state')), kv<Record<string, string> | undefined>('readonly', s => s.get('assets'))])
      .then(async ([s, a]) => {
        const { state: next, broken } = openSaved(s, fresh);
        // One copy from before this visit, in case an update goes wrong.
        if (s && !broken) await kv('readwrite', x => x.put(s, 'state-backup'));
        canSave.current = !broken;
        setAssets(a ?? {}); setState(next);
        if (broken) {
          toast('Your saved designs could not be opened. They are still stored and nothing was changed. New work will not be saved until this is fixed.', true);
          window.clearTimeout(timer.current); // This one stays on screen.
        }
      })
      .catch(() => { setState(fresh()); toast('This browser blocks storage, so your work will be lost when you close the page.', true); });
  }, [toast]);

  useEffect(() => {
    if (!state || !canSave.current) return;
    const id = window.setTimeout(() => {
      Promise.all([kv('readwrite', s => s.put(state, 'state')), kv('readwrite', s => s.put(assets, 'assets'))])
        .catch(() => toast('Could not save. The browser storage may be full.', true));
    }, 250);
    return () => window.clearTimeout(id);
  }, [state, assets, toast]);

  const value = useMemo<Store | null>(() => state && {
    state,
    setState: next => setState(s => (typeof next === 'function' ? next(s!) : next)),
    saveAsset: dataUrl => { const id = `asset:${crypto.randomUUID()}`; setAssets(a => ({ ...a, [id]: dataUrl })); return id; },
    asset: id => (!id ? undefined : id.startsWith('asset:') ? assets[id] : id),
    toast,
    reset: () => { canSave.current = true; setAssets({}); setState(fresh()); },
  }, [state, assets, toast]);

  return (
    <>
      {value && <Ctx.Provider value={value}>{children}</Ctx.Provider>}
      <div className="toast-area" role="status">{note && <div className={note.bad ? 'toast bad' : 'toast'}>{note.message}</div>}</div>
    </>
  );
}
