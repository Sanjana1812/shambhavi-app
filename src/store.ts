// App state. In week 2 these actions become Supabase calls; screens won't need to change.
import { create } from 'zustand';
import {
  CUSTOMERS, Customer, AGENTS, Agent, digits10, Order, OrderStatus, PackSize, PaymentMethod, SEED_CASH, SEED_LEDGER,
  SEED_ORDERS, SEED_PAYMENTS, CashSubmission, LedgerEntry, Payment, productById, priceOf, orderTotal, DeliveryProof, STAFF, Staff,
} from './data';

export type Role = 'customer' | 'agent' | 'godown' | 'delivery' | 'admin';
export type CartLine = { productId: string; kg: PackSize; qty: number };

type State = {
  role: Role | null;
  phone: string;
  me: string; // logged-in customer id or staff id
  cart: CartLine[];
  orders: Order[];
  payments: Payment[];
  ledger: LedgerEntry[];
  customers: Customer[];
  agents: Agent[];
  staff: Staff[];
  cash: CashSubmission[];
  toast: { id: number; productId: string; kg: PackSize; qty: number } | null;
  hideToast: () => void;
  login: (role: Role, phone: string, id?: string) => void;
  logout: () => void;
  addToCart: (productId: string, kg: PackSize, qty?: number) => void;
  setQty: (productId: string, kg: PackSize, qty: number) => void;
  clearCart: () => void;
  placeOrder: (method: PaymentMethod) => Order;
  advance: (orderId: string, status: OrderStatus, patch?: Partial<Order>, note?: string) => void;
  cancelOrder: (orderId: string) => void;
  // Delivery
  pickUp: (orderId: string) => void;
  startDelivery: (orderId: string) => void;
  deliver: (orderId: string, proof: Omit<DeliveryProof, 'at'>) => void;
  failDelivery: (orderId: string, reason: string) => void;
  handOver: () => CashSubmission | null;
  // Agent + admin: customer onboarding
  addCustomer: (c: NewCustomer) => Customer;
  approveCustomer: (id: string, creditLimit: number) => void;
  rejectCustomer: (id: string, reason: string) => void;
  saveAgent: (a: Omit<Agent, 'id' | 'joined'> & { id?: string }) => Agent;
  setCreditLimit: (id: string, limit: number) => void;
  setCustomerStatus: (id: string, status: Customer['status']) => void;
  // Order chain: admin + godown
  approveOrder: (id: string) => void;
  rejectOrder: (id: string, reason: string) => void;
  adminCancel: (id: string, reason: string) => void;
  startProcessing: (id: string) => void;
  markPacked: (id: string) => void;
  assignDelivery: (id: string, deliveryId: string) => void;
  // Money + staff
  recordPayment: (customerId: string, amount: number, mode: string, ref?: string) => void;
  verifyCash: (submissionId: string, counted: number) => void;
  saveStaff: (st: Omit<Staff, 'id'> & { id?: string }) => Staff;
};
export type NewCustomer = Pick<Customer, 'name' | 'owner' | 'phone' | 'address' | 'area' | 'gstin' | 'notes'>;

let seq = 1060;
let inv = 220;
const now = () => new Date().toISOString();

