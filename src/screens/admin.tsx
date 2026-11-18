// Admin app (this round): agents and customer approvals.
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, TextInput, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, rupee } from '../theme';
import { APPROVAL_TONE, bags, Badge, NextStep, Btn, Card, Chip, Empty, Eyebrow, Field, Footer, H2, H3, KV, MaroonCard, Row, Screen, Small, fmtDate } from '../ui';
import { Approval, Customer, Order, PAY_LABEL, digits10, orderKg, orderTotal, productById } from '../data';
import { Stage, stageOf, useStore, findStaff, deliveryStaff, godownTeam } from '../store';
import { CustomerInfo } from './agent';
import { Sheet } from './delivery';
import { AssignSheet } from './godown';
import { MoveGodownSheet } from './admin3';
import { OrderRow } from './orders';

type SF = 'All' | Approval;
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

/* ---------- Dashboard ---------- */
export function AdminDashboard({ navigation }: any) {
  const { customers, agents, orders, cash, creditRequests, staff, godowns } = useStore();
  const weekAgo = Date.now() - 7 * 864e5;
  const live = orders.filter(o => !['Cancelled', 'Rejected'].includes(o.status));
  const week = live.filter(o => new Date(o.placedAt).getTime() >= weekAgo);
  const sales = week.reduce((s, o) => s + orderTotal(o), 0);
  const kg = week.reduce((s, o) => s + orderKg(o), 0);
  const dues = customers.reduce((s, c) => s + c.outstanding, 0);
  const cnt = (st: Stage) => orders.filter(o => stageOf(o) === st).length;
  const actions: { icon: keyof typeof Ionicons.glyphMap; label: string; n: number; go: () => void }[] = [
    { icon: 'alert-circle-outline', label: 'Orders over credit limit', n: cnt('Approval'), go: () => navigation.navigate('Orders', { stage: 'Approval' }) },
    { icon: 'person-add-outline', label: 'Customers waiting for approval', n: customers.filter(c => c.approval === 'Pending').length, go: () => navigation.navigate('Customers', { status: 'Pending', agent: 'All' }) },
    { icon: 'bicycle-outline', label: 'Packed, no delivery person yet', n: cnt('Packed'), go: () => navigation.navigate('Orders', { stage: 'Packed' }) },
    { icon: 'cash-outline', label: 'Cash from delivery to count or settle', n: cash.filter(c => c.status === 'Submitted' || (c.status === 'Mismatch' && (c.verified ?? 0) < c.declared && (!c.resolution || (c.resolution === 'Recover' && !c.recovered)))).length, go: () => navigation.navigate('AdminCash') },
    { icon: 'cube-outline', label: 'Orders a godown is short of stock for', n: orders.filter(o => o.stockShort && ['New', 'Processing'].includes(stageOf(o))).length, go: () => { const o = orders.find(x => x.stockShort && ['New', 'Processing'].includes(stageOf(x))); if (o) navigation.navigate('AdminOrder', { id: o.id }); } },
    { icon: 'business-outline', label: 'Godowns missing an in-charge or 2 delivery agents', n: godowns.filter(g => g.active && !godownTeam(staff, g.id).ready).length, go: () => navigation.navigate('AdminGodowns') },
    { icon: 'trending-up-outline', label: 'Credit limit requests', n: creditRequests.filter(r => r.status === 'Pending').length, go: () => { const r = creditRequests.find(x => x.status === 'Pending'); if (r) navigation.navigate('AdminCustomer', { id: r.customerId }); } },
  ];
  const n = (k: Approval) => customers.filter(c => c.approval === k).length;
  const pending = customers.filter(c => c.approval === 'Pending').sort((a, b) => b.joined.localeCompare(a.joined));
  const byAgent = agents.map(a => ({ a, count: customers.filter(c => c.agentId === a.id).length, pend: customers.filter(c => c.agentId === a.id && c.approval === 'Pending').length }));
  const max = Math.max(1, ...byAgent.map(x => x.count));
  const go = (status: SF) => navigation.navigate('Customers', { status, agent: 'All' });
  const tiles: { k: SF; label: string; v: number; icon: keyof typeof Ionicons.glyphMap }[] = [
    { k: 'All', label: 'Total customers', v: customers.length, icon: 'people-outline' },
    { k: 'Pending', label: 'Pending approval', v: n('Pending'), icon: 'time-outline' },
    { k: 'Approved', label: 'Approved', v: n('Approved'), icon: 'checkmark-circle-outline' },
    { k: 'Rejected', label: 'Rejected', v: n('Rejected'), icon: 'close-circle-outline' },
  ];
  const next = actions.find(a => a.n > 0);
  const setup = [
    { label: 'Add your first agent', done: agents.length > 0, go: () => navigation.navigate('Agents') },
    { label: 'Set up a godown with its in-charge and 2 delivery agents', done: godowns.some(g => g.active && godownTeam(staff, g.id).ready), go: () => navigation.navigate('AdminGodowns') },
  ];
  return (
    <Screen>
      <Eyebrow>ADMIN</Eyebrow>
      <H2 style={{ marginTop: 2 }}>Dashboard</H2>

      {setup.some(x => !x.done) ? (
        <Card style={{ marginTop: 16, borderColor: C.gold, backgroundColor: C.goldSoft }}>
          <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.maroon }}>GET STARTED · {setup.length} STEPS</Text>
          <Text style={{ fontFamily: F.body, fontSize: 13, color: C.maroon, marginTop: 4, marginBottom: 6 }}>Add your team first. Then agents can add shops and orders can start.</Text>
          {setup.map((x, i) => (
            <Pressable key={x.label} onPress={x.go} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: 'rgba(184,146,63,.4)', opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: x.done ? C.maroon : 'transparent', borderWidth: x.done ? 0 : 1.5, borderColor: C.maroon, alignItems: 'center', justifyContent: 'center' }}>
                {x.done ? <Ionicons name="checkmark" size={16} color={C.goldSoft} /> : <Text style={{ fontFamily: F.bodySemi, fontSize: 13, color: C.maroon }}>{i + 1}</Text>}
              </View>
              <Text style={{ flex: 1, fontFamily: x.done ? F.body : F.bodySemi, fontSize: 14.5, color: C.ink, textDecorationLine: x.done ? 'line-through' : 'none' }}>{x.label}</Text>
              {!x.done ? <Ionicons name="chevron-forward" size={17} color={C.maroon} /> : null}
            </Pressable>
          ))}
        </Card>
      ) : (
        <View style={{ marginTop: 16 }}>
          {next ? <NextStep icon={next.icon} title={next.label} sub={`${next.n} waiting`} action="Open" onPress={next.go} />
            : <NextStep done icon="checkmark-done" title="Nothing needs you right now" sub="New orders and requests will show up here and in the bell." />}
        </View>
      )}

      <MaroonCard style={{ marginTop: 16, padding: 20 }}>
        <Text style={{ fontFamily: F.label, fontSize: 11, letterSpacing: 2, color: C.goldSoft }}>LAST 7 DAYS</Text>
        <Text style={{ fontFamily: F.price, fontSize: 30, color: C.onDark, marginTop: 4 }}>{rupee(sales)}</Text>
        <Text style={{ fontFamily: F.body, fontSize: 13, color: C.onDarkMute }}>{week.length} orders · {kg.toLocaleString('en-IN')} kg</Text>
        <Row gap={0} style={{ marginTop: 16, borderTopWidth: 1, borderColor: 'rgba(232,201,122,.2)', paddingTop: 14 }}>
          {[['In godown', cnt('New') + cnt('Processing') + cnt('Packed')], ['On the way', cnt('On the way')], ['Dues', rupee(dues)]].map(([k, v], i) => (
            <Pressable key={k as string} onPress={() => (i === 1 ? navigation.navigate('Orders', { stage: 'On the way' }) : i === 0 ? navigation.navigate('Orders', { stage: 'New' }) : navigation.navigate('AdminPayments'))} style={{ flex: 1, paddingLeft: i ? 12 : 0, borderLeftWidth: i ? 1 : 0, borderColor: 'rgba(232,201,122,.2)' }}>
              <Text style={{ fontFamily: F.price, fontSize: 16, color: C.onDark }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
              <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 1.2, color: C.goldSoft, marginTop: 2 }}>{(k as string).toUpperCase()}</Text>
            </Pressable>
          ))}
        </Row>
      </MaroonCard>

      <Row gap={10} style={{ marginTop: 14 }}>
        {([['today-outline', 'Day Report', 'DayReport'], ['cube-outline', 'Stock Report', 'StockReport']] as const).map(([i, l, to]) => (
          <Pressable key={to} onPress={() => navigation.navigate(to)} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, opacity: pressed ? 0.8 : 1 })}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={i} size={18} color={C.maroon} /></View>
            <Text style={{ flex: 1, fontFamily: F.bodySemi, fontSize: 14, color: C.ink }}>{l}</Text>
          </Pressable>
        ))}
      </Row>

      <H3 style={{ marginTop: 22, marginBottom: 10 }}>Needs your action</H3>
      <Card style={{ paddingVertical: 4 }}>
        {actions.map((a, i) => (
          <Pressable key={a.label} onPress={a.go} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Row gap={12} style={{ paddingVertical: 13, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
              <Ionicons name={a.icon} size={20} color={a.n ? C.maroon : C.mute} />
              <Text style={{ flex: 1, fontFamily: F.bodyMed, fontSize: 14, color: a.n ? C.ink : C.mute }}>{a.label}</Text>
              {a.n ? (
                <View style={{ minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 8, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: F.bodySemi, fontSize: 13, color: C.maroon }}>{a.n}</Text>
                </View>
              ) : <Ionicons name="checkmark" size={18} color={C.mute} />}
            </Row>
          </Pressable>
        ))}
      </Card>

      <H3 style={{ marginTop: 22, marginBottom: 0 }}>Agents and customers</H3>

      <MaroonCard style={{ marginTop: 12, padding: 0 }}>
        <Pressable onPress={() => navigation.navigate('Agents')}>
          <Row gap={0}>
            {[
              { k: 'Total agents', v: agents.length },
              { k: 'Active agents', v: agents.filter(a => a.active).length },
            ].map((x, i) => (
              <View key={x.k} style={{ flex: 1, padding: 18, borderLeftWidth: i ? 1 : 0, borderColor: 'rgba(232,201,122,.2)' }}>
                <Text style={{ fontFamily: F.price, fontSize: 26, color: C.onDark }}>{x.v}</Text>
                <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.3, color: C.goldSoft, marginTop: 2 }}>{x.k.toUpperCase()}</Text>
              </View>
            ))}
            <View style={{ justifyContent: 'center', paddingRight: 16 }}><Ionicons name="chevron-forward" size={20} color={C.goldSoft} /></View>
          </Row>
        </Pressable>
      </MaroonCard>

      <Row gap={10} style={{ marginTop: 12, flexWrap: 'wrap' }}>
        {tiles.map(t => (
          <Pressable key={t.k} onPress={() => go(t.k)} style={({ pressed }) => ({ width: '48%', flexGrow: 1, padding: 14, borderRadius: R.lg, borderWidth: 1, borderColor: t.k === 'Pending' && t.v ? C.gold : C.line, backgroundColor: t.k === 'Pending' && t.v ? C.goldSoft : C.card, opacity: pressed ? 0.85 : 1 })}>
            <Ionicons name={t.icon} size={18} color={t.k === 'Pending' && t.v ? C.maroon : C.gold} />
            <Text style={{ fontFamily: F.price, fontSize: 22, color: C.ink, marginTop: 6 }}>{t.v}</Text>
            <Small style={t.k === 'Pending' && t.v ? { color: C.maroon } : undefined}>{t.label}</Small>
          </Pressable>
        ))}
      </Row>

      <Row style={{ justifyContent: 'space-between', marginTop: 26, marginBottom: 12 }}>
        <H3>Waiting for approval</H3>
        {pending.length ? <Pressable onPress={() => go('Pending')} hitSlop={8}><Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.gold }}>See all</Text></Pressable> : null}
      </Row>
      {pending.length === 0 ? <Card><Small>All caught up. No customers waiting.</Small></Card> : pending.slice(0, 4).map(c => {
        const a = agents.find(x => x.id === c.agentId);
        return (
          <Card key={c.id} style={{ marginBottom: 10 }} onPress={() => navigation.navigate('AdminCustomer', { id: c.id })}>
            <Row gap={12}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }} numberOfLines={1}>{c.name}</Text>
                <Small numberOfLines={1}>{c.code} · {c.area} · by {a?.id} {a?.name}</Small>
              </View>
              <View style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: R.pill, backgroundColor: C.maroon }}>
                <Text style={{ fontFamily: F.bodyMed, fontSize: 12.5, color: C.bg }}>Review</Text>
              </View>
            </Row>
          </Card>
        );
      })}

      {agents.length ? <H3 style={{ marginTop: 22, marginBottom: 12 }}>Customers by agent</H3> : null}
      {agents.length ? <Card>
        {byAgent.map(({ a, count, pend }, i) => (
          <Pressable key={a.id} onPress={() => navigation.navigate('Customers', { status: 'All', agent: a.id })} style={{ paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={8} style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 13, color: C.maroon, width: 34 }}>{a.id}</Text>
                <Text style={{ fontFamily: F.body, fontSize: 13.5, color: a.active ? C.ink : C.mute, flex: 1 }} numberOfLines={1}>{a.name}{a.active ? '' : ' · inactive'}</Text>
              </Row>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.ink }}>{count}</Text>
            </Row>
            <Row gap={8} style={{ marginTop: 6 }}>
              <View style={{ width: 34 }} />
              <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.bg2, overflow: 'hidden' }}>
                <View style={{ width: `${(count / max) * 100}%`, height: '100%', backgroundColor: a.active ? C.gold : C.line, borderRadius: 3 }} />
              </View>
              <Small style={{ width: 70, textAlign: 'right' }}>{pend ? `${pend} pending` : ''}</Small>
            </Row>
          </Pressable>
        ))}
      </Card> : null}
    </Screen>
  );
}

