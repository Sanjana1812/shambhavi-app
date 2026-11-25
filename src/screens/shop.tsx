import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell } from './notify';
import { View, Text, Image, Pressable, ScrollView, Modal, TextInput } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, rupee, shadow } from '../theme';
import {
  Badge, Btn, Card, Chip, Divider, Empty, Eyebrow, Field, Footer, H1, H2, H3, IconBtn, KV, Logo,
  MaroonCard, Ornament, P, PackSelector, ProductThumb, Row, Screen, SectionTitle, Small, Stepper, fmtDate, bags, SnapScroll, NextStep } from '../ui';
import {
  ART, BANNERS, PACKS, PAY_LABEL, PRODUCTS, PackSize, PaymentMethod, Product, gstRate, orderTotal, priceOf, productById,
} from '../data';
import { cartCount, cartTotal, useStore } from '../store';
import { reserve, saved, useSync } from '../api';

/* ---------- Header used on customer tabs ---------- */
export function ShopHeader({ navigation }: any) {
  const ins = useSafeAreaInsets();
  const count = useStore(s => cartCount(s.cart));
  return (
    <View style={{ paddingTop: ins.top + 6, paddingHorizontal: 18, paddingBottom: 10, backgroundColor: C.bar, borderBottomWidth: 1, borderColor: C.line }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Logo size={25} />
        <Row gap={2}>
          <Bell navigation={navigation} />
          <IconBtn name="bag-handle-outline" onPress={() => navigation.navigate('Cart')} badge={count || undefined} />
        </Row>
      </Row>
    </View>
  );
}

/* ---------- Product card ---------- */
export function ProductCard({ p, onOpen, wide }: { p: Product; onOpen: () => void; wide?: boolean }) {
  const [kg, setKg] = useState<PackSize>(26);
  const add = useStore(s => s.addToCart);
  const [added, setAdded] = useState(false);
  const price = priceOf(p, kg);
  const onAdd = () => { add(p.id, kg); setAdded(true); setTimeout(() => setAdded(false), 1200); };
  return (
    <Pressable onPress={onOpen} style={({ pressed }) => [{ width: wide ? '100%' : 210, opacity: pressed ? 0.92 : 1 }]}>
      <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.lg, overflow: 'hidden' }}>
        <LinearGradient colors={p.flagship ? [C.maroon2, C.maroon] : [C.bg2, C.line]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: wide ? 170 : 160, alignItems: 'center', justifyContent: 'flex-end' }}>
          {p.flagship ? <View style={{ position: 'absolute', top: 10, left: 10 }}><Badge label="FLAGSHIP" style={{ backgroundColor: C.gold }} /></View> : null}
          <Image source={p.image} style={{ height: wide ? 150 : 140, width: 130, marginBottom: -4 }} resizeMode="contain" />
        </LinearGradient>
        <View style={{ padding: 14 }}>
          <H3 numberOfLines={1}>{p.name}</H3>
          <Text style={{ fontFamily: F.labelMed, color: C.gold, fontSize: 12.5, marginBottom: 10 }}>{p.tagline}</Text>
          <PackSelector value={kg} onChange={setKg} compact />
          <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
            <View>
              <Text style={{ fontFamily: F.price, fontSize: 17.6, color: C.ink }}>{rupee(price)}</Text>
              <Small>{rupee(price / kg)}/kg</Small>
            </View>
            <Pressable onPress={onAdd} style={{ height: 38, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: added ? C.green : C.maroon, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name={added ? 'checkmark' : 'add'} size={17} color={C.bg} />
              <Text style={{ fontFamily: F.bodyMed, color: C.bg, fontSize: 13 }}>{added ? 'Added' : 'Add'}</Text>
            </Pressable>
          </Row>
        </View>
      </View>
    </Pressable>
  );
}