export const useStore = create<State>((set, get) => ({
  role: null,
  phone: '',
  me: 'c1',
  cart: [],
  orders: SEED_ORDERS,
  payments: SEED_PAYMENTS,
  ledger: SEED_LEDGER,
  customers: CUSTOMERS,
  agents: AGENTS,
  staff: STAFF.map(s => ({ ...s, active: true })),
  cash: SEED_CASH,
  toast: null,
  hideToast: () => set({ toast: null }),

  login: (role, phone, id) =>
    set(s => ({
      role, phone,
      me: id ?? (role === 'customer' ? s.customers.find(c => digits10(c.phone) === digits10(phone))?.id ?? 'c1'
        : s.staff.find(x => x.role === role && x.active !== false && digits10(x.phone) === digits10(phone))?.id
          ?? (role === 'delivery' ? 'a1' : role === 'godown' ? 's1' : 'ad')),
    })),
  logout: () => set({ role: null, cart: [] }),

  addToCart: (productId, kg, qty = 1) =>
    set(s => {
      const toast = { id: Date.now(), productId, kg, qty };
      const hit = s.cart.find(l => l.productId === productId && l.kg === kg);
      if (hit) return { toast, cart: s.cart.map(l => (l === hit ? { ...l, qty: l.qty + qty } : l)) };
      return { toast, cart: [...s.cart, { productId, kg, qty }] };
    }),
  setQty: (productId, kg, qty) =>
    set(s => ({
      cart: qty <= 0
        ? s.cart.filter(l => !(l.productId === productId && l.kg === kg))
        : s.cart.map(l => (l.productId === productId && l.kg === kg ? { ...l, qty } : l)),
    })),
  clearCart: () => set({ cart: [] }),

  placeOrder: method => {
    const s = get();
    const cust = s.customers.find(c => c.id === s.me)!;
    const lines = s.cart.map(l => ({ ...l, price: priceOf(productById(l.productId), l.kg) }));
    const total = orderTotal({ lines });
    const overLimit = method === 'credit' && cust.outstanding + total > cust.creditLimit;
    const at = now();
    const order: Order = {
      id: 'o' + seq, orderNo: 'SO-' + seq++, customerId: cust.id, placedAt: at, lines, method,
      status: overLimit ? 'Pending Approval' : 'Order Placed',
      payStatus: method === 'advance' ? 'Paid' : method === 'credit' ? 'On Credit' : 'Unpaid',
      address: cust.address,
      timeline: [
        { status: 'Order Placed', at, note: method === 'advance' ? 'Paid online · UPI (test)' : undefined },
        ...(overLimit ? [{ status: 'Pending Approval' as OrderStatus, at, note: 'Order is above your available credit, sent to admin' }] : []),
      ],
    };
    set({ orders: [order, ...s.orders], cart: [] });
    if (method === 'credit' && !overLimit) charge(order.id);
    return order;
  },

  advance: (orderId, status, patch = {}, note) =>
    set(s => ({
      orders: s.orders.map(o => {
        if (o.id !== orderId) return o;
        const extra: Partial<Order> = {};
        if (status === 'Packed' && !o.invoiceNo) extra.invoiceNo = `INV/2026-27/${String(inv++).padStart(5, '0')}`;
        return { ...o, ...extra, ...patch, status, timeline: [...o.timeline, { status, at: now(), note }] };
      }),
    })),

  cancelOrder: orderId => {
    uncharge(orderId);
    set(s => ({
      orders: s.orders.map(o =>
        o.id === orderId
          ? { ...o, status: 'Cancelled', payStatus: o.payStatus === 'Paid' ? 'Refunded' : o.payStatus, timeline: [...o.timeline, { status: 'Cancelled', at: now(), note: 'Cancelled by customer' }] }
          : o),
    }));
  },

  pickUp: orderId =>
    set(s => ({ orders: s.orders.map(o => (o.id === orderId ? { ...o, pickedUpAt: now() } : o)) })),

  startDelivery: orderId => {
    const a = get().staff.find(x => x.id === get().me);
    get().advance(orderId, 'Out for Delivery', { pickedUpAt: get().orders.find(o => o.id === orderId)?.pickedUpAt ?? now() }, a ? `${a.name} · ${a.vehicle}` : undefined);
  },

  deliver: (orderId, p) => {
    const s = get();
    const o = s.orders.find(x => x.id === orderId)!;
    const proof: DeliveryProof = { ...p, at: now() };
    const cod = o.method === 'cod';
    const note = cod ? `${rupeeText(p.received ?? 0)} collected · ${p.mode}` : p.signature?.length ? 'Signed by customer' : 'Photo proof taken';
    s.advance(orderId, 'Delivered', { proof, payStatus: cod ? 'Collected' : o.payStatus }, note);
    if (cod && p.received) {
      const pay: Payment = { id: 'p' + Date.now(), payNo: 'PAY-' + (3400 + s.payments.length), customerId: o.customerId, orderNo: o.orderNo, amount: p.received, method: 'cod', mode: p.mode ?? 'Cash', status: 'Collected', at: proof.at, ref: p.ref };
      set(st => ({ payments: [pay, ...st.payments] }));
    }
  },

  failDelivery: (orderId, reason) =>
    set(s => ({
      orders: s.orders.map(o =>
        o.id === orderId
          ? { ...o, status: 'Packed', deliveryId: undefined, pickedUpAt: undefined, timeline: [...o.timeline, { status: 'Packed', at: now(), note: `Delivery attempt failed: ${reason}. Back at the godown` }] }
          : o),
    })),

  handOver: () => {
    const s = get();
    const due = cashInHand(s.orders, s.cash, s.me);
    if (!due.length) return null;
    const sub: CashSubmission = { id: 'cs' + Date.now(), deliveryId: s.me, date: now(), orders: due.map(o => o.orderNo), declared: due.reduce((t, o) => t + (o.proof?.received ?? 0), 0), status: 'Submitted' };
    set({ cash: [sub, ...s.cash] });
    return sub;
  },

  addCustomer: c => {
    const s = get();
    const n = Math.max(...s.customers.map(x => Number(x.code.replace(/\D/g, '')))) + 1;
    const cust: Customer = {
      ...c, id: 'c' + Date.now(), code: 'CUST-' + String(n).padStart(6, '0'), phone: '+91 ' + digits10(c.phone).replace(/(\d{5})(\d{5})/, '$1 $2'),
      creditLimit: 0, outstanding: 0, status: 'Active', joined: now(), agentId: s.me, approval: 'Pending',
    };
    set({ customers: [cust, ...s.customers] });
    return cust;
  },
  approveCustomer: (id, creditLimit) =>
    set(s => ({ customers: s.customers.map(c => (c.id === id ? { ...c, approval: 'Approved', creditLimit, rejectReason: undefined, reviewedAt: now() } : c)) })),
  rejectCustomer: (id, reason) =>
    set(s => ({ customers: s.customers.map(c => (c.id === id ? { ...c, approval: 'Rejected', rejectReason: reason, reviewedAt: now() } : c)) })),
  setCreditLimit: (id, limit) => set(s => ({ customers: s.customers.map(c => (c.id === id ? { ...c, creditLimit: limit } : c)) })),
  setCustomerStatus: (id, status) => set(s => ({ customers: s.customers.map(c => (c.id === id ? { ...c, status } : c)) })),

  approveOrder: id => { get().advance(id, 'Approved', {}, 'Approved by admin · sent to godown'); charge(id); },
  rejectOrder: (id, reason) => get().advance(id, 'Rejected', {}, reason),
  adminCancel: (id, reason) => {
    const o = get().orders.find(x => x.id === id)!;
    uncharge(id);
    get().advance(id, 'Cancelled', { payStatus: o.payStatus === 'Paid' ? 'Refunded' : o.payStatus }, `Cancelled by admin: ${reason}`);
  },
  startProcessing: id => get().advance(id, 'Processing', {}, `${staffName(get().me)}, godown`),
  markPacked: id => get().advance(id, 'Packed', {}, 'Packed and invoiced'),
  assignDelivery: (id, deliveryId) => {
    const d = get().staff.find(x => x.id === deliveryId)!;
    const o = get().orders.find(x => x.id === id)!;
    if (o.status === 'Assigned for Delivery') {
      set(s => ({ orders: s.orders.map(x => (x.id === id ? { ...x, deliveryId, pickedUpAt: undefined, timeline: [...x.timeline, { status: 'Assigned for Delivery' as OrderStatus, at: now(), note: `Reassigned to ${d.name} · ${d.vehicle}` }] } : x)) }));
    } else get().advance(id, 'Assigned for Delivery', { deliveryId }, `${d.name} · ${d.vehicle}`);
  },

  recordPayment: (customerId, amount, mode, ref) => {
    const s = get();
    const c = s.customers.find(x => x.id === customerId)!;
    const balance = Math.max(0, c.outstanding - amount);
    const at = now();
    const pay: Payment = { id: 'p' + Date.now(), payNo: 'PAY-' + (3400 + s.payments.length), customerId, amount, method: 'repayment', mode, status: 'Received', at, ref };
    set({
      payments: [pay, ...s.payments],
      customers: s.customers.map(x => (x.id === customerId ? { ...x, outstanding: balance } : x)),
      ledger: [{ id: 'l' + Date.now(), customerId, type: 'Repayment', ref: pay.payNo, amount: -amount, balance, at }, ...s.ledger],
    });
  },

  verifyCash: (submissionId, counted) =>
    set(s => {
      const sub = s.cash.find(c => c.id === submissionId)!;
      const ok = counted === sub.declared;
      return {
        cash: s.cash.map(c => (c.id === submissionId ? { ...c, verified: counted, status: ok ? 'Verified' : 'Mismatch' } : c)),
        orders: s.orders.map(o => (sub.orders.includes(o.orderNo) && o.status === 'Delivered'
          ? { ...o, status: 'Completed', payStatus: 'Verified', timeline: [...o.timeline, { status: 'Completed' as OrderStatus, at: now(), note: ok ? 'Cash checked by admin' : 'Cash checked by admin · difference noted' }] } : o)),
        payments: s.payments.map(p => (p.orderNo && sub.orders.includes(p.orderNo) && p.method === 'cod' ? { ...p, status: 'Verified' } : p)),
      };
    }),

  saveStaff: st => {
    const s = get();
    if (st.id) {
      const upd = { ...s.staff.find(x => x.id === st.id)!, ...st } as Staff;
      set({ staff: s.staff.map(x => (x.id === st.id ? upd : x)) });
      return upd;
    }
    const pre = st.role === 'delivery' ? 'a' : st.role === 'godown' ? 's' : 'ad';
    const created: Staff = { ...st, id: pre + Date.now().toString(36) } as Staff;
    set({ staff: [...s.staff, created] });
    return created;
  },

  saveAgent: a => {
    const s = get();
    if (a.id) {
      const upd = { ...s.agents.find(x => x.id === a.id)!, ...a } as Agent;
      set({ agents: s.agents.map(x => (x.id === a.id ? upd : x)) });
      return upd;
    }
    const n = Math.max(0, ...s.agents.map(x => Number(x.id.replace(/\D/g, '')))) + 1;
    const created: Agent = { ...a, id: 'AG' + n, joined: now() };
    set({ agents: [...s.agents, created] });
    return created;
  },
}));

