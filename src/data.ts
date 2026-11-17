// Catalogue and sample data. Prices are SAMPLE values until the client confirms real ones.
import { ImageSourcePropType } from 'react-native';

export type PackSize = 5 | 10 | 26;
export type Product = {
  id: string;
  name: string;
  family: 'RNR' | 'Sona Masoori' | 'Basmati';
  type: 'Raw Rice' | 'Steam Rice' | 'Flagship';
  tagline: string;
  description: string;
  bestFor: string;
  image: ImageSourcePropType;
  perKg: number;
  flagship?: boolean;
};

export const PACKS: PackSize[] = [5, 10, 26];

export const PRODUCTS: Product[] = [
  {
    id: 'rnr-raw',
    name: 'RNR Raw Rice',
    family: 'RNR',
    type: 'Raw Rice',
    tagline: 'Light & Soft',
    description:
      'RNR Raw Rice is milled without parboiling, so the grain cooks soft and light with a clean, mild taste. A comfortable everyday rice for plain steamed rice with dal, sambar or curry.',
    bestFor: 'Daily meals, plain steamed rice, dal and curries',
    image: require('../assets/img/p1.png'),
    perKg: 52,
  },
  {
    id: 'rnr-steam',
    name: 'RNR Steam Rice',
    family: 'RNR',
    type: 'Steam Rice',
    tagline: 'Soft & Fluffy',
    description:
      'RNR Steam Rice is parboiled: the paddy is steamed before milling, which locks in nutrients and gives a sturdy, slender grain that cooks up soft, fluffy and separate.',
    bestFor: 'Daily meals, sambar rice, pulihora, family kitchens',
    image: require('../assets/img/p2.png'),
    perKg: 56,
  },
  {
    id: 'sona-raw',
    name: 'Sona Raw Rice',
    family: 'Sona Masoori',
    type: 'Raw Rice',
    tagline: 'Light & Soft',
    description:
      'Sona Masoori is a lightweight, medium-grain rice and a staple in kitchens from Andhra Pradesh to Tamil Nadu. Small, slightly round grains that cook up soft with a mild flavour.',
    bestFor: 'Daily meals, curd rice, lemon rice',
    image: require('../assets/img/p3.png'),
    perKg: 62,
  },
  {
    id: 'sona-steam',
    name: 'Sona Steam Rice',
    family: 'Sona Masoori',
    type: 'Steam Rice',
    tagline: 'Firm & Fluffy',
    description:
      'Parboiled Sona Masoori: steamed before milling, which locks in nutrients and gives a firmer grain that cooks up fluffy, separate and hard to overcook.',
    bestFor: 'Daily meals, sambar rice, lemon rice, biryani',
    image: require('../assets/img/p4.png'),
    perKg: 66,
  },
  {
    id: 'basmati',
    name: 'Classic Basmati',
    family: 'Basmati',
    type: 'Flagship',
    tagline: 'Gold Standard, Perfectly Aged',
    description:
      'Our naturally aged flagship basmati. Extra-long grains that stay separate and fragrant, worth the wait. Every pack is sealed at the mill so the aroma stays intact.',
    bestFor: 'Biryani, celebrations, festive feasts',
    image: require('../assets/img/p5.png'),
    perKg: 128,
    flagship: true,
  },
];

export const ART = {
  vine: require('../assets/img/k1.png'),
  vine2: require('../assets/img/k2.png'),
  kolam: require('../assets/img/s1.png'),
};

// Bigger packs are cheaper per kg. Rounded to the nearest ₹5.
export const priceOf = (p: Product, kg: PackSize) => {
  const factor = kg === 5 ? 1 : kg === 10 ? 0.98 : 0.95;
  return Math.round((p.perKg * kg * factor) / 5) * 5;
};
// Pre-packaged, labelled rice up to 25 kg attracts 5% GST; a 26 kg pack does not.
export const gstRate = (kg: PackSize) => (kg <= 25 ? 0.05 : 0);

export const productById = (id: string) => PRODUCTS.find(p => p.id === id)!;

