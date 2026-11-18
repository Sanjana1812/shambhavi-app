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
  godownId?: string; // the godown that packs and delivers this order
  stockShort?: string; // set when the godown could not pack it for lack of bags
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
  deleteRequestedAt?: string;
  godownId?: string;        // the godown that serves this shop (set by admin at approval)
};
export type Approval = 'Pending' | 'Approved' | 'Rejected';

// Agents are field staff who add customers. Admin creates and manages them.
export type Agent = { id: string; name: string; phone: string; area: string; active: boolean; joined: string };
export const AGENTS: Agent[] = [
  { id: 'AG1', name: 'Suresh Naik', phone: '+91 98861 10001', area: 'Gandhi Nagar', active: true, joined: '2026-11-17T09:00:00+05:30' },
];
export const AREAS = ['Gandhi Nagar', 'Saraswathipuram', 'Hunsur Road', 'Vidyaranyapuram', 'Kuvempunagar', 'Vijayanagar', 'Jayalakshmipuram'];
export const digits10 = (p: string) => p.replace(/\D/g, '').slice(-10);

// One ready-made test shop, already approved, served by GD001.
export const CUSTOMERS: Customer[] = [
  { id: 'c1', code: 'CUST-000101', name: 'Sri Lakshmi Kirana Stores', owner: 'Ramesh Kumar', phone: '+91 98480 12345', address: '12-4-56, Gandhi Nagar, Mysuru 570001', creditLimit: 50000, outstanding: 0, status: 'Active', joined: '2026-11-17T09:30:00+05:30', area: 'Gandhi Nagar', agentId: 'AG1', approval: 'Approved', reviewedAt: '2026-11-17T09:40:00+05:30', godownId: 'g1' },
];

// Godowns. Each has its own stock, one in-charge and at least two delivery staff.
export type Godown = { id: string; code: string; name: string; address: string; active: boolean; joined: string };
export const GODOWNS: Godown[] = [
  { id: 'g1', code: 'GD001', name: 'Mysuru Main Godown', address: 'Industrial Area, Hebbal, Mysuru', active: true, joined: '2026-11-17T08:00:00+05:30' },
  { id: 'g2', code: 'GD002', name: 'Hunsur Road Godown', address: 'Hunsur Road, Mysuru', active: true, joined: '2026-11-17T08:00:00+05:30' },
];

// Stock is never stored as a number: it is the sum of these movements, per godown, rice and bag size.
export type StockKind = 'Opening' | 'Received' | 'Packed' | 'Returned' | 'Adjusted';
export type StockMove = { id: string; godownId: string; productId: string; kg: PackSize; qty: number; kind: StockKind; ref?: string; note?: string; by: string; at: string };
export const LOW_STOCK_DEFAULT = 20; // bags
const OPEN_AT = '2026-11-17T08:00:00+05:30';
const opening = (godownId: string, bags: Record<string, [number, number, number]>): StockMove[] =>
  Object.entries(bags).flatMap(([productId, q]) => ([5, 10, 26] as PackSize[]).map((kg, i) => ({ id: `op-${godownId}-${productId}-${kg}`, godownId, productId, kg, qty: q[i], kind: 'Opening' as StockKind, note: 'Opening stock', by: 'Admin', at: OPEN_AT })));
export const SEED_STOCK: StockMove[] = [
  ...opening('g1', { 'rnr-raw': [60, 50, 120], 'rnr-steam': [40, 40, 90], 'sona-raw': [60, 45, 110], 'sona-steam': [35, 30, 80], basmati: [30, 25, 40] }),
  ...opening('g2', { 'rnr-raw': [30, 25, 60], 'rnr-steam': [20, 15, 45], 'sona-raw': [25, 20, 50], 'sona-steam': [15, 12, 30], basmati: [12, 10, 18] }),
];

export type Staff = { id: string; name: string; phone: string; role: 'godown' | 'delivery' | 'admin'; vehicle?: string; active?: boolean; godownId?: string };
// Ready-made test people: one in-charge and two delivery staff for each godown.
export const ADMIN_PHONE = '+91 98450 00000';
export const STAFF: Staff[] = [
  { id: 'ad', name: 'Admin', phone: ADMIN_PHONE, role: 'admin', active: true },
  { id: 's1', name: 'Manjunath', phone: '+91 98450 11111', role: 'godown', active: true, godownId: 'g1' },
  { id: 'a1', name: 'Ravi', phone: '+91 98450 22222', role: 'delivery', vehicle: 'KA-09-AB-1234', active: true, godownId: 'g1' },
  { id: 'a2', name: 'Kiran', phone: '+91 98450 33333', role: 'delivery', vehicle: 'KA-09-CD-5678', active: true, godownId: 'g1' },
  { id: 's2', name: 'Prakash', phone: '+91 98450 44444', role: 'godown', active: true, godownId: 'g2' },
  { id: 'a3', name: 'Mahesh', phone: '+91 98450 55555', role: 'delivery', vehicle: 'KA-09-EF-9012', active: true, godownId: 'g2' },
  { id: 'a4', name: 'Naveen', phone: '+91 98450 66666', role: 'delivery', vehicle: 'KA-09-GH-3456', active: true, godownId: 'g2' },
];


export const SEED_ORDERS: Order[] = [];

export type Payment = { id: string; payNo: string; customerId: string; orderNo?: string; amount: number; method: PaymentMethod | 'repayment'; mode: string; status: string; at: string; ref?: string };
export const SEED_PAYMENTS: Payment[] = [];

export type LedgerEntry = { id: string; customerId: string; type: 'Credit purchase' | 'Repayment' | 'COD balance'; ref: string; amount: number; balance: number; at: string };
export const SEED_LEDGER: LedgerEntry[] = [];

export type CashSubmission = { id: string; deliveryId: string; date: string; orders: string[]; declared: number; verified?: number; status: 'Submitted' | 'Verified' | 'Mismatch'; resolution?: 'Recover' | 'Write off'; recovered?: boolean };
export const SEED_CASH: CashSubmission[] = [];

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
