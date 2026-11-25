// Admin: godowns, stock report, day report, moving an order between godowns.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, rupee } from '../theme';
import { Badge, Btn, Card, Chip, Empty, Eyebrow, Field, Footer, H2, H3, KV, MaroonCard, Row, Screen, Small, fmtDate } from '../ui';
import { Order, PACKS, PRODUCTS, orderKg, orderTotal, productById } from '../data';
import { godownTeam, stockOf, useStore } from '../store';
import { reserve } from '../api';
import { Sheet } from './delivery';
import { SimpleTabs } from './admin';
import { MovesList, StockGrid, lowList, short } from './stock';

const Label = ({ children }: { children: string }) => <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginBottom: 6 }}>{children}</Text>;

/** One row of chips to pick "All godowns" or one godown. */
export function GodownChips({ value, onChange, all = true, onlyActive }: { value: string; onChange: (id: string) => void; all?: boolean; onlyActive?: boolean }) {
  const godowns = useStore(s => s.godowns).filter(g => !onlyActive || g.active);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
      {all ? <Chip label="All godowns" on={value === 'all'} onPress={() => onChange('all')} /> : null}
      {godowns.map(g => <Chip key={g.id} label={`${g.code} · ${g.name.replace(' Godown', '')}`} on={value === g.id} onPress={() => onChange(g.id)} />)}
    </ScrollView>
  );
}

