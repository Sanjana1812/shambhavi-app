// Talks to the Shambhavi FastAPI backend (/api on the same site):
// login codes, and keeping every phone's data in step with the server.
import { Platform, AppState } from 'react-native';
import { create } from 'zustand';
import { useStore, Role, setReserved } from './store';
import { getPushToken, currentPushToken } from './push';

export const BASE = Platform.OS === 'web' ? '' : 'https://shambhavi-app-nine.vercel.app';
const TOKEN_KEY = 'shambhavi.token';
const POLL_MS = 8000;

// The login token is kept in the browser's storage on the web, and in the phone's secure storage in the app.
const secure = Platform.OS === 'web' ? null : (require('expo-secure-store') as typeof import('expo-secure-store'));
const SECURE_KEY = 'shambhavi_token';
const LEAVING_KEY = 'shambhavi_leaving'; // set while logging out, so a half-finished logout is finished next time
const store = {
  get: async (k: string) => { try { return secure ? await secure.getItemAsync(k) : globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } },
  set: async (k: string, v: string) => { try { secure ? await secure.setItemAsync(k, v) : localStorage.setItem(k, v); } catch { /* storage blocked */ } },
  del: async (k: string) => { try { secure ? await secure.deleteItemAsync(k) : localStorage.removeItem(k); } catch { /* storage blocked */ } },
};
let token: string | null = null;
try { token = Platform.OS === 'web' ? globalThis.localStorage?.getItem(TOKEN_KEY) ?? null : null; } catch { token = null; }
const tokenReady: Promise<void> = (async () => {
  if (secure && !token) token = await store.get(SECURE_KEY);
  const leaving = await store.get(LEAVING_KEY);
  if (leaving) {
    // The app was closed in the middle of logging out: finish it now, never log back in as that person.
    if (token === leaving) { token = null; await store.del(secure ? SECURE_KEY : TOKEN_KEY); }
    fetch(BASE + '/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${leaving}` } }).catch(() => {});
    await store.del(LEAVING_KEY);
  }
})();
export const setToken = (t: string | null) => {
  token = t;
  try {
    if (secure) (t ? secure.setItemAsync(SECURE_KEY, t) : secure.deleteItemAsync(SECURE_KEY)).catch(() => {});
    else t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);
  } catch { /* storage blocked */ }
};

export const authHeader = (): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

export class ApiError extends Error { constructor(msg: string, public status: number, public data: any) { super(msg); } }

async function call<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('No internet connection. Check your network and try again.', 0, null);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(typeof data.detail === 'string' ? data.detail : 'Something went wrong. Please try again.', res.status, data);
  return data as T;
}

// ---------------- login ----------------
export type OtpSent = { ok: true; sent_to: string; expires_in: number; resend_in: number; test_code?: string };
export type ServerUser = { id: string; role: Role; phone: string | null; login_id: string | null; name: string; godown_id: string | null; status: string };

export const requestOtp = (role: Role, identifier: string) => call<OtpSent>('/api/auth/request-otp', { role, identifier });
export const verifyOtp = async (role: Role, identifier: string, code: string) => {
  const r = await call<{ token: string; user: ServerUser }>('/api/auth/verify-otp', { role, identifier, code });
  setToken(r.token);
  return r.user;
};

/** After a good code: load this person's data, then open their app. */
export async function startSession(user: ServerUser) {
  await loadAll();
  finishLogin(user);
}
export function finishLogin(user: ServerUser) {
  useStore.getState().login(user.role, user.phone ?? '', user.id);
  startPolling();
  registerPush();
}

/** Tell the server where to send phone notifications for this person (Android app only). */
async function registerPush() {
  const t = await getPushToken();
  if (t && token) call('/api/push/register', { token: t, platform: Platform.OS }).catch(() => {});
}

/** Opening the app again: stay logged in if the server login is still valid. */
export async function restoreLogin() {
  await tokenReady;
  loadAppInfo();
  if (!token) return;
  try {
    const { user } = await call<{ user: ServerUser }>('/api/auth/me');
    if (!useStore.getState().role) await startSession(user);
  } catch (e) {
    if ((e as ApiError).status === 401) setToken(null);
  }
}

