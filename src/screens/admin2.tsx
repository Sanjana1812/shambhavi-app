// Admin pass 2: payments & dues, cash from delivery, reports, staff.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, TextInput, Platform, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, rupee } from '../theme';
import { Badge, Btn, Card, Chip, Empty, Field, Footer, H2, H3, KV, MaroonCard, Row, Screen, Small, fmtDate } from '../ui';
import { CashSubmission, Customer, PRODUCTS, Staff, digits10, orderKg, orderTotal } from '../data';
import { useStore } from '../store';
import { Sheet } from './delivery';
import { SimpleTabs } from './admin';
import { GodownChips } from './admin3';

const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;
const Label = ({ children }: { children: string }) => <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginBottom: 6 }}>{children}</Text>;

function MoneyInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <Row gap={6} style={{ borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.card, paddingHorizontal: 14, height: 54 }}>
      <Text style={{ fontFamily: F.price, fontSize: 22, color: C.mute }}>₹</Text>
      <TextInput value={value} onChangeText={t => onChange(t.replace(/\D/g, ''))} keyboardType="number-pad" autoFocus={autoFocus} placeholder="0" placeholderTextColor="#C9B49A"
        style={[{ flex: 1, fontFamily: F.price, fontSize: 22, color: C.ink }, noOutline]} />
    </Row>
  );
}