/* ---------- Godowns ---------- */
export function AdminGodowns({ navigation }: any) {
  const { godowns, staff, stock, minLevels } = useStore();
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Small>Each godown needs 1 in-charge and 2 delivery agents to run.</Small>
      </Row>
      <Btn title="Add godown" icon="add" small style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={() => navigation.navigate('GodownForm', {})} />
      <View style={{ height: 16 }} />
      {godowns.length === 0 ? <Empty icon="business-outline" title="No godowns yet" /> : godowns.map(g => {
        const team = godownTeam(staff, g.id);
        const bags = PRODUCTS.reduce((t, p) => t + PACKS.reduce((u, kg) => u + stockOf(stock, g.id, p.id, kg), 0), 0);
        const low = lowList(stock, minLevels, g.id).length;
        const state = !g.active ? (team.ready ? 'Off' : 'Not ready') : 'Running';
        return (
          <Card key={g.id} style={{ marginBottom: 12, borderColor: g.active ? C.line : C.gold }} onPress={() => navigation.navigate('GodownForm', { id: g.id })}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Eyebrow>{g.code}</Eyebrow>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 16, color: C.ink }}>{g.name}</Text>
                <Small numberOfLines={1}>{g.address}</Small>
              </View>
              <Badge label={state} tone={state === 'Running' ? 'done' : 'gold'} />
            </Row>
            <Row gap={6} style={{ marginTop: 10 }}>
              <Ionicons name="person-circle-outline" size={16} color={C.gold} />
              <Text style={{ fontFamily: F.body, fontSize: 13.5, color: team.incharge ? C.ink : C.red }}>In-charge: {team.incharge?.name ?? 'not assigned'}</Text>
            </Row>
            <Row gap={6} style={{ marginTop: 4 }}>
              <Ionicons name="bicycle-outline" size={16} color={C.gold} />
              <Text style={{ fontFamily: F.body, fontSize: 13.5, color: team.delivery.length >= 2 ? C.ink : C.red }}>Delivery agents: {team.delivery.length ? team.delivery.map(d => d.name).join(', ') : 'none'}{team.delivery.length < 2 ? ` (need ${2 - team.delivery.length} more)` : ''}</Text>
            </Row>
            <Row gap={6} style={{ marginTop: 4 }}>
              <Ionicons name="cube-outline" size={16} color={C.gold} />
              <Small style={{ color: low ? C.red : C.mute }}>{bags.toLocaleString('en-IN')} bags in stock{low ? ` · ${low} item${low > 1 ? 's' : ''} low` : ''}</Small>
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}

export function GodownForm({ navigation, route }: any) {
  const { godowns, staff, saveGodown, orders } = useStore();
  const existing = godowns.find(g => g.id === route.params?.id);
  const [name, setName] = useState(existing?.name ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [active, setActive] = useState(existing?.active ?? false);
  const [tried, setTried] = useState(false);
  const [why, setWhy] = useState(false);
  const nextCode = 'GD' + String(Math.max(0, ...godowns.map(g => Number(g.code.replace(/\D/g, '')))) + 1).padStart(3, '0');
  const team = existing ? godownTeam(staff, existing.id) : { incharge: undefined, delivery: [], ready: false };
  const openOrders = existing ? orders.filter(o => o.godownId === existing.id && !['Delivered', 'Completed', 'Cancelled', 'Rejected'].includes(o.status)).length : 0;
  const err = !name.trim() ? 'Enter the godown name' : !address.trim() ? 'Enter the address' : '';
  const blockOn = active && !team.ready;
  const blockOff = existing?.active && !active && openOrders > 0;
  useEffect(() => { navigation.setOptions({ title: existing ? existing.code : 'New godown' }); }, []);
  const save = async () => {
    setTried(true);
    if (err || blockOn || blockOff) return;
    if (!existing && !(await reserve('godown'))) return;
    const g = saveGodown({ id: existing?.id, name: name.trim(), address: address.trim(), active: existing ? active : false });
    if (!existing) navigation.replace('GodownForm', { id: g.id }); else navigation.goBack();
  };
  return (
    <Screen footer={<Footer>{tried && err ? <Small style={{ textAlign: 'center', color: C.red, marginBottom: 8 }}>{err}</Small> : null}<Btn title={existing ? 'Save changes' : `Create ${nextCode}`} icon="checkmark" full disabled={!!blockOn || !!blockOff} onPress={save} /></Footer>}>
      <Card style={{ backgroundColor: C.bg2, borderColor: C.bg2, marginBottom: 20 }}>
        <KV k="Godown code" v={existing?.code ?? nextCode} bold />
        <Small style={{ marginTop: 6 }}>The code is made by the app and never repeats.</Small>
      </Card>
      <Field label="Godown name" icon="business-outline" value={name} onChangeText={setName} placeholder="Hunsur Road Godown" />
      <Field label="Address" icon="location-outline" value={address} onChangeText={setAddress} placeholder="Street, area, city" />

      {existing ? (
        <>
          <H3 style={{ marginTop: 8, marginBottom: 10 }}>Team</H3>
          <Card style={{ paddingVertical: 4 }}>
            <Row gap={12} style={{ paddingVertical: 12 }}>
              <Ionicons name="person-circle" size={22} color={team.incharge ? C.maroon : C.red} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>{team.incharge ? team.incharge.name : 'No in-charge yet'}</Text>
                <Small>{team.incharge ? `In-charge · ${team.incharge.phone}` : 'Every godown needs one'}</Small>
              </View>
              <Btn title={team.incharge ? 'Change' : 'Assign'} small variant={team.incharge ? 'outline' : 'primary'} onPress={() => navigation.navigate('StaffForm', { role: 'godown', godownId: existing.id })} />
            </Row>
            {team.delivery.map(d => (
              <Pressable key={d.id} onPress={() => navigation.navigate('StaffForm', { id: d.id })}>
                <Row gap={12} style={{ paddingVertical: 12, borderTopWidth: 1, borderColor: C.line }}>
                  <Ionicons name="bicycle" size={20} color={C.maroon} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }}>{d.name}</Text>
                    <Small>Delivery agent · {d.vehicle}</Small>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={C.mute} />
                </Row>
              </Pressable>
            ))}
            <Row gap={12} style={{ paddingVertical: 12, borderTopWidth: 1, borderColor: C.line }}>
              <Ionicons name="add-circle-outline" size={20} color={team.delivery.length < 2 ? C.red : C.gold} />
              <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13.5, color: team.delivery.length < 2 ? C.red : C.mute }}>{team.delivery.length < 2 ? `Add ${2 - team.delivery.length} more delivery agent${2 - team.delivery.length > 1 ? 's' : ''}` : 'Add another delivery agent'}</Text>
              <Btn title="Add" small variant="outline" onPress={() => navigation.navigate('StaffForm', { role: 'delivery', godownId: existing.id })} />
            </Row>
          </Card>

          <Pressable onPress={() => { if (!active && !team.ready) { setWhy(true); return; } setWhy(false); setActive(!active); }} style={{ marginTop: 14 }}>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>{active ? 'Running' : 'Switched off'}</Text>
                  <Small>{active ? 'Shops can be served from here' : 'No new shops or orders go here'}</Small>
                </View>
                <View style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: active ? C.maroon : C.line, padding: 3, alignItems: active ? 'flex-end' : 'flex-start' }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: active ? C.gold : C.bg }} />
                </View>
              </Row>
            </Card>
          </Pressable>
          {blockOn || why ? <Small style={{ marginTop: 8, color: C.red }}>To switch it on, first add an in-charge and at least 2 delivery agents.</Small> : null}
          {blockOff ? <Small style={{ marginTop: 8, color: C.red }}>{openOrders} order{openOrders > 1 ? 's are' : ' is'} still open here. Finish or move them first.</Small> : null}
        </>
      ) : <Small>After creating it, add the in-charge and 2 delivery agents. Then switch it on.</Small>}
    </Screen>
  );
}

