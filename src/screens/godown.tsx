// Godown app: take new orders, process, pack (invoice is created), and hand over to a delivery person.
import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, Image, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, rupee } from '../theme';
import { Badge, Btn, NextStep, Card, Chip, Divider, Empty, Eyebrow, Footer, H2, H3, KV, MaroonCard, Row, Screen, Small, bags, fmtDate } from '../ui';
import { Order, PAY_LABEL, PRODUCTS, orderKg, orderTotal, productById } from '../data';
import { Stage, stageOf, useStore, findStaff, deliveryStaff, stockOf } from '../store';
import { reserve } from '../api';
import { StockGrid, StockInSheet, AdjustSheet, MovesList, lowList, short } from './stock';
import { Sheet } from './delivery';

type GTab = 'New' | 'Processing' | 'Packed' | 'Sent';
const nBags = (o: Order) => o.lines.reduce((s, l) => s + l.qty, 0);
const gTab = (o: Order): GTab | null => {
  const st: Stage = stageOf(o);
  return st === 'New' || st === 'Processing' || st === 'Packed' ? st : st === 'On the way' ? 'Sent' : null;
};


/* Assign sheet, shared with admin */
export function AssignSheet({ open, onClose, order, onDone }: { open: boolean; onClose: () => void; order?: Order; onDone?: () => void }) {
  const { orders, assignDelivery } = useStore();
  const [pick, setPick] = useState<string | undefined>(order?.deliveryId);
  if (!order) return null;
  const load = (id: string) => orders.filter(o => o.deliveryId === id && stageOf(o) === 'On the way').length;
  return (
    <Sheet open={open} onClose={onClose}>
      <H3>{order.deliveryId ? 'Change delivery person' : 'Assign delivery'}</H3>
      <Small style={{ marginTop: 4, marginBottom: 14 }}>{order.orderNo} · {bags(nBags(order))} · {orderKg(order)} kg</Small>
      {deliveryStaff(false, order.godownId).map(d => {
        const on = pick === d.id;
        return (
          <Pressable key={d.id} onPress={() => setPick(d.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, borderWidth: 1, borderColor: on ? C.maroon : C.line, backgroundColor: on ? C.maroon : C.card, marginBottom: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: on ? C.gold : C.bg2, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="bicycle" size={19} color={C.maroon} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: on ? C.onDark : C.ink }}>{d.name}</Text>
              <Text style={{ fontFamily: F.body, fontSize: 12.5, color: on ? C.onDarkMute : C.mute }}>{d.vehicle} · {load(d.id)} on the road</Text>
            </View>
            {on ? <Ionicons name="checkmark-circle" size={22} color={C.goldSoft} /> : null}
          </Pressable>
        );
      })}
      <Btn title={pick && pick !== order.deliveryId ? `Send with ${findStaff(pick)?.name}` : 'Pick a delivery person'} icon="send" full
        disabled={!pick || pick === order.deliveryId} style={{ marginTop: 8 }}
        onPress={() => { assignDelivery(order.id, pick!); onClose(); onDone?.(); }} />
    </Sheet>
  );
}