/* ---------- Customers (simple list) ---------- */
type CT = 'Pending' | 'Approved' | 'Rejected';
const CT_LABEL: Record<CT, string> = { Pending: 'Waiting', Approved: 'Approved', Rejected: 'Rejected' };

export function SimpleTabs<T extends string>({ tabs, value, onChange }: { tabs: { k: T; l: string; n: number }[]; value: T; onChange: (k: T) => void }) {
  return (
    <Row gap={0} style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.lg, padding: 4 }}>
      {tabs.map(t => {
        const on = t.k === value;
        return (
          <Pressable key={t.k} onPress={() => onChange(t.k)} style={{ flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: R.md, backgroundColor: on ? C.maroon : 'transparent' }}>
            <Text style={{ fontFamily: F.price, fontSize: 18, color: on ? C.goldSoft : C.ink }}>{t.n}</Text>
            <Text style={{ fontFamily: F.bodyMed, fontSize: 12, color: on ? C.onDark : C.mute }} numberOfLines={1}>{t.l}</Text>
          </Pressable>
        );
      })}
    </Row>
  );
}

function SearchBox({ value, onChange, placeholder, onFilter, filterCount }: { value: string; onChange: (t: string) => void; placeholder: string; onFilter?: () => void; filterCount?: number }) {
  return (
    <Row gap={10} style={{ marginTop: 14 }}>
      <Row gap={8} style={{ flex: 1, height: 44, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14 }}>
        <Ionicons name="search" size={16} color={C.mute} />
        <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#A08A7A" style={[{ flex: 1, fontFamily: F.body, fontSize: 14, color: C.ink }, noOutline]} />
        {value ? <Pressable onPress={() => onChange('')} hitSlop={8}><Ionicons name="close-circle" size={17} color={C.mute} /></Pressable> : null}
      </Row>
      {onFilter ? (
        <Pressable onPress={onFilter} style={{ height: 44, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1, borderColor: filterCount ? C.maroon : C.line, backgroundColor: filterCount ? C.maroon : C.card, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="options-outline" size={17} color={filterCount ? C.goldSoft : C.maroon} />
          <Text style={{ fontFamily: F.bodyMed, fontSize: 13.5, color: filterCount ? C.bg : C.maroon }}>Filter{filterCount ? ` · ${filterCount}` : ''}</Text>
        </Pressable>
      ) : null}
    </Row>
  );
}

function Tag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Pressable onPress={onRemove} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, backgroundColor: C.bg2 }}>
      <Text style={{ fontFamily: F.bodyMed, fontSize: 12.5, color: C.maroon }}>{label}</Text>
      <Ionicons name="close" size={14} color={C.maroon} />
    </Pressable>
  );
}

