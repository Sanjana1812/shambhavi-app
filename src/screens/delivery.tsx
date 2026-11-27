// Delivery app: today's run, delivery detail, proof of delivery, cash hand-over, profile.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, Image, Animated, Easing, Platform, Linking, Modal, ScrollView, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Path } from 'react-native-svg';
import { C, F, R, rupee } from '../theme';
import { Badge, Btn, NextStep, Card, Chip, Divider, Empty, Eyebrow, Footer, H2, H3, KV, Logo, MaroonCard, Ornament, P, Row, Screen, Small, bags, fmtDate } from '../ui';
import { ART, Order, PAY_LABEL, orderKg, orderTotal, productById } from '../data';
import { Bell } from './notify';
import { useStore, cashInHand, findStaff, deliveryStaff } from '../store';
import { useAppInfo } from '../api';

const ND = Platform.OS !== 'web';
const area = (addr: string) => { const p = addr.split(','); return (p.length > 1 ? p[p.length - 2] : p[0]).trim(); };
const nBags = (o: Order) => o.lines.reduce((s, l) => s + l.qty, 0);
const isDone = (o: Order) => o.status === 'Delivered' || o.status === 'Completed';
type Stage = 'pickup' | 'way' | 'done';
const stageOf = (o: Order): Stage => (isDone(o) ? 'done' : o.status === 'Out for Delivery' || o.pickedUpAt ? 'way' : 'pickup');

function useMyRun() {
  const { orders, me } = useStore();
  return useMemo(() => orders.filter(o => o.deliveryId === me && (o.status === 'Assigned for Delivery' || o.status === 'Out for Delivery' || isDone(o))), [orders, me]);
}

/* ---------- Header ---------- */
export function RoleHeader({ tag = 'DELIVERY', icon = 'bicycle', navigation }: { tag?: string; icon?: keyof typeof Ionicons.glyphMap; navigation?: any }) {
  const ins = useSafeAreaInsets();
  const testMode = useAppInfo(s => s.testMode); // while testing, the Switch button needs the room
  return (
    <View style={{ paddingTop: ins.top + 6, paddingHorizontal: 18, paddingBottom: 10, backgroundColor: C.bar, borderBottomWidth: 1, borderColor: C.line }}>
      <Row style={{ justifyContent: 'space-between', height: 40 }}>
        <Logo size={25} />
        <Row gap={4}>
          <Row gap={6} style={{ borderWidth: 1, borderColor: C.line, backgroundColor: C.bg, paddingHorizontal: testMode ? 7 : 10, paddingVertical: 5, borderRadius: R.pill }}>
            <Ionicons name={icon} size={14} color={C.gold} />
            {testMode ? null : <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.maroon }}>{tag}</Text>}
          </Row>
          {navigation ? <Bell navigation={navigation} /> : null}
        </Row>
      </Row>
    </View>
  );
}

/* ---------- Payment pill on cards ---------- */
function PayPill({ o, big }: { o: Order; big?: boolean }) {
  const collect = o.method === 'cod' && o.payStatus === 'Unpaid';
  const label = collect ? `Collect ${rupee(orderTotal(o))}` : o.method === 'cod' ? `${rupee(o.proof?.received ?? orderTotal(o))} collected` : o.method === 'advance' ? 'Paid online' : 'On credit';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: big ? 12 : 9, paddingVertical: big ? 6 : 4, borderRadius: R.pill, backgroundColor: collect ? C.gold : C.bg2 }}>
      <Ionicons name={collect ? 'cash-outline' : o.method === 'credit' ? 'reader-outline' : 'checkmark-circle-outline'} size={big ? 15 : 13} color={C.maroon} />
      <Text style={{ fontFamily: collect ? F.bodySemi : F.bodyMed, fontSize: big ? 13 : 12, color: C.maroon }}>{label}</Text>
    </View>
  );
}

