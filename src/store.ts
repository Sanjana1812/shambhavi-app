// App state. In week 2 these actions become Supabase calls; screens won't need to change.
import { create } from 'zustand';
import {
  CUSTOMERS, Customer, AGENTS, Agent, digits10, Order, OrderStatus, PackSize, PaymentMethod, SEED_CASH, SEED_LEDGER,
  SEED_ORDERS, SEED_PAYMENTS, CashSubmission, LedgerEntry, Payment, productById, priceOf, orderTotal, DeliveryProof, STAFF, Staff, PAY_LABEL,
  GODOWNS, Godown, SEED_STOCK, StockMove, StockKind, LOW_STOCK_DEFAULT,
} from './data';

export type Role = 'customer' | 'agent' | 'godown' | 'delivery' | 'admin';
export type Note = { id: string; to: Role; toId?: string; title: string; body: string; at: string; read: boolean; icon: string; link?: { screen: string; params?: any } };
export type CreditRequest = { id: string; customerId: string; amount: number; reason?: string; at: string; status: 'Pending' | 'Approved' | 'Declined' };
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
  notes: Note[];
  creditRequests: CreditRequest[];
  godowns: Godown[];
  stock: StockMove[];
  minLevels: Record<string, number>; // `${godownId}|${productId}|${kg}` -> low-stock level in bags
  toast: { id: number; productId: string; kg: PackSize; qty: number } | null;
  hideToast: () => void;
  login: (role: Role, phone: string, id?: string) => void;
  logout: () => void;
  addToCart: (productId: string, kg: PackSize, qty?: number) => void;
  setQty: (productId: string, kg: PackSize, qty: number) => void;
  clearCart: () => void;
  placeOrder: (method: PaymentMethod, paymentRef?: string) => Order;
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
  approveCustomer: (id: string, creditLimit: number, godownId?: string) => void;
  rejectCustomer: (id: string, reason: string) => void;
  saveAgent: (a: Omit<Agent, 'id' | 'joined'> & { id?: string }) => Agent;
  setCreditLimit: (id: string, limit: number) => void;
  setCustomerStatus: (id: string, status: Customer['status']) => void;
  // Order chain: admin + godown
  approveOrder: (id: string) => void;
  rejectOrder: (id: string, reason: string) => void;
  adminCancel: (id: string, reason: string) => void;
  startProcessing: (id: string) => void;
  markPacked: (id: string) => { ok: boolean; short: { productId: string; kg: PackSize; need: number; have: number }[] };
  assignDelivery: (id: string, deliveryId: string) => void;
  // Money + staff
  recordPayment: (customerId: string, amount: number, mode: string, ref?: string) => void;
  verifyCash: (submissionId: string, counted: number) => void;
  saveStaff: (st: Omit<Staff, 'id'> & { id?: string }) => Staff;
  // Loophole fixes and extras
  recallToGodown: (id: string, reason: string) => void;
  sendBackUnpicked: (deliveryId: string) => number;
  resolveCash: (id: string, how: 'Recover' | 'Write off') => void;
  markRecovered: (id: string) => void;
  requestCredit: (amount: number, reason?: string) => void;
  resolveCredit: (id: string, approve: boolean) => void;
  requestDeletion: () => void;
  readNote: (id: string) => void;
  readAll: () => void;
  // Godowns and stock
  saveGodown: (g: Omit<Godown, 'id' | 'code' | 'joined'> & { id?: string }) => Godown;
  addStock: (godownId: string, items: { productId: string; kg: PackSize; qty: number }[], note?: string) => void;
  adjustStock: (godownId: string, productId: string, kg: PackSize, qty: number, reason: string) => void;
  setMinLevel: (godownId: string, productId: string, kg: PackSize, level: number) => void;
  moveOrderGodown: (orderId: string, godownId: string) => void;
  setCustomerGodown: (customerId: string, godownId: string) => void;
};
export type NewCustomer = Pick<Customer, 'name' | 'owner' | 'phone' | 'address' | 'area' | 'gstin' | 'notes'>;

let seq = 1001;
let inv = 1;
const now = () => new Date().toISOString();
// Unique ids that never clash between phones.
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const payNo = () => 'PAY-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
// Order, bill, shop and godown numbers are handed out by the server just before use.
const reserved: Record<string, number | undefined> = {};
export const setReserved = (name: 'order' | 'invoice' | 'customer' | 'godown', value: number) => { reserved[name] = value; };
const take = (name: string) => { const v = reserved[name]; reserved[name] = undefined; return v; };

