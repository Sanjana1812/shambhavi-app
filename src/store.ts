// App state. In week 2 these actions become Supabase calls; screens won't need to change.
import { create } from 'zustand';
import {
  CUSTOMERS, Customer, Order, OrderStatus, PackSize, PaymentMethod, SEED_CASH, SEED_LEDGER,
  SEED_ORDERS, SEED_PAYMENTS, CashSubmission, LedgerEntry, Payment, productById, priceOf, orderTotal,
} from './data';

export type Role = 'customer' | 'godown' | 'delivery' | 'admin';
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
  cash: CashSubmission[];
  toast: { id: number; productId: string; kg: PackSize; qty: number } | null;
  hideToast: () => void;
  login: (role: Role, phone: string) => void;
  logout: () => void;
  addToCart: (productId: string, kg: PackSize, qty?: number) => void;
  setQty: (productId: string, kg: PackSize, qty: number) => void;
  clearCart: () => void;
  placeOrder: (method: PaymentMethod) => Order;
  advance: (orderId: string, status: OrderStatus, patch?: Partial<Order>, note?: string) => void;
  cancelOrder: (orderId: string) => void;
};

let seq = 1052;
let inv = 214;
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
  cash: SEED_CASH,
  toast: null,
  hideToast: () => set({ toast: null }),

  login: (role, phone) =>
    set({ role, phone, me: role === 'customer' ? 'c1' : role === 'delivery' ? 'a1' : role === 'godown' ? 's1' : 'ad' }),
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

  cancelOrder: orderId =>
    set(s => ({
      orders: s.orders.map(o =>
        o.id === orderId
          ? { ...o, status: 'Cancelled', payStatus: o.payStatus === 'Paid' ? 'Refunded' : o.payStatus, timeline: [...o.timeline, { status: 'Cancelled', at: now(), note: 'Cancelled by customer' }] }
          : o),
    })),
}));

export const cartCount = (c: CartLine[]) => c.reduce((s, l) => s + l.qty, 0);
export const cartTotal = (c: CartLine[]) =>
  c.reduce((s, l) => s + priceOf(productById(l.productId), l.kg) * l.qty, 0);