/* ---------- Move an order to another godown ---------- */
export function MoveGodownSheet({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const { godowns, stock, moveOrderGodown } = useStore();
  const [pick, setPick] = useState('');
  const options = godowns.filter(g => g.active && g.id !== order.godownId);
  const enough = (gid: string) => order.lines.every(l => stockOf(stock, gid, l.productId, l.kg) >= l.qty);
  return (
    <Sheet open={open} onClose={onClose}>
      <H3>Send from another godown</H3>
      <Small style={{ marginTop: 4, marginBottom: 14 }}>That godown's in-charge will pack it, and their delivery agents will take it.</Small>
      {options.length === 0 ? <Small>No other running godown.</Small> : options.map(g => {
        const ok = enough(g.id), on = pick === g.id;
        return (
          <Pressable key={g.id} onPress={() => setPick(g.id)} style={{ padding: 14, borderRadius: R.md, borderWidth: 1, borderColor: on ? C.maroon : C.line, backgroundColor: on ? C.maroon : C.card, marginBottom: 10 }}>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: on ? C.onDark : C.ink }}>{g.code} · {g.name}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: on ? C.onDarkMute : ok ? C.mute : C.red, marginTop: 2 }}>
              {order.lines.map(l => `${short(productById(l.productId).name)} ${l.kg} kg: ${stockOf(stock, g.id, l.productId, l.kg)} of ${l.qty}`).join(' · ')}
            </Text>
            {!ok ? <Text style={{ fontFamily: F.bodyMed, fontSize: 12, color: on ? C.goldSoft : C.red, marginTop: 2 }}>Not enough here either</Text> : null}
          </Pressable>
        );
      })}
      <Btn title={pick ? `Move to ${godowns.find(g => g.id === pick)?.code}` : 'Pick a godown'} icon="swap-horizontal" full disabled={!pick} style={{ marginTop: 8 }}
        onPress={() => { moveOrderGodown(order.id, pick); onClose(); }} />
    </Sheet>
  );
}

/* ---------- Stock Report ---------- */
type Range = 'today' | '7' | '30' | 'all';
const since = (r: Range) => { const d = new Date(); if (r === 'today') { d.setHours(0, 0, 0, 0); return d.getTime(); } return r === 'all' ? 0 : Date.now() - Number(r) * 864e5; };