/* ---------- Queue ---------- */
export function GodownQueue({ navigation }: any) {
  const { orders, customers, me, startProcessing, markPacked } = useStore();
  const staff = findStaff(me);
  const myG = staff?.godownId;
  const godown = useStore(st => st.godowns.find(g => g.id === myG));
  const [tab, setTab] = useState<GTab>('New');
  const [assign, setAssign] = useState<Order | undefined>();
  const groups = useMemo(() => {
    const g: Record<GTab, Order[]> = { New: [], Processing: [], Packed: [], Sent: [] };
    orders.forEach(o => { const t = o.godownId === myG ? gTab(o) : null; if (t) g[t].push(o); });
    (Object.keys(g) as GTab[]).forEach(k => g[k].sort((a, b) => a.placedAt.localeCompare(b.placedAt)));
    return g;
  }, [orders, myG]);
  const list = groups[tab];
  const waitingBags = [...groups.New, ...groups.Processing, ...groups.Packed].reduce((s, o) => s + nBags(o), 0);
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const action = (o: Order) => tab === 'New' ? { t: 'Start processing', i: 'play' as const, go: () => startProcessing(o.id) }
    : tab === 'Processing' ? { t: 'Open to pack', i: 'cube' as const, go: () => navigation.navigate('GodownOrder', { id: o.id }) }
    : tab === 'Packed' ? { t: 'Assign delivery', i: 'bicycle' as const, go: () => setAssign(o) } : null;

  return (
    <Screen>
      <Eyebrow>{today.toUpperCase()}</Eyebrow>
      <H2 style={{ marginTop: 2 }}>Namaskara, {staff?.name ?? 'Godown'}</H2>
      {godown ? (
        <Row gap={6} style={{ marginTop: 6 }}>
          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: C.maroon }}>
            <Text style={{ fontFamily: F.label, fontSize: 11, letterSpacing: 1.2, color: C.goldSoft }}>{godown.code}</Text>
          </View>
          <Small>{godown.name}</Small>
        </Row>
      ) : (
        <Card style={{ marginTop: 14, backgroundColor: C.goldSoft, borderColor: C.gold }}>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.maroon }}>You are not assigned to a godown</Text>
          <Small style={{ color: C.maroon }}>Ask the admin to assign you. Until then you won't see any orders.</Small>
        </Card>
      )}
      <View style={{ marginTop: 14 }}>
        {groups.New.length ? <NextStep icon="play" title={`Start ${groups.New.length} new order${groups.New.length > 1 ? 's' : ''}`} sub="Tap Start processing, then pack the bags" onPress={() => setTab('New')} />
          : groups.Processing.length ? <NextStep icon="cube" title={`Finish packing ${groups.Processing.length} order${groups.Processing.length > 1 ? 's' : ''}`} sub="Tick every line, then Mark packed" onPress={() => setTab('Processing')} />
          : groups.Packed.length ? <NextStep icon="bicycle" title={`Give ${groups.Packed.length} packed order${groups.Packed.length > 1 ? 's' : ''} to delivery`} sub="Tap Assign delivery" onPress={() => setTab('Packed')} />
          : <NextStep done icon="checkmark-done" title="No orders waiting" sub="New orders will show up here and in the bell" />}
      </View>
      <MaroonCard style={{ marginTop: 16, padding: 0 }}>
        <Row gap={0}>
          {(['New', 'Processing', 'Packed'] as GTab[]).map((k, i) => (
            <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 16, paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderColor: 'rgba(232,201,122,.2)' }}>
              <Text style={{ fontFamily: F.price, fontSize: 22, color: C.onDark }}>{groups[k].length}</Text>
              <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 1.2, color: C.goldSoft, marginTop: 2 }}>{k.toUpperCase()}</Text>
            </Pressable>
          ))}
        </Row>
        <View style={{ borderTopWidth: 1, borderColor: 'rgba(232,201,122,.2)', paddingVertical: 10, paddingHorizontal: 14 }}>
          <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>{waitingBags} bags waiting to go out</Text>
        </View>
      </MaroonCard>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 20, marginBottom: 14, marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
        {(['New', 'Processing', 'Packed', 'Sent'] as GTab[]).map(k => <Chip key={k} label={`${k} · ${groups[k].length}`} on={tab === k} onPress={() => setTab(k)} />)}
      </ScrollView>

      {list.length === 0 ? (
        <Empty icon={tab === 'Sent' ? 'bicycle-outline' : 'cube-outline'} title={tab === 'New' ? 'No new orders' : tab === 'Processing' ? 'Nothing in processing' : tab === 'Packed' ? 'Nothing waiting for delivery' : 'Nothing out on the road'} />
      ) : list.map(o => {
        const c = customers.find(x => x.id === o.customerId)!;
        const a = action(o);
        const d = findStaff(o.deliveryId);
        return (
          <Card key={o.id} style={{ marginBottom: 12 }} onPress={() => navigation.navigate('GodownOrder', { id: o.id })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink }}>{o.orderNo}</Text>
              <Small>{fmtDate(o.placedAt)}</Small>
            </Row>
            <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink, marginTop: 4 }} numberOfLines={1}>{c.name}</Text>
            <Small numberOfLines={1}>{c.area} · {PAY_LABEL[o.method]}{o.invoiceNo ? ` · ${o.invoiceNo}` : ''}</Small>
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 10 }}>
              {o.lines.map((l, i) => (
                <View key={i} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: R.pill, backgroundColor: C.bg2 }}>
                  <Text style={{ fontFamily: F.bodyMed, fontSize: 12, color: C.maroon }}>{productById(l.productId).name.replace(' Rice', '')} {l.kg} kg × {l.qty}</Text>
                </View>
              ))}
            </Row>
            {tab === 'Sent' && d ? (
              <Row gap={6} style={{ marginTop: 10 }}>
                <Ionicons name="bicycle" size={14} color={C.gold} />
                <Small>{d.name} · {o.status === 'Out for Delivery' ? 'on the way' : 'to pick up'}</Small>
              </Row>
            ) : null}
            {a ? <Btn title={a.t} icon={a.i} small full style={{ marginTop: 12 }} variant={tab === 'Packed' ? 'gold' : 'primary'} onPress={a.go} /> : null}
          </Card>
        );
      })}
      <AssignSheet key={assign?.id} open={!!assign} order={assign} onClose={() => setAssign(undefined)} />
    </Screen>
  );
}