const REJECT = ['Address could not be verified', 'Duplicate account', 'Incomplete details', 'Outside delivery area'];
const LIMITS = [0, 25000, 50000, 100000];

export function ApproveSheet({ c, open, onClose, mode = 'approve' }: { c?: Customer; open: boolean; onClose: () => void; mode?: 'approve' | 'limit' }) {
  const { approveCustomer, setCreditLimit, godowns } = useStore();
  const [limit, setLimit] = useState(String(c?.creditLimit ?? 0));
  const running = godowns.filter(g => g.active);
  const [gid, setGid] = useState<string>(c?.godownId ?? running[0]?.id ?? '');
  useEffect(() => { setLimit(String(c?.creditLimit ?? 0)); setGid(c?.godownId ?? running[0]?.id ?? ''); }, [c?.id, open]);
  if (!c) return null;
  const lim = Number(limit) || 0;
  return (
    <Sheet open={open} onClose={onClose}>
      <H3>{mode === 'limit' ? 'Change credit limit' : `Approve ${c.name}?`}</H3>
      <Small style={{ marginTop: 4, marginBottom: 16 }}>{mode === 'limit' ? 'How much can this customer buy on credit?' : 'They can log in and order right away. How much can they buy on credit? Pick "No credit" for cash or advance only.'}</Small>
      <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginBottom: 6 }}>CREDIT LIMIT</Text>
      <Row gap={6} style={{ borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.card, paddingHorizontal: 14, height: 52 }}>
        <Text style={{ fontFamily: F.price, fontSize: 20, color: C.mute }}>₹</Text>
        <TextInput value={limit} onChangeText={t => setLimit(t.replace(/\D/g, ''))} keyboardType="number-pad" style={[{ flex: 1, fontFamily: F.price, fontSize: 20, color: C.ink }, noOutline]} />
      </Row>
      <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
        {LIMITS.map(l => <Chip key={l} label={l ? rupee(l) : 'No credit'} on={lim === l} onPress={() => setLimit(String(l))} />)}
      </Row>
      {mode === 'approve' ? (
        <>
          <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginTop: 16, marginBottom: 6 }}>SERVED FROM GODOWN</Text>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {running.map(g => <Chip key={g.id} label={`${g.code} · ${g.name.replace(' Godown', '')}`} on={gid === g.id} onPress={() => setGid(g.id)} />)}
          </Row>
          {!running.length ? <Small style={{ color: C.red, marginTop: 6 }}>No godown is running yet. Set one up in More → Godowns first.</Small> : null}
        </>
      ) : null}
      <Btn title={mode === 'limit' ? `Save ${lim ? rupee(lim) : 'no credit'}` : `Approve${lim ? ` with ${rupee(lim)} credit` : ' · no credit'}`} icon="checkmark" full style={{ marginTop: 20 }}
        disabled={mode === 'approve' && !gid}
        onPress={() => { mode === 'limit' ? setCreditLimit(c.id, lim) : approveCustomer(c.id, lim, gid); onClose(); }} />
    </Sheet>
  );
}

export function RejectSheet({ c, open, onClose }: { c?: Customer; open: boolean; onClose: () => void }) {
  const rejectCustomer = useStore(s => s.rejectCustomer);
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  useEffect(() => { setReason(''); setOther(''); }, [c?.id, open]);
  if (!c) return null;
  const finalReason = reason === 'Other' ? other.trim() : reason;
  return (
    <Sheet open={open} onClose={onClose}>
      <H3>Reject {c.name}?</H3>
      <Small style={{ marginTop: 4, marginBottom: 14 }}>The agent ({c.agentId}) will see this reason. The customer can't log in.</Small>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {[...REJECT, 'Other'].map(r => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}
      </Row>
      {reason === 'Other' ? <View style={{ marginTop: 12 }}><Field value={other} onChangeText={setOther} placeholder="Write the reason" autoFocus /></View> : null}
      <Btn title="Reject customer" variant="danger" full disabled={!finalReason} style={{ marginTop: 18 }} onPress={() => { rejectCustomer(c.id, finalReason); onClose(); }} />
    </Sheet>
  );
}