/* ---------- Home ---------- */
function Banner({ onOpen }: { onOpen: (id: string) => void }) {
  // Size from the space the banner actually has (not the window), so both side gaps match.
  const [w, setW] = useState(0);
  const [i, setI] = useState(0);
  const ref = useRef<any>(null);
  useEffect(() => {
    const t = setInterval(() => setI(x => { const n = (x + 1) % BANNERS.length; ref.current?.scrollTo({ x: n * (w + 12), animated: true }); return n; }), 4500);
    return () => clearInterval(t);
  }, [w]);
  return (
    <View onLayout={e => setW(Math.round(e.nativeEvent.layout.width))}>
      {w ? <SnapScroll ref={ref} step={w + 12} gap={12} onIndex={setI}>
        {BANNERS.map((b, k) => {
          const p = productById(b.product);
          return (
            <Pressable key={k} onPress={() => onOpen(p.id)} style={{ width: w }}>
              <LinearGradient colors={k % 2 ? ['#B8923F', '#6B4A1C'] : [C.maroon3, C.maroon]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ height: 190, borderRadius: R.xl, overflow: 'hidden', padding: 20, flexDirection: 'row' }}>
                <View style={{ position: 'absolute', right: -50, top: -50, width: 200, height: 200, borderRadius: 100, borderWidth: 1, borderColor: 'rgba(255,255,255,.2)' }} />
                <View style={{ position: 'absolute', right: 10, bottom: -30, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,240,210,.12)' }} />
                <View style={{ flex: 1, justifyContent: 'center', paddingRight: 8 }}>
                  <Text style={{ fontFamily: F.label, color: C.goldSoft, fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase' }}>Shambhavi Trading</Text>
                  <Text style={{ fontFamily: F.head, color: C.onDark, fontSize: 24, lineHeight: 29, marginTop: 4 }}>{b.title}</Text>
                  <Text style={{ fontFamily: F.body, color: C.onDarkMute, fontSize: 12.5, marginTop: 4 }}>{b.sub}</Text>
                  <View style={{ marginTop: 12, alignSelf: 'flex-start', backgroundColor: C.bg, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 7 }}>
                    <Text style={{ fontFamily: F.bodyMed, color: C.maroon, fontSize: 12.5 }}>Shop now →</Text>
                  </View>
                </View>
                <Image source={p.image} style={{ width: 110, height: 155, alignSelf: 'center', transform: [{ rotate: '4deg' }] }} resizeMode="contain" />
              </LinearGradient>
            </Pressable>
          );
        })}
      </SnapScroll> : <View style={{ height: 190 }} />}
      <Row gap={6} style={{ justifyContent: 'center', marginTop: 10 }}>
        {BANNERS.map((_, k) => <View key={k} style={{ width: k === i ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: k === i ? C.maroon : C.line }} />)}
      </Row>
    </View>
  );
}

const CUST_SAYS: Record<string, string> = {
  'Pending Approval': 'waiting for admin approval', 'Order Placed': 'received by the mill', Approved: 'approved, going to the godown',
  Processing: 'being packed', Packed: 'packed', 'Assigned for Delivery': 'packed, delivery soon', 'Out for Delivery': 'out for delivery', Delivered: 'delivered',
};
export function Home({ navigation }: any) {
  const { orders, me, customers } = useStore();
  const cust = customers.find(c => c.id === me)!;
  const active = orders.filter(o => o.customerId === me && !['Completed', 'Cancelled', 'Rejected'].includes(o.status));
  const last = orders.find(o => o.customerId === me && o.status === 'Completed');
  const add = useStore(s => s.addToCart);
  const avail = Math.max(0, cust.creditLimit - cust.outstanding);
  const open = (id: string) => navigation.navigate('Product', { id });
  return (
    <Screen pad={false}>
      <View style={{ padding: 18, paddingBottom: 0 }}>
        <Row gap={14} style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 6, marginBottom: 22 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.body, fontSize: 13.5, lineHeight: 18, color: C.mute }}>Namaskara,</Text>
            <Text style={{ fontFamily: F.head, fontSize: 28, lineHeight: 36, color: C.ink, marginTop: 2 }}>{cust.owner.split(' ')[0]}</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.mute, marginTop: 4 }}>{cust.name}</Text>
          </View>
          <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'flex-end', gap: 4 }}>
            <Text style={{ fontFamily: F.label, fontSize: 10, lineHeight: 12, color: C.gold, letterSpacing: 1.6 }}>CUSTOMER ID</Text>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 14, lineHeight: 18, color: C.maroon }}>{cust.code}</Text>
            {cust.agentId ? <Text style={{ fontFamily: F.labelMed, fontSize: 11, lineHeight: 13, color: C.mute, letterSpacing: 0.6 }}>via {cust.agentId}</Text> : null}
          </View>
        </Row>
        <View style={{ marginBottom: 14 }}>
          {cust.outstanding > cust.creditLimit && cust.creditLimit > 0 ? <NextStep icon="wallet" title={`Pay ${rupee(cust.outstanding - cust.creditLimit)} to get back within your limit`} sub={`Total dues ${rupee(cust.outstanding)}`} action="Pay" onPress={() => navigation.navigate('PayDues')} />
            : active.length ? <NextStep done icon="bicycle" title={`${active[0].orderNo}: ${CUST_SAYS[active[0].status] ?? active[0].status}`} sub={active.length > 1 ? `+${active.length - 1} more order${active.length > 2 ? 's' : ''} on the way` : 'Tap to track'} onPress={() => navigation.navigate('OrderDetail', { id: active[0].id })} />
            : !orders.some(o => o.customerId === me) ? <NextStep icon="bag-handle" title="Place your first order" sub="Pick a rice, choose the bag size and quantity" action="Shop" onPress={() => navigation.navigate('Products')} />
            : null}
        </View>
        <Banner onOpen={open} />

        {active.length ? (
          <>
            <SectionTitle eyebrow="On its way" title="Active orders" action="See all" onAction={() => navigation.navigate('Orders')} />
            {active.slice(0, 2).map(o => (
              <Card key={o.id} onPress={() => navigation.navigate('OrderDetail', { id: o.id })} style={{ marginBottom: 12 }}>
                <Row gap={12} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.bodySemi, color: C.ink, fontSize: 15.5, lineHeight: 21 }}>{o.orderNo}</Text>
                    <Small style={{ marginTop: 3 }}>{fmtDate(o.placedAt)} · {bags(o.lines.reduce((s, l) => s + l.qty, 0))}</Small>
                  </View>
                  <Badge label={o.status} />
                </Row>
                <Progress status={o.status} />
              </Card>
            ))}
          </>
        ) : null}

        <Row gap={12} style={{ marginTop: 18, alignItems: 'stretch' }}>
          <Pressable onPress={() => navigation.navigate('Dues')} style={{ flex: 1 }}>
            <MaroonCard style={{ padding: 16, minHeight: 112, justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.label, color: C.goldSoft, fontSize: 10.5, letterSpacing: 1.5 }}>AVAILABLE CREDIT</Text>
              <Text style={{ fontFamily: F.price, color: C.onDark, fontSize: 20, lineHeight: 26, marginTop: 8 }}>{rupee(avail)}</Text>
              <Text style={{ fontFamily: F.body, color: C.onDarkMute, fontSize: 12, marginTop: 2 }}>of {rupee(cust.creditLimit)} limit</Text>
            </MaroonCard>
          </Pressable>
          <Pressable onPress={() => navigation.navigate(cust.outstanding ? 'PayDues' : 'Dues')} style={{ flex: 1 }}>
            <View style={{ flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.lg, padding: 16, minHeight: 112, justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.label, color: C.gold, fontSize: 10.5, letterSpacing: 1.5 }}>OUTSTANDING</Text>
              <Text style={{ fontFamily: F.price, color: C.ink, fontSize: 20, lineHeight: 26, marginTop: 8 }}>{rupee(cust.outstanding)}</Text>
              <Text style={{ fontFamily: F.bodyMed, color: C.gold, fontSize: 12, marginTop: 2 }}>Pay now →</Text>
            </View>
          </Pressable>
        </Row>
      </View>

      <View style={{ paddingHorizontal: 18 }}>
        <SectionTitle eyebrow="Our range" title="Five rices, one standard" action="View all" onAction={() => navigation.navigate('Products')} />
      </View>
      <SnapScroll step={210 + 12} pad={18} gap={12}>
        {PRODUCTS.map(p => <ProductCard key={p.id} p={p} onOpen={() => open(p.id)} />)}
      </SnapScroll>

      {last ? (
        <View style={{ paddingHorizontal: 18 }}>
          <SectionTitle eyebrow="Order again" title="Quick reorder" />
          <Card>
            <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <Small>{last.orderNo} · {fmtDate(last.placedAt, false)}</Small>
              <Text style={{ fontFamily: F.price, fontSize: 14.1, color: C.ink }}>{rupee(orderTotal(last))}</Text>
            </Row>
            {last.lines.map((l, k) => {
              const p = productById(l.productId);
              return (
                <Row key={k} gap={12} style={{ marginBottom: 8 }}>
                  <ProductThumb source={p.image} size={46} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }}>{p.name}</Text>
                    <Small>{l.kg} kg × {l.qty}</Small>
                  </View>
                </Row>
              );
            })}
            <Btn title="Add all to cart" variant="outline" small icon="refresh" onPress={() => { last.lines.forEach(l => add(l.productId, l.kg, l.qty)); navigation.navigate('Cart'); }} style={{ marginTop: 4 }} />
          </Card>
        </View>
      ) : null}

      <Journey />
    </Screen>
  );
}