export type PaymentMethod = 'advance' | 'cod' | 'credit';
export const PAY_LABEL: Record<PaymentMethod, string> = {
  advance: 'Advance Payment',
  cod: 'Cash on Delivery',
  credit: 'Credit',
};

export type OrderStatus =
  | 'Order Placed'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Processing'
  | 'Packed'
  | 'Assigned for Delivery'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled';

export type PaymentStatus = 'Unpaid' | 'Paid' | 'Collected' | 'Verified' | 'On Credit' | 'Settled' | 'Refunded';

export type OrderLine = { productId: string; kg: PackSize; qty: number; price: number };
export type TimelineEntry = { status: OrderStatus; at: string; note?: string };
export type Order = {
  id: string;
  orderNo: string;
  customerId: string;
  placedAt: string;
  lines: OrderLine[];
  method: PaymentMethod;
  status: OrderStatus;
  payStatus: PaymentStatus;
  invoiceNo?: string;
  deliveryId?: string;
  timeline: TimelineEntry[];
  address: string;
  pickedUpAt?: string;
  proof?: DeliveryProof;
  charged?: boolean; // credit amount added to the customer's outstanding
};
export type DeliveryProof = { photo?: string; signature?: string[]; received?: number; mode?: 'Cash' | 'UPI'; ref?: string; at: string };

export type Customer = {
  id: string;
  code: string;
  name: string;
  owner: string;
  phone: string;
  address: string;
  gstin?: string;
  creditLimit: number;
  outstanding: number;
  status: 'Active' | 'Blocked' | 'Inactive';
  joined: string;
  area: string;
  agentId: string;          // the Agent who added this customer
  approval: Approval;       // customers can log in only when Approved
  rejectReason?: string;
  reviewedAt?: string;
  notes?: string;
};
export type Approval = 'Pending' | 'Approved' | 'Rejected';

// Agents are field staff who add customers. Admin creates and manages them.
export type Agent = { id: string; name: string; phone: string; area: string; active: boolean; joined: string };
export const AGENTS: Agent[] = [
  { id: 'AG1', name: 'Suresh Naik', phone: '+91 98861 10001', area: 'Gandhi Nagar', active: true, joined: '2026-04-02' },
  { id: 'AG2', name: 'Pavithra K', phone: '+91 98861 10002', area: 'Saraswathipuram', active: true, joined: '2026-04-15' },
  { id: 'AG3', name: 'Mohan Das', phone: '+91 98861 10003', area: 'Hunsur Road', active: true, joined: '2026-05-08' },
  { id: 'AG4', name: 'Deepa R', phone: '+91 98861 10004', area: 'Vidyaranyapuram', active: true, joined: '2026-06-20' },
  { id: 'AG5', name: 'Imran Pasha', phone: '+91 98861 10005', area: 'Kuvempunagar', active: false, joined: '2026-03-11' },
];
export const AREAS = ['Gandhi Nagar', 'Saraswathipuram', 'Hunsur Road', 'Vidyaranyapuram', 'Kuvempunagar', 'Vijayanagar', 'Jayalakshmipuram'];
export const digits10 = (p: string) => p.replace(/\D/g, '').slice(-10);