// ---------------- test mode: one-tap logins while the family tries the app ----------------
export const useAppInfo = create<{ testMode: boolean }>(() => ({ testMode: false }));
export async function loadAppInfo() {
  try { const h = await call<{ test_mode: boolean }>('/api/health'); useAppInfo.setState({ testMode: !!h.test_mode }); } catch { /* keep the last value */ }
}
export type TestLogin = { id: string; role: Role; name: string; identifier: string; godown?: string | null };
export const getTestLogins = () => call<{ users: TestLogin[] }>('/api/test-logins').then(r => r.users);
/** Test mode only: ask for a code and use it straight away, then open that person's app. */
export async function quickLogin(u: TestLogin) {
  const sent = await requestOtp(u.role, u.identifier);
  if (!sent.test_code) throw new ApiError('Test logins are switched off. Please log in with your number.', 403, null);
  const user = await verifyOtp(u.role, u.identifier, sent.test_code);
  await startSession(user);
}

/** Order, bill, shop and godown numbers come from the server so two phones never share one.
 *  Returns false (and shows the reason in the banner) when there is no number. */
export async function reserve(name: 'order' | 'invoice' | 'customer' | 'godown') {
  try {
    const { value } = await call<{ value: number }>(`/api/next/${name}`, {});
    setReserved(name, value);
    return true;
  } catch (e) {
    status((e as ApiError).status === 0 ? 'offline' : 'error', (e as ApiError).message);
    return false;
  }
}

// ---------------- sync status (shown as a small banner) ----------------
export const useSync = create<{ status: 'ok' | 'saving' | 'offline' | 'error'; message: string }>(() => ({ status: 'ok', message: '' }));
const status = (s: 'ok' | 'saving' | 'offline' | 'error', message = '') => useSync.setState({ status: s, message });

// ---------------- data sync ----------------
type Kind = 'order' | 'payment' | 'ledger' | 'customer' | 'agent' | 'staff' | 'cash' | 'note' | 'creditRequest' | 'godown' | 'stock' | 'minlevel';
const LISTS = {
  order: 'orders', payment: 'payments', ledger: 'ledger', customer: 'customers', agent: 'agents', staff: 'staff',
  cash: 'cash', note: 'notes', creditRequest: 'creditRequests', godown: 'godowns', stock: 'stock',
} as const;
type ListKind = keyof typeof LISTS;
type Change = { kind: Kind; id: string; data?: any; deleted?: boolean };

let lastRev = 0;
let applying = false;                       // true while server data is being put into the app
const known = new Map<string, unknown>();   // what the server has, per `${kind}:${id}`
const pending = new Map<string, Change>();  // saved on this phone, not yet on the server
let flushTimer: any = null;
let pollTimer: any = null;
let pushing = false;

const newest = (x: any) => x.placedAt || x.at || x.date || x.joined || '';
const sortNewest = (a: any, b: any) => (newest(b) > newest(a) ? 1 : newest(b) < newest(a) ? -1 : 0);

function apply(items: Change[], full: boolean) {
  const st = useStore.getState() as any;
  const next: Record<string, any> = {};
  for (const key of Object.values(LISTS)) next[key] = full ? [] : [...st[key]];
  const minLevels: Record<string, number> = full ? {} : { ...st.minLevels };
  if (full) known.clear();
  for (const it of items) {
    const k = `${it.kind}:${it.id}`;
    if (pending.has(k)) continue; // this phone has a newer, unsaved version
    if (it.kind === 'minlevel') {
      if (it.deleted) { delete minLevels[it.id]; known.delete(k); } else { minLevels[it.id] = it.data.value; known.set(k, it.data.value); }
      continue;
    }
    const list: any[] = next[LISTS[it.kind as ListKind]];
    const i = list.findIndex(x => x.id === it.id);
    if (it.deleted) { if (i >= 0) list.splice(i, 1); known.delete(k); continue; }
    if (i >= 0) list[i] = it.data; else list.unshift(it.data);
    known.set(k, it.data);
  }
  if (full) for (const key of Object.values(LISTS)) next[key].sort(sortNewest);
  applying = true;
  useStore.setState({ ...next, minLevels });
  applying = false;
}

export async function loadAll() {
  pending.clear();
  const r = await call<{ rev: number; items: Change[] }>('/api/data?since=0');
  apply(r.items, true);
  lastRev = r.rev;
}