/* From paddy to pack: mirrors the website's journey timeline (gold rule, dots, numbered steps). */
const JOURNEY = [
  { n: '01', t: 'Aged', d: 'Rested for months to age naturally' },
  { n: '02', t: 'Graded', d: 'Cleaned and sorted grain by grain' },
  { n: '03', t: 'Sealed', d: 'Packed at the mill, aroma locked in' },
];
function Journey() {
  return (
    <LinearGradient colors={[C.maroon2, C.maroon]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ marginHorizontal: 18, marginTop: 28, marginBottom: 28, borderRadius: R.xl, paddingVertical: 26, paddingHorizontal: 22, overflow: 'hidden' }}>
      <Image source={ART.kolam} style={{ position: 'absolute', right: -14, top: -10, width: 92, height: 120, tintColor: C.gold, opacity: 0.28 }} resizeMode="contain" />
      <Image source={ART.kolam} style={{ position: 'absolute', left: -14, bottom: -16, width: 72, height: 96, tintColor: C.gold, opacity: 0.16, transform: [{ rotate: '180deg' }] }} resizeMode="contain" />
      <Text style={{ fontFamily: F.label, fontSize: 11, color: C.goldSoft, letterSpacing: 2.4 }}>FROM PADDY TO PACK</Text>
      <Text style={{ fontFamily: F.head, fontSize: 24, lineHeight: 30, color: C.onDark, marginTop: 6, maxWidth: 260 }}>
        Milled, aged and sealed in <Text style={{ fontFamily: F.headItalic, color: C.goldSoft }}>Mysuru</Text>
      </Text>
      <View style={{ marginTop: 26 }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 4, height: 1, backgroundColor: C.gold, opacity: 0.7 }} />
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {JOURNEY.map(j => (
            <View key={j.n} style={{ flex: 1 }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.gold }} />
              <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 1.8, marginTop: 12 }}>STEP {j.n}</Text>
              <Text style={{ fontFamily: F.head, fontSize: 18, color: C.onDark, marginTop: 2 }}>{j.t}</Text>
              <Text style={{ fontFamily: F.body, fontSize: 12, lineHeight: 17, color: C.onDarkMute, marginTop: 4, opacity: 0.85 }}>{j.d}</Text>
            </View>
          ))}
        </View>
      </View>
    </LinearGradient>
  );
}