export function AdminCustomers({ navigation, route }: any) {
  const { customers, agents } = useStore();
  const initTab = (s?: string): CT => (s === 'Approved' || s === 'Rejected' || s === 'Pending' ? s : customers.some(c => c.approval === 'Pending') ? 'Pending' : 'Approved');
  const [tab, setTab] = useState<CT>(initTab(route.params?.status));
  const [agent, setAgent] = useState<string>(route.params?.agent && route.params.agent !== 'All' ? route.params.agent : '');
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(false);
  const [act, setAct] = useState<{ c: Customer; kind: 'approve' | 'reject' } | null>(null);
  useEffect(() => {
    if (route.params?.status) setTab(initTab(route.params.status));
    if (route.params?.agent) setAgent(route.params.agent === 'All' ? '' : route.params.agent);
  }, [route.params?.status, route.params?.agent]);

  const areas = Array.from(new Set(customers.map(c => c.area))).sort();
  const nq = q.trim().toLowerCase();
  const base = customers.filter(c => (!agent || c.agentId === agent) && (!area || c.area === area) && (!nq || [c.name, c.code, c.owner, c.phone].join(' ').toLowerCase().includes(nq)));
  const list = base.filter(c => c.approval === tab).sort((a, b) => b.joined.localeCompare(a.joined));
  const ag = agents.find(a => a.id === agent);

  return (
    <Screen>
      <H2>Customers</H2>
      <View style={{ marginTop: 14 }}>
        <SimpleTabs<CT> value={tab} onChange={setTab} tabs={(['Pending', 'Approved', 'Rejected'] as CT[]).map(k => ({ k, l: CT_LABEL[k], n: base.filter(c => c.approval === k).length }))} />
      </View>
      <SearchBox value={q} onChange={setQ} placeholder="Search name, ID or mobile" onFilter={() => setFilters(true)} filterCount={(agent ? 1 : 0) + (area ? 1 : 0)} />
      {agent || area ? (
        <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {ag ? <Tag label={`${ag.id} ${ag.name.split(' ')[0]}`} onRemove={() => setAgent('')} /> : null}
          {area ? <Tag label={area} onRemove={() => setArea('')} /> : null}
        </Row>
      ) : null}

      <View style={{ height: 16 }} />
      {list.length === 0 ? (
        <Empty icon={tab === 'Pending' ? 'checkmark-done-outline' : 'people-outline'} title={tab === 'Pending' ? 'No one is waiting' : `No ${CT_LABEL[tab].toLowerCase()} customers`} sub={tab === 'Pending' ? 'New customers added by agents will show up here.' : agent || area || nq ? 'Try clearing the search or filters.' : undefined} />
      ) : list.map(c => {
        const a = agents.find(x => x.id === c.agentId);
        return (
          <Card key={c.id} style={{ marginBottom: 12 }} onPress={() => navigation.navigate('AdminCustomer', { id: c.id })}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Text style={{ flex: 1, fontFamily: F.bodySemi, fontSize: 16, color: C.ink, paddingRight: 10 }} numberOfLines={1}>{c.name}</Text>
              <Badge label={CT_LABEL[c.approval]} tone={APPROVAL_TONE[c.approval]} />
            </Row>
            <Row gap={6} style={{ marginTop: 6 }}>
              <Ionicons name="person-circle-outline" size={16} color={C.gold} />
              <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.ink }} numberOfLines={1}>Added by <Text style={{ fontFamily: F.bodySemi }}>{a?.name ?? c.agentId}</Text> ({c.agentId}) · {fmtDate(c.joined, false)}</Text>
            </Row>
            <Row gap={6} style={{ marginTop: 4 }}>
              <Ionicons name="location-outline" size={16} color={C.gold} />
              <Small numberOfLines={1}>{c.area} · {c.phone}</Small>
            </Row>
            {c.approval === 'Approved' ? (
              <Row gap={6} style={{ marginTop: 4 }}>
                <Ionicons name="wallet-outline" size={16} color={C.gold} />
                <Small>{c.creditLimit ? `Credit ${rupee(c.creditLimit)} · ${rupee(c.outstanding)} due` : 'No credit'}{c.status !== 'Active' ? ' · On hold' : ''}</Small>
              </Row>
            ) : null}
            {c.approval === 'Rejected' && c.rejectReason ? (
              <Row gap={6} style={{ marginTop: 4 }}>
                <Ionicons name="close-circle-outline" size={16} color={C.red} />
                <Text style={{ flex: 1, fontFamily: F.body, fontSize: 12.5, color: C.red }} numberOfLines={1}>{c.rejectReason}</Text>
              </Row>
            ) : null}
            {c.approval === 'Pending' ? (
              <Row gap={10} style={{ marginTop: 14 }}>
                <Btn title="Reject" icon="close" variant="outline" small style={{ flex: 1 }} onPress={() => setAct({ c, kind: 'reject' })} />
                <Btn title="Approve" icon="checkmark" small style={{ flex: 1 }} onPress={() => setAct({ c, kind: 'approve' })} />
              </Row>
            ) : null}
          </Card>
        );
      })}

      <Sheet open={filters} onClose={() => setFilters(false)}>
        <H3>Filter customers</H3>
        <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginTop: 16, marginBottom: 8 }}>ADDED BY AGENT</Text>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Chip label="Any agent" on={!agent} onPress={() => setAgent('')} />
          {agents.map(a => <Chip key={a.id} label={`${a.id} ${a.name.split(' ')[0]}`} on={agent === a.id} onPress={() => setAgent(a.id)} />)}
        </Row>
        <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginTop: 18, marginBottom: 8 }}>AREA</Text>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Chip label="Any area" on={!area} onPress={() => setArea('')} />
          {areas.map(a => <Chip key={a} label={a} on={area === a} onPress={() => setArea(a)} />)}
        </Row>
        <Row gap={10} style={{ marginTop: 20 }}>
          <Btn title="Clear" variant="outline" style={{ flex: 1 }} onPress={() => { setAgent(''); setArea(''); }} />
          <Btn title="Show results" style={{ flex: 1.4 }} onPress={() => setFilters(false)} />
        </Row>
      </Sheet>
      <ApproveSheet c={act?.c} open={act?.kind === 'approve'} onClose={() => setAct(null)} />
      <RejectSheet c={act?.c} open={act?.kind === 'reject'} onClose={() => setAct(null)} />
    </Screen>
  );
}

/* ---------- Customer review ---------- */