/* ---------- Record payment sheet ---------- */
const MODES = ['Cash', 'UPI', 'Cheque', 'Bank transfer'];
export function RecordPaymentSheet({ c, open, onClose }: { c?: Customer; open: boolean; onClose: () => void }) {
  const recordPayment = useStore(s => s.recordPayment);
  const [amt, setAmt] = useState('');
  const [mode, setMode] = useState('Cash');
  const [ref, setRef] = useState('');
  useEffect(() => { setAmt(c ? String(c.outstanding) : ''); setMode('Cash'); setRef(''); }, [c?.id, open]);
  if (!c) return null;
  const n = Number(amt) || 0;
  return (
    <Sheet open={open} onClose={onClose}>
      <H3>Payment from {c.name}</H3>
      <Small style={{ marginTop: 4, marginBottom: 16 }}>Due now: {rupee(c.outstanding)}. Their dues go down as soon as you save.</Small>
      <Label>AMOUNT RECEIVED</Label>
      <MoneyInput value={amt} onChange={setAmt} />
      {n > c.outstanding ? <Small style={{ color: C.red, marginTop: 6 }}>That's more than the {rupee(c.outstanding)} due.</Small> : null}
      <View style={{ height: 14 }} />
      <Label>HOW DID THEY PAY?</Label>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {MODES.map(m => <Chip key={m} label={m} on={mode === m} onPress={() => setMode(m)} />)}
      </Row>
      {mode !== 'Cash' ? <View style={{ marginTop: 12 }}><Field value={ref} onChangeText={setRef} placeholder={mode === 'Cheque' ? 'Cheque number' : 'Reference number (optional)'} /></View> : null}
      <Btn title={`Save ${rupee(n)} payment`} icon="checkmark" full disabled={!n || n > c.outstanding} style={{ marginTop: 18 }}
        onPress={() => { recordPayment(c.id, n, mode, ref || undefined); onClose(); }} />
    </Sheet>
  );
}

/* ---------- Payments & dues ---------- */
export function AdminPayments({ navigation }: any) {
  const { customers, payments } = useStore();
  const [tab, setTab] = useState<'dues' | 'received'>('dues');
  const [pay, setPay] = useState<Customer | undefined>();
  const dues = customers.filter(c => c.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding);
  const total = dues.reduce((s, c) => s + c.outstanding, 0);
  const weekAgo = Date.now() - 7 * 864e5;
  const recent = [...payments].sort((a, b) => b.at.localeCompare(a.at));
  const week = recent.filter(p => new Date(p.at).getTime() >= weekAgo).reduce((s, p) => s + p.amount, 0);
  const name = (id: string) => customers.find(c => c.id === id)?.name ?? '';
  return (
    <Screen>
      <MaroonCard style={{ padding: 0 }}>
        <Row gap={0}>
          <View style={{ flex: 1, padding: 18 }}>
            <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.goldSoft }}>TOTAL DUES</Text>
            <Text style={{ fontFamily: F.price, fontSize: 24, color: C.onDark, marginTop: 4 }} numberOfLines={1} adjustsFontSizeToFit>{rupee(total)}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12, color: C.onDarkMute }}>{dues.length} {dues.length === 1 ? "customer" : "customers"}</Text>
          </View>
          <View style={{ flex: 1, padding: 18, borderLeftWidth: 1, borderColor: 'rgba(232,201,122,.2)' }}>
            <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.goldSoft }}>RECEIVED · 7 DAYS</Text>
            <Text style={{ fontFamily: F.price, fontSize: 24, color: C.onDark, marginTop: 4 }} numberOfLines={1} adjustsFontSizeToFit>{rupee(week)}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12, color: C.onDarkMute }}>all payments</Text>
          </View>
        </Row>
      </MaroonCard>
      <View style={{ marginTop: 14 }}>
        <SimpleTabs value={tab} onChange={setTab} tabs={[{ k: 'dues', l: 'Who owes', n: dues.length }, { k: 'received', l: 'Payments in', n: payments.length }]} />
      </View>
      <View style={{ height: 16 }} />
      {tab === 'dues' ? (
        dues.length === 0 ? <Empty icon="checkmark-done-outline" title="No one owes anything" /> : dues.map(c => {
          const used = c.creditLimit ? Math.min(1, c.outstanding / c.creditLimit) : 1;
          const over = c.outstanding > c.creditLimit;
          return (
            <Card key={c.id} style={{ marginBottom: 12, borderColor: over ? C.gold : C.line }} onPress={() => navigation.navigate('AdminCustomer', { id: c.id })}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ fontFamily: F.bodySemi, fontSize: 16, color: C.ink }} numberOfLines={1}>{c.name}</Text>
                  <Small>{c.code} · {c.area}</Small>
                </View>
                <Text style={{ fontFamily: F.price, fontSize: 17, color: C.maroon }}>{rupee(c.outstanding)}</Text>
              </Row>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: C.bg2, marginTop: 12, overflow: 'hidden' }}>
                <View style={{ width: `${used * 100}%`, height: '100%', backgroundColor: over ? C.red : C.gold }} />
              </View>
              <Small style={{ marginTop: 6 }}>{over ? `${rupee(c.outstanding - c.creditLimit)} over the ${rupee(c.creditLimit)} limit` : `of ${rupee(c.creditLimit)} limit`}{c.status !== 'Active' ? ' · On hold' : ''}</Small>
              <Row gap={10} style={{ marginTop: 12 }}>
                <Btn title="Call" icon="call" variant="outline" small style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:+91${digits10(c.phone)}`)} />
                <Btn title="Record payment" icon="add" small style={{ flex: 1.4 }} onPress={() => setPay(c)} />
              </Row>
            </Card>
          );
        })
      ) : (
        recent.length === 0 ? <Empty icon="wallet-outline" title="No payments yet" /> : (
          <Card style={{ paddingVertical: 4 }}>
            {recent.map((p, i) => (
              <Row key={p.id} gap={12} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={p.mode === 'Cash' ? 'cash-outline' : p.mode === 'Cheque' ? 'document-outline' : 'phone-portrait-outline'} size={17} color={C.maroon} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }} numberOfLines={1}>{name(p.customerId)}</Text>
                  <Small numberOfLines={1}>{p.method === 'repayment' ? 'Dues payment' : p.method === 'cod' ? `COD · ${p.orderNo}` : `Advance · ${p.orderNo}`} · {p.mode} · {fmtDate(p.at, false)}</Small>
                </View>
                <Text style={{ fontFamily: F.price, fontSize: 15, color: C.ink }}>{rupee(p.amount)}</Text>
              </Row>
            ))}
          </Card>
        )
      )}
      <RecordPaymentSheet c={pay} open={!!pay} onClose={() => setPay(undefined)} />
    </Screen>
  );
}

/* ---------- Cash from delivery ---------- */
export function AdminCash() {
  const { cash, orders, customers, resolveCash, markRecovered } = useStore();
  // Needs action: not counted yet, or short and not settled.
  const open = (c: CashSubmission) => c.status === 'Submitted' || (c.status === 'Mismatch' && (c.verified ?? 0) < c.declared && (!c.resolution || (c.resolution === 'Recover' && !c.recovered)));
  const [tab, setTab] = useState<'check' | 'done'>(cash.some(open) ? 'check' : 'done');
  // New hand-overs can arrive while this screen is open: show them straight away.
  const newOpen = cash.filter(open).length;
  const lastOpen = React.useRef(newOpen);
  React.useEffect(() => { if (newOpen > lastOpen.current) setTab('check'); lastOpen.current = newOpen; }, [newOpen]);
  const [count, setCount] = useState<CashSubmission | undefined>();
  const list = cash.filter(c => (tab === 'check' ? open(c) : !open(c))).sort((a, b) => b.date.localeCompare(a.date));
  const toCheck = cash.filter(c => c.status === 'Submitted');
  const openCount = cash.filter(open).length;
  const name = (no: string) => customers.find(c => c.id === orders.find(o => o.orderNo === no)?.customerId)?.name ?? no;
  return (
    <Screen>
      <MaroonCard style={{ padding: 20 }}>
        <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.goldSoft }}>CASH WAITING TO BE COUNTED</Text>
        <Text style={{ fontFamily: F.price, fontSize: 28, color: C.onDark, marginTop: 4 }}>{rupee(toCheck.reduce((s, c) => s + c.declared, 0))}</Text>
        <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>{toCheck.length ? `${toCheck.length} hand-over${toCheck.length > 1 ? 's' : ''} from delivery staff` : 'Nothing to count right now'}</Text>
      </MaroonCard>
      <View style={{ marginTop: 14 }}>
        <SimpleTabs value={tab} onChange={setTab} tabs={[{ k: 'check', l: 'To do', n: openCount }, { k: 'done', l: 'Settled', n: cash.length - openCount }]} />
      </View>
      <View style={{ height: 16 }} />
      {list.length === 0 ? <Empty icon={tab === 'check' ? 'checkmark-done-outline' : 'cash-outline'} title={tab === 'check' ? 'No cash to count' : 'Nothing checked yet'} sub={tab === 'check' ? 'When delivery staff hand over cash, it shows up here.' : undefined} /> : list.map(s => {
        const d = useStore.getState().staff.find(x => x.id === s.deliveryId);
        return (
          <Card key={s.id} style={{ marginBottom: 12, borderColor: s.status === 'Submitted' ? C.gold : C.line }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 16, color: C.ink }}>{d?.name ?? 'Delivery'}</Text>
                <Small>{fmtDate(s.date)} · {s.orders.length} {s.orders.length === 1 ? 'order' : 'orders'}</Small>
              </View>
              <Badge label={s.status === 'Submitted' ? 'To count' : s.status} tone={s.status === 'Submitted' ? 'gold' : s.status === 'Verified' ? 'done' : 'gold'} />
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
              <Small>They say</Small>
              <Text style={{ fontFamily: F.price, fontSize: 16, color: C.ink }}>{rupee(s.declared)}</Text>
            </Row>
            {s.verified != null ? (
              <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
                <Small>You counted</Small>
                <Text style={{ fontFamily: F.price, fontSize: 16, color: s.verified === s.declared ? C.ink : C.red }}>{rupee(s.verified)}</Text>
              </Row>
            ) : null}
            {s.status === 'Mismatch' && s.verified != null ? (
              <Row gap={8} style={{ marginTop: 10, padding: 10, borderRadius: R.sm, backgroundColor: C.goldSoft }}>
                <Ionicons name="alert-circle" size={16} color={C.maroon} />
                <Text style={{ flex: 1, fontFamily: F.bodyMed, fontSize: 12.5, color: C.maroon }}>{rupee(Math.abs(s.declared - s.verified))} {s.verified < s.declared ? 'short' : 'extra'}</Text>
              </Row>
            ) : null}
            <Small style={{ marginTop: 10 }} numberOfLines={2}>{s.orders.map(name).join(', ')}</Small>
            {s.status === 'Submitted' ? <Btn title="Count and confirm" icon="calculator-outline" small full style={{ marginTop: 12 }} onPress={() => setCount(s)} /> : null}
            {s.status === 'Mismatch' && !s.resolution && (s.verified ?? 0) < s.declared ? (
              <>
                <Small style={{ marginTop: 12, marginBottom: 8 }}>What should happen to the {rupee(s.declared - (s.verified ?? 0))} short?</Small>
                <Row gap={10}>
                  <Btn title="Write off" variant="outline" small style={{ flex: 1 }} onPress={() => resolveCash(s.id, 'Write off')} />
                  <Btn title={`${d?.name ?? 'Delivery'} pays it`} small style={{ flex: 1.3 }} onPress={() => resolveCash(s.id, 'Recover')} />
                </Row>
              </>
            ) : null}
            {s.resolution === 'Recover' ? (
              s.recovered ? <Small style={{ marginTop: 10 }}>Difference paid back. Settled.</Small>
                : <Btn title={`Mark ${rupee(s.declared - (s.verified ?? 0))} received from ${d?.name ?? 'delivery'}`} icon="checkmark" variant="gold" small full style={{ marginTop: 12 }} onPress={() => markRecovered(s.id)} />
            ) : s.resolution === 'Write off' ? <Small style={{ marginTop: 10 }}>Written off.</Small> : null}
          </Card>
        );
      })}
      <CountSheet s={count} onClose={() => setCount(undefined)} />
    </Screen>
  );
}

function CountSheet({ s, onClose }: { s?: CashSubmission; onClose: () => void }) {
  const verifyCash = useStore(st => st.verifyCash);
  const [amt, setAmt] = useState('');
  useEffect(() => { setAmt(s ? String(s.declared) : ''); }, [s?.id]);
  if (!s) return null;
  const n = Number(amt) || 0;
  const diff = n - s.declared;
  return (
    <Sheet open={!!s} onClose={onClose}>
      <H3>How much cash did you count?</H3>
      <Small style={{ marginTop: 4, marginBottom: 16 }}>Delivery says {rupee(s.declared)} for {s.orders.length} {s.orders.length === 1 ? 'order' : 'orders'}.</Small>
      <MoneyInput value={amt} onChange={setAmt} autoFocus />
      {n && diff !== 0 ? (
        <Row gap={8} style={{ marginTop: 10, padding: 10, borderRadius: R.sm, backgroundColor: C.goldSoft }}>
          <Ionicons name="alert-circle" size={16} color={C.maroon} />
          <Text style={{ flex: 1, fontFamily: F.bodyMed, fontSize: 12.5, color: C.maroon }}>{rupee(Math.abs(diff))} {diff < 0 ? 'short' : 'extra'}. This will be marked as a mismatch and the delivery person will see it.</Text>
        </Row>
      ) : null}
      <Btn title={!n ? 'Enter the amount' : diff === 0 ? 'Matches · confirm' : 'Confirm with difference'} icon="checkmark" full disabled={!n} style={{ marginTop: 18 }}
        onPress={() => { verifyCash(s.id, n); onClose(); }} />
    </Sheet>
  );
}

/* ---------- Reports ---------- */
type Period = 7 | 30 | 0;
function Bars({ rows, money }: { rows: { label: string; sub?: string; v: number }[]; money?: boolean }) {
  const max = Math.max(1, ...rows.map(r => r.v));
  return (
    <Card>
      {rows.map((r, i) => (
        <View key={r.label} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ flex: 1, fontFamily: F.bodyMed, fontSize: 13.5, color: C.ink }} numberOfLines={1}>{r.label}{r.sub ? <Text style={{ fontFamily: F.body, color: C.mute }}> · {r.sub}</Text> : null}</Text>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 13.5, color: C.ink }}>{money ? rupee(r.v) : r.v.toLocaleString('en-IN')}</Text>
          </Row>
          <View style={{ height: 7, borderRadius: 4, backgroundColor: C.bg2, marginTop: 6, overflow: 'hidden' }}>
            <View style={{ width: `${(r.v / max) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: i === 0 ? C.maroon : C.gold }} />
          </View>
        </View>
      ))}
    </Card>
  );
}