export function StockReport({ route }: any) {
  const { godowns, stock, minLevels } = useStore();
  const [g, setG] = useState<string>(route.params?.godownId ?? 'all');
  const [product, setProduct] = useState('');
  const [range, setRange] = useState<Range>('7');
  const ids = g === 'all' ? godowns.map(x => x.id) : [g];
  const moves = stock.filter(m => ids.includes(m.godownId) && (!product || m.productId === product) && new Date(m.at).getTime() >= since(range));
  const inQty = moves.filter(m => m.qty > 0 && m.kind !== 'Opening').reduce((t, m) => t + m.qty, 0);
  const outQty = -moves.filter(m => m.qty < 0).reduce((t, m) => t + m.qty, 0);
  const low = ids.flatMap(id => lowList(stock, minLevels, id).map(x => ({ ...x, code: godowns.find(gg => gg.id === id)?.code })));
  const total = ids.reduce((t, id) => t + PRODUCTS.reduce((u, p) => u + PACKS.reduce((v, kg) => v + stockOf(stock, id, p.id, kg), 0), 0), 0);
  return (
    <Screen>
      <Label>GODOWN</Label>
      <GodownChips value={g} onChange={setG} />
      <View style={{ height: 12 }} />
      <Label>RICE</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
        <Chip label="All rice" on={!product} onPress={() => setProduct('')} />
        {PRODUCTS.map(p => <Chip key={p.id} label={short(p.name)} on={product === p.id} onPress={() => setProduct(p.id)} />)}
      </ScrollView>

      <MaroonCard style={{ marginTop: 16, padding: 0 }}>
        <Row gap={0}>
          {[['Bags in stock', total.toLocaleString('en-IN')], ['Low items', String(low.length)]].map(([k, v], i) => (
            <View key={k} style={{ flex: 1, padding: 16, borderLeftWidth: i ? 1 : 0, borderColor: 'rgba(232,201,122,.2)' }}>
              <Text style={{ fontFamily: F.price, fontSize: 22, color: C.onDark }}>{v}</Text>
              <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 1.2, color: C.goldSoft, marginTop: 2 }}>{k.toUpperCase()}</Text>
            </View>
          ))}
        </Row>
      </MaroonCard>

      <H3 style={{ marginTop: 20, marginBottom: 10 }}>{g === 'all' ? 'All godowns together' : godowns.find(x => x.id === g)?.name}</H3>
      <StockGrid godownIds={ids} productFilter={product || undefined} showNeeded />
      <Small style={{ marginTop: 6 }}>Bags per rice and bag size. Red = below the low-stock level (20 bags).</Small>

      {g === 'all' && godowns.length > 1 ? (
        <>
          <H3 style={{ marginTop: 22, marginBottom: 10 }}>Godown by godown</H3>
          <Card style={{ paddingVertical: 4 }}>
            {godowns.map((gd, i) => {
              const bags = PRODUCTS.filter(p => !product || p.id === product).reduce((t, p) => t + PACKS.reduce((u, kg) => u + stockOf(stock, gd.id, p.id, kg), 0), 0);
              const l = lowList(stock, minLevels, gd.id).filter(x => !product || x.p.id === product).length;
              return (
                <Pressable key={gd.id} onPress={() => setG(gd.id)}>
                  <Row style={{ justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }}>{gd.code} · {gd.name}</Text>
                      <Small style={{ color: l ? C.red : C.mute }}>{l ? `${l} low item${l > 1 ? 's' : ''}` : 'Nothing low'}</Small>
                    </View>
                    <Text style={{ fontFamily: F.price, fontSize: 16, color: C.ink }}>{bags.toLocaleString('en-IN')} bags</Text>
                  </Row>
                </Pressable>
              );
            })}
          </Card>
        </>
      ) : null}

      {low.length ? (
        <>
          <H3 style={{ marginTop: 22, marginBottom: 10 }}>Running low</H3>
          <Card style={{ paddingVertical: 4 }}>
            {low.filter(x => !product || x.p.id === product).map((x, i) => (
              <Row key={`${x.code}-${x.p.id}-${x.kg}`} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
                <Text style={{ fontFamily: F.bodyMed, fontSize: 13.5, color: C.ink }}>{x.code} · {short(x.p.name)} {x.kg} kg</Text>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 13.5, color: C.red }}>{x.have} bags</Text>
              </Row>
            ))}
          </Card>
        </>
      ) : null}

      <Row style={{ justifyContent: 'space-between', marginTop: 22, marginBottom: 10 }}>
        <H3>Stock in and out</H3>
      </Row>
      <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 10 }}>
        {([['today', 'Today'], ['7', '7 days'], ['30', '30 days'], ['all', 'All']] as [Range, string][]).map(([k, l]) => <Chip key={k} label={l} on={range === k} onPress={() => setRange(k)} />)}
      </Row>
      <Row gap={10} style={{ marginBottom: 10 }}>
        <Card style={{ flex: 1 }}><Text style={{ fontFamily: F.price, fontSize: 18, color: C.ink }}>+{inQty}</Text><Small>bags in</Small></Card>
        <Card style={{ flex: 1 }}><Text style={{ fontFamily: F.price, fontSize: 18, color: C.red }}>−{outQty}</Text><Small>bags out</Small></Card>
      </Row>
      <MovesList moves={moves} showGodown={g === 'all'} limit={50} />
    </Screen>
  );
}