export function AdminCustomer({ navigation, route }: any) {
  const c = useStore(s => s.customers.find(x => x.id === route.params.id));
  const { approveCustomer, rejectCustomer, setCreditLimit, setCustomerStatus, resolveCredit } = useStore();
  const allReq = useStore(s => s.creditRequests);
  const req = allReq.find(r => r.customerId === route.params.id && r.status === 'Pending');
  const allOrders = useStore(s => s.orders);
  const custOrders = React.useMemo(() => allOrders.filter(o => o.customerId === route.params.id).sort((a, b) => b.placedAt.localeCompare(a.placedAt)), [allOrders, route.params.id]);
  const [sheet, setSheet] = useState<'approve' | 'reject' | 'limit' | 'godown' | null>(null);
  const godowns = useStore(st => st.godowns);
  const setCustomerGodown = useStore(st => st.setCustomerGodown);
  const [limit, setLimit] = useState('0');
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  if (!c) return <Screen><Empty icon="person-outline" title="Customer not found" /></Screen>;
  const finalReason = reason === 'Other' ? other.trim() : reason;
  const lim = Number(limit) || 0;

  return (
    <Screen footer={c.approval !== 'Approved' ? (
      <Footer>
        <Row gap={10}>
          {c.approval === 'Pending' ? <Btn title="Reject" icon="close" variant="outline" style={{ flex: 1 }} onPress={() => setSheet('reject')} /> : null}
          <Btn title={c.approval === 'Rejected' ? 'Approve anyway' : 'Approve'} icon="checkmark" style={{ flex: c.approval === 'Pending' ? 1.4 : 1 }} onPress={() => setSheet('approve')} />
        </Row>
      </Footer>
    ) : undefined}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Eyebrow>{c.code}</Eyebrow>
          <H2 style={{ marginTop: 2 }}>{c.name}</H2>
        </View>
        <Badge label={c.approval} tone={APPROVAL_TONE[c.approval]} style={{ marginTop: 4 }} />
      </Row>
      {c.approval === 'Rejected' && c.rejectReason ? (
        <Row gap={10} style={{ marginTop: 14, padding: 12, borderRadius: R.md, backgroundColor: C.goldSoft }}>
          <Ionicons name="close-circle" size={18} color={C.maroon} />
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13, color: C.maroon }}>Rejected: {c.rejectReason}</Text>
        </Row>
      ) : null}
      {c.deleteRequestedAt ? (
        <Row gap={10} style={{ marginTop: 14, padding: 12, borderRadius: R.md, backgroundColor: C.goldSoft, alignItems: 'flex-start' }}>
          <Ionicons name="trash-outline" size={18} color={C.maroon} />
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13, color: C.maroon }}>Asked to delete their account on {fmtDate(c.deleteRequestedAt, false)}. Clear any dues, then put the account on hold. Data is removed once the backend is connected.</Text>
        </Row>
      ) : null}
      {req ? (
        <Card style={{ marginTop: 14, backgroundColor: C.goldSoft, borderColor: C.gold }}>
          <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.maroon }}>CREDIT LIMIT REQUEST</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink, marginTop: 6 }}>{rupee(c.creditLimit)} → {rupee(req.amount)}</Text>
          {req.reason ? <Small style={{ color: C.maroon }}>{req.reason}</Small> : null}
          <Small style={{ color: C.maroon }}>Asked on {fmtDate(req.at)} · dues now {rupee(c.outstanding)}</Small>
          <Row gap={10} style={{ marginTop: 12 }}>
            <Btn title="Decline" variant="outline" small style={{ flex: 1 }} onPress={() => resolveCredit(req.id, false)} />
            <Btn title={`Give ${rupee(req.amount)}`} small style={{ flex: 1.3 }} onPress={() => resolveCredit(req.id, true)} />
          </Row>
        </Card>
      ) : null}
      {c.approval === 'Approved' ? (
        <Card style={{ marginTop: 14 }}>
          <KV k="Credit limit" v={c.creditLimit ? rupee(c.creditLimit) : 'No credit'} bold />
          <KV k="Outstanding" v={rupee(c.outstanding)} />
          <KV k="Available" v={rupee(Math.max(0, c.creditLimit - c.outstanding))} />
          <KV k="Account" v={c.status === 'Active' ? 'Active' : 'On hold'} />
          <Pressable onPress={() => setSheet('godown')}>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
              <Small>Served from</Small>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: c.godownId ? C.ink : C.red }}>{godowns.find(g => g.id === c.godownId)?.code ?? 'No godown'} <Text style={{ color: C.gold, fontFamily: F.bodyMed }}>Change</Text></Text>
            </Row>
          </Pressable>
          <Row gap={10} style={{ marginTop: 12 }}>
            <Btn title="Change limit" icon="create-outline" small variant="outline" style={{ flex: 1 }} onPress={() => { setLimit(String(c.creditLimit)); setSheet('limit'); }} />
            <Btn title={c.status === 'Active' ? 'Put on hold' : 'Reactivate'} icon={c.status === 'Active' ? 'pause' : 'play'} small variant={c.status === 'Active' ? 'ghost' : 'primary'} style={{ flex: 1 }}
              onPress={() => setCustomerStatus(c.id, c.status === 'Active' ? 'Blocked' : 'Active')} />
          </Row>
          {c.status !== 'Active' ? <Small style={{ marginTop: 8 }}>On hold: the customer can't log in or place orders.</Small> : null}
        </Card>
      ) : null}
      <View style={{ height: 14 }} />
      <CustomerInfo c={c} />
      {custOrders.length ? (
        <>
          <H3 style={{ marginTop: 20, marginBottom: 10 }}>Orders · {custOrders.length}</H3>
          {custOrders.slice(0, 5).map(o => <OrderRow key={o.id} o={o} onPress={() => navigation.navigate('AdminOrder', { id: o.id })} />)}
        </>
      ) : null}

      <ApproveSheet c={c} open={sheet === 'approve' || sheet === 'limit'} mode={sheet === 'limit' ? 'limit' : 'approve'} onClose={() => setSheet(null)} />
      <Sheet open={sheet === 'godown'} onClose={() => setSheet(null)}>
        <H3>Which godown serves this shop?</H3>
        <Small style={{ marginTop: 4, marginBottom: 14 }}>New orders from {c.name} will be packed and delivered from here. Orders already placed stay where they are.</Small>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {godowns.filter(g => g.active).map(g => <Chip key={g.id} label={`${g.code} · ${g.name.replace(' Godown', '')}`} on={c.godownId === g.id} onPress={() => { setCustomerGodown(c.id, g.id); setSheet(null); }} />)}
        </Row>
      </Sheet>

      <Sheet open={sheet === 'reject'} onClose={() => setSheet(null)}>
        <H3>Reject {c.name}?</H3>
        <Small style={{ marginTop: 4, marginBottom: 14 }}>The agent ({c.agentId}) will see this reason. The customer can't log in.</Small>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {[...REJECT, 'Other'].map(r => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}
        </Row>
        {reason === 'Other' ? <View style={{ marginTop: 12 }}><Field value={other} onChangeText={setOther} placeholder="Write the reason" autoFocus /></View> : null}
        <Btn title="Reject customer" variant="danger" full disabled={!finalReason} style={{ marginTop: 18 }}
          onPress={() => { rejectCustomer(c.id, finalReason); setSheet(null); }} />
      </Sheet>
    </Screen>
  );
}

/* ---------- Agents ---------- */
export function AdminAgents({ navigation }: any) {
  const { agents, customers } = useStore();
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <H2>Agents</H2>
          <Small style={{ marginTop: 2 }}>{agents.filter(a => a.active).length} active of {agents.length}</Small>
        </View>
        <Btn title="New agent" icon="add" small onPress={() => navigation.navigate('AgentForm', {})} />
      </Row>
      <View style={{ height: 16 }} />
      {agents.length === 0 ? <Empty icon="id-card-outline" title="No agents yet" sub="Agents add new shops. Each one gets an Agent ID to log in with." action="Add first agent" onAction={() => navigation.navigate('AgentForm', {})} /> : null}
      {agents.map(a => {
        const mine = customers.filter(c => c.agentId === a.id);
        return (
          <Card key={a.id} style={{ marginBottom: 10, opacity: a.active ? 1 : 0.75 }} onPress={() => navigation.navigate('AgentForm', { id: a.id })}>
            <Row gap={12}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: a.active ? C.maroon : C.bg2, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.label, fontSize: 13, letterSpacing: 0.5, color: a.active ? C.goldSoft : C.mute }}>{a.id}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink, flex: 1 }} numberOfLines={1}>{a.name}</Text>
                  <Badge label={a.active ? 'Active' : 'Inactive'} />
                </Row>
                <Small>{a.phone} · {a.area}</Small>
                <Small style={{ marginTop: 2 }}>{mine.length} {mine.length === 1 ? "customer" : "customers"} · {mine.filter(c => c.approval === 'Pending').length} pending</Small>
              </View>
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}