export const CUSTOMERS: Customer[] = [
  { id: 'c1', code: 'CUST-000123', name: 'Sri Lakshmi Kirana Stores', owner: 'Ramesh Kumar', phone: '+91 98480 12345', address: '12-4-56, Gandhi Nagar, Mysuru – 570001', gstin: '29ABCDE1234F1Z5', creditLimit: 50000, outstanding: 18450, status: 'Active', joined: '2026-06-12', area: 'Gandhi Nagar', agentId: 'AG1', approval: 'Approved' },
  { id: 'c2', code: 'CUST-000124', name: 'Annapurna Caterers', owner: 'Suma Rao', phone: '+91 99001 22334', address: '88, Saraswathipuram, Mysuru – 570009', creditLimit: 120000, outstanding: 64200, status: 'Active', joined: '2026-07-02', area: 'Saraswathipuram', agentId: 'AG2', approval: 'Approved' },
  { id: 'c3', code: 'CUST-000125', name: 'Hotel Mayura', owner: 'Prakash Shetty', phone: '+91 97404 55667', address: 'Hunsur Road, Mysuru – 570017', gstin: '29PQRST5678K1Z2', creditLimit: 80000, outstanding: 0, status: 'Active', joined: '2026-08-19', area: 'Hunsur Road', agentId: 'AG3', approval: 'Approved' },
  { id: 'c4', code: 'CUST-000126', name: 'Venkateshwara Provisions', owner: 'Anil Gowda', phone: '+91 96860 77889', address: 'Vidyaranyapuram, Mysuru – 570008', creditLimit: 0, outstanding: 0, status: 'Active', joined: '2026-10-03', area: 'Vidyaranyapuram', agentId: 'AG4', approval: 'Approved' },
  { id: 'c5', code: 'CUST-000127', name: 'Kaveri Mess', owner: 'Latha N', phone: '+91 90089 99001', address: 'Kuvempunagar, Mysuru – 570023', creditLimit: 30000, outstanding: 31200, status: 'Blocked', joined: '2026-05-21', area: 'Kuvempunagar', agentId: 'AG1', approval: 'Approved' },
  { id: 'c6', code: 'CUST-000128', name: 'Sri Ganesh Stores', owner: 'Nagaraj B', phone: '+91 97311 44556', address: '45, 2nd Main, Vijayanagar, Mysuru – 570017', creditLimit: 0, outstanding: 0, status: 'Active', joined: '2026-11-16', area: 'Vijayanagar', agentId: 'AG1', approval: 'Pending', notes: 'Wants 26 kg Sona Masoori weekly' },
  { id: 'c7', code: 'CUST-000129', name: 'Udupi Grand Hotel', owner: 'Shankar Bhat', phone: '+91 99641 22110', address: 'Dhanvanthri Road, Jayalakshmipuram, Mysuru – 570012', gstin: '29LMNOP4321Q1Z8', creditLimit: 0, outstanding: 0, status: 'Active', joined: '2026-11-17', area: 'Jayalakshmipuram', agentId: 'AG2', approval: 'Pending' },
  { id: 'c8', code: 'CUST-000130', name: 'Royal Mess', owner: 'Ashok V', phone: '+91 90190 33445', address: 'Bogadi Road, Mysuru – 570026', creditLimit: 0, outstanding: 0, status: 'Active', joined: '2026-11-12', area: 'Hunsur Road', agentId: 'AG3', approval: 'Rejected', rejectReason: 'Address could not be verified', reviewedAt: '2026-11-13T11:00:00+05:30' },
];

export type Staff = { id: string; name: string; phone: string; role: 'godown' | 'delivery' | 'admin'; vehicle?: string; active?: boolean };
export const STAFF: Staff[] = [
  { id: 's1', name: 'Manjunath', phone: '+91 98450 11111', role: 'godown' },
  { id: 'a1', name: 'Ravi', phone: '+91 98450 22222', role: 'delivery', vehicle: 'KA-09-AB-1234' },
  { id: 'a2', name: 'Kiran', phone: '+91 98450 33333', role: 'delivery', vehicle: 'KA-09-CD-5678' },
  { id: 'ad', name: 'Admin', phone: '+91 98450 00000', role: 'admin' },
];

const t = (d: string) => new Date(d).toISOString();
const addr = (cid: string) => CUSTOMERS.find(c => c.id === cid)!.address;