/* ---------- Day Report ---------- */
const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD in India
const todayKey = () => dayKey(new Date().toISOString());
const shiftDay = (k: string, n: number) => { const d = new Date(k + 'T12:00:00+05:30'); d.setDate(d.getDate() + n); return dayKey(d.toISOString()); };

export function DayReport() {
  const { godowns, orders, cash, staff } = useStore();
  const [day, setDay] = useState(todayKey());
  const [g, setG] = useState('all');
  const ids = g === 'all' ? godowns.map(x => x.id) : [g];
  const stats = (gids: string[]) => {
    const inG = orders.filter(o => o.godownId && gids.includes(o.godownId));
    const on = (o: Order, st: string[]) => o.timeline.some(t => st.includes(t.status) && dayKey(t.at) === day);
    const received = inG.filter(o => dayKey(o.placedAt) === day);
    const delivered = inG.filter(o => on(o, ['Delivered']));
    const completed = inG.filter(o => on(o, ['Completed']));
    const pending = inG.filter(o => dayKey(o.placedAt) <= day && !o.timeline.some(t => ['Delivered', 'Completed', 'Cancelled', 'Rejected'].includes(t.status) && dayKey(t.at) <= day));
    const cod = delivered.filter(o => o.method === 'cod').reduce((t, o) => t + (o.proof?.received ?? 0), 0);
    const dIds = new Set(staff.filter(s => s.role === 'delivery' && s.godownId && gids.includes(s.godownId)).map(s => s.id));
    const handed = cash.filter(c => dIds.has(c.deliveryId) && dayKey(c.date) === day);
    const live = received.filter(o => !['Cancelled', 'Rejected'].includes(o.status));
    return {
      received: received.length, completed: completed.length, delivered: delivered.length, pending: pending.length, cod,
      handed: handed.reduce((t, c) => t + c.declared, 0), verified: handed.reduce((t, c) => t + (c.verified ?? 0), 0), handedN: handed.length,
      uncounted: handed.filter(c => c.status === 'Submitted').length,
      sales: live.reduce((t, o) => t + orderTotal(o), 0), kg: live.reduce((t, o) => t + orderKg(o), 0), live,
    };
  };
  const s = useMemo(() => stats(ids), [orders, cash, staff, day, g]);
  const byRice = PRODUCTS.map(p => {
    const lines = s.live.flatMap(o => o.lines.filter(l => l.productId === p.id));
    return { name: short(p.name), bags: lines.reduce((t, l) => t + l.qty, 0), kg: lines.reduce((t, l) => t + l.kg * l.qty, 0), amt: lines.reduce((t, l) => t + l.price * l.qty, 0) };
  }).filter(r => r.bags);
  const label = new Date(day + 'T12:00:00+05:30').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  const tile = (k: string, v: string, strong?: boolean) => (
    <View key={k} style={{ width: '48%', flexGrow: 1, padding: 14, borderRadius: R.lg, borderWidth: 1, borderColor: strong ? C.maroon : C.line, backgroundColor: strong ? C.maroon : C.card }}>
      <Text style={{ fontFamily: F.price, fontSize: 19, color: strong ? C.onDark : C.ink }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
      <Text style={{ fontFamily: F.body, fontSize: 12.5, color: strong ? C.onDarkMute : C.mute }}>{k}</Text>
    </View>
  );
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', padding: 6, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: C.card }}>
        <Pressable onPress={() => setDay(shiftDay(day, -1))} hitSlop={8} style={{ padding: 8 }}><Ionicons name="chevron-back" size={20} color={C.maroon} /></Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink }}>{label}</Text>
          {day === todayKey() ? <Small>Today</Small> : <Pressable onPress={() => setDay(todayKey())}><Small style={{ color: C.gold }}>Back to today</Small></Pressable>}
        </View>
        <Pressable disabled={day >= todayKey()} onPress={() => setDay(shiftDay(day, 1))} hitSlop={8} style={{ padding: 8, opacity: day >= todayKey() ? 0.3 : 1 }}><Ionicons name="chevron-forward" size={20} color={C.maroon} /></Pressable>
      </Row>
      <View style={{ height: 12 }} />
      <GodownChips value={g} onChange={setG} />

      <H3 style={{ marginTop: 20, marginBottom: 10 }}>Orders</H3>
      <Row gap={10} style={{ flexWrap: 'wrap' }}>
        {tile('Orders received', String(s.received))}
        {tile('Orders completed', String(s.completed))}
        {tile('Still pending', String(s.pending))}
        {tile('Deliveries done', String(s.delivered))}
      </Row>

      <H3 style={{ marginTop: 20, marginBottom: 10 }}>Money</H3>
      <Row gap={10} style={{ flexWrap: 'wrap' }}>
        {tile('Sales (orders received)', rupee(s.sales), true)}
        {tile('Rice sold', `${s.kg.toLocaleString('en-IN')} kg`)}
        {tile('Cash collected on delivery', rupee(s.cod))}
        {tile(`Cash handed to admin${s.handedN ? ` · ${s.handedN}` : ''}`, rupee(s.handed))}
      </Row>
      {s.uncounted ? <Small style={{ marginTop: 6, color: C.gold }}>{s.uncounted} hand-over{s.uncounted > 1 ? 's' : ''} not counted yet. Open More → Cash from delivery.</Small>
        : s.handed && s.verified !== s.handed ? <Small style={{ marginTop: 6, color: C.red }}>Admin counted {rupee(s.verified)} of {rupee(s.handed)} handed over.</Small> : null}

      <H3 style={{ marginTop: 20, marginBottom: 10 }}>Sales by rice</H3>
      {byRice.length ? (
        <Card style={{ paddingVertical: 4 }}>
          {byRice.map((r, i) => (
            <Row key={r.name} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
              <View><Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }}>{r.name}</Text><Small>{r.bags} bags · {r.kg.toLocaleString('en-IN')} kg</Small></View>
              <Text style={{ fontFamily: F.price, fontSize: 15, color: C.ink }}>{rupee(r.amt)}</Text>
            </Row>
          ))}
        </Card>
      ) : <Card><Small>No orders on this day.</Small></Card>}

      {g === 'all' && godowns.length > 1 ? (
        <>
          <H3 style={{ marginTop: 20, marginBottom: 10 }}>Godown by godown</H3>
          <Card style={{ paddingVertical: 4 }}>
            <Row gap={0} style={{ paddingVertical: 8 }}>
              {['GODOWN', 'ORDERS', 'DONE', 'PENDING', 'SALES'].map((h, i) => <Text key={h} style={{ flex: i === 0 ? 1.3 : 1, textAlign: i === 0 ? 'left' : 'right', fontFamily: F.label, fontSize: 9.5, letterSpacing: 0.4, color: C.mute }}>{h}</Text>)}
            </Row>
            {godowns.map(gd => {
              const x = stats([gd.id]);
              return (
                <Pressable key={gd.id} onPress={() => setG(gd.id)}>
                  <Row gap={0} style={{ paddingVertical: 11, borderTopWidth: 1, borderColor: C.line }}>
                    <Text style={{ flex: 1.3, fontFamily: F.bodySemi, fontSize: 13.5, color: C.maroon }}>{gd.code}</Text>
                    {[x.received, x.delivered, x.pending].map((v, i) => <Text key={i} style={{ flex: 1, textAlign: 'right', fontFamily: F.bodyMed, fontSize: 13.5, color: C.ink }}>{v}</Text>)}
                    <Text style={{ flex: 1, textAlign: 'right', fontFamily: F.bodySemi, fontSize: 13, color: C.ink }} numberOfLines={1} adjustsFontSizeToFit>{rupee(x.sales)}</Text>
                  </Row>
                </Pressable>
              );
            })}
          </Card>
          <Small style={{ marginTop: 6 }}>Tap a godown to see its own report.</Small>
        </>
      ) : null}
    </Screen>
  );
}
