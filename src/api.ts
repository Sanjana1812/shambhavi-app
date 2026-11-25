// Talks to the Shambhavi FastAPI backend (/api on the same site).
import { Platform } from 'react-native';
import { useStore, Role } from './store';
import type { Customer, Staff, Agent } from './data';

const BASE = Platform.OS === 'web' ? '' : 'https://shambhavi-app.vercel.app';
const TOKEN_KEY = 'shambhavi.token';

let token: string | null = null;
try { token = Platform.OS === 'web' ? globalThis.localStorage?.getItem(TOKEN_KEY) ?? null : null; } catch { token = null; }
export const setToken = (t: string | null) => {
  token = t;
  try { if (Platform.OS === 'web') t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
};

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

export type OtpSent = { ok: true; sent_to: string; expires_in: number; resend_in: number; test_code?: string };
export type ServerUser = { id: string; role: Role; phone: string | null; login_id: string | null; name: string; godown_id: string | null; status: string };

export const requestOtp = (role: Role, identifier: string) => call<OtpSent>('/api/auth/request-otp', { role, identifier });
export const verifyOtp = async (role: Role, identifier: string, code: string) => {
  const r = await call<{ token: string; user: ServerUser }>('/api/auth/verify-otp', { role, identifier, code });
  setToken(r.token);
  return r.user;
};
export const logoutServer = () => {
  const t = token; setToken(null);
  if (t) fetch(BASE + '/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${t}` } }).catch(() => {});
};

// Logging out in the app also ends the server login.
useStore.subscribe((s, prev) => { if (prev.role && !s.role) logoutServer(); });

// Opening the app again: stay logged in if the server login is still valid.
export async function restoreLogin() {
  if (!token) return;
  try {
    const { user } = await call<{ user: ServerUser }>('/api/auth/me');
    const st = useStore.getState();
    const known = user.role === 'customer' ? st.customers.some(c => c.id === user.id)
      : user.role === 'agent' ? st.agents.some(a => a.id === user.id) : st.staff.some(x => x.id === user.id);
    if (known && !st.role) st.login(user.role, user.phone ?? '', user.id);
    else if (!known) setToken(null);
  } catch (e) {
    if ((e as ApiError).status === 401) setToken(null);
  }
}

// ---- keep the server's list of who may log in up to date ----
type SyncUser = { id: string; role: Role; phone: string; login_id?: string; name: string; godown_id?: string; status: string };
const custStatus = (c: Customer) => c.approval === 'Pending' ? 'pending' : c.approval === 'Rejected' ? 'rejected' : c.status === 'Active' ? 'active' : 'hold';
const fromCustomer = (c: Customer): SyncUser => ({ id: c.id, role: 'customer', phone: c.phone, name: c.name || c.owner, godown_id: c.godownId, status: custStatus(c) });
const fromStaff = (s: Staff): SyncUser => ({ id: s.id, role: s.role as Role, phone: s.phone, name: s.name, godown_id: s.godownId, status: s.active === false ? 'off' : 'active' });
const fromAgent = (a: Agent): SyncUser => ({ id: a.id, role: 'agent', phone: a.phone, login_id: a.id, name: a.name, status: a.active ? 'active' : 'off' });

const changed = <T,>(now: T[], before: T[]) => now.filter(x => !before.includes(x));

useStore.subscribe((s, prev) => {
  if (!token || (s.role !== 'admin' && s.role !== 'agent')) return;
  if (s.customers === prev.customers && s.staff === prev.staff && s.agents === prev.agents) return;
  let users: SyncUser[];
  if (s.role === 'agent') {
    const known = new Set(prev.customers.map(c => c.id));
    users = s.customers.filter(c => !known.has(c.id)).map(fromCustomer);
  } else {
    users = [
      ...changed(s.customers, prev.customers).map(fromCustomer),
      ...changed(s.staff, prev.staff).filter(x => x.role !== 'admin').map(fromStaff),
      ...changed(s.agents, prev.agents).map(fromAgent),
    ];
  }
  if (!users.length) return;
  call('/api/users/sync', users).catch((e: ApiError) => console.warn('Could not save login list:', e.message));
});
