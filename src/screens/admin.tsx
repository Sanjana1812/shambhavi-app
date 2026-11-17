// Admin app (this round): agents and customer approvals.
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, TextInput, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, rupee } from '../theme';
import { APPROVAL_TONE, Badge, Btn, Card, Chip, Empty, Eyebrow, Field, Footer, H2, H3, KV, MaroonCard, Row, Screen, Small, fmtDate } from '../ui';
import { Approval, PAY_LABEL, STAFF, digits10, orderKg, orderTotal, productById } from '../data';
import { Stage, stageOf, useStore } from '../store';
import { CustomerInfo } from './agent';
import { Sheet } from './delivery';
import { AssignSheet } from './godown';
import { OrderRow } from './orders';

type SF = 'All' | Approval;
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

/* ---------- Dashboard ---------- */
export function AdminDashboard({ navigation }: any) {
  const { customers, agents, orders } = useStore();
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
  return (
    <Screen>
      <Eyebrow>ADMIN</Eyebrow>
      <H2 style={{ marginTop: 2 }}>Dashboard</H2>

      <MaroonCard style={{ marginTop: 16, padding: 20 }}>
        <Text style={{ fontFamily: F.label, fontSize: 11, letterSpacing: 2, color: C.goldSoft }}>LAST 7 DAYS</Text>
        <Text style={{ fontFamily: F.price, fontSize: 30, color: C.onDark, marginTop: 4 }}>{rupee(sales)}</Text>
        <Text style={{ fontFamily: F.body, fontSize: 13, color: C.onDarkMute }}>{week.length} orders · {kg.toLocaleString('en-IN')} kg</Text>
        <Row gap={0} style={{ marginTop: 16, borderTopWidth: 1, borderColor: 'rgba(232,201,122,.2)', paddingTop: 14 }}>
          {[['In godown', cnt('New') + cnt('Processing') + cnt('Packed')], ['On the way', cnt('On the way')], ['Dues', rupee(dues)]].map(([k, v], i) => (
            <Pressable key={k as string} onPress={() => (i === 1 ? navigation.navigate('Orders', { stage: 'On the way' }) : i === 0 ? navigation.navigate('Orders', { stage: 'New' }) : undefined)} style={{ flex: 1, paddingLeft: i ? 12 : 0, borderLeftWidth: i ? 1 : 0, borderColor: 'rgba(232,201,122,.2)' }}>
              <Text style={{ fontFamily: F.price, fontSize: 16, color: C.onDark }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
              <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 1.2, color: C.goldSoft, marginTop: 2 }}>{(k as string).toUpperCase()}</Text>
            </Pressable>
          ))}
        </Row>
      </MaroonCard>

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

      <H3 style={{ marginTop: 22, marginBottom: 12 }}>Customers by agent</H3>
      <Card>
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
      </Card>
    </Screen>
  );
}

/* ---------- Customers table ---------- */
const COLS = [
  { k: 'name', t: 'Customer name', w: 180 },
  { k: 'code', t: 'Customer ID', w: 118 },
  { k: 'agentId', t: 'Agent ID', w: 74 },
  { k: 'agent', t: 'Agent name', w: 116 },
  { k: 'area', t: 'Area', w: 128 },
  { k: 'status', t: 'Status', w: 98 },
];

function FilterRow({ label, items, value, onChange }: { label: string; items: { k: string; l: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginBottom: 6 }}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
        {items.map(i => <Chip key={i.k} label={i.l} on={value === i.k} onPress={() => onChange(i.k)} />)}
      </ScrollView>
    </View>
  );
}