const FLOW = ['Order Placed', 'Processing', 'Packed', 'Out for Delivery', 'Delivered'];
export function Progress({ status }: { status: string }) {
  const map: Record<string, number> = { 'Order Placed': 0, 'Pending Approval': 0, Approved: 0, Processing: 1, Packed: 2, 'Assigned for Delivery': 2, 'Out for Delivery': 3, Delivered: 4, Completed: 4 };
  const at = map[status] ?? 0;
  return (
    <View style={{ marginTop: 18 }}>
      <Row gap={5}>
        {FLOW.map((_, k) => <View key={k} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: k <= at ? C.gold : C.line }} />)}
      </Row>
      <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
        <Small style={{ fontSize: 11 }}>Placed</Small>
        <Small style={{ fontSize: 11 }}>Packed</Small>
        <Small style={{ fontSize: 11 }}>Delivered</Small>
      </Row>
    </View>
  );
}

/* ---------- Products list ---------- */
// Search matches name, variety, type, uses and common spellings, in any word order.
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const ALIASES: Record<string, string> = {
  RNR: 'rnr 15048 telangana',
  'Sona Masoori': 'sona masoori masuri sonamasoori sonamasuri sona mansoori',
  Basmati: 'basmati basmathi basumathi long grain aged',
  'Raw Rice': 'raw white',
  'Steam Rice': 'steam steamed parboiled boiled',
  Flagship: 'premium flagship',
};
const primaryText = (p: Product) => norm([p.name, p.family, p.type, ALIASES[p.family], ALIASES[p.type]].join(' '));
const searchText = (p: Product) => norm([primaryText(p), p.tagline, p.bestFor, '5kg 10kg 26kg kg'].join(' '));
const FILTERS = ['All', 'RNR', 'Sona Masoori', 'Basmati', 'Raw Rice', 'Steam Rice'];
function SearchBar({ value, onChange, onSubmit }: { value: string; onChange: (t: string) => void; onSubmit: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, borderRadius: R.pill, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, paddingLeft: 14, paddingRight: 6, marginBottom: 12 }}>
      <Ionicons name="search" size={16} color={C.mute} />
      <TextInput
        value={value} onChangeText={onChange} placeholder="Search rice or dish" placeholderTextColor="#A08A7A"
        returnKeyType="search" enterKeyHint="search" onSubmitEditing={onSubmit} autoCorrect={false} autoCapitalize="none"
        style={{ flex: 1, height: '100%', fontFamily: F.body, fontSize: 14, color: C.ink, outlineStyle: 'none' } as any}
      />
      {value ? (
        <Pressable onPress={() => onChange('')} hitSlop={8} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg2 }}>
          <Ionicons name="close" size={14} color={C.maroon} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Products({ navigation }: any) {
  const [q, setQ] = useState('');
  const [f, setF] = useState('All');
  const list = useMemo(() => {
    const words = norm(q).split(' ').filter(Boolean);
    const inFilter = PRODUCTS.filter(p => f === 'All' || p.family === f || p.type === f);
    if (!words.length) return inFilter;
    // Prefer products whose name/variety/type match ("steam rice" → the steam rices),
    // otherwise fall back to uses and taglines ("biryani").
    const exact = inFilter.filter(p => words.every(w => primaryText(p).includes(w)));
    return exact.length ? exact : inFilter.filter(p => words.every(w => searchText(p).includes(w)));
  }, [q, f]);
  return (
    <Screen>
      <H1 style={{ fontSize: 28, lineHeight: 34 }}>Our rice range</H1>
      <Small style={{ marginTop: 4, marginBottom: 16 }}>Every variety in 5 kg, 10 kg and 26 kg packs</Small>
      <SearchBar value={q} onChange={setQ} onSubmit={() => { if (q && list.length === 1) navigation.navigate('Product', { id: list[0].id }); }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
        {FILTERS.map(x => <Chip key={x} label={x} on={f === x} onPress={() => setF(x)} />)}
      </ScrollView>
      {q ? <Small style={{ marginBottom: 10 }}>{list.length} {list.length === 1 ? 'result' : 'results'} for "{q}"</Small> : null}
      {list.length ? (
        <View style={{ gap: 14 }}>
          {list.map(p => <ProductCard key={p.id} p={p} wide onOpen={() => navigation.navigate('Product', { id: p.id })} />)}
        </View>
      ) : <Empty icon="search" title="No rice found" sub="Try another name, or clear the filter." action="Clear" onAction={() => { setQ(''); setF('All'); }} />}
    </Screen>
  );
}

/* ---------- Cart ---------- */
export function Cart({ navigation }: any) {
  const { cart, setQty } = useStore();
  const total = cartTotal(cart);
  const tax = cart.reduce((s, l) => { const r = gstRate(l.kg); const t = priceOf(productById(l.productId), l.kg) * l.qty; return s + (t * r) / (1 + r); }, 0);
  const kg = cart.reduce((s, l) => s + l.kg * l.qty, 0);
  if (!cart.length)
    return <Screen><Empty icon="bag-handle-outline" title="Your cart is empty" sub="Add some perfectly aged rice to get started." action="Browse rice" onAction={() => navigation.navigate('Tabs', { screen: 'Products' })} /></Screen>;
  return (
    <Screen footer={
      <Footer>
        <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <Small>{bags(cartCount(cart))} · {kg} kg</Small>
          <Text style={{ fontFamily: F.price, fontSize: 17.6, color: C.ink }}>{rupee(total)}</Text>
        </Row>
        <Btn title="Proceed to checkout" icon="arrow-forward" onPress={() => navigation.navigate('Checkout')} />
      </Footer>
    }>
      {cart.map(l => {
        const p = productById(l.productId);
        const pr = priceOf(p, l.kg);
        return (
          <Card key={l.productId + l.kg} style={{ marginBottom: 10 }}>
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <ProductThumb source={p.image} size={72} />
              <View style={{ flex: 1 }}>
                <H3 style={{ fontSize: 16 }}>{p.name}</H3>
                <Small>{l.kg} kg bag · {rupee(pr)} each</Small>
                <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
                  <Stepper small value={l.qty} onChange={n => setQty(l.productId, l.kg, n)} />
                  <Text style={{ fontFamily: F.price, fontSize: 15, color: C.ink }}>{rupee(pr * l.qty)}</Text>
                </Row>
              </View>
            </Row>
          </Card>
        );
      })}
      <Card style={{ marginTop: 6 }}>
        <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginBottom: 6 }}>BILL SUMMARY</Text>
        <KV k="Items total (incl. GST)" v={rupee(total)} />
        <KV k="GST included" v={rupee(tax)} />
        <KV k="Delivery" v="Free" color={C.green} />
        <Divider />
        <KV k="To pay" v={rupee(total)} bold />
      </Card>
    </Screen>
  );
}