export const SEED_ORDERS: Order[] = [
  {
    id: 'o1', orderNo: 'SO-1048', customerId: 'c1', placedAt: t('2026-11-13T10:20:00+05:30'),
    lines: [{ productId: 'sona-raw', kg: 26, qty: 4, price: 1530 }, { productId: 'basmati', kg: 10, qty: 2, price: 1255 }],
    method: 'credit', charged: true, status: 'Out for Delivery', payStatus: 'On Credit', invoiceNo: 'INV/2026-27/00212', deliveryId: 'a1', address: addr('c1'),
    timeline: [
      { status: 'Order Placed', at: t('2026-11-13T10:20:00+05:30') },
      { status: 'Processing', at: t('2026-11-13T11:05:00+05:30') },
      { status: 'Packed', at: t('2026-11-13T15:40:00+05:30') },
      { status: 'Assigned for Delivery', at: t('2026-11-13T16:10:00+05:30'), note: 'Ravi · KA-09-AB-1234' },
      { status: 'Out for Delivery', at: t('2026-11-14T09:15:00+05:30') },
    ],
  },
  {
    id: 'o2', orderNo: 'SO-1041', customerId: 'c1', placedAt: t('2026-11-08T09:00:00+05:30'),
    lines: [{ productId: 'rnr-steam', kg: 26, qty: 6, price: 1385 }],
    method: 'cod', status: 'Completed', payStatus: 'Verified', invoiceNo: 'INV/2026-27/00198', deliveryId: 'a2', address: addr('c1'),
    timeline: [
      { status: 'Order Placed', at: t('2026-11-08T09:00:00+05:30') },
      { status: 'Processing', at: t('2026-11-08T09:40:00+05:30') },
      { status: 'Packed', at: t('2026-11-08T12:30:00+05:30') },
      { status: 'Assigned for Delivery', at: t('2026-11-08T13:00:00+05:30') },
      { status: 'Out for Delivery', at: t('2026-11-08T14:10:00+05:30') },
      { status: 'Delivered', at: t('2026-11-08T16:25:00+05:30'), note: '₹8,310 collected in cash' },
      { status: 'Completed', at: t('2026-11-08T19:00:00+05:30') },
    ],
  },
  {
    id: 'o3', orderNo: 'SO-1033', customerId: 'c1', placedAt: t('2026-10-29T17:30:00+05:30'),
    lines: [{ productId: 'rnr-raw', kg: 10, qty: 10, price: 510 }, { productId: 'sona-steam', kg: 10, qty: 5, price: 645 }],
    method: 'advance', status: 'Completed', payStatus: 'Paid', invoiceNo: 'INV/2026-27/00171', deliveryId: 'a1', address: addr('c1'),
    timeline: [
      { status: 'Order Placed', at: t('2026-10-29T17:30:00+05:30'), note: 'Paid online · UPI' },
      { status: 'Processing', at: t('2026-10-30T09:10:00+05:30') },
      { status: 'Packed', at: t('2026-10-30T11:00:00+05:30') },
      { status: 'Assigned for Delivery', at: t('2026-10-30T11:20:00+05:30') },
      { status: 'Out for Delivery', at: t('2026-10-30T12:00:00+05:30') },
      { status: 'Delivered', at: t('2026-10-30T14:45:00+05:30') },
      { status: 'Completed', at: t('2026-10-30T14:45:00+05:30') },
    ],
  },
  {
    id: 'o4', orderNo: 'SO-1049', customerId: 'c2', placedAt: t('2026-11-14T08:05:00+05:30'),
    lines: [{ productId: 'basmati', kg: 26, qty: 12, price: 3160 }],
    method: 'credit', status: 'Pending Approval', payStatus: 'On Credit', address: addr('c2'),
    timeline: [{ status: 'Order Placed', at: t('2026-11-14T08:05:00+05:30') }, { status: 'Pending Approval', at: t('2026-11-14T08:05:00+05:30'), note: 'Exceeds available credit by ₹22,120' }],
  },
  {
    id: 'o5', orderNo: 'SO-1050', customerId: 'c3', placedAt: t('2026-11-14T08:40:00+05:30'),
    lines: [{ productId: 'sona-raw', kg: 26, qty: 8, price: 1530 }, { productId: 'rnr-raw', kg: 26, qty: 4, price: 1285 }],
    method: 'cod', status: 'Order Placed', payStatus: 'Unpaid', address: addr('c3'),
    timeline: [{ status: 'Order Placed', at: t('2026-11-14T08:40:00+05:30') }],
  },
  {
    id: 'o6', orderNo: 'SO-1047', customerId: 'c4', placedAt: t('2026-11-13T18:10:00+05:30'),
    lines: [{ productId: 'rnr-steam', kg: 10, qty: 10, price: 550 }],
    method: 'advance', status: 'Packed', payStatus: 'Paid', invoiceNo: 'INV/2026-27/00211', address: addr('c4'),
    timeline: [{ status: 'Order Placed', at: t('2026-11-13T18:10:00+05:30') }, { status: 'Processing', at: t('2026-11-14T08:00:00+05:30') }, { status: 'Packed', at: t('2026-11-14T09:00:00+05:30') }],
  },
  {
    id: 'o7', orderNo: 'SO-1046', customerId: 'c3', placedAt: t('2026-11-13T12:00:00+05:30'),
    lines: [{ productId: 'basmati', kg: 26, qty: 3, price: 3160 }],
    method: 'cod', status: 'Delivered', payStatus: 'Collected', invoiceNo: 'INV/2026-27/00209', deliveryId: 'a1', address: addr('c3'),
    timeline: [{ status: 'Order Placed', at: t('2026-11-13T12:00:00+05:30') }, { status: 'Delivered', at: t('2026-11-13T17:30:00+05:30'), note: '₹9,480 collected in cash' }],
    proof: { received: 9480, mode: 'Cash', at: t('2026-11-13T17:30:00+05:30') },
  },
  {
    id: 'o8', orderNo: 'SO-1051', customerId: 'c2', placedAt: t('2026-11-14T09:10:00+05:30'),
    lines: [{ productId: 'sona-steam', kg: 26, qty: 10, price: 1630 }],
    method: 'cod', status: 'Assigned for Delivery', payStatus: 'Unpaid', invoiceNo: 'INV/2026-27/00213', deliveryId: 'a1', address: addr('c2'),
    timeline: [{ status: 'Order Placed', at: t('2026-11-14T09:10:00+05:30') }, { status: 'Processing', at: t('2026-11-14T09:20:00+05:30') }, { status: 'Packed', at: t('2026-11-14T10:00:00+05:30') }, { status: 'Assigned for Delivery', at: t('2026-11-14T10:05:00+05:30') }],
  },
  {
    id: 'o11', orderNo: 'SO-1054', customerId: 'c2', placedAt: t('2026-11-16T18:20:00+05:30'),
    lines: [{ productId: 'basmati', kg: 26, qty: 4, price: 3160 }, { productId: 'sona-steam', kg: 26, qty: 6, price: 1630 }],
    method: 'cod', status: 'Processing', payStatus: 'Unpaid', address: addr('c2'),
    timeline: [{ status: 'Order Placed', at: t('2026-11-16T18:20:00+05:30') }, { status: 'Processing', at: t('2026-11-17T09:10:00+05:30'), note: 'Manjunath, godown' }],
  },
  {
    id: 'o9', orderNo: 'SO-1052', customerId: 'c3', placedAt: t('2026-11-15T17:40:00+05:30'),
    lines: [{ productId: 'rnr-steam', kg: 26, qty: 5, price: 1385 }],
    method: 'advance', status: 'Assigned for Delivery', payStatus: 'Paid', invoiceNo: 'INV/2026-27/00214', deliveryId: 'a1', address: addr('c3'),
    timeline: [{ status: 'Order Placed', at: t('2026-11-15T17:40:00+05:30'), note: 'Paid online · UPI' }, { status: 'Processing', at: t('2026-11-16T08:30:00+05:30') }, { status: 'Packed', at: t('2026-11-16T09:15:00+05:30') }, { status: 'Assigned for Delivery', at: t('2026-11-16T09:30:00+05:30') }],
  },
  {
    id: 'o10', orderNo: 'SO-1053', customerId: 'c4', placedAt: t('2026-11-15T19:05:00+05:30'),
    lines: [{ productId: 'sona-raw', kg: 26, qty: 6, price: 1530 }, { productId: 'rnr-raw', kg: 10, qty: 4, price: 510 }],
    method: 'cod', status: 'Assigned for Delivery', payStatus: 'Unpaid', invoiceNo: 'INV/2026-27/00215', deliveryId: 'a1', address: addr('c4'),
    timeline: [{ status: 'Order Placed', at: t('2026-11-15T19:05:00+05:30') }, { status: 'Processing', at: t('2026-11-16T08:40:00+05:30') }, { status: 'Packed', at: t('2026-11-16T09:20:00+05:30') }, { status: 'Assigned for Delivery', at: t('2026-11-16T09:30:00+05:30') }],
  },
];