/* ---------- Order (packing checklist) ---------- */
export function GodownOrder({ navigation, route }: any) {
  const o = useStore(s => s.orders.find(x => x.id === route.params.id));
  const c = useStore(s => s.customers.find(x => x.id === o?.customerId));
  const { startProcessing, markPacked, stock } = useStore();
  const [ticked, setTicked] = useState<Record<number, boolean>>({});
  const [assign, setAssign] = useState(false);
  const [shortMsg, setShortMsg] = useState('');
  const [packing, setPacking] = useState(false);
  if (!o || !c) return <Screen><Empty icon="cube-outline" title="Order not found" /></Screen>;
  const t = gTab(o);
  const allTicked = o.lines.every((_, i) => ticked[i]);
  const d = findStaff(o.deliveryId);
  const footer = t === 'New' ? <Btn title="Start processing" icon="play" full onPress={() => startProcessing(o.id)} />
    : t === 'Processing' ? <>
        {!allTicked ? <Small style={{ textAlign: 'center', marginBottom: 8 }}>Tick every line once the bags are ready</Small> : null}
        <Btn title={packing ? 'Saving…' : 'Mark packed · create invoice'} icon="cube" full disabled={!allTicked || packing} onPress={async () => {
          const st = useStore.getState();
          const enough = o.lines.every(l => stockOf(st.stock, o.godownId!, l.productId, l.kg) >= l.qty);
          if (enough) { setPacking(true); const got = await reserve('invoice'); setPacking(false); if (!got) return; }
          const r = markPacked(o.id);
          setShortMsg(r.ok ? '' : r.short.map(x => `${short(productById(x.productId).name)} ${x.kg} kg: need ${x.need}, only ${x.have} in stock`).join('\n'));
        }} />
      </>
    : t === 'Packed' ? <Btn title="Assign delivery" icon="bicycle" variant="gold" full onPress={() => setAssign(true)} />
    : t === 'Sent' && o.status === 'Assigned for Delivery' ? <Btn title="Change delivery person" icon="swap-horizontal" variant="outline" full onPress={() => setAssign(true)} /> : null;

  return (
    <Screen footer={footer ? <Footer>{footer}</Footer> : undefined}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Eyebrow>{o.orderNo}{o.invoiceNo ? ` · ${o.invoiceNo}` : ''}</Eyebrow>
          <H2 style={{ marginTop: 2 }}>{c.name}</H2>
          <Small>{c.area} · placed {fmtDate(o.placedAt)}</Small>
        </View>
        <Badge label={o.status} />
      </Row>
      {o.invoiceNo ? <Btn small title="Open invoice (bill)" icon="document-text-outline" variant="outline" style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => navigation.navigate('Invoice', { id: o.id })} /> : null}

      {shortMsg || (o.stockShort && t !== 'Packed' && t !== 'Sent') ? (
        <Row gap={10} style={{ marginTop: 16, padding: 14, borderRadius: R.md, backgroundColor: '#F6D6D2', alignItems: 'flex-start' }}>
          <Ionicons name="alert-circle" size={20} color={C.red} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.red }}>Not enough bags to pack this</Text>
            {shortMsg ? <Text style={{ fontFamily: F.body, fontSize: 13, color: C.red, marginTop: 2, lineHeight: 19 }}>{shortMsg}</Text> : null}
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.red, marginTop: 4 }}>The admin has been told. They can send it from another godown, or you can add bags that came in.</Text>
          </View>
        </Row>
      ) : null}
      <H3 style={{ marginTop: 22, marginBottom: 10 }}>{t === 'Processing' ? 'Packing list' : 'Bags'}</H3>
      <Card style={{ paddingVertical: 4 }}>
        {o.lines.map((l, i) => {
          const p = productById(l.productId);
          const on = t !== 'Processing' || !!ticked[i];
          const tick = t === 'Processing';
          return (
            <Pressable key={i} disabled={!tick} onPress={() => setTicked(x => ({ ...x, [i]: !x[i] }))}>
              {i ? <Divider style={{ marginVertical: 0 }} /> : null}
              <Row gap={12} style={{ paddingVertical: 12 }}>
                {tick ? (
                  <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: on ? 0 : 1.5, borderColor: C.gold, backgroundColor: on ? C.maroon : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <Ionicons name="checkmark" size={17} color={C.goldSoft} /> : null}
                  </View>
                ) : null}
                <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
                  <Image source={p.image} style={{ width: 32, height: 38 }} resizeMode="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink, textDecorationLine: tick && on ? 'line-through' : 'none' }}>{p.name}</Text>
                  <Small>{l.kg} kg bag{(t === 'New' || t === 'Processing') && o.godownId ? ` · ${stockOf(stock, o.godownId, l.productId, l.kg)} in stock` : ''}</Small>
                </View>
                <Text style={{ fontFamily: F.price, fontSize: 18, color: C.maroon }}>× {l.qty}</Text>
              </Row>
            </Pressable>
          );
        })}
      </Card>
      <Small style={{ marginTop: 8, textAlign: 'right' }}>{bags(nBags(o))} · {orderKg(o)} kg total</Small>

      <Card style={{ marginTop: 16 }}>
        <KV k="Payment" v={PAY_LABEL[o.method]} />
        <KV k="Order value" v={rupee(orderTotal(o))} bold />
        {d ? <KV k="Delivery" v={`${d.name} · ${d.vehicle}`} /> : null}
        <Divider />
        <Small>Deliver to</Small>
        <Text style={{ fontFamily: F.body, fontSize: 14, color: C.ink, marginTop: 2 }}>{o.address}</Text>
      </Card>
      <AssignSheet key={o.id + (o.deliveryId ?? '')} open={assign} order={o} onClose={() => setAssign(false)} />
    </Screen>
  );
}