export function AgentForm({ navigation, route }: any) {
  const { agents, saveAgent } = useStore();
  const existing = agents.find(a => a.id === route.params?.id);
  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing ? digits10(existing.phone) : '');
  const [area, setArea] = useState(existing?.area ?? '');
  const [active, setActive] = useState(existing?.active ?? true);
  const [tried, setTried] = useState(false);
  const nextId = 'AG' + (Math.max(0, ...agents.map(a => Number(a.id.replace(/\D/g, '')))) + 1);
  const dup = phone.length === 10 ? agents.find(a => a.id !== existing?.id && digits10(a.phone) === phone) : undefined;
  const err = !name.trim() ? 'Enter the name' : phone.length !== 10 ? 'Enter a 10-digit mobile number' : dup ? `Number already used by ${dup.id}` : !area.trim() ? 'Enter the area' : '';
  useEffect(() => { navigation.setOptions({ title: existing ? `Edit ${existing.id}` : 'New agent' }); }, []);
  const save = () => {
    setTried(true);
    if (err) return;
    saveAgent({ id: existing?.id, name: name.trim(), phone: '+91 ' + phone.replace(/(\d{5})(\d{5})/, '$1 $2'), area: area.trim(), active });
    navigation.goBack();
  };
  return (
    <Screen footer={<Footer>{tried && err ? <Small style={{ textAlign: 'center', color: C.red, marginBottom: 8 }}>{err}</Small> : null}<Btn title={existing ? 'Save changes' : `Create ${nextId}`} icon="checkmark" full onPress={save} /></Footer>}>
      <Card style={{ backgroundColor: C.bg2, borderColor: C.bg2, marginBottom: 20 }}>
        <KV k="Agent ID" v={existing?.id ?? nextId} bold />
        <KV k={existing ? 'Joined' : 'Joining date'} v={fmtDate(existing?.joined ?? new Date().toISOString(), false)} />
        {!existing ? <Small style={{ marginTop: 6 }}>The agent logs in with this ID and an OTP sent to their mobile.</Small> : null}
      </Card>
      <Field label="Full name" icon="person-outline" value={name} onChangeText={setName} placeholder="Suresh Naik" />
      <Field label="Mobile number" prefix="+91" keyboardType="phone-pad" maxLength={10} value={phone} onChangeText={t => setPhone(t.replace(/\D/g, ''))} placeholder="98861 10001" />
      <Field label="Area" icon="map-outline" value={area} onChangeText={setArea} placeholder="Gandhi Nagar" />
      <Pressable onPress={() => setActive(!active)} style={{ marginTop: 6 }}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>{active ? 'Active' : 'Deactivated'}</Text>
              <Small>{active ? 'Can log in and add customers' : "Can't log in. Their customers stay as they are."}</Small>
            </View>
            <View style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: active ? C.maroon : C.line, padding: 3, alignItems: active ? 'flex-end' : 'flex-start' }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: active ? C.gold : C.bg }} />
            </View>
          </Row>
        </Card>
      </Pressable>
    </Screen>
  );
}

/* ---------- More ---------- */
export function AdminMore({ navigation }: any) {
  const { logout, customers, cash, staff } = useStore();
  const dues = customers.reduce((s, c) => s + c.outstanding, 0);
  const toCount = cash.filter(c => c.status === 'Submitted').length;
  const { godowns, orders } = useStore();
  const notReady = godowns.filter(g => g.active && !godownTeam(staff, g.id).ready).length;
  const items: { icon: keyof typeof Ionicons.glyphMap; label: string; sub: string; to: string; n?: number }[] = [
    { icon: 'today-outline', label: 'Day Report', sub: "Today's orders, deliveries, cash and sales", to: 'DayReport' },
    { icon: 'cube-outline', label: 'Stock Report', sub: 'Bags in each godown, low stock, in and out', to: 'StockReport' },
    { icon: 'business-outline', label: 'Godowns', sub: `${godowns.length} godown${godowns.length === 1 ? '' : 's'} · in-charge and delivery agents`, to: 'AdminGodowns', n: notReady },
    { icon: 'wallet-outline', label: 'Payments and dues', sub: `${rupee(dues)} due · record payments`, to: 'AdminPayments' },
    { icon: 'cash-outline', label: 'Cash from delivery', sub: toCount ? `${toCount} hand-over${toCount > 1 ? 's' : ''} to count` : 'All counted', to: 'AdminCash', n: toCount },
    { icon: 'bar-chart-outline', label: 'Reports', sub: 'Sales by rice, agent and area', to: 'AdminReports' },
    { icon: 'people-outline', label: 'Staff', sub: `${staff.filter(s => s.role === 'delivery').length} delivery agents · ${staff.filter(s => s.role === 'godown').length} in-charges`, to: 'AdminStaff' },
  ];
  return (
    <Screen>
      <MaroonCard style={{ padding: 20 }}>
        <Row gap={14}>
          <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="shield-checkmark" size={24} color={C.maroon} />
          </View>
          <View>
            <Text style={{ fontFamily: F.head, fontSize: 20, color: C.onDark }}>Admin</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>Shambhavi Trading · Mysuru</Text>
          </View>
        </Row>
      </MaroonCard>
      <Card style={{ marginTop: 14, paddingVertical: 4 }}>
        {items.map((it, k) => (
          <Pressable key={it.label} onPress={() => navigation.navigate(it.to)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Row gap={14} style={{ paddingVertical: 14, borderTopWidth: k ? 1 : 0, borderColor: C.line }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={it.icon} size={20} color={C.maroon} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink }}>{it.label}</Text>
                <Small>{it.sub}</Small>
              </View>
              {it.n ? (
                <View style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: F.bodySemi, fontSize: 12.5, color: C.maroon }}>{it.n}</Text>
                </View>
              ) : null}
              <Ionicons name="chevron-forward" size={18} color={C.mute} />
            </Row>
          </Pressable>
        ))}
      </Card>
      <Btn title="Log out" icon="log-out-outline" variant="outline" full style={{ marginTop: 20 }} onPress={logout} />
      <Small style={{ textAlign: 'center', marginTop: 14 }}>Shambhavi · version 1.0.0</Small>
    </Screen>
  );
}

/* ---------- Orders (simple list) ---------- */
type OT = 'approve' | 'godown' | 'way' | 'done';
const OT_OF = (o: Order): OT => { const s = stageOf(o); return s === 'Approval' ? 'approve' : s === 'On the way' ? 'way' : s === 'Delivered' || s === 'Closed' ? 'done' : 'godown'; };
const STAGE_TO_OT: Record<string, OT> = { Approval: 'approve', New: 'godown', Processing: 'godown', Packed: 'godown', 'On the way': 'way', Delivered: 'done', Closed: 'done' };

export function orderSays(o: Order): { text: string; icon: keyof typeof Ionicons.glyphMap; strong?: boolean } {
  const d = findStaff(o.deliveryId);
  switch (o.status) {
    case 'Pending Approval': return { text: 'Waiting for your approval · over credit limit', icon: 'alert-circle', strong: true };
    case 'Order Placed': case 'Approved': return { text: 'New at the godown', icon: 'time-outline' };
    case 'Processing': return { text: 'Godown is packing it', icon: 'construct-outline' };
    case 'Packed': return { text: 'Packed · needs a delivery person', icon: 'bicycle-outline', strong: true };
    case 'Assigned for Delivery': return { text: `With ${d?.name ?? 'delivery'} · ${o.pickedUpAt ? 'picked up' : 'to pick up'}`, icon: 'bicycle-outline' };
    case 'Out for Delivery': return { text: `Out for delivery with ${d?.name ?? 'delivery'}`, icon: 'navigate-outline' };
    case 'Delivered': case 'Completed': return { text: `Delivered${o.proof?.received ? ` · ${rupee(o.proof.received)} collected` : ''}`, icon: 'checkmark-circle' };
    case 'Rejected': return { text: 'Rejected', icon: 'close-circle-outline' };
    default: return { text: 'Cancelled', icon: 'close-circle-outline' };
  }
}