export function AdminReports() {
  const { orders, customers, agents } = useStore();
  const [period, setPeriod] = useState<Period>(30);
  const since = period ? Date.now() - period * 864e5 : 0;
  const sold = useMemo(() => orders.filter(o => !['Cancelled', 'Rejected', 'Pending Approval'].includes(o.status) && new Date(o.placedAt).getTime() >= since), [orders, since]);
  const sales = sold.reduce((s, o) => s + orderTotal(o), 0);
  const kg = sold.reduce((s, o) => s + orderKg(o), 0);
  const byProduct = PRODUCTS.map(p => {
    const lines = sold.flatMap(o => o.lines.filter(l => l.productId === p.id));
    return { label: p.name, v: lines.reduce((s, l) => s + l.price * l.qty, 0), sub: `${lines.reduce((s, l) => s + l.kg * l.qty, 0).toLocaleString('en-IN')} kg` };
  }).sort((a, b) => b.v - a.v);
  const byAgent = agents.map(a => {
    const ids = new Set(customers.filter(c => c.agentId === a.id).map(c => c.id));
    const os = sold.filter(o => ids.has(o.customerId));
    return { label: `${a.name}`, sub: a.id, v: os.reduce((s, o) => s + orderTotal(o), 0) };
  }).sort((a, b) => b.v - a.v);
  const areas = Array.from(new Set(customers.map(c => c.area)));
  const byArea = areas.map(ar => {
    const ids = new Set(customers.filter(c => c.area === ar).map(c => c.id));
    return { label: ar, v: sold.filter(o => ids.has(o.customerId)).reduce((s, o) => s + orderTotal(o), 0) };
  }).filter(r => r.v > 0).sort((a, b) => b.v - a.v);
  const byPay = (['advance', 'cod', 'credit'] as const).map(m => ({ label: m === 'advance' ? 'Advance' : m === 'cod' ? 'Cash on delivery' : 'Credit', v: sold.filter(o => o.method === m).reduce((s, o) => s + orderTotal(o), 0) })).sort((a, b) => b.v - a.v);
  const dues = customers.filter(c => c.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding).slice(0, 6).map(c => ({ label: c.name, v: c.outstanding }));

  return (
    <Screen>
      <Row gap={8}>
        {([[7, 'Last 7 days'], [30, 'Last 30 days'], [0, 'All time']] as [Period, string][]).map(([k, l]) => <Chip key={l} label={l} on={period === k} onPress={() => setPeriod(k)} />)}
      </Row>
      <Row gap={10} style={{ marginTop: 14, flexWrap: 'wrap' }}>
        {[['Sales', rupee(sales)], ['Orders', String(sold.length)], ['Rice sold', `${kg.toLocaleString('en-IN')} kg`], ['Average order', rupee(sold.length ? sales / sold.length : 0)]].map(([k, v], i) => (
          <View key={k} style={{ width: '48%', flexGrow: 1, padding: 14, borderRadius: R.lg, backgroundColor: i === 0 ? C.maroon : C.card, borderWidth: 1, borderColor: i === 0 ? C.maroon : C.line }}>
            <Text style={{ fontFamily: F.price, fontSize: 19, color: i === 0 ? C.onDark : C.ink }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: i === 0 ? C.onDarkMute : C.mute }}>{k}</Text>
          </View>
        ))}
      </Row>
      {sold.length === 0 ? <Empty icon="bar-chart-outline" title="No sales in this period" /> : (
        <>
          <H3 style={{ marginTop: 22, marginBottom: 10 }}>Sales by rice</H3>
          <Bars rows={byProduct} money />
          <H3 style={{ marginTop: 22, marginBottom: 10 }}>Sales by agent</H3>
          <Small style={{ marginTop: -6, marginBottom: 10 }}>From customers each agent added</Small>
          <Bars rows={byAgent} money />
          <H3 style={{ marginTop: 22, marginBottom: 10 }}>Sales by area</H3>
          <Bars rows={byArea} money />
          <H3 style={{ marginTop: 22, marginBottom: 10 }}>How customers paid</H3>
          <Bars rows={byPay} money />
        </>
      )}
      <H3 style={{ marginTop: 22, marginBottom: 10 }}>Biggest dues right now</H3>
      {dues.length ? <Bars rows={dues} money /> : <Card><Small>No dues.</Small></Card>}
    </Screen>
  );
}