/* ---------- Checkout ---------- */
const METHODS: { m: PaymentMethod; icon: keyof typeof Ionicons.glyphMap; sub: string }[] = [
  { m: 'advance', icon: 'card-outline', sub: 'Pay now by UPI, card or netbanking' },
  { m: 'cod', icon: 'cash-outline', sub: 'Pay in cash or UPI when it arrives' },
  { m: 'credit', icon: 'time-outline', sub: 'Pay later on your approved credit' },
];
export function Checkout({ navigation }: any) {
  const { cart, customers, me, placeOrder } = useStore();
  const cust = customers.find(c => c.id === me)!;
  const [m, setM] = useState<PaymentMethod>('cod');
  const [paying, setPaying] = useState(false);
  const total = cartTotal(cart);
  const avail = Math.max(0, cust.creditLimit - cust.outstanding);
  const overLimit = m === 'credit' && total > avail;
  const methods = METHODS.filter(x => x.m !== 'credit' || cust.creditLimit > 0); // no credit option without a limit
  const onHold = cust.status !== 'Active' || cust.approval !== 'Approved';
  const [placing, setPlacing] = useState(false);
  const place = async () => {
    if (onHold || placing) return;
    setPlacing(true);
    if (!(await reserve('order'))) return setPlacing(false);
    const o = placeOrder(m);
    const ok = await saved();
    setPlacing(false); setPaying(false);
    if (!ok || useSync.getState().status === 'error') return; // the banner says why
    navigation.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'OrderPlaced', params: { id: o.id } }] });
  };
  return (
    <Screen footer={
      <Footer>
        <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <Small>{PAY_LABEL[m]}</Small>
          <Text style={{ fontFamily: F.price, fontSize: 17.6, color: C.ink }}>{rupee(total)}</Text>
        </Row>
        {onHold ? <Small style={{ textAlign: 'center', color: C.red, marginBottom: 8 }}>Your account is on hold. Please call the mill.</Small> : null}
        <Btn title={m === 'advance' ? `Pay ${rupee(total)}` : overLimit ? 'Send for approval' : 'Place order'} icon={m === 'advance' ? 'lock-closed' : 'checkmark'} disabled={onHold}
          onPress={() => (m === 'advance' ? navigation.navigate('Gateway', { amount: total, purpose: 'order' }) : place())} />
      </Footer>
    }>
      <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginBottom: 8 }}>DELIVER TO</Text>
      <Card style={{ marginBottom: 20 }}>
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="location" size={22} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>{cust.name}</Text>
            <Small>{cust.address}</Small>
            <Small>{cust.phone}</Small>
          </View>
          <Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.gold }}>Change</Text>
        </Row>
      </Card>

      <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginBottom: 8 }}>PAYMENT METHOD</Text>
      <View style={{ gap: 10 }}>
        {methods.map(x => {
          const on = m === x.m;
          return (
            <Pressable key={x.m} onPress={() => setM(x.m)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 16, borderRadius: R.lg, borderWidth: 1.5, borderColor: on ? C.maroon : C.line, backgroundColor: on ? C.card : C.cream }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: on ? C.maroon : C.bg2, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={x.icon} size={20} color={on ? C.goldSoft : C.maroon} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink }}>{PAY_LABEL[x.m]}</Text>
                <Small>{x.m === 'credit' ? `Available ${rupee(avail)} of ${rupee(cust.creditLimit)}` : x.sub}</Small>
              </View>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? C.maroon : C.mute} />
            </Pressable>
          );
        })}
      </View>
      {overLimit ? (
        <Row gap={10} style={{ marginTop: 12, padding: 14, borderRadius: R.md, backgroundColor: C.goldSoft, alignItems: 'flex-start' }}>
          <Ionicons name="information-circle" size={20} color="#7A5410" />
          <Small style={{ flex: 1, color: C.maroon }}>This order is {rupee(total - avail)} above your available credit. It will go to the admin for approval before it is packed.</Small>
        </Row>
      ) : null}

      <Card style={{ marginTop: 20 }}>
        <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginBottom: 6 }}>ORDER SUMMARY</Text>
        {cart.map(l => {
          const p = productById(l.productId);
          return <KV key={l.productId + l.kg} k={`${p.name} · ${l.kg} kg × ${l.qty}`} v={rupee(priceOf(p, l.kg) * l.qty)} />;
        })}
        <Divider />
        <KV k="Total" v={rupee(total)} bold />
      </Card>

    </Screen>
  );
}