export function AdminOrders({ navigation, route }: any) {
  const { orders, customers, approveOrder } = useStore();
  const pick = (st?: string): OT => (st && STAGE_TO_OT[st]) || (orders.some(o => OT_OF(o) === 'approve') ? 'approve' : 'godown');
  const [tab, setTab] = useState<OT>(pick(route.params?.stage));
  const [q, setQ] = useState('');
  const [assign, setAssign] = useState<Order | undefined>();
  const [reject, setReject] = useState<Order | undefined>();
  const [reason, setReason] = useState('');
  const rejectOrder = useStore(s => s.rejectOrder);
  useEffect(() => { if (route.params?.stage) setTab(pick(route.params.stage)); }, [route.params?.stage]);
  const nq = q.trim().toLowerCase();
  const base = orders.filter(o => !nq || [o.orderNo, o.invoiceNo ?? '', customers.find(c => c.id === o.customerId)?.name ?? ''].join(' ').toLowerCase().includes(nq));
  const list = base.filter(o => OT_OF(o) === tab).sort((a, b) => (tab === 'done' ? b.placedAt.localeCompare(a.placedAt) : a.placedAt.localeCompare(b.placedAt)));
  const n = (k: OT) => base.filter(o => OT_OF(o) === k).length;
  return (
    <Screen>
      <H2>Orders</H2>
      <View style={{ marginTop: 14 }}>
        <SimpleTabs<OT> value={tab} onChange={setTab} tabs={[
          { k: 'approve', l: 'To approve', n: n('approve') },
          { k: 'godown', l: 'In godown', n: n('godown') },
          { k: 'way', l: 'On the way', n: n('way') },
          { k: 'done', l: 'Done', n: n('done') },
        ]} />
      </View>
      <SearchBox value={q} onChange={setQ} placeholder="Search order, invoice or shop" />
      <View style={{ height: 16 }} />
      {list.length === 0 ? (
        <Empty icon={tab === 'approve' ? 'checkmark-done-outline' : 'receipt-outline'} title={tab === 'approve' ? 'Nothing to approve' : tab === 'godown' ? 'Nothing in the godown' : tab === 'way' ? 'Nothing on the road' : 'No finished orders yet'} />
      ) : list.map(o => {
        const c = customers.find(x => x.id === o.customerId);
        const say = orderSays(o);
        const bagsN = o.lines.reduce((s, l) => s + l.qty, 0);
        return (
          <Card key={o.id} style={{ marginBottom: 12, borderColor: say.strong ? C.gold : C.line }} onPress={() => navigation.navigate('AdminOrder', { id: o.id })}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 16, color: C.ink }} numberOfLines={1}>{c?.name}</Text>
                <Small>{o.orderNo} · {fmtDate(o.placedAt)}</Small>
              </View>
              <Text style={{ fontFamily: F.price, fontSize: 16, color: C.ink }}>{rupee(orderTotal(o))}</Text>
            </Row>
            <Small style={{ marginTop: 6 }}>{bags(bagsN)} · {orderKg(o)} kg · {PAY_LABEL[o.method]}</Small>
            <Row gap={8} style={{ marginTop: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: R.sm, backgroundColor: say.strong ? C.goldSoft : C.bg2 }}>
              <Ionicons name={say.icon} size={16} color={C.maroon} />
              <Text style={{ flex: 1, fontFamily: say.strong ? F.bodySemi : F.bodyMed, fontSize: 13, color: C.maroon }}>{say.text}</Text>
            </Row>
            {o.status === 'Pending Approval' ? (
              <Row gap={10} style={{ marginTop: 12 }}>
                <Btn title="Reject" icon="close" variant="outline" small style={{ flex: 1 }} onPress={() => { setReason(''); setReject(o); }} />
                <Btn title="Approve" icon="checkmark" small style={{ flex: 1 }} onPress={() => approveOrder(o.id)} />
              </Row>
            ) : o.status === 'Packed' ? (
              <Btn title="Assign delivery" icon="bicycle" variant="gold" small full style={{ marginTop: 12 }} onPress={() => setAssign(o)} />
            ) : null}
          </Card>
        );
      })}
      <AssignSheet key={assign?.id} open={!!assign} order={assign} onClose={() => setAssign(undefined)} />
      <Sheet open={!!reject} onClose={() => setReject(undefined)}>
        <H3>Reject {reject?.orderNo}?</H3>
        <Small style={{ marginTop: 4, marginBottom: 14 }}>The customer sees this reason on their order.</Small>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {ORDER_REJECT.map(r => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}
        </Row>
        <Btn title="Reject order" variant="danger" full disabled={!reason} style={{ marginTop: 18 }} onPress={() => { rejectOrder(reject!.id, reason); setReject(undefined); }} />
      </Sheet>
    </Screen>
  );
}

const ORDER_REJECT = ['Over credit limit', 'Old dues not cleared', 'Stock not available', 'Customer asked to cancel'];