export type Payment = { id: string; payNo: string; customerId: string; orderNo?: string; amount: number; method: PaymentMethod | 'repayment'; mode: string; status: string; at: string; ref?: string };
export const SEED_PAYMENTS: Payment[] = [
  { id: 'p1', payNo: 'PAY-3302', customerId: 'c1', orderNo: 'SO-1041', amount: 8310, method: 'cod', mode: 'Cash', status: 'Verified', at: t('2026-11-08T16:25:00+05:30') },
  { id: 'p2', payNo: 'PAY-3288', customerId: 'c1', amount: 15000, method: 'repayment', mode: 'UPI', status: 'Received', at: t('2026-11-02T11:00:00+05:30'), ref: 'UPI 431829904412' },
  { id: 'p3', payNo: 'PAY-3271', customerId: 'c1', orderNo: 'SO-1033', amount: 8325, method: 'advance', mode: 'UPI', status: 'Paid', at: t('2026-10-29T17:31:00+05:30'), ref: 'pay_Ox81kQ2mZ' },
  { id: 'p4', payNo: 'PAY-3240', customerId: 'c1', amount: 10000, method: 'repayment', mode: 'Cash', status: 'Received', at: t('2026-10-15T10:00:00+05:30') },
];

export type LedgerEntry = { id: string; customerId: string; type: 'Credit purchase' | 'Repayment'; ref: string; amount: number; balance: number; at: string };
export const SEED_LEDGER: LedgerEntry[] = [
  { id: 'l1', customerId: 'c1', type: 'Credit purchase', ref: 'SO-1048', amount: 8630, balance: 18450, at: t('2026-11-13T15:40:00+05:30') },
  { id: 'l2', customerId: 'c1', type: 'Repayment', ref: 'PAY-3288', amount: -15000, balance: 9820, at: t('2026-11-02T11:00:00+05:30') },
  { id: 'l3', customerId: 'c1', type: 'Credit purchase', ref: 'SO-1022', amount: 12520, balance: 24820, at: t('2026-10-20T12:00:00+05:30') },
  { id: 'l4', customerId: 'c1', type: 'Repayment', ref: 'PAY-3240', amount: -10000, balance: 12300, at: t('2026-10-15T10:00:00+05:30') },
];

