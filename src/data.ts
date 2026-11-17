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
  deleteRequestedAt?: string;
};
export type Approval = 'Pending' | 'Approved' | 'Rejected';

// Agents are field staff who add customers. Admin creates and manages them.
export type Agent = { id: string; name: string; phone: string; area: string; active: boolean; joined: string };
export const AGENTS: Agent[] = [];
export const AREAS = ['Gandhi Nagar', 'Saraswathipuram', 'Hunsur Road', 'Vidyaranyapuram', 'Kuvempunagar', 'Vijayanagar', 'Jayalakshmipuram'];
export const digits10 = (p: string) => p.replace(/\D/g, '').slice(-10);

export const CUSTOMERS: Customer[] = [];

export type Staff = { id: string; name: string; phone: string; role: 'godown' | 'delivery' | 'admin'; vehicle?: string; active?: boolean };
// Only the admin exists at the start. Admin adds godown and delivery staff from the app.
export const ADMIN_PHONE = '+91 98450 00000';
export const STAFF: Staff[] = [
  { id: 'ad', name: 'Admin', phone: ADMIN_PHONE, role: 'admin', active: true },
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