export const useStore = create<State>((set, get) => ({
  role: null,
  phone: '',
  me: '',
  cart: [],
  orders: [],
  payments: [],
  ledger: [],
  customers: [],
  agents: [],
  staff: [],
  cash: [],
  notes: [],
  creditRequests: [],
  godowns: [],
  stock: [],
  minLevels: {},
  toast: null,
  hideToast: () => set({ toast: null }),

  login: (role, phone, id) =>
    set(s => ({
      role, phone,
      me: id ?? (role === 'customer' ? s.customers.find(c => digits10(c.phone) === digits10(phone))?.id ?? ''
        : s.staff.find(x => x.role === role && x.active !== false && digits10(x.phone) === digits10(phone))?.id ?? ''),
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

  placeOrder: (method, paymentRef) => {
    const s = get();
    const cust = s.customers.find(c => c.id === s.me)!;
    const lines = s.cart.map(l => ({ ...l, price: priceOf(productById(l.productId), l.kg) }));
    const total = orderTotal({ lines });
    const overLimit = method === 'credit' && cust.outstanding + total > cust.creditLimit;
    const at = now();
    const n = take('order') ?? seq++;
    const order: Order = {
      id: 'o' + n, orderNo: 'SO-' + n, customerId: cust.id, placedAt: at, lines, method,
      status: overLimit ? 'Pending Approval' : 'Order Placed',
      payStatus: method === 'advance' ? 'Paid' : method === 'credit' ? 'On Credit' : 'Unpaid',
      address: cust.address,
      godownId: cust.godownId,
      timeline: [
        { status: 'Order Placed', at, note: method === 'advance' ? `Paid online${paymentRef ? ` · ${paymentRef}` : ''}` : undefined },
        ...(overLimit ? [{ status: 'Pending Approval' as OrderStatus, at, note: 'Order is above your available credit, sent to admin' }] : []),
      ],
    };
    set({ orders: [order, ...s.orders], cart: [] });
    if (method === 'credit' && !overLimit) charge(order.id);
    const amt = rupeeText(total);
    const lk = { screen: 'AdminOrder', params: { id: order.id } };
    notify(overLimit
      ? [
          { to: 'admin', icon: 'alert-circle', title: 'Order needs your approval', body: `${cust.name} · ${order.orderNo} · ${amt} on credit, over the limit`, link: lk },
          { to: 'agent', toId: cust.agentId, icon: 'time', title: `${cust.name} ordered`, body: `${order.orderNo} · ${amt} · waiting for admin approval (over credit limit)`, link: { screen: 'AgentCustomer', params: { id: cust.id } } },
          { to: 'customer', toId: cust.id, icon: 'time', title: 'Order sent for approval', body: `${order.orderNo} is above your available credit. We'll tell you once the admin approves it.`, link: { screen: 'OrderDetail', params: { id: order.id } } },
        ]
      : [
          { to: 'admin', icon: 'receipt', title: 'New order', body: `${cust.name} · ${order.orderNo} · ${amt} · ${PAY_LABEL[method]}`, link: lk },
          { to: 'godown', icon: 'cube', title: 'New order to pack', body: `${order.orderNo} · ${cust.name}`, link: { screen: 'GodownOrder', params: { id: order.id } } },
          { to: 'agent', toId: cust.agentId, icon: 'receipt', title: `${cust.name} ordered`, body: `${order.orderNo} · ${amt} · ${PAY_LABEL[method]}`, link: { screen: 'AgentCustomer', params: { id: cust.id } } },
          { to: 'customer', toId: cust.id, icon: 'checkmark-circle', title: 'Order placed', body: `${order.orderNo} · ${amt}. The godown will start packing soon.`, link: { screen: 'OrderDetail', params: { id: order.id } } },
        ]);
    return order;
  },

  advance: (orderId, status, patch = {}, note) =>
    set(s => ({
      orders: s.orders.map(o => {
        if (o.id !== orderId) return o;
        const extra: Partial<Order> = {};
        if (status === 'Packed' && !o.invoiceNo) extra.invoiceNo = `INV/2026-27/${String(take('invoice') ?? inv++).padStart(5, '0')}`;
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
    const o = get().orders.find(x => x.id === orderId)!;
    const c = custOf(o);
    notify([
      { to: 'admin', icon: 'close-circle', title: 'Customer cancelled an order', body: `${c?.name} · ${o.orderNo}`, link: { screen: 'AdminOrder', params: { id: o.id } } },
      { to: 'godown', icon: 'close-circle', title: 'Order cancelled, do not pack', body: `${o.orderNo} · ${c?.name}`, link: { screen: 'GodownOrder', params: { id: o.id } } },
      { to: 'agent', toId: c?.agentId, icon: 'close-circle', title: `${c?.name} cancelled an order`, body: o.orderNo, link: { screen: 'AgentCustomer', params: { id: c?.id } } },
    ]);
  },

  pickUp: orderId =>
    set(s => ({ orders: s.orders.map(o => (o.id === orderId ? { ...o, pickedUpAt: now() } : o)) })),

  startDelivery: orderId => {
    const a = get().staff.find(x => x.id === get().me);
    get().advance(orderId, 'Out for Delivery', { pickedUpAt: get().orders.find(o => o.id === orderId)?.pickedUpAt ?? now() }, a ? `${a.name} · ${a.vehicle}` : undefined);
    const o = get().orders.find(x => x.id === orderId)!;
    const c = custOf(o);
    notify([
      { to: 'customer', toId: o.customerId, icon: 'bicycle', title: 'Out for delivery', body: `${o.orderNo} is on the way with ${a?.name ?? 'our delivery person'}${a?.phone ? ` (${a.phone})` : ''}.`, link: { screen: 'OrderDetail', params: { id: o.id } } },
      { to: 'agent', toId: c?.agentId, icon: 'bicycle', title: `${c?.name}'s order is out for delivery`, body: o.orderNo, link: { screen: 'AgentCustomer', params: { id: c?.id } } },
    ]);
  },

  deliver: (orderId, p) => {
    const s = get();
    const o = s.orders.find(x => x.id === orderId)!;
    const proof: DeliveryProof = { ...p, at: now() };
    const cod = o.method === 'cod';
    const note = cod ? `${rupeeText(p.received ?? 0)} collected · ${p.mode}` : p.signature?.length ? 'Signed by customer' : 'Photo proof taken';
    s.advance(orderId, 'Delivered', { proof, payStatus: cod ? 'Collected' : o.payStatus }, note);
    // Advance and credit orders are finished once delivered; COD closes after the admin counts the cash.
    if (!cod) get().advance(orderId, 'Completed', {}, o.method === 'advance' ? 'Paid online' : 'Added to credit account');
    if (cod && p.received) {
      const pay: Payment = { id: 'p' + uid(), payNo: payNo(), customerId: o.customerId, orderNo: o.orderNo, amount: p.received, method: 'cod', mode: p.mode ?? 'Cash', status: 'Collected', at: proof.at, ref: p.ref };
      set(st => ({ payments: [pay, ...st.payments] }));
    }
    const c = custOf(o);
    const total = orderTotal(o);
    const short = cod ? total - (p.received ?? 0) : 0;
    if (short > 0 && c) {
      // The unpaid part of a COD bill becomes the customer's dues, so it is never lost.
      const balance = c.outstanding + short;
      set(st => ({
        customers: st.customers.map(x => (x.id === c.id ? { ...x, outstanding: balance } : x)),
        ledger: [{ id: 'l' + uid(), customerId: c.id, type: 'COD balance', ref: `${o.orderNo} short paid`, amount: short, balance, at: proof.at }, ...st.ledger],
      }));
      notify([
        { to: 'admin', icon: 'alert-circle', title: 'COD paid short', body: `${c.name} paid ${rupeeText(p.received ?? 0)} of ${rupeeText(total)} for ${o.orderNo}. ${rupeeText(short)} added to their dues.`, link: { screen: 'AdminCustomer', params: { id: c.id } } },
        { to: 'customer', toId: c.id, icon: 'wallet', title: 'Balance added to your dues', body: `${rupeeText(short)} still to pay for ${o.orderNo}.`, link: { screen: 'Dues' } },
      ]);
    }
    notify([
      { to: 'customer', toId: o.customerId, icon: 'checkmark-circle', title: 'Delivered', body: `${o.orderNo} has been delivered. Thank you!`, link: { screen: 'OrderDetail', params: { id: o.id } } },
      { to: 'agent', toId: c?.agentId, icon: 'checkmark-circle', title: `Delivered to ${c?.name}`, body: o.orderNo, link: { screen: 'AgentCustomer', params: { id: c?.id } } },
    ]);
  },

  failDelivery: (orderId, reason) => {
    const by = staffName(get().me);
    set(s => ({
      orders: s.orders.map(o =>
        o.id === orderId
          ? { ...o, status: 'Packed', deliveryId: undefined, pickedUpAt: undefined, timeline: [...o.timeline, { status: 'Packed', at: now(), note: `Delivery attempt failed: ${reason}. Back at the godown` }] }
          : o),
    }));
    const o = get().orders.find(x => x.id === orderId)!;
    const c = custOf(o);
    notify([
      { to: 'admin', icon: 'alert-circle', title: "Couldn't deliver", body: `${o.orderNo} · ${c?.name}: ${reason}. ${by} is bringing it back.`, link: { screen: 'AdminOrder', params: { id: o.id } } },
      { to: 'godown', icon: 'return-down-back', title: 'Order coming back', body: `${o.orderNo} · ${reason}. Assign delivery again when ready.`, link: { screen: 'GodownOrder', params: { id: o.id } } },
      { to: 'customer', toId: o.customerId, icon: 'alert-circle', title: "We couldn't deliver today", body: `${o.orderNo}: ${reason}. We'll try again soon.`, link: { screen: 'OrderDetail', params: { id: o.id } } },
    ]);
  },

  handOver: () => {
    const s = get();
    const due = cashInHand(s.orders, s.cash, s.me);
    if (!due.length) return null;
    const sub: CashSubmission = { id: 'cs' + uid(), deliveryId: s.me, date: now(), orders: due.map(o => o.orderNo), declared: due.reduce((t, o) => t + (o.proof?.received ?? 0), 0), status: 'Submitted' };
    set({ cash: [sub, ...s.cash] });
    notify([{ to: 'admin', icon: 'cash', title: 'Cash to count', body: `${staffName(s.me)} handed over ${rupeeText(sub.declared)} for ${sub.orders.length} order${sub.orders.length > 1 ? 's' : ''}.`, link: { screen: 'AdminCash' } }]);
    return sub;
  },

  addCustomer: c => {
    const s = get();
    const n = take('customer') ?? Math.max(100, ...s.customers.map(x => Number(x.code.replace(/\D/g, '')))) + 1;
    const cust: Customer = {
      ...c, id: 'c' + uid(), code: 'CUST-' + String(n).padStart(6, '0'), phone: '+91 ' + digits10(c.phone).replace(/(\d{5})(\d{5})/, '$1 $2'),
      creditLimit: 0, outstanding: 0, status: 'Active', joined: now(), agentId: s.me, approval: 'Pending',
    };
    set({ customers: [cust, ...s.customers] });
    notify([{ to: 'admin', icon: 'person-add', title: 'New customer to approve', body: `${cust.name} · added by ${s.agents.find(a => a.id === s.me)?.name ?? s.me} (${s.me})`, link: { screen: 'AdminCustomer', params: { id: cust.id } } }]);
    return cust;
  },
  approveCustomer: (id, creditLimit, godownId) => {
    set(s => ({ customers: s.customers.map(c => (c.id === id ? { ...c, approval: 'Approved', creditLimit, godownId: godownId ?? c.godownId, rejectReason: undefined, reviewedAt: now() } : c)) }));
    const c = get().customers.find(x => x.id === id)!;
    notify([
      { to: 'agent', toId: c.agentId, icon: 'checkmark-circle', title: 'Customer approved', body: `${c.name} can log in now with ${c.phone}.${creditLimit ? ` Credit ${rupeeText(creditLimit)}.` : ''}`, link: { screen: 'AgentCustomer', params: { id } } },
      { to: 'customer', toId: id, icon: 'sparkles', title: 'Welcome to Shambhavi', body: `Your account ${c.code} is ready.${creditLimit ? ` You have ${rupeeText(creditLimit)} credit.` : ''}`, link: { screen: 'Dues' } },
    ]);
  },
  rejectCustomer: (id, reason) => {
    set(s => ({ customers: s.customers.map(c => (c.id === id ? { ...c, approval: 'Rejected', rejectReason: reason, reviewedAt: now() } : c)) }));
    const c = get().customers.find(x => x.id === id)!;
    notify([{ to: 'agent', toId: c.agentId, icon: 'close-circle', title: 'Customer not approved', body: `${c.name}: ${reason}`, link: { screen: 'AgentCustomer', params: { id } } }]);
  },
  setCreditLimit: (id, limit) => {
    set(s => ({ customers: s.customers.map(c => (c.id === id ? { ...c, creditLimit: limit } : c)) }));
    notify([{ to: 'customer', toId: id, icon: 'wallet', title: 'Credit limit updated', body: `Your credit limit is now ${rupeeText(limit)}.`, link: { screen: 'Dues' } }]);
  },
  setCustomerStatus: (id, status) => set(s => ({ customers: s.customers.map(c => (c.id === id ? { ...c, status } : c)) })),

  approveOrder: id => {
    get().advance(id, 'Approved', {}, 'Approved by admin · sent to godown'); charge(id);
    const o = get().orders.find(x => x.id === id)!; const c = custOf(o);
    notify([
      { to: 'godown', icon: 'cube', title: 'New order to pack', body: `${o.orderNo} · ${c?.name} (approved by admin)`, link: { screen: 'GodownOrder', params: { id } } },
      { to: 'customer', toId: o.customerId, icon: 'checkmark-circle', title: 'Order approved', body: `${o.orderNo} is approved and going to the godown.`, link: { screen: 'OrderDetail', params: { id } } },
      { to: 'agent', toId: c?.agentId, icon: 'checkmark-circle', title: `${c?.name}'s order approved`, body: o.orderNo, link: { screen: 'AgentCustomer', params: { id: c?.id } } },
    ]);
  },
  rejectOrder: (id, reason) => {
    get().advance(id, 'Rejected', {}, reason);
    const o = get().orders.find(x => x.id === id)!; const c = custOf(o);
    notify([
      { to: 'customer', toId: o.customerId, icon: 'close-circle', title: 'Order not approved', body: `${o.orderNo}: ${reason}`, link: { screen: 'OrderDetail', params: { id } } },
      { to: 'agent', toId: c?.agentId, icon: 'close-circle', title: `${c?.name}'s order not approved`, body: `${o.orderNo}: ${reason}`, link: { screen: 'AgentCustomer', params: { id: c?.id } } },
    ]);
  },
  adminCancel: (id, reason) => {
    const o = get().orders.find(x => x.id === id)!;
    uncharge(id);
    restock(o, `Cancelled: ${reason}`);
    get().advance(id, 'Cancelled', { payStatus: o.payStatus === 'Paid' ? 'Refunded' : o.payStatus }, `Cancelled by admin: ${reason}`);
    const c = custOf(o);
    notify([
      { to: 'customer', toId: o.customerId, icon: 'close-circle', title: 'Order cancelled', body: `${o.orderNo}: ${reason}`, link: { screen: 'OrderDetail', params: { id } } },
      { to: 'godown', icon: 'close-circle', title: 'Order cancelled, do not pack', body: `${o.orderNo} · ${c?.name}`, link: { screen: 'GodownOrder', params: { id } } },
      ...(o.deliveryId ? [{ to: 'delivery' as Role, toId: o.deliveryId, icon: 'close-circle', title: 'Delivery cancelled', body: `${o.orderNo} · ${c?.name}. Don't pick it up.` }] : []),
      { to: 'agent', toId: c?.agentId, icon: 'close-circle', title: `${c?.name}'s order cancelled`, body: o.orderNo, link: { screen: 'AgentCustomer', params: { id: c?.id } } },
    ]);
  },
  recallToGodown: (id, reason) => {
    const o = get().orders.find(x => x.id === id)!;
    const who = o.deliveryId;
    set(s => ({ orders: s.orders.map(x => (x.id === id ? { ...x, status: 'Packed', deliveryId: undefined, pickedUpAt: undefined, timeline: [...x.timeline, { status: 'Packed' as OrderStatus, at: now(), note: `Recalled to godown by admin: ${reason}` }] } : x)) }));
    notify([
      ...(who ? [{ to: 'delivery' as Role, toId: who, icon: 'return-down-back', title: 'Bring this order back', body: `${o.orderNo}: ${reason}. Return it to the godown.` }] : []),
      { to: 'godown', icon: 'return-down-back', title: 'Order recalled', body: `${o.orderNo} is coming back: ${reason}`, link: { screen: 'GodownOrder', params: { id } } },
    ]);
  },
  sendBackUnpicked: deliveryId => {
    const list = get().orders.filter(o => o.deliveryId === deliveryId && o.status === 'Assigned for Delivery' && !o.pickedUpAt);
    list.forEach(o => set(s => ({ orders: s.orders.map(x => (x.id === o.id ? { ...x, status: 'Packed', deliveryId: undefined, timeline: [...x.timeline, { status: 'Packed' as OrderStatus, at: now(), note: 'Delivery person removed · assign again' }] } : x)) })));
    if (list.length) notify([{ to: 'godown', toId: list[0].godownId, icon: 'bicycle', title: `${list.length} order${list.length > 1 ? 's' : ''} need a new delivery person`, body: list.map(o => o.orderNo).join(', ') }]);
    return list.length;
  },
  startProcessing: id => get().advance(id, 'Processing', {}, `${staffName(get().me)}, godown`),
  markPacked: id => {
    const s = get();
    const o = s.orders.find(x => x.id === id)!;
    const g = o.godownId;
    const short = o.lines.map(l => ({ productId: l.productId, kg: l.kg, need: l.qty, have: g ? stockOf(s.stock, g, l.productId, l.kg) : 0 })).filter(x => x.have < x.need);
    if (short.length) {
      // Not enough bags here: don't pack. Tell the admin once so they can move the order to another godown.
      if (!o.stockShort) {
        set(st => ({ orders: st.orders.map(x => (x.id === id ? { ...x, stockShort: now() } : x)) }));
        const gd = s.godowns.find(x => x.id === g);
        notify([{ to: 'admin', icon: 'alert-circle', title: 'Not enough stock to pack', body: `${o.orderNo} at ${gd?.code ?? 'godown'}: ${short.map(x => `${productById(x.productId).name} ${x.kg} kg needs ${x.need}, has ${x.have}`).join('; ')}. Move it to another godown or add stock.`, link: { screen: 'AdminOrder', params: { id } } }]);
      }
      return { ok: false, short };
    }
    const by = staffName(s.me);
    const at = now();
    const moves: StockMove[] = o.lines.map((l, i) => ({ id: `mv${uid()}-${i}`, godownId: g!, productId: l.productId, kg: l.kg, qty: -l.qty, kind: 'Packed', ref: o.orderNo, by, at }));
    set(st => ({ stock: [...moves, ...st.stock], orders: st.orders.map(x => (x.id === id ? { ...x, stockShort: undefined } : x)) }));
    get().advance(id, 'Packed', {}, 'Packed and invoiced');
    checkLow(g!, o.lines.map(l => [l.productId, l.kg] as [string, PackSize]));
    return { ok: true, short: [] };
  },
  assignDelivery: (id, deliveryId) => {
    const d = get().staff.find(x => x.id === deliveryId)!;
    const o = get().orders.find(x => x.id === id)!;
    if (o.status === 'Assigned for Delivery') {
      set(s => ({ orders: s.orders.map(x => (x.id === id ? { ...x, deliveryId, pickedUpAt: undefined, timeline: [...x.timeline, { status: 'Assigned for Delivery' as OrderStatus, at: now(), note: `Reassigned to ${d.name} · ${d.vehicle}` }] } : x)) }));
    } else get().advance(id, 'Assigned for Delivery', { deliveryId }, `${d.name} · ${d.vehicle}`);
    const o2 = get().orders.find(x => x.id === id)!; const c = custOf(o2);
    notify([
      { to: 'delivery', toId: deliveryId, icon: 'bicycle', title: 'New delivery for you', body: `${o2.orderNo} · ${c?.name} · ${c?.area}. Pick it up from the godown.`, link: { screen: 'Delivery', params: { id } } },
      ...(o.status === 'Assigned for Delivery' && o.deliveryId && o.deliveryId !== deliveryId ? [{ to: 'delivery' as Role, toId: o.deliveryId, icon: 'swap-horizontal', title: 'Delivery moved to someone else', body: `${o2.orderNo} is now with ${d.name}.` }] : []),
      { to: 'customer', toId: o2.customerId, icon: 'cube', title: 'Packed and ready', body: `${o2.orderNo} is packed. ${d.name} will bring it to you.`, link: { screen: 'OrderDetail', params: { id } } },
    ]);
  },

  recordPayment: (customerId, amount, mode, ref) => {
    const s = get();
    const c = s.customers.find(x => x.id === customerId)!;
    const balance = Math.max(0, c.outstanding - amount);
    const at = now();
    const pay: Payment = { id: 'p' + uid(), payNo: payNo(), customerId, amount, method: 'repayment', mode, status: 'Received', at, ref };
    set({
      payments: [pay, ...s.payments],
      customers: s.customers.map(x => (x.id === customerId ? { ...x, outstanding: balance } : x)),
      ledger: [{ id: 'l' + uid(), customerId, type: 'Repayment', ref: pay.payNo, amount: -amount, balance, at }, ...s.ledger],
    });
    notify([{ to: 'customer', toId: customerId, icon: 'checkmark-circle', title: 'Payment received', body: `${rupeeText(amount)} by ${mode}. Thank you! Dues now ${rupeeText(balance)}.`, link: { screen: 'Payments' } }]);
  },

  verifyCash: (submissionId, counted) => {
    set(s => {
      const sub = s.cash.find(c => c.id === submissionId)!;
      const ok = counted === sub.declared;
      return {
        cash: s.cash.map(c => (c.id === submissionId ? { ...c, verified: counted, status: ok ? 'Verified' : 'Mismatch' } : c)),
        orders: s.orders.map(o => (sub.orders.includes(o.orderNo) && o.status === 'Delivered'
          ? { ...o, status: 'Completed', payStatus: 'Verified', timeline: [...o.timeline, { status: 'Completed' as OrderStatus, at: now(), note: ok ? 'Cash checked by admin' : 'Cash checked by admin · difference noted' }] } : o)),
        payments: s.payments.map(p => (p.orderNo && sub.orders.includes(p.orderNo) && p.method === 'cod' ? { ...p, status: 'Verified' } : p)),
      };
    });
    const sub = get().cash.find(c => c.id === submissionId)!;
    notify([{ to: 'delivery', toId: sub.deliveryId, icon: sub.status === 'Verified' ? 'checkmark-circle' : 'alert-circle',
      title: sub.status === 'Verified' ? 'Cash checked · all correct' : 'Cash checked · difference found',
      body: sub.status === 'Verified' ? `${rupeeText(counted)} counted by admin.` : `You said ${rupeeText(sub.declared)}, admin counted ${rupeeText(counted)}.`, link: { screen: 'DeliveryTabs', params: { screen: 'Cash' } } }]);
  },
  resolveCash: (id, how) => {
    set(s => ({ cash: s.cash.map(c => (c.id === id ? { ...c, resolution: how } : c)) }));
    const sub = get().cash.find(c => c.id === id)!;
    const diff = sub.declared - (sub.verified ?? sub.declared);
    if (how === 'Recover') notify([{ to: 'delivery', toId: sub.deliveryId, icon: 'cash', title: `Please pay ${rupeeText(diff)} to the admin`, body: 'The cash you handed over was short.', link: { screen: 'DeliveryTabs', params: { screen: 'Cash' } } }]);
  },
  markRecovered: id => set(s => ({ cash: s.cash.map(c => (c.id === id ? { ...c, recovered: true } : c)) })),

  requestCredit: (amount, reason) => {
    const s = get();
    const c = s.customers.find(x => x.id === s.me)!;
    const r: CreditRequest = { id: 'cr' + uid(), customerId: c.id, amount, reason, at: now(), status: 'Pending' };
    set({ creditRequests: [r, ...s.creditRequests] });
    notify([{ to: 'admin', icon: 'trending-up', title: 'Credit limit request', body: `${c.name} wants ${rupeeText(amount)} (now ${rupeeText(c.creditLimit)})${reason ? `: ${reason}` : ''}`, link: { screen: 'AdminCustomer', params: { id: c.id } } }]);
  },
  resolveCredit: (id, approve) => {
    const r = get().creditRequests.find(x => x.id === id)!;
    set(s => ({ creditRequests: s.creditRequests.map(x => (x.id === id ? { ...x, status: approve ? 'Approved' : 'Declined' } : x)) }));
    if (approve) get().setCreditLimit(r.customerId, r.amount);
    else notify([{ to: 'customer', toId: r.customerId, icon: 'close-circle', title: 'Credit request not approved', body: `Your limit stays the same. Call the mill to talk about it.`, link: { screen: 'Dues' } }]);
  },
  requestDeletion: () => {
    const s = get();
    set({ customers: s.customers.map(c => (c.id === s.me ? { ...c, deleteRequestedAt: now() } : c)) });
    const c = s.customers.find(x => x.id === s.me)!;
    notify([{ to: 'admin', icon: 'trash', title: 'Account deletion request', body: `${c.name} (${c.code}) asked to delete their account.`, link: { screen: 'AdminCustomer', params: { id: c.id } } }]);
  },
  saveGodown: g => {
    const s = get();
    if (g.id) {
      const upd = { ...s.godowns.find(x => x.id === g.id)!, ...g } as Godown;
      set({ godowns: s.godowns.map(x => (x.id === g.id ? upd : x)) });
      return upd;
    }
    const n = take('godown') ?? Math.max(0, ...s.godowns.map(x => Number(x.code.replace(/\D/g, '')))) + 1;
    const created: Godown = { ...g, id: 'g' + uid(), code: 'GD' + String(n).padStart(3, '0'), joined: now(), active: false };
    set({ godowns: [...s.godowns, created] });
    return created;
  },
  addStock: (godownId, items, note) => {
    const by = staffName(get().me), at = now();
    const moves: StockMove[] = items.filter(i => i.qty > 0).map((i, k) => ({ id: `mv${uid()}-${k}`, godownId, productId: i.productId, kg: i.kg, qty: i.qty, kind: 'Received', note: note || 'Received from mill', by, at }));
    set(s => ({ stock: [...moves, ...s.stock] }));
  },
  adjustStock: (godownId, productId, kg, qty, reason) => {
    const mv: StockMove = { id: `mv${uid()}`, godownId, productId, kg, qty, kind: 'Adjusted', note: reason, by: staffName(get().me), at: now() };
    set(s => ({ stock: [mv, ...s.stock] }));
    if (qty < 0) checkLow(godownId, [[productId, kg]]);
  },
  setMinLevel: (godownId, productId, kg, level) => set(s => ({ minLevels: { ...s.minLevels, [`${godownId}|${productId}|${kg}`]: level } })),
  moveOrderGodown: (orderId, godownId) => {
    const s = get();
    const o = s.orders.find(x => x.id === orderId)!;
    const from = s.godowns.find(g => g.id === o.godownId), to = s.godowns.find(g => g.id === godownId)!;
    set({ orders: s.orders.map(x => (x.id === orderId ? { ...x, godownId, stockShort: undefined, status: x.status === 'Processing' ? 'Order Placed' : x.status, timeline: [...x.timeline, { status: x.status === 'Processing' ? 'Order Placed' as OrderStatus : x.status, at: now(), note: `Moved from ${from?.code ?? '-'} to ${to.code} by admin` }] } : x)) });
    const c = custOf(o);
    notify([
      { to: 'godown', toId: godownId, icon: 'cube', title: 'Order moved to your godown', body: `${o.orderNo} · ${c?.name}. Please pack it.`, link: { screen: 'GodownOrder', params: { id: orderId } } },
      ...(from ? [{ to: 'godown' as Role, toId: from.id, icon: 'swap-horizontal', title: 'Order moved to another godown', body: `${o.orderNo} will be packed at ${to.code}. Nothing to do.` }] : []),
    ]);
  },
  setCustomerGodown: (customerId, godownId) => set(s => ({ customers: s.customers.map(c => (c.id === customerId ? { ...c, godownId } : c)) })),

  readNote: id => set(s => ({ notes: s.notes.map(n => (n.id === id ? { ...n, read: true } : n)) })),
  readAll: () => set(s => ({ notes: s.notes.map(n => (isMine(n, s.role, s.me) ? { ...n, read: true } : n)) })),

  saveStaff: st => {
    const s = get();
    if (st.id) {
      const upd = { ...s.staff.find(x => x.id === st.id)!, ...st } as Staff;
      set({ staff: s.staff.map(x => (x.id === st.id ? upd : x)) });
      return upd;
    }
    const pre = st.role === 'delivery' ? 'a' : st.role === 'godown' ? 's' : 'ad';
    const created: Staff = { ...st, id: pre + uid() } as Staff;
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

const custOf = (o: Order) => useStore.getState().customers.find(c => c.id === o.customerId);
let noteSeq = 0;
// Notifications for every role. Admin and Godown messages go to everyone in that role; others go to one person.
function notify(list: { to: Role; toId?: string; title: string; body: string; icon: string; link?: { screen: string; params?: any } }[]) {
  const at = now();
  const orders = useStore.getState().orders;
  // A godown message goes to the godown that holds that order (resolved from the order it links to).
  const withGodown = list.map(n => (n.to === 'godown' && !n.toId && n.link?.params?.id ? { ...n, toId: orders.find(o => o.id === n.link!.params.id)?.godownId } : n));
  const notes: Note[] = withGodown.filter(n => n.to === 'admin' || n.toId).map(n => ({ ...n, id: 'n' + uid() + '-' + noteSeq++, at, read: false }));
  if (notes.length) useStore.setState(s => ({ notes: [...notes, ...s.notes] }));
}
export const isMine = (n: Note, role: Role | null, me: string) =>
  n.to === role && (n.to === 'admin' || (n.to === 'godown' ? n.toId === useStore.getState().staff.find(x => x.id === me)?.godownId : n.toId === me));
export const findStaffByPhone = (role: Role, phone: string) => useStore.getState().staff.find(x => x.role === role && digits10(x.phone) === digits10(phone));
const staffName = (id: string) => useStore.getState().staff.find(x => x.id === id)?.name ?? 'Admin';
export const findStaff = (id?: string) => (id ? useStore.getState().staff.find(x => x.id === id) : undefined);
export const deliveryStaff = (all = false, godownId?: string) => useStore.getState().staff.filter(s => s.role === 'delivery' && (all || s.active !== false) && (!godownId || s.godownId === godownId));

// ---- Stock helpers: stock = sum of movements for one godown, rice and bag size.
export const stockKey = (productId: string, kg: PackSize) => `${productId}|${kg}`;
export const stockOf = (moves: StockMove[], godownId: string, productId: string, kg: PackSize) =>
  moves.reduce((t, m) => (m.godownId === godownId && m.productId === productId && m.kg === kg ? t + m.qty : t), 0);
export const minLevelOf = (levels: Record<string, number>, godownId: string, productId: string, kg: PackSize) => levels[`${godownId}|${productId}|${kg}`] ?? LOW_STOCK_DEFAULT;
export const myGodownId = () => { const s = useStore.getState(); return s.staff.find(x => x.id === s.me)?.godownId; };
// A godown can run only with one active in-charge and at least two active delivery staff.
export const godownTeam = (staff: Staff[], godownId: string) => {
  const incharge = staff.find(x => x.role === 'godown' && x.godownId === godownId && x.active !== false);
  const delivery = staff.filter(x => x.role === 'delivery' && x.godownId === godownId && x.active !== false);
  return { incharge, delivery, ready: !!incharge && delivery.length >= 2 };
};
function checkLow(godownId: string, items: [string, PackSize][]) {
  const s = useStore.getState();
  const g = s.godowns.find(x => x.id === godownId);
  const low = items.filter(([p, kg]) => { const have = stockOf(s.stock, godownId, p, kg); return have < minLevelOf(s.minLevels, godownId, p, kg); });
  if (!low.length) return;
  const text = low.map(([p, kg]) => `${productById(p).name} ${kg} kg: ${stockOf(s.stock, godownId, p, kg)} bags`).join(', ');
  notify([
    { to: 'admin', icon: 'warning', title: `Low stock at ${g?.code}`, body: text, link: { screen: 'StockReport', params: { godownId } } },
    { to: 'godown', toId: godownId, icon: 'warning', title: 'Low stock', body: `${text}. Ask for more bags.`, link: { screen: 'GodownTabs', params: { screen: 'Stock' } } },
  ]);
}
// Bags of a packed order that never left go back into that godown's stock.
function restock(o: Order, note: string) {
  const packed = o.timeline.some(t => t.status === 'Packed') && !['Delivered', 'Completed', 'Cancelled', 'Rejected'].includes(o.status);
  if (!packed || !o.godownId) return;
  const by = staffName(useStore.getState().me), at = now();
  const moves: StockMove[] = o.lines.map((l, i) => ({ id: `mv${uid()}-r${i}`, godownId: o.godownId!, productId: l.productId, kg: l.kg, qty: l.qty, kind: 'Returned', ref: o.orderNo, note, by, at }));
  useStore.setState(s => ({ stock: [...moves, ...s.stock] }));
}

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
    ledger: [{ id: 'l' + uid(), customerId: c.id, type: 'Credit purchase', ref: o.orderNo, amount: amt, balance, at: new Date().toISOString() }, ...s.ledger],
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
    ledger: [{ id: 'l' + uid(), customerId: c.id, type: 'Repayment', ref: `${o.orderNo} cancelled`, amount: -amt, balance, at: new Date().toISOString() }, ...s.ledger],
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