const rupeeText = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

// COD orders this agent collected in cash and hasn't handed over yet.
export const cashInHand = (orders: Order[], cash: CashSubmission[], deliveryId: string) => {
  const handed = new Set(cash.filter(c => c.deliveryId === deliveryId).flatMap(c => c.orders));
  return orders.filter(o => o.deliveryId === deliveryId && o.method === 'cod' && o.proof?.received && o.proof.mode === 'Cash' && !handed.has(o.orderNo));
};

export const cartCount = (c: CartLine[]) => c.reduce((s, l) => s + l.qty, 0);
export const cartTotal = (c: CartLine[]) =>
  c.reduce((s, l) => s + priceOf(productById(l.productId), l.kg) * l.qty, 0);

// Login checks. In week 2 these become server calls.
export const findCustomerByPhone = (phone: string) => useStore.getState().customers.find(c => digits10(c.phone) === digits10(phone));
export const findAgent = (id: string) => useStore.getState().agents.find(a => a.id.toUpperCase() === id.trim().toUpperCase());
export const maskPhone = (p: string) => { const d = digits10(p); return `+91 ••••• ${d.slice(5)}`; };

const staffName = (id: string) => useStore.getState().staff.find(x => x.id === id)?.name ?? 'Admin';
export const findStaff = (id?: string) => (id ? useStore.getState().staff.find(x => x.id === id) : undefined);
export const deliveryStaff = (all = false) => useStore.getState().staff.filter(s => s.role === 'delivery' && (all || s.active !== false));