/* ---------- Staff ---------- */
export function AdminStaff({ navigation, route }: any) {
  const { staff, orders } = useStore();
  const [tab, setTab] = useState<'delivery' | 'godown'>(route.params?.tab ?? 'delivery');
  const godowns = useStore(st => st.godowns);
  const [g, setG] = useState('all');
  const list = staff.filter(s => s.role === tab && (g === 'all' || s.godownId === g));
  const code = (id?: string) => godowns.find(x => x.id === id)?.code;
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Small>Tap a person to edit or deactivate.</Small>
        <Btn title={tab === 'delivery' ? 'New delivery agent' : 'New in-charge'} icon="add" small onPress={() => navigation.navigate('StaffForm', { role: tab, godownId: g === 'all' ? undefined : g })} />
      </Row>
      <View style={{ marginTop: 14 }}>
        <View style={{ marginBottom: 12 }}><GodownChips value={g} onChange={setG} /></View>
        <SimpleTabs value={tab} onChange={setTab} tabs={[
          { k: 'delivery', l: 'Delivery agents', n: staff.filter(s => s.role === 'delivery').length },
          { k: 'godown', l: 'Godown in-charges', n: staff.filter(s => s.role === 'godown').length },
        ]} />
      </View>
      <View style={{ height: 16 }} />
      {list.length === 0 ? <Empty icon={tab === 'delivery' ? 'bicycle-outline' : 'cube-outline'} title={tab === 'delivery' ? 'No delivery staff yet' : 'No godown staff yet'} sub="Add them here. They log in with their mobile number." action={tab === 'delivery' ? 'Add delivery person' : 'Add godown staff'} onAction={() => navigation.navigate('StaffForm', { role: tab })} /> : null}
      {list.map(s => {
        const on = s.active !== false;
        const road = orders.filter(o => o.deliveryId === s.id && (o.status === 'Assigned for Delivery' || o.status === 'Out for Delivery')).length;
        const done = orders.filter(o => o.deliveryId === s.id && (o.status === 'Delivered' || o.status === 'Completed')).length;
        return (
          <Card key={s.id} style={{ marginBottom: 10, opacity: on ? 1 : 0.75 }} onPress={() => navigation.navigate('StaffForm', { id: s.id, role: s.role })}>
            <Row gap={12}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: on ? C.maroon : C.bg2, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={s.role === 'delivery' ? 'bicycle' : 'cube'} size={20} color={on ? C.goldSoft : C.mute} />
              </View>
              <View style={{ flex: 1 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink, flex: 1 }} numberOfLines={1}>{s.name}</Text>
                  <Badge label={on ? 'Active' : 'Inactive'} />
                </Row>
                <Small>{code(s.godownId) ?? 'No godown'} · {s.phone}{s.vehicle ? ` · ${s.vehicle}` : ''}</Small>
                {s.role === 'delivery' ? <Small style={{ marginTop: 2 }}>{road} on the road · {done} delivered</Small> : null}
              </View>
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}

export function StaffForm({ navigation, route }: any) {
  const { staff, saveStaff } = useStore();
  const existing = staff.find(s => s.id === route.params?.id);
  const role: Staff['role'] = existing?.role ?? route.params?.role ?? 'delivery';
  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing ? digits10(existing.phone) : '');
  const [vehicle, setVehicle] = useState(existing?.vehicle ?? '');
  const [active, setActive] = useState(existing?.active !== false);
  const [godownId, setGodownId] = useState<string>(existing?.godownId ?? route.params?.godownId ?? '');
  const [tried, setTried] = useState(false);
  const godowns = useStore(st => st.godowns);
  const gName = (id?: string) => { const g = godowns.find(x => x.id === id); return g ? `${g.code} · ${g.name}` : ''; };
  // One in-charge per godown: picking a godown that has one means replacing them.
  const current = role === 'godown' && godownId ? staff.find(x => x.role === 'godown' && x.godownId === godownId && x.active !== false && x.id !== existing?.id) : undefined;
  // A godown needs at least two active delivery agents.
  const oldG = existing?.godownId;
  const leaving = role === 'delivery' && existing && existing.active !== false && oldG && (godownId !== oldG || !active);
  const leftBehind = leaving ? staff.filter(x => x.role === 'delivery' && x.godownId === oldG && x.active !== false && x.id !== existing!.id).length : 2;
  const dup = phone.length === 10 ? staff.find(s => s.id !== existing?.id && digits10(s.phone) === phone) : undefined;
  const err = !name.trim() ? 'Enter the name' : phone.length !== 10 ? 'Enter a 10-digit mobile number' : dup ? `Number already used by ${dup.name}` : role === 'delivery' && !vehicle.trim() ? 'Enter the vehicle number' : role !== 'admin' && !godownId ? 'Select the godown' : '';
  useEffect(() => { navigation.setOptions({ title: existing ? `Edit ${existing.name}` : role === 'delivery' ? 'New delivery agent' : 'New godown in-charge' }); }, []);
  const { orders, sendBackUnpicked } = useStore();
  const onRoad = existing ? orders.filter(o => o.deliveryId === existing.id && (o.status === 'Out for Delivery' || (o.status === 'Assigned for Delivery' && o.pickedUpAt))).length : 0;
  const waiting = existing ? orders.filter(o => o.deliveryId === existing.id && o.status === 'Assigned for Delivery' && !o.pickedUpAt).length : 0;
  const blockOff = existing && existing.active !== false && (!active || (role === 'delivery' && godownId !== oldG)) && onRoad > 0;
  const save = () => {
    setTried(true);
    if (err || blockOff) return;
    if (existing && existing.active !== false && (!active || godownId !== oldG) && waiting) sendBackUnpicked(existing.id);
    if (current) saveStaff({ ...current, godownId: undefined }); // the old in-charge is freed from this godown
    saveStaff({ id: existing?.id, role, name: name.trim(), phone: '+91 ' + phone.replace(/(\d{5})(\d{5})/, '$1 $2'), vehicle: role === 'delivery' ? vehicle.trim().toUpperCase() : undefined, active, godownId: godownId || undefined });
    navigation.goBack();
  };
  return (
    <Screen footer={<Footer>{tried && err ? <Small style={{ textAlign: 'center', color: C.red, marginBottom: 8 }}>{err}</Small> : null}<Btn title={existing ? 'Save changes' : 'Add to staff'} icon="checkmark" full disabled={!!blockOff} onPress={save} /></Footer>}>
      <Card style={{ backgroundColor: C.bg2, borderColor: C.bg2, marginBottom: 20 }}>
        <KV k="Role" v={role === 'delivery' ? 'Delivery agent' : 'Godown in-charge'} bold />
        <Small style={{ marginTop: 6 }}>They log in from "Admin, Godown or Delivery" with this mobile number and an OTP.</Small>
      </Card>
      <Field label="Full name" icon="person-outline" value={name} onChangeText={setName} placeholder={role === 'delivery' ? 'Ravi' : 'Manjunath'} />
      <Field label="Mobile number" prefix="+91" keyboardType="phone-pad" maxLength={10} value={phone} onChangeText={t => setPhone(t.replace(/\D/g, ''))} placeholder="98450 22222" />
      <Text style={{ fontFamily: F.label, fontSize: 12, color: C.mute, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }}>Select godown (required)</Text>
      <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 6 }}>
        {godowns.map(g => <Chip key={g.id} label={`${g.code} · ${g.name.replace(' Godown', '')}`} on={godownId === g.id} onPress={() => setGodownId(g.id)} />)}
      </Row>
      {tried && !godownId ? <Small style={{ color: C.red, marginBottom: 8 }}>Pick the godown this person works at.</Small> : null}
      {current ? (
        <Row gap={8} style={{ marginTop: 6, marginBottom: 8, padding: 12, borderRadius: R.md, backgroundColor: C.goldSoft, alignItems: 'flex-start' }}>
          <Ionicons name="swap-horizontal" size={17} color={C.maroon} />
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13, color: C.maroon }}>{current.name} is the in-charge of {gName(godownId)} now. Saving makes {name.trim() || 'this person'} the in-charge, and {current.name} will have no godown.</Text>
        </Row>
      ) : null}
      {leaving && leftBehind < 2 ? (
        <Row gap={8} style={{ marginTop: 6, marginBottom: 8, padding: 12, borderRadius: R.md, backgroundColor: C.goldSoft, alignItems: 'flex-start' }}>
          <Ionicons name="warning" size={17} color={C.maroon} />
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13, color: C.maroon }}>{gName(oldG)} will have only {leftBehind} delivery agent{leftBehind === 1 ? '' : 's'}. Every godown needs at least 2, so add another one there soon.</Text>
        </Row>
      ) : null}
      <View style={{ height: 10 }} />
      {role === 'delivery' ? <Field label="Vehicle number" icon="car-outline" autoCapitalize="characters" value={vehicle} onChangeText={setVehicle} placeholder="KA-09-AB-1234" /> : null}
      <Pressable onPress={() => setActive(!active)} style={{ marginTop: 6 }}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>{active ? 'Active' : 'Deactivated'}</Text>
              <Small>{active ? (role === 'delivery' ? 'Can be given orders to deliver' : 'Can log in and pack orders') : 'Hidden from assignments'}</Small>
            </View>
            <View style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: active ? C.maroon : C.line, padding: 3, alignItems: active ? 'flex-end' : 'flex-start' }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: active ? C.gold : C.bg }} />
            </View>
          </Row>
        </Card>
      </Pressable>
      {blockOff ? (
        <Row gap={8} style={{ marginTop: 12, padding: 12, borderRadius: R.md, backgroundColor: C.goldSoft, alignItems: 'flex-start' }}>
          <Ionicons name="alert-circle" size={17} color={C.maroon} />
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13, color: C.maroon }}>{name} has {onRoad} order{onRoad > 1 ? 's' : ''} out on the road. Wait until they're delivered, or recall them from the order screen, before deactivating.</Text>
        </Row>
      ) : existing && existing.active !== false && !active && waiting ? (
        <Small style={{ marginTop: 12 }}>{waiting} order{waiting > 1 ? 's' : ''} not picked up yet will go back to the godown to be assigned again.</Small>
      ) : null}
    </Screen>
  );
}