function PaySheet({ amount, onClose, onPaid }: { amount: number; onClose: () => void; onPaid: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
    <View style={{ flex: 1, backgroundColor: 'rgba(42,8,8,.55)', justifyContent: 'flex-end', alignItems: 'center' }}>
      <View style={{ backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 34, width: '100%', maxWidth: 480 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
          <H3>Pay securely</H3>
          <IconBtn name="close" onPress={onClose} />
        </Row>
        <Small>Razorpay · test mode in this preview</Small>
        <Text style={{ fontFamily: F.price, fontSize: 26.4, color: C.ink, marginVertical: 14 }}>{rupee(amount)}</Text>
        {['UPI (GPay, PhonePe, Paytm)', 'Debit / Credit card', 'Netbanking'].map((t, k) => (
          <Row key={t} gap={12} style={{ paddingVertical: 12, borderBottomWidth: k < 2 ? 1 : 0, borderColor: C.line }}>
            <Ionicons name={k === 0 ? 'phone-portrait-outline' : k === 1 ? 'card-outline' : 'business-outline'} size={20} color={C.gold} />
            <Text style={{ flex: 1, fontFamily: F.body, fontSize: 14.5, color: C.ink }}>{t}</Text>
            <Ionicons name="chevron-forward" size={18} color={C.mute} />
          </Row>
        ))}
        <Btn title={busy ? 'Processing…' : 'Pay with UPI'} disabled={busy} style={{ marginTop: 16 }} onPress={() => { setBusy(true); setTimeout(onPaid, 900); }} />
      </View>
    </View>
    </Modal>
  );
}

/* ---------- Order placed ---------- */
export function OrderPlaced({ navigation, route }: any) {
  const o = useStore(s => s.orders.find(x => x.id === route.params.id))!;
  const pending = o.status === 'Pending Approval';
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 24, paddingTop: ins.top + 40, alignItems: 'center' }}>
      <View style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: pending ? C.goldSoft : C.greenBg, alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
        <View style={{ position: 'absolute', width: 140, height: 140, borderRadius: 70, borderWidth: 1, borderStyle: 'dashed', borderColor: C.gold }} />
        <Ionicons name={pending ? 'hourglass-outline' : 'checkmark'} size={54} color={pending ? C.maroon : C.green} />
      </View>
      <Eyebrow>{o.orderNo}</Eyebrow>
      <H1 style={{ textAlign: 'center', fontSize: 28 }}>{pending ? 'Sent for approval' : 'Order placed!'}</H1>
      <Ornament />
      <P style={{ textAlign: 'center', color: C.mute }}>
        {pending
          ? 'Your order is above your available credit. The admin will review it, and we will notify you as soon as it is approved.'
          : o.method === 'advance'
            ? `Payment of ${rupee(orderTotal(o))} received. Our godown is getting your order ready.`
            : `Our godown is getting your order ready. ${o.method === 'cod' ? `Keep ${rupee(orderTotal(o))} ready to pay on delivery.` : 'The amount will be added to your credit account.'}`}
      </P>
      <Card style={{ alignSelf: 'stretch', marginTop: 24 }}>
        <KV k="Payment" v={PAY_LABEL[o.method]} />
        <KV k="Items" v={`${bags(o.lines.reduce((s, l) => s + l.qty, 0))}`} />
        <KV k="Total" v={rupee(orderTotal(o))} bold />
      </Card>
      <View style={{ flex: 1 }} />
      <Btn title="Track order" full onPress={() => navigation.replace('OrderDetail', { id: o.id })} />
      <Btn title="Continue shopping" variant="ghost" full onPress={() => navigation.navigate('Tabs', { screen: 'Home' })} style={{ marginTop: 6, marginBottom: ins.bottom }} />
    </View>
  );
}