/* ---------- Today ---------- */
export function DeliveryToday({ navigation }: any) {
  const { me, orders, cash } = useStore();
  const agent = findStaff(me)!;
  const godownCode = useStore(st => st.godowns.find(g => g.id === agent?.godownId)?.code);
  const run = useMyRun();
  const [tab, setTab] = useState<Stage>('pickup');
  const counts = { pickup: 0, way: 0, done: 0 } as Record<Stage, number>;
  run.forEach(o => counts[stageOf(o)]++);
  const list = run.filter(o => stageOf(o) === tab).sort((a, b) => (tab === 'done' ? b.timeline[b.timeline.length - 1].at.localeCompare(a.timeline[a.timeline.length - 1].at) : a.orderNo.localeCompare(b.orderNo)));
  const inHand = cashInHand(orders, cash, me).reduce((s, o) => s + (o.proof?.received ?? 0), 0);
  const customers = useStore(s => s.customers);
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

  // Pick the right default tab once: whatever has work in it.
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; if (!counts.pickup && counts.way) setTab('way'); } }, []);

  return (
    <Screen>
      <Eyebrow>{today.toUpperCase()}</Eyebrow>
      <H2 style={{ marginTop: 2 }}>Namaskara, {agent.name}</H2>
      <Row gap={6} style={{ marginTop: 6 }}>
        <Ionicons name="car-outline" size={14} color={C.mute} />
        <Small>{agent.vehicle}{godownCode ? ` · ${godownCode}` : ''}</Small>
      </Row>
      <View style={{ marginTop: 14 }}>
        {counts.pickup ? <NextStep icon="cube" title={`Pick up ${counts.pickup} order${counts.pickup > 1 ? 's' : ''} from the godown`} sub="Open each one and tap Picked up" onPress={() => setTab('pickup')} />
          : counts.way ? <NextStep icon="navigate" title={`Deliver ${counts.way} order${counts.way > 1 ? 's' : ''}`} sub="Collect payment and take a photo or signature" onPress={() => setTab('way')} />
          : inHand ? <NextStep icon="cash" title={`Hand over ${rupee(inHand)} to the admin`} sub="Go to the Cash tab" onPress={() => navigation.navigate('Cash')} />
          : <NextStep done icon="checkmark-done" title="Nothing to deliver right now" sub="New deliveries will show up here and in the bell" />}
      </View>

      <MaroonCard style={{ marginTop: 18, padding: 0 }}>
        <Row gap={0}>
          {[
            { k: 'To deliver', v: String(counts.pickup + counts.way) },
            { k: 'Delivered', v: String(counts.done) },
            { k: 'Cash in hand', v: rupee(inHand), go: true },
          ].map((x, i) => (
            <Pressable key={x.k} onPress={x.go ? () => navigation.navigate('Cash') : undefined} style={{ flex: 1, paddingVertical: 18, paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderColor: 'rgba(232,201,122,.2)' }}>
              <Text style={{ fontFamily: F.price, fontSize: x.go ? 17 : 22, color: C.onDark }} numberOfLines={1} adjustsFontSizeToFit>{x.v}</Text>
              <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 1.2, color: C.goldSoft, marginTop: 4 }}>{x.k.toUpperCase()}</Text>
            </Pressable>
          ))}
        </Row>
      </MaroonCard>

      <Row gap={8} style={{ marginTop: 24, marginBottom: 14 }}>
        {([['pickup', 'To pick up'], ['way', 'On the way'], ['done', 'Done']] as [Stage, string][]).map(([k, l]) => (
          <Chip key={k} label={`${l} · ${counts[k]}`} on={tab === k} onPress={() => setTab(k)} />
        ))}
      </Row>

      {list.length === 0 ? (
        <Empty icon={tab === 'done' ? 'checkmark-done-outline' : 'cube-outline'} title={tab === 'pickup' ? 'Nothing to pick up' : tab === 'way' ? 'Nothing on the way' : 'No deliveries yet'}
          sub={tab === 'pickup' ? 'New orders from the godown will show up here.' : tab === 'way' ? 'Pick up orders from the godown to start.' : 'Delivered orders will show up here.'} />
      ) : list.map((o, i) => {
        const c = customers.find(x => x.id === o.customerId)!;
        return (
          <Card key={o.id} style={{ marginBottom: 12 }} onPress={() => navigation.navigate('Delivery', { id: o.id })}>
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: tab === 'done' ? C.maroon : C.bg2, alignItems: 'center', justifyContent: 'center' }}>
                {tab === 'done' ? <Ionicons name="checkmark" size={18} color={C.goldSoft} /> : <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.maroon }}>{i + 1}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink, flex: 1 }} numberOfLines={1}>{c.name}</Text>
                  <Small>{o.orderNo}</Small>
                </Row>
                <Row gap={5} style={{ marginTop: 3 }}>
                  <Ionicons name="location-outline" size={13} color={C.mute} />
                  <Small numberOfLines={1}>{area(o.address)} · {bags(nBags(o))} · {orderKg(o)} kg</Small>
                </Row>
                <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
                  <PayPill o={o} />
                  <Ionicons name="chevron-forward" size={18} color={C.gold} />
                </Row>
              </View>
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}

/* ---------- Bottom sheet ---------- */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const ins = useSafeAreaInsets();
  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(42,8,8,.45)', justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable onPress={() => {}} style={{ width: '100%', maxWidth: 480, backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 20 + ins.bottom }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 16 }} />
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const REASONS = ['Shop closed', 'Customer refused', 'Wrong address', 'Customer not reachable', 'Payment not ready'];