// Credit orders add to the customer's outstanding once accepted (within limit, or approved by admin).
function charge(orderId: string) {
  const s = useStore.getState();
  const o = s.orders.find(x => x.id === orderId);
  if (!o || o.method !== 'credit' || o.charged) return;
  const amt = orderTotal(o);
  const c = s.customers.find(x => x.id === o.customerId)!;
  const balance = c.outstanding + amt;
  useStore.setState({
    orders: s.orders.map(x => (x.id === orderId ? { ...x, charged: true } : x)),
    customers: s.customers.map(x => (x.id === c.id ? { ...x, outstanding: balance } : x)),
    ledger: [{ id: 'l' + Date.now(), customerId: c.id, type: 'Credit purchase', ref: o.orderNo, amount: amt, balance, at: new Date().toISOString() }, ...s.ledger],
  });
}
function uncharge(orderId: string) {
  const s = useStore.getState();
  const o = s.orders.find(x => x.id === orderId);
  if (!o || !o.charged) return;
  const amt = orderTotal(o);
  const c = s.customers.find(x => x.id === o.customerId)!;
  const balance = c.outstanding - amt;
  useStore.setState({
    orders: s.orders.map(x => (x.id === orderId ? { ...x, charged: false } : x)),
    customers: s.customers.map(x => (x.id === c.id ? { ...x, outstanding: balance } : x)),
    ledger: [{ id: 'l' + Date.now(), customerId: c.id, type: 'Repayment', ref: `${o.orderNo} cancelled`, amount: -amt, balance, at: new Date().toISOString() }, ...s.ledger],
  });
}

// Which stage an order is in, from the mill's side.
export type Stage = 'Approval' | 'New' | 'Processing' | 'Packed' | 'On the way' | 'Delivered' | 'Closed';
export const stageOf = (o: Order): Stage =>
  o.status === 'Pending Approval' ? 'Approval'
  : o.status === 'Order Placed' || o.status === 'Approved' ? 'New'
  : o.status === 'Processing' ? 'Processing'
  : o.status === 'Packed' ? 'Packed'
  : o.status === 'Assigned for Delivery' || o.status === 'Out for Delivery' ? 'On the way'
  : o.status === 'Delivered' || o.status === 'Completed' ? 'Delivered' : 'Closed';