/* ---------- Stock (this godown only) ---------- */
export function GodownStock() {
  const { me, stock, minLevels } = useStore();
  const myG = findStaff(me)?.godownId;
  const godown = useStore(st => st.godowns.find(g => g.id === myG));
  const [sheet, setSheet] = useState<'in' | 'adjust' | null>(null);
  if (!myG || !godown) return <Screen><Empty icon="cube-outline" title="You are not assigned to a godown" sub="Ask the admin to assign you." /></Screen>;
  const low = lowList(stock, minLevels, myG);
  const mine = stock.filter(m => m.godownId === myG);
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Eyebrow>{godown.code}</Eyebrow>
          <H2 style={{ marginTop: 2 }}>Stock</H2>
        </View>
      </Row>
      <Row gap={10} style={{ marginTop: 14 }}>
        <Btn title="Bags received" icon="arrow-down-circle" style={{ flex: 1 }} onPress={() => setSheet('in')} />
        <Btn title="Correct stock" icon="create-outline" variant="outline" style={{ flex: 1 }} onPress={() => setSheet('adjust')} />
      </Row>
      {low.length ? (
        <Row gap={10} style={{ marginTop: 14, padding: 12, borderRadius: R.md, backgroundColor: '#F6D6D2', alignItems: 'flex-start' }}>
          <Ionicons name="warning" size={18} color={C.red} />
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13, color: C.red, lineHeight: 19 }}>Low stock: {low.map(x => `${short(x.p.name)} ${x.kg} kg (${x.have})`).join(', ')}. Ask for more bags.</Text>
        </Row>
      ) : null}
      <H3 style={{ marginTop: 20, marginBottom: 10 }}>Bags in this godown</H3>
      <StockGrid godownIds={[myG]} showNeeded />
      <Small style={{ marginTop: 6 }}>Red = below 20 bags. "need" = bags for orders not packed yet.</Small>
      <H3 style={{ marginTop: 22, marginBottom: 10 }}>Recent changes</H3>
      <MovesList moves={mine} limit={20} />
      <StockInSheet godownId={myG} open={sheet === 'in'} onClose={() => setSheet(null)} />
      <AdjustSheet godownId={myG} open={sheet === 'adjust'} onClose={() => setSheet(null)} />
    </Screen>
  );
}

/* ---------- Profile ---------- */
export function GodownProfile() {
  const { me, logout, orders } = useStore();
  const s = findStaff(me);
  const godown = useStore(st => st.godowns.find(g => g.id === s?.godownId));
  const packed = orders.filter(o => o.timeline.some(t => t.status === 'Packed')).length;
  return (
    <Screen>
      <MaroonCard style={{ padding: 20 }}>
        <Row gap={14}>
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.head, fontSize: 24, color: C.maroon }}>{(s?.name ?? 'G')[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.head, fontSize: 20, color: C.onDark }}>{s?.name ?? 'Godown'}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>Godown in-charge · {s?.phone}</Text>
          </View>
        </Row>
      </MaroonCard>
      <Card style={{ marginTop: 14 }}>
        <KV k="Orders packed" v={String(packed)} />
        <KV k="Godown" v={godown ? `${godown.code} · ${godown.name}` : 'Not assigned'} />
        <KV k="Delivery staff" v={deliveryStaff(false, s?.godownId).map(d => d.name).join(', ') || 'None yet'} />
      </Card>
      <Btn title="Log out" icon="log-out-outline" variant="outline" full style={{ marginTop: 20 }} onPress={logout} />
      <Small style={{ textAlign: 'center', marginTop: 14 }}>Shambhavi · version 1.0.0</Small>
    </Screen>
  );
}