/* ---------- Delivery detail ---------- */
export function DeliveryDetail({ navigation, route }: any) {
  const o = useStore(s => s.orders.find(x => x.id === route.params.id));
  const c = useStore(s => s.customers.find(x => x.id === o?.customerId));
  const { pickUp, startDelivery, failDelivery } = useStore();
  const [fail, setFail] = useState(false);
  const [reason, setReason] = useState('');
  if (!o || !c) return <Screen><Empty icon="cube-outline" title="Order not found" /></Screen>;
  const st = stageOf(o);
  const total = orderTotal(o);
  const step = st === 'pickup' ? 0 : o.status === 'Out for Delivery' ? 2 : st === 'way' ? 1 : 3;
  const tel = c.phone.replace(/\s/g, '');
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name}, ${o.address}`)}`;
  const action = step === 0 ? { t: 'Picked up from godown', i: 'cube' as const, go: () => pickUp(o.id) }
    : step === 1 ? { t: 'Start delivery', i: 'navigate' as const, go: () => startDelivery(o.id) }
    : step === 2 ? { t: 'Mark delivered', i: 'checkmark-circle' as const, go: () => navigation.navigate('Deliver', { id: o.id }) } : null;
  const collect = o.method === 'cod' && o.payStatus === 'Unpaid';

  return (
    <Screen footer={action ? (
      <Footer>
        <Btn title={action.t} icon={action.i} onPress={action.go} full />
        {step >= 1 ? <Pressable onPress={() => setFail(true)} hitSlop={8} style={{ alignSelf: 'center', marginTop: 12 }}><Text style={{ fontFamily: F.bodyMed, fontSize: 13.5, color: C.red }}>Couldn't deliver?</Text></Pressable> : null}
      </Footer>
    ) : undefined}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Eyebrow>{o.orderNo}{o.invoiceNo ? ` · ${o.invoiceNo}` : ''}</Eyebrow>
          <H2 style={{ marginTop: 2 }}>{c.name}</H2>
        </View>
      </Row>
      <Small style={{ marginTop: 4 }}>{c.owner} · {c.phone}</Small>
      {o.invoiceNo ? <Btn small title="Open invoice (bill)" icon="document-text-outline" variant="outline" style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => navigation.navigate('Invoice', { id: o.id })} /> : null}

      {/* step track */}
      <Row gap={0} style={{ marginTop: 18 }}>
        {['Pick up', 'On the way', 'Delivered'].map((l, k) => {
          const done = step > k || step === 3, cur = step === k || (k === 1 && step === 2);
          return (
            <View key={l} style={{ flex: 1, alignItems: 'center' }}>
              <Row gap={0} style={{ width: '100%' }}>
                <View style={{ flex: 1, height: 2, backgroundColor: k === 0 ? 'transparent' : done || cur ? C.maroon : C.line }} />
                <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.maroon : cur ? C.gold : C.cream, borderWidth: done || cur ? 0 : 1, borderColor: C.line }}>
                  <Ionicons name={done ? 'checkmark' : (['cube-outline', 'bicycle-outline', 'home-outline'] as const)[k]} size={13} color={done ? C.goldSoft : C.maroon} />
                </View>
                <View style={{ flex: 1, height: 2, backgroundColor: k === 2 ? 'transparent' : done ? C.maroon : C.line }} />
              </Row>
              <Text style={{ fontFamily: cur ? F.bodySemi : F.body, fontSize: 11.5, color: done || cur ? C.ink : C.mute, marginTop: 6 }}>{l}</Text>
            </View>
          );
        })}
      </Row>

      <Card style={{ marginTop: 18 }}>
        <Row gap={10} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="location" size={18} color={C.gold} style={{ marginTop: 2 }} />
          <P style={{ flex: 1 }}>{o.address}</P>
        </Row>
        <Row gap={10} style={{ marginTop: 14 }}>
          <Btn title="Call" icon="call" variant="outline" small style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${tel}`)} />
          <Btn title="Directions" icon="navigate" small style={{ flex: 1 }} onPress={() => Linking.openURL(maps)} />
        </Row>
      </Card>

      <Card style={{ marginTop: 12, backgroundColor: collect ? C.goldSoft : C.card, borderColor: collect ? C.gold : C.line }}>
        <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: collect ? C.maroon : C.gold }}>PAYMENT · {PAY_LABEL[o.method].toUpperCase()}</Text>
        {collect ? (
          <>
            <Text style={{ fontFamily: F.price, fontSize: 26, color: C.maroon, marginTop: 6 }}>Collect {rupee(total)}</Text>
            <Small style={{ color: C.maroon }}>Cash or UPI at the door</Small>
          </>
        ) : (
          <>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 16, color: C.ink, marginTop: 6 }}>
              {o.method === 'cod' ? `${rupee(o.proof?.received ?? total)} collected · ${o.proof?.mode ?? 'Cash'}` : 'Nothing to collect'}
            </Text>
            <Small>{o.method === 'advance' ? `Paid online · ${rupee(total)}` : o.method === 'credit' ? `On credit · ${rupee(total)}. Get the customer's signature.` : ''}</Small>
          </>
        )}
      </Card>

      <H3 style={{ marginTop: 22, marginBottom: 10 }}>In this order</H3>
      <Card style={{ paddingVertical: 6 }}>
        {o.lines.map((l, i) => {
          const p = productById(l.productId);
          return (
            <View key={i}>
              {i ? <Divider style={{ marginVertical: 0 }} /> : null}
              <Row gap={12} style={{ paddingVertical: 10 }}>
                <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
                  <Image source={p.image} style={{ width: 32, height: 38 }} resizeMode="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }}>{p.name}</Text>
                  <Small>{l.kg} kg bag</Small>
                </View>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.maroon }}>× {l.qty}</Text>
              </Row>
            </View>
          );
        })}
      </Card>
      <Small style={{ marginTop: 8, textAlign: 'right' }}>{bags(nBags(o))} · {orderKg(o)} kg total</Small>

      {o.proof ? (
        <>
          <H3 style={{ marginTop: 22, marginBottom: 10 }}>Proof of delivery</H3>
          <Card>
            <KV k="Delivered" v={fmtDate(o.proof.at)} />
            {o.proof.photo ? <Image source={{ uri: o.proof.photo }} style={{ width: '100%', height: 180, borderRadius: R.md, marginTop: 8 }} resizeMode="cover" /> : null}
            {o.proof.signature?.length ? <SignatureView strokes={o.proof.signature} /> : null}
          </Card>
        </>
      ) : null}

      <Sheet open={fail} onClose={() => setFail(false)}>
        <H3>Couldn't deliver?</H3>
        <Small style={{ marginTop: 4, marginBottom: 14 }}>The order goes back to the godown and the admin is told why.</Small>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {REASONS.map(r => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}
        </Row>
        <Btn title="Send back to godown" variant="danger" full disabled={!reason} style={{ marginTop: 20 }}
          onPress={() => { failDelivery(o.id, reason.toLowerCase()); setFail(false); navigation.goBack(); }} />
      </Sheet>
    </Screen>
  );
}