async function poll() {
  if (!token || !useStore.getState().role || pushing) return;
  if (Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden) return;
  try {
    const r = await call<{ rev: number; items: Change[] }>(`/api/data?since=${lastRev}`);
    if (r.items.length) apply(r.items, false);
    lastRev = Math.max(lastRev, r.rev);
    if (useSync.getState().status === 'offline') status(pending.size ? 'saving' : 'ok');
    if (pending.size) flush();
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 401) { status('error', 'Your login has ended. Please log in again.'); useStore.getState().logout(); }
    else if (err.status === 0) status('offline', 'No internet. Your changes will be saved when you are back online.');
  }
}

function startPolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(poll, POLL_MS);
}
if (Platform.OS !== 'web') AppState.addEventListener('change', s => { if (s === 'active') poll(); });
else if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

// Every change made on this phone is collected and sent to the server.
function collect() {
  const st = useStore.getState() as any;
  for (const [kind, key] of Object.entries(LISTS) as [ListKind, string][]) {
    const seen = new Set<string>();
    for (const item of st[key] as any[]) {
      const k = `${kind}:${item.id}`;
      seen.add(k);
      if (known.get(k) !== item) { pending.set(k, { kind, id: item.id, data: item }); known.set(k, item); }
    }
    for (const k of [...known.keys()]) if (k.startsWith(kind + ':') && !seen.has(k)) {
      pending.set(k, { kind, id: k.slice(kind.length + 1), deleted: true }); known.delete(k);
    }
  }
  for (const [id, value] of Object.entries(st.minLevels as Record<string, number>)) {
    const k = `minlevel:${id}`;
    if (known.get(k) !== value) { pending.set(k, { kind: 'minlevel', id, data: { id, godownId: id.split('|')[0], value } }); known.set(k, value); }
  }
}

async function flush() {
  if (pushing || !pending.size || !token) return;
  pushing = true;
  const batch = [...pending.entries()];
  status('saving');
  try {
    await call('/api/data/push', { changes: batch.map(([, c]) => c) });
    for (const [k, c] of batch) if (pending.get(k) === c) pending.delete(k);
    status('ok');
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 0) status('offline', 'No internet. Your changes will be saved when you are back online.');
    else {
      // The server said no: drop the change and show what the server has.
      for (const [k] of batch) pending.delete(k);
      status('error', err.message);
      loadAll().catch(() => {});
    }
  } finally {
    pushing = false;
    if (pending.size && useSync.getState().status !== 'offline') flush();
  }
}

/** Wait until everything on this phone is on the server (used before showing "done" screens). */
export async function saved(timeoutMs = 8000) {
  const end = Date.now() + timeoutMs;
  while ((pending.size || pushing) && Date.now() < end) await new Promise(r => setTimeout(r, 100));
  return !pending.size;
}

useStore.subscribe((s, prev) => {
  if (prev.role && !s.role) return endSession();
  if (applying || !s.role || !token) return;
  collect();
  if (pending.size) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, 60); }
});

function endSession() {
  clearInterval(pollTimer); clearTimeout(flushTimer);
  const t = token;
  token = null;
  const device = currentPushToken();
  pending.clear(); known.clear(); lastRev = 0;
  status('ok');
  (async () => {
    if (t) await store.set(LEAVING_KEY, t);          // if the app closes now, the logout is finished next time
    await store.del(secure ? SECURE_KEY : TOKEN_KEY); // forget the login on this phone
    if (t) {
      const headers = { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' };
      // Stop notifications to this phone first, then end the login on the server.
      if (device) await fetch(BASE + '/api/push/unregister', { method: 'POST', headers, body: JSON.stringify({ token: device }) }).catch(() => {});
      await fetch(BASE + '/api/auth/logout', { method: 'POST', headers }).catch(() => {});
    }
    await store.del(LEAVING_KEY);
  })();
  // Empty the data only after the logged-in screens have closed.
  setTimeout(() => {
    if (useStore.getState().role) return; // someone already logged in again
    applying = true;
    try {
      useStore.setState({ orders: [], payments: [], ledger: [], customers: [], agents: [], staff: [], cash: [], notes: [], creditRequests: [], godowns: [], stock: [], minLevels: {}, me: '', phone: '' } as any);
    } finally { applying = false; }
  }, 0);
}