export type CashSubmission = { id: string; deliveryId: string; date: string; orders: string[]; declared: number; verified?: number; status: 'Submitted' | 'Verified' | 'Mismatch' };
export const SEED_CASH: CashSubmission[] = [
  { id: 'cs1', deliveryId: 'a2', date: t('2026-11-08T19:00:00+05:30'), orders: ['SO-1041'], declared: 8310, verified: 8310, status: 'Verified' },
  { id: 'cs2', deliveryId: 'a1', date: t('2026-11-12T19:10:00+05:30'), orders: ['SO-1039', 'SO-1040'], declared: 21450, verified: 21250, status: 'Mismatch' },
];

export const BANNERS = [
  { title: 'Perfectly Aged Rice', sub: 'Milled in Mysuru, rested to age naturally', product: 'basmati' },
  { title: 'Sona Masoori', sub: 'The South Indian everyday staple', product: 'sona-raw' },
  { title: 'Steam Rice', sub: 'Fluffy, separate, hard to overcook', product: 'rnr-steam' },
];

export const lineTotal = (l: OrderLine) => l.price * l.qty;
export const orderTotal = (o: Pick<Order, 'lines'>) => o.lines.reduce((s, l) => s + lineTotal(l), 0);
export const orderTax = (o: Pick<Order, 'lines'>) =>
  o.lines.reduce((s, l) => { const r = gstRate(l.kg); return s + (lineTotal(l) * r) / (1 + r); }, 0);
export const orderKg = (o: Pick<Order, 'lines'>) => o.lines.reduce((s, l) => s + l.kg * l.qty, 0);