/* ---------- Signature ---------- */
function SignatureView({ strokes }: { strokes: string[] }) {
  return (
    <View style={{ height: 120, borderRadius: R.md, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, marginTop: 8 }}>
      <Svg width="100%" height="100%">{strokes.map((d, i) => <Path key={i} d={d} stroke={C.maroon} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}</Svg>
    </View>
  );
}

function SignaturePad({ strokes, onChange, onActive }: { strokes: string[]; onChange: (s: string[]) => void; onActive: (on: boolean) => void }) {
  const cur = useRef('');
  const [live, setLive] = useState('');
  const pt = (e: any) => `${Math.round(e.nativeEvent.locationX)} ${Math.round(e.nativeEvent.locationY)}`;
  return (
    <View
      style={[{ height: 170, borderRadius: R.md, backgroundColor: '#FFFDF8', borderWidth: 1, borderColor: C.line, overflow: 'hidden' }, Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'crosshair' } as any) : null]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={e => { onActive(true); cur.current = `M ${pt(e)}`; setLive(cur.current); }}
      onResponderMove={e => { cur.current += ` L ${pt(e)}`; setLive(cur.current); }}
      onResponderRelease={() => { onActive(false); if (cur.current.includes('L')) onChange([...strokes, cur.current]); cur.current = ''; setLive(''); }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 18, right: 18, bottom: 34, height: 1, backgroundColor: C.line }} />
      {!strokes.length && !live ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="create-outline" size={22} color={C.line} />
          <Text style={{ fontFamily: F.body, fontSize: 12.5, color: '#A08A7A', marginTop: 4 }}>Customer signs here</Text>
        </View>
      ) : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
        <Svg width="100%" height="100%">
          {[...strokes, live].filter(Boolean).map((d, i) => <Path key={i} d={d} stroke={C.maroon} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
        </Svg>
      </View>
    </View>
  );
}

/* ---------- Mark delivered (proof) ---------- */
export function DeliveryConfirm({ navigation, route }: any) {
  const o = useStore(s => s.orders.find(x => x.id === route.params.id))!;
  const c = useStore(s => s.customers.find(x => x.id === o.customerId))!;
  const deliver = useStore(s => s.deliver);
  const total = orderTotal(o);
  const cod = o.method === 'cod' && o.payStatus === 'Unpaid';
  const [photo, setPhoto] = useState<string | undefined>();
  const [strokes, setStrokes] = useState<string[]>([]);
  const [signing, setSigning] = useState(false);
  const [mode, setMode] = useState<'Cash' | 'UPI'>('Cash');
  const [amt, setAmt] = useState(cod ? String(total) : '');
  const [ref, setRef] = useState('');
  const received = Number(amt.replace(/[^0-9]/g, '')) || 0;
  const diff = received - total;
  const hasProof = !!photo || strokes.length > 0;
  const needSign = o.method === 'credit'; // credit customers must sign: it's their promise to pay
  const ok = hasProof && (!cod || received > 0) && (!needSign || strokes.length > 0);

  const snap = async () => {
    try {
      let r: ImagePicker.ImagePickerResult;
      if (Platform.OS === 'web') r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
      else {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        r = perm.granted ? await ImagePicker.launchCameraAsync({ quality: 0.5 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
      }
      if (!r.canceled && r.assets?.[0]) setPhoto(r.assets[0].uri);
    } catch { /* user closed the picker */ }
  };

  const submit = () => {
    deliver(o.id, { photo, signature: strokes.length ? strokes : undefined, ...(cod ? { received, mode, ref: ref || undefined } : {}) });
    navigation.replace('Delivered', { id: o.id });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView scrollEnabled={!signing} contentContainerStyle={{ padding: 18, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <Eyebrow>{o.orderNo}</Eyebrow>
        <H2 style={{ marginTop: 2 }}>{c.name}</H2>
        <Small style={{ marginTop: 4 }}>{bags(nBags(o))} · {orderKg(o)} kg · {PAY_LABEL[o.method]}</Small>

        {cod ? (
          <>
            <H3 style={{ marginTop: 24, marginBottom: 10 }}>Payment received</H3>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <Small>Bill amount</Small>
                <Text style={{ fontFamily: F.price, fontSize: 16, color: C.ink }}>{rupee(total)}</Text>
              </Row>
              <Row gap={8} style={{ marginTop: 14 }}>
                {(['Cash', 'UPI'] as const).map(m => (
                  <Pressable key={m} onPress={() => setMode(m)} style={{ flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: R.md, borderWidth: 1, borderColor: mode === m ? C.maroon : C.line, backgroundColor: mode === m ? C.maroon : C.bg }}>
                    <Ionicons name={m === 'Cash' ? 'cash-outline' : 'phone-portrait-outline'} size={17} color={mode === m ? C.goldSoft : C.gold} />
                    <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: mode === m ? C.bg : C.ink }}>{m}</Text>
                  </Pressable>
                ))}
              </Row>
              <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginTop: 16, marginBottom: 6 }}>AMOUNT RECEIVED</Text>
              <Row gap={6} style={{ borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.bg, paddingHorizontal: 14, height: 52 }}>
                <Text style={{ fontFamily: F.price, fontSize: 20, color: C.mute }}>₹</Text>
                <TextInput value={amt} onChangeText={t => setAmt(t.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="0" placeholderTextColor="#A08A7A"
                  style={[{ flex: 1, fontFamily: F.price, fontSize: 20, color: C.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
              </Row>
              {mode === 'UPI' ? (
                <TextInput value={ref} onChangeText={setRef} placeholder="UPI reference (optional)" placeholderTextColor="#A08A7A"
                  style={[{ marginTop: 10, borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.bg, paddingHorizontal: 14, height: 46, fontFamily: F.body, fontSize: 14, color: C.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
              ) : null}
              {received > 0 && diff !== 0 ? (
                <Row gap={8} style={{ marginTop: 12, backgroundColor: C.goldSoft, borderRadius: R.sm, padding: 10, alignItems: 'flex-start' }}>
                  <Ionicons name="alert-circle" size={17} color={C.maroon} />
                  <Text style={{ flex: 1, fontFamily: F.body, fontSize: 12.5, color: C.maroon, lineHeight: 18 }}>
                    {diff < 0 ? `${rupee(-diff)} short of the bill.` : `${rupee(diff)} more than the bill.`} The admin will see this difference.
                  </Text>
                </Row>
              ) : null}
            </Card>
          </>
        ) : null}

        <H3 style={{ marginTop: 24, marginBottom: 4 }}>Proof of delivery</H3>
        <Small style={{ marginBottom: 12 }}>Take a photo of the bags at the shop, or get the customer to sign.</Small>
        {photo ? (
          <View>
            <Image source={{ uri: photo }} style={{ width: '100%', height: 200, borderRadius: R.md }} resizeMode="cover" />
            <Row gap={10} style={{ marginTop: 10 }}>
              <Btn title="Retake" icon="camera-reverse-outline" variant="outline" small onPress={snap} />
              <Btn title="Remove" variant="ghost" small onPress={() => setPhoto(undefined)} />
            </Row>
          </View>
        ) : (
          <Pressable onPress={snap} style={({ pressed }) => ({ height: 130, borderRadius: R.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.gold, backgroundColor: pressed ? C.bg2 : C.card, alignItems: 'center', justifyContent: 'center' })}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.maroon, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="camera" size={22} color={C.goldSoft} />
            </View>
            <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink, marginTop: 8 }}>Take a photo</Text>
          </Pressable>
        )}

        <Row style={{ justifyContent: 'space-between', marginTop: 18, marginBottom: 8 }}>
          <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute }}>CUSTOMER SIGNATURE{o.method === 'credit' ? ' · NEEDED FOR CREDIT' : ''}</Text>
          {strokes.length ? <Pressable onPress={() => setStrokes([])} hitSlop={8}><Text style={{ fontFamily: F.bodyMed, fontSize: 12.5, color: C.gold }}>Clear</Text></Pressable> : null}
        </Row>
        <SignaturePad strokes={strokes} onChange={setStrokes} onActive={setSigning} />
      </ScrollView>
      <Footer>
        {needSign && !strokes.length ? <Small style={{ textAlign: 'center', marginBottom: 8 }}>Credit order: the customer must sign to finish</Small>
          : !hasProof ? <Small style={{ textAlign: 'center', marginBottom: 8 }}>Add a photo or signature to finish</Small> : null}
        <Btn title={cod ? `Confirm ${rupee(received)} received` : 'Confirm delivery'} icon="checkmark-circle" full disabled={!ok} onPress={submit} />
      </Footer>
    </View>
  );
}

/* ---------- Delivered success ---------- */
export function DeliveryDone({ navigation, route }: any) {
  const ins = useSafeAreaInsets();
  const o = useStore(s => s.orders.find(x => x.id === route.params.id))!;
  const c = useStore(s => s.customers.find(x => x.id === o.customerId))!;
  const run = useMyRun();
  const next = run.find(x => !isDone(x));
  const ring = useRef(new Animated.Value(0)).current;
  const check = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;
  const truck = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(ring, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
      Animated.spring(check, { toValue: 1, friction: 5, tension: 90, useNativeDriver: ND }),
      Animated.sequence([Animated.delay(280), Animated.timing(words, { toValue: 1, duration: 420, useNativeDriver: ND })]),
      Animated.timing(truck, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
    ]).start();
  }, []);
  const msg = o.method === 'cod' && o.proof?.received ? `${rupee(o.proof.received)} collected · ${o.proof.mode}` : o.method === 'credit' ? 'Added to customer credit' : 'Paid online';
  return (
    <View style={{ flex: 1 }}>
      <LinearGradient colors={[C.maroon2, C.maroon]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      <Image source={ART.kolam} style={{ position: 'absolute', top: ins.top + 30, left: 20, width: 70, height: 70, opacity: 0.22 }} resizeMode="contain" />
      <Image source={ART.kolam} style={{ position: 'absolute', bottom: ins.bottom + 170, right: 20, width: 70, height: 70, opacity: 0.22, transform: [{ scale: -1 }] }} resizeMode="contain" />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View style={{ width: 200, height: 200, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ position: 'absolute', width: 200, height: 200, borderRadius: 100, borderWidth: 1.5, borderColor: C.gold,
            opacity: ring.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.9, 0.5, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.35] }) }] }} />
          <Animated.View style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(232,201,122,.5)',
            transform: [{ rotate: ring.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }] }} />
          <Animated.View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center',
            transform: [{ scale: check.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>
            <Ionicons name="checkmark" size={58} color={C.maroon} />
          </Animated.View>
        </View>
        <Animated.View style={{ alignItems: 'center', marginTop: 18, opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
          <Text style={{ fontFamily: F.label, fontSize: 11.5, letterSpacing: 2.5, color: C.goldSoft }}>{o.orderNo} · DELIVERED</Text>
          <Text style={{ fontFamily: F.head, fontSize: 28, color: C.onDark, marginTop: 6, textAlign: 'center' }}>{c.name}</Text>
          <Ornament color={C.gold} />
          <Text style={{ fontFamily: F.bodyMed, fontSize: 14.5, color: C.onDarkMute }}>{msg}</Text>
        </Animated.View>
        <View style={{ width: 220, height: 30, marginTop: 26, justifyContent: 'center' }}>
          <View style={{ height: 1, backgroundColor: 'rgba(232,201,122,.35)' }} />
          <Animated.View style={{ position: 'absolute', transform: [{ translateX: truck.interpolate({ inputRange: [0, 1], outputRange: [0, 196] }) }] }}>
            <Ionicons name="bicycle" size={24} color={C.goldSoft} />
          </Animated.View>
        </View>
      </View>
      <View style={{ padding: 20, paddingBottom: 20 + ins.bottom, gap: 10, width: '100%' }}>
        {next ? <Btn title="Next delivery" icon="arrow-forward" variant="gold" full onPress={() => navigation.replace('Delivery', { id: next.id })} /> : null}
        <Btn title="Back to today" variant="light" full onPress={() => navigation.popToTop()} />
      </View>
    </View>
  );
}

/* ---------- Cash ---------- */
export function DeliveryCash() {
  const { orders, cash, me, customers, handOver } = useStore();
  const due = cashInHand(orders, cash, me);
  const inHand = due.reduce((s, o) => s + (o.proof?.received ?? 0), 0);
  const upi = orders.filter(o => o.deliveryId === me && o.proof?.mode === 'UPI');
  const mine = cash.filter(c => c.deliveryId === me);
  const [confirm, setConfirm] = useState(false);
  const [sent, setSent] = useState(false);
  const name = (no: string) => customers.find(c => c.id === orders.find(o => o.orderNo === no)?.customerId)?.name ?? no;

  return (
    <Screen>
      <MaroonCard style={{ padding: 22 }}>
        <Text style={{ fontFamily: F.label, fontSize: 11, letterSpacing: 2, color: C.goldSoft }}>CASH IN HAND</Text>
        <Text style={{ fontFamily: F.price, fontSize: 34, color: C.onDark, marginTop: 6 }}>{rupee(inHand)}</Text>
        <Text style={{ fontFamily: F.body, fontSize: 13, color: C.onDarkMute, marginTop: 2 }}>
          {due.length ? `From ${due.length} ${due.length === 1 ? 'delivery' : 'deliveries'} · not handed over yet` : sent ? 'Handed over. Waiting for the admin to check.' : 'All cash handed over'}
        </Text>
        {due.length ? <Btn title={`Hand over ${rupee(inHand)} to admin`} icon="hand-left-outline" variant="gold" full style={{ marginTop: 18 }} onPress={() => setConfirm(true)} /> : null}
      </MaroonCard>

      {due.length ? (
        <>
          <H3 style={{ marginTop: 24, marginBottom: 10 }}>Collected in cash</H3>
          <Card style={{ paddingVertical: 4 }}>
            {due.map((o, i) => (
              <View key={o.id}>
                {i ? <Divider style={{ marginVertical: 0 }} /> : null}
                <Row style={{ justifyContent: 'space-between', paddingVertical: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }} numberOfLines={1}>{customers.find(c => c.id === o.customerId)?.name}</Text>
                    <Small>{o.orderNo} · {fmtDate(o.proof!.at)}</Small>
                  </View>
                  <Text style={{ fontFamily: F.price, fontSize: 15, color: C.ink }}>{rupee(o.proof!.received!)}</Text>
                </Row>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {upi.length ? (
        <>
          <H3 style={{ marginTop: 24, marginBottom: 4 }}>Received by UPI</H3>
          <Small style={{ marginBottom: 10 }}>Goes straight to the bank. Nothing to hand over.</Small>
          <Card style={{ paddingVertical: 4 }}>
            {upi.map((o, i) => (
              <View key={o.id}>
                {i ? <Divider style={{ marginVertical: 0 }} /> : null}
                <Row style={{ justifyContent: 'space-between', paddingVertical: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }} numberOfLines={1}>{customers.find(c => c.id === o.customerId)?.name}</Text>
                    <Small>{o.orderNo}{o.proof?.ref ? ` · ${o.proof.ref}` : ''}</Small>
                  </View>
                  <Text style={{ fontFamily: F.price, fontSize: 15, color: C.ink }}>{rupee(o.proof!.received!)}</Text>
                </Row>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <H3 style={{ marginTop: 24, marginBottom: 10 }}>Hand-over history</H3>
      {mine.length === 0 ? <Small>No hand-overs yet.</Small> : mine.map(s => (
        <Card key={s.id} style={{ marginBottom: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.price, fontSize: 17, color: C.ink }}>{rupee(s.declared)}</Text>
              <Small>{fmtDate(s.date)} · {s.orders.length} {s.orders.length === 1 ? 'order' : 'orders'}</Small>
            </View>
            <Badge label={s.status === 'Submitted' ? 'Submitted' : s.status} />
          </Row>
          {s.status === 'Mismatch' && s.verified != null ? (
            <Row gap={8} style={{ marginTop: 10, backgroundColor: C.goldSoft, borderRadius: R.sm, padding: 10, alignItems: 'flex-start' }}>
              <Ionicons name="alert-circle" size={16} color={C.maroon} />
              <Text style={{ flex: 1, fontFamily: F.body, fontSize: 12.5, color: C.maroon }}>
                Admin counted {rupee(s.verified)} · {rupee(Math.abs(s.declared - s.verified))} {s.verified < s.declared ? 'short' : 'extra'}
                {s.resolution === 'Recover' ? (s.recovered ? '\nYou paid the difference. Settled.' : `\nPlease pay ${rupee(s.declared - s.verified)} to the admin.`) : s.resolution === 'Write off' ? '\nAdmin wrote it off. Nothing to pay.' : '\nWaiting for the admin to decide.'}
              </Text>
            </Row>
          ) : null}
          <Small style={{ marginTop: 8 }} numberOfLines={2}>{s.orders.map(name).join(', ')}</Small>
        </Card>
      ))}

      <Sheet open={confirm} onClose={() => setConfirm(false)}>
        <H3>Hand over the cash?</H3>
        <Small style={{ marginTop: 4 }}>Give the cash to the admin. They'll count it and confirm in their app.</Small>
        <Card style={{ marginTop: 14, paddingVertical: 6 }}>
          <KV k="Deliveries" v={String(due.length)} />
          <KV k="Total cash" v={rupee(inHand)} bold />
        </Card>
        <Btn title="Yes, hand over" icon="checkmark" full style={{ marginTop: 18 }} onPress={() => { handOver(); setConfirm(false); setSent(true); }} />
      </Sheet>
    </Screen>
  );
}

/* ---------- Profile ---------- */
export function DeliveryProfile({ navigation }: any) {
  const { me, orders, logout, customers } = useStore();
  const a = findStaff(me)!;
  const done = orders.filter(o => o.deliveryId === me && isDone(o)).sort((x, y) => (y.proof?.at ?? y.placedAt).localeCompare(x.proof?.at ?? x.placedAt));
  const kg = done.reduce((s, o) => s + orderKg(o), 0);
  return (
    <Screen>
      <MaroonCard style={{ padding: 20 }}>
        <Row gap={14}>
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.head, fontSize: 24, color: C.maroon }}>{a.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.head, fontSize: 20, color: C.onDark }}>{a.name}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>Delivery · {a.phone}</Text>
          </View>
        </Row>
        <Row style={{ marginTop: 16, justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,.08)', borderRadius: R.sm, padding: 10 }}>
          <Text style={{ fontFamily: F.label, fontSize: 11, color: C.goldSoft, letterSpacing: 1.5 }}>VEHICLE</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.onDark }}>{a.vehicle}</Text>
        </Row>
      </MaroonCard>

      <Row gap={10} style={{ marginTop: 14 }}>
        <Card style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.price, fontSize: 22, color: C.ink }}>{done.length}</Text>
          <Small>Deliveries</Small>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.price, fontSize: 22, color: C.ink }}>{kg.toLocaleString('en-IN')} kg</Text>
          <Small>Rice delivered</Small>
        </Card>
      </Row>

      <H3 style={{ marginTop: 24, marginBottom: 10 }}>Delivery history</H3>
      {done.length === 0 ? <Small>No deliveries yet.</Small> : (
        <Card style={{ paddingVertical: 4 }}>
          {done.map((o, i) => (
            <Pressable key={o.id} onPress={() => navigation.navigate('Delivery', { id: o.id })}>
              {i ? <Divider style={{ marginVertical: 0 }} /> : null}
              <Row style={{ justifyContent: 'space-between', paddingVertical: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }} numberOfLines={1}>{customers.find(c => c.id === o.customerId)?.name}</Text>
                  <Small>{o.orderNo} · {fmtDate((o.proof?.at ?? o.timeline[o.timeline.length - 1].at), false)}</Small>
                </View>
                <Ionicons name="chevron-forward" size={16} color={C.gold} />
              </Row>
            </Pressable>
          ))}
        </Card>
      )}

      <Card style={{ marginTop: 14, paddingVertical: 4 }}>
        <Pressable onPress={() => Linking.openURL('tel:+919845000000')}>
          <Row gap={12} style={{ paddingVertical: 12 }}>
            <Ionicons name="call-outline" size={20} color={C.gold} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }}>Call the godown</Text>
              <Small>For pickups, changes or problems on the road</Small>
            </View>
          </Row>
        </Pressable>
      </Card>
      <Btn title="Log out" icon="log-out-outline" variant="outline" full style={{ marginTop: 20 }} onPress={logout} />
      <Small style={{ textAlign: 'center', marginTop: 14 }}>Shambhavi · version 1.0.0</Small>
    </Screen>
  );
}