export function AdminOrder({ navigation, route }: any) {
  const o = useStore(s => s.orders.find(x => x.id === route.params.id));
  const c = useStore(s => s.customers.find(x => x.id === o?.customerId));
  const agents = useStore(s => s.agents);
  const { approveOrder, rejectOrder, adminCancel, recallToGodown } = useStore();
  const godowns = useStore(st => st.godowns);
  const [moving, setMoving] = useState(false);
  const [sheet, setSheet] = useState<'reject' | 'cancel' | 'assign' | 'recall' | null>(null);
  const [reason, setReason] = useState('');
  if (!o || !c) return <Screen><Empty icon="receipt-outline" title="Order not found" /></Screen>;
  const st = stageOf(o);
  const total = orderTotal(o);
  const d = findStaff(o.deliveryId);
  const agent = agents.find(a => a.id === c.agentId);
  const picked = o.status === 'Out for Delivery' || (o.status === 'Assigned for Delivery' && !!o.pickedUpAt);
  const canCancel = ['Approval', 'New', 'Processing', 'Packed'].includes(st) || (o.status === 'Assigned for Delivery' && !o.pickedUpAt);
  const available = c.creditLimit - c.outstanding;
  return (
    <Screen footer={st === 'Approval' ? (
      <Footer>
        <Row gap={10}>
          <Btn title="Reject" icon="close" variant="outline" style={{ flex: 1 }} onPress={() => { setReason(''); setSheet('reject'); }} />
          <Btn title="Approve order" icon="checkmark" style={{ flex: 1.4 }} onPress={() => approveOrder(o.id)} />
        </Row>
      </Footer>
    ) : undefined}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Eyebrow>{o.invoiceNo ?? 'No invoice yet'}</Eyebrow>
          <H2 style={{ marginTop: 2 }}>{o.orderNo}</H2>
          <Small>Placed {fmtDate(o.placedAt)} · {godowns.find(g => g.id === o.godownId)?.code ?? 'no godown'}</Small>
        </View>
        <Badge label={o.status} />
      </Row>

      {o.invoiceNo ? <Btn small title="Open invoice (bill)" icon="document-text-outline" variant="outline" style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => navigation.navigate('Invoice', { id: o.id })} /> : null}

      {st === 'Approval' ? (
        <Card style={{ marginTop: 16, backgroundColor: C.goldSoft, borderColor: C.gold }}>
          <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.maroon }}>CREDIT CHECK</Text>
          <KV k="Credit limit" v={rupee(c.creditLimit)} />
          <KV k="Already used" v={rupee(c.outstanding)} />
          <KV k="This order" v={rupee(total)} />
          <View style={{ height: 1, backgroundColor: C.gold, marginVertical: 8 }} />
          <KV k={available - total < 0 ? 'Over the limit by' : 'Left after this order'} v={rupee(Math.abs(available - total))} bold />
        </Card>
      ) : null}

      <Card style={{ marginTop: 14 }} onPress={() => navigation.navigate('AdminCustomer', { id: c.id })}>
        <Row gap={12}>
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.head, fontSize: 18, color: C.maroon }}>{c.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }} numberOfLines={1}>{c.name}</Text>
            <Small numberOfLines={1}>{c.code} · {c.area}{agent ? ` · ${agent.id} ${agent.name.split(' ')[0]}` : ''}</Small>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.gold} />
        </Row>
      </Card>

      {['Approval', 'New', 'Processing'].includes(st) ? (
        <Card style={{ marginTop: 14, ...(o.stockShort ? { backgroundColor: '#F6D6D2', borderColor: C.red } : {}) }}>
          <Row gap={12}>
            <Ionicons name={o.stockShort ? 'alert-circle' : 'business-outline'} size={20} color={o.stockShort ? C.red : C.gold} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: o.stockShort ? C.red : C.ink }}>{o.stockShort ? 'Godown is short of bags' : `Packing at ${godowns.find(g => g.id === o.godownId)?.code ?? '-'}`}</Text>
              <Small>{godowns.find(g => g.id === o.godownId)?.name}</Small>
            </View>
            <Btn title="Move" icon="swap-horizontal" small variant={o.stockShort ? 'primary' : 'outline'} onPress={() => setMoving(true)} />
          </Row>
        </Card>
      ) : null}
      <MoveGodownSheet order={o} open={moving} onClose={() => setMoving(false)} />
      <H3 style={{ marginTop: 20, marginBottom: 10 }}>Items</H3>
      <Card style={{ paddingVertical: 6 }}>
        {o.lines.map((l, i) => (
          <Row key={i} style={{ justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }}>{productById(l.productId).name}</Text>
              <Small>{l.kg} kg × {l.qty} · {rupee(l.price)} each</Small>
            </View>
            <Text style={{ fontFamily: F.price, fontSize: 14.5, color: C.ink }}>{rupee(l.price * l.qty)}</Text>
          </Row>
        ))}
        <Row style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderColor: C.line }}>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>Total · {PAY_LABEL[o.method]}</Text>
          <Text style={{ fontFamily: F.price, fontSize: 17, color: C.maroon }}>{rupee(total)}</Text>
        </Row>
      </Card>

      {st === 'Packed' || st === 'On the way' || d ? (
        <>
          <H3 style={{ marginTop: 20, marginBottom: 10 }}>Delivery</H3>
          <Card>
            <Row gap={12}>
              <Ionicons name="bicycle" size={20} color={C.gold} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>{d ? d.name : 'Not assigned yet'}</Text>
                <Small>{d ? `${d.vehicle} · ${o.status === 'Out for Delivery' ? 'on the way' : o.status === 'Assigned for Delivery' ? (o.pickedUpAt ? 'picked up' : 'to pick up') : o.status.toLowerCase()}` : 'Packed at the godown'}</Small>
              </View>
              {st === 'Packed' || o.status === 'Assigned for Delivery'
                ? <Btn title={d ? 'Change' : 'Assign'} small variant={d ? 'outline' : 'primary'} onPress={() => setSheet('assign')} /> : null}
            </Row>
            {o.proof?.received ? <Small style={{ marginTop: 10 }}>Collected {rupee(o.proof.received)} · {o.proof.mode}</Small> : null}
          </Card>
        </>
      ) : null}

      <H3 style={{ marginTop: 20, marginBottom: 10 }}>Timeline</H3>
      <Card>
        {[...o.timeline].reverse().map((t, i) => (
          <Row key={i} gap={12} style={{ alignItems: 'flex-start', paddingBottom: i < o.timeline.length - 1 ? 14 : 0 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: i === 0 ? C.gold : C.maroon }} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: i === 0 ? F.bodySemi : F.bodyMed, fontSize: 14, color: C.ink }}>{t.status}</Text>
              <Small>{fmtDate(t.at)}{t.note ? ` · ${t.note}` : ''}</Small>
            </View>
          </Row>
        ))}
      </Card>

      {canCancel && st !== 'Approval' ? (
        <Pressable onPress={() => { setReason(''); setSheet('cancel'); }} style={{ alignSelf: 'center', marginTop: 22, padding: 6 }}>
          <Text style={{ fontFamily: F.bodyMed, fontSize: 13.5, color: C.red }}>Cancel this order</Text>
        </Pressable>
      ) : picked ? (
        <Pressable onPress={() => { setReason(''); setSheet('recall'); }} style={{ alignSelf: 'center', marginTop: 22, padding: 6 }}>
          <Text style={{ fontFamily: F.bodyMed, fontSize: 13.5, color: C.red }}>Recall to godown</Text>
        </Pressable>
      ) : null}
      <Sheet open={sheet === 'recall'} onClose={() => setSheet(null)}>
        <H3>Recall {o.orderNo}?</H3>
        <Small style={{ marginTop: 4, marginBottom: 14 }}>{d?.name ?? 'The delivery person'} already has the bags. They'll be told to bring them back to the godown. You can cancel or send it again after that.</Small>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {['Customer asked to stop', 'Wrong items packed', 'Payment problem', 'Address problem'].map(r => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}
        </Row>
        <Btn title="Recall to godown" variant="danger" full disabled={!reason} style={{ marginTop: 18 }} onPress={() => { recallToGodown(o.id, reason); setSheet(null); }} />
      </Sheet>

      <Sheet open={sheet === 'reject' || sheet === 'cancel'} onClose={() => setSheet(null)}>
        <H3>{sheet === 'reject' ? `Reject ${o.orderNo}?` : `Cancel ${o.orderNo}?`}</H3>
        <Small style={{ marginTop: 4, marginBottom: 14 }}>The customer sees this reason on their order.{o.charged ? ' The credit amount is taken off their dues.' : ''}</Small>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {ORDER_REJECT.map(r => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}
        </Row>
        <Btn title={sheet === 'reject' ? 'Reject order' : 'Cancel order'} variant="danger" full disabled={!reason} style={{ marginTop: 18 }}
          onPress={() => { sheet === 'reject' ? rejectOrder(o.id, reason) : adminCancel(o.id, reason); setSheet(null); }} />
      </Sheet>
      <AssignSheet key={o.id + (o.deliveryId ?? '')} open={sheet === 'assign'} order={o} onClose={() => setSheet(null)} />
    </Screen>
  );
}