export function AdminCustomers({ navigation, route }: any) {
  const { customers, agents } = useStore();
  const [status, setStatus] = useState<string>(route.params?.status ?? 'All');
  const [agent, setAgent] = useState<string>(route.params?.agent ?? 'All');
  const [area, setArea] = useState('All');
  const [q, setQ] = useState('');
  useEffect(() => {
    if (route.params?.status) setStatus(route.params.status);
    if (route.params?.agent) setAgent(route.params.agent);
  }, [route.params?.status, route.params?.agent]);
  const areas = Array.from(new Set(customers.map(c => c.area))).sort();
  const nq = q.trim().toLowerCase();
  const list = customers
    .filter(c => (status === 'All' || c.approval === status) && (agent === 'All' || c.agentId === agent) && (area === 'All' || c.area === area))
    .filter(c => !nq || [c.name, c.code, c.owner, c.phone].join(' ').toLowerCase().includes(nq))
    .sort((a, b) => (a.approval === 'Pending' ? 0 : 1) - (b.approval === 'Pending' ? 0 : 1) || b.joined.localeCompare(a.joined));
  const anyFilter = status !== 'All' || agent !== 'All' || area !== 'All' || !!nq;

  return (
    <Screen>
      <H2>Customers</H2>
      <Row gap={8} style={{ marginTop: 14, marginBottom: 14, height: 42, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14 }}>
        <Ionicons name="search" size={16} color={C.mute} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search name, ID or mobile" placeholderTextColor="#A08A7A" style={[{ flex: 1, fontFamily: F.body, fontSize: 14, color: C.ink }, noOutline]} />
      </Row>
      <FilterRow label="STATUS" value={status} onChange={setStatus} items={['All', 'Pending', 'Approved', 'Rejected'].map(k => ({ k, l: k }))} />
      <FilterRow label="AGENT" value={agent} onChange={setAgent} items={[{ k: 'All', l: 'All agents' }, ...agents.map(a => ({ k: a.id, l: `${a.id} · ${a.name.split(' ')[0]}` }))]} />
      <FilterRow label="AREA" value={area} onChange={setArea} items={[{ k: 'All', l: 'All areas' }, ...areas.map(a => ({ k: a, l: a }))]} />

      <Row style={{ justifyContent: 'space-between', marginTop: 8, marginBottom: 10 }}>
        <Small>{list.length} {list.length === 1 ? 'customer' : 'customers'} · scroll the table sideways</Small>
        {anyFilter ? <Pressable onPress={() => { setStatus('All'); setAgent('All'); setArea('All'); setQ(''); }} hitSlop={8}><Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.gold }}>Clear</Text></Pressable> : null}
      </Row>

      {list.length === 0 ? <Empty icon="people-outline" title="No customers match" sub="Try another filter." /> : (
        <View style={{ borderRadius: R.lg, borderWidth: 1, borderColor: C.line, overflow: 'hidden', backgroundColor: C.card }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <Row gap={0} style={{ backgroundColor: C.maroon }}>
                {COLS.map(c => <Text key={c.k} style={{ width: c.w, paddingHorizontal: 12, paddingVertical: 11, fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.1, color: C.goldSoft }}>{c.t.toUpperCase()}</Text>)}
              </Row>
              {list.map((c, i) => {
                const a = agents.find(x => x.id === c.agentId);
                const cell = { paddingHorizontal: 12, paddingVertical: 13, fontFamily: F.body, fontSize: 13.5, color: C.ink } as const;
                return (
                  <Pressable key={c.id} onPress={() => navigation.navigate('AdminCustomer', { id: c.id })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', borderTopWidth: i ? 1 : 0, borderColor: C.line, backgroundColor: pressed ? C.bg2 : i % 2 ? C.bg : C.card })}>
                    <Text style={[cell, { width: COLS[0].w, fontFamily: F.bodyMed }]} numberOfLines={1}>{c.name}</Text>
                    <Text style={[cell, { width: COLS[1].w }]}>{c.code}</Text>
                    <Text style={[cell, { width: COLS[2].w, fontFamily: F.bodySemi, color: C.maroon }]}>{c.agentId}</Text>
                    <Text style={[cell, { width: COLS[3].w }]} numberOfLines={1}>{a?.name ?? '-'}</Text>
                    <Text style={[cell, { width: COLS[4].w }]} numberOfLines={1}>{c.area}</Text>
                    <View style={{ width: COLS[5].w, paddingHorizontal: 12 }}><Badge label={c.approval} tone={APPROVAL_TONE[c.approval]} /></View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      )}
    </Screen>
  );
}

/* ---------- Customer review ---------- */
const REJECT = ['Address could not be verified', 'Duplicate account', 'Incomplete details', 'Outside delivery area'];
const LIMITS = [0, 25000, 50000, 100000];

export function AdminCustomer({ navigation, route }: any) {
  const c = useStore(s => s.customers.find(x => x.id === route.params.id));
  const { approveCustomer, rejectCustomer, setCreditLimit, setCustomerStatus } = useStore();
  const allOrders = useStore(s => s.orders);
  const custOrders = React.useMemo(() => allOrders.filter(o => o.customerId === route.params.id).sort((a, b) => b.placedAt.localeCompare(a.placedAt)), [allOrders, route.params.id]);
  const [sheet, setSheet] = useState<'approve' | 'reject' | 'limit' | null>(null);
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
      {c.approval === 'Approved' ? (
        <Card style={{ marginTop: 14 }}>
          <KV k="Credit limit" v={c.creditLimit ? rupee(c.creditLimit) : 'No credit'} bold />
          <KV k="Outstanding" v={rupee(c.outstanding)} />
          <KV k="Available" v={rupee(Math.max(0, c.creditLimit - c.outstanding))} />
          <KV k="Account" v={c.status === 'Active' ? 'Active' : 'On hold'} />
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

      <Sheet open={sheet === 'approve' || sheet === 'limit'} onClose={() => setSheet(null)}>
        <H3>{sheet === 'limit' ? 'Change credit limit' : `Approve ${c.name}?`}</H3>
        <Small style={{ marginTop: 4, marginBottom: 16 }}>Set the credit limit. Use ₹0 for cash or advance only. You can change it later.</Small>
        <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginBottom: 6 }}>CREDIT LIMIT</Text>
        <Row gap={6} style={{ borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.card, paddingHorizontal: 14, height: 52 }}>
          <Text style={{ fontFamily: F.price, fontSize: 20, color: C.mute }}>₹</Text>
          <TextInput value={limit} onChangeText={t => setLimit(t.replace(/\D/g, ''))} keyboardType="number-pad" style={[{ flex: 1, fontFamily: F.price, fontSize: 20, color: C.ink }, noOutline]} />
        </Row>
        <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {LIMITS.map(l => <Chip key={l} label={l ? rupee(l) : 'No credit'} on={lim === l} onPress={() => setLimit(String(l))} />)}
        </Row>
        <Btn title={sheet === 'limit' ? `Save ${lim ? rupee(lim) : 'no credit'}` : `Approve${lim ? ` with ${rupee(lim)} credit` : ''}`} icon="checkmark" full style={{ marginTop: 20 }}
          onPress={() => { sheet === 'limit' ? setCreditLimit(c.id, lim) : approveCustomer(c.id, lim); setSheet(null); }} />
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
export function AdminMore() {
  const logout = useStore(s => s.logout);
  const soon: [keyof typeof Ionicons.glyphMap, string][] = [['receipt-outline', 'Orders & approvals'], ['wallet-outline', 'Payments & credit'], ['cash-outline', 'Cash from delivery'], ['bar-chart-outline', 'Reports']];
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
      <H3 style={{ marginTop: 22, marginBottom: 10 }}>Coming next</H3>
      <Card style={{ paddingVertical: 4 }}>
        {soon.map(([i, l], k) => (
          <Row key={l} gap={12} style={{ paddingVertical: 13, borderTopWidth: k ? 1 : 0, borderColor: C.line }}>
            <Ionicons name={i} size={19} color={C.gold} />
            <Text style={{ flex: 1, fontFamily: F.bodyMed, fontSize: 14, color: C.mute }}>{l}</Text>
            <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 1.2, color: C.gold }}>SOON</Text>
          </Row>
        ))}
      </Card>
      <Btn title="Log out" icon="log-out-outline" variant="outline" full style={{ marginTop: 20 }} onPress={logout} />
    </Screen>
  );
}

/* ---------- Orders ---------- */
const OF: { k: 'All' | Stage; l: string }[] = [
  { k: 'All', l: 'All' }, { k: 'Approval', l: 'Approval' }, { k: 'New', l: 'New' }, { k: 'Processing', l: 'Processing' },
  { k: 'Packed', l: 'Packed' }, { k: 'On the way', l: 'On the way' }, { k: 'Delivered', l: 'Delivered' }, { k: 'Closed', l: 'Cancelled' },
];

export function AdminOrders({ navigation, route }: any) {
  const { orders, customers } = useStore();
  const [f, setF] = useState<'All' | Stage>(route.params?.stage ?? 'All');
  const [q, setQ] = useState('');
  useEffect(() => { if (route.params?.stage) setF(route.params.stage); }, [route.params?.stage]);
  const nq = q.trim().toLowerCase();
  const list = orders
    .filter(o => f === 'All' || stageOf(o) === f)
    .filter(o => !nq || [o.orderNo, o.invoiceNo ?? '', customers.find(c => c.id === o.customerId)?.name ?? ''].join(' ').toLowerCase().includes(nq))
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  const count = (k: 'All' | Stage) => (k === 'All' ? orders.length : orders.filter(o => stageOf(o) === k).length);
  return (
    <Screen>
      <H2>Orders</H2>
      <Row gap={8} style={{ marginTop: 14, marginBottom: 14, height: 42, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14 }}>
        <Ionicons name="search" size={16} color={C.mute} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search order, invoice or shop" placeholderTextColor="#A08A7A" style={[{ flex: 1, fontFamily: F.body, fontSize: 14, color: C.ink }, noOutline]} />
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14, marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
        {OF.map(x => <Chip key={x.k} label={`${x.l} · ${count(x.k)}`} on={f === x.k} onPress={() => setF(x.k)} />)}
      </ScrollView>
      {list.length === 0 ? <Empty icon="receipt-outline" title="No orders here" /> : list.map(o => <OrderRow key={o.id} o={o} showCustomer onPress={() => navigation.navigate('AdminOrder', { id: o.id })} />)}
    </Screen>
  );
}

const ORDER_REJECT = ['Over credit limit', 'Old dues not cleared', 'Stock not available', 'Customer asked to cancel'];

export function AdminOrder({ navigation, route }: any) {
  const o = useStore(s => s.orders.find(x => x.id === route.params.id));
  const c = useStore(s => s.customers.find(x => x.id === o?.customerId));
  const agents = useStore(s => s.agents);
  const { approveOrder, rejectOrder, adminCancel } = useStore();
  const [sheet, setSheet] = useState<'reject' | 'cancel' | 'assign' | null>(null);
  const [reason, setReason] = useState('');
  if (!o || !c) return <Screen><Empty icon="receipt-outline" title="Order not found" /></Screen>;
  const st = stageOf(o);
  const total = orderTotal(o);
  const d = STAFF.find(x => x.id === o.deliveryId);
  const agent = agents.find(a => a.id === c.agentId);
  const canCancel = ['Approval', 'New', 'Processing', 'Packed'].includes(st) || o.status === 'Assigned for Delivery';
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
          <Small>Placed {fmtDate(o.placedAt)}</Small>
        </View>
        <Badge label={o.status} />
      </Row>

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
      ) : null}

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
