// Admin app (this round): agents and customer approvals.
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, TextInput, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, rupee } from '../theme';
import { APPROVAL_TONE, Badge, Btn, Card, Chip, Empty, Eyebrow, Field, Footer, H2, H3, KV, MaroonCard, Row, Screen, Small, fmtDate } from '../ui';
import { Approval, digits10 } from '../data';
import { useStore } from '../store';
import { CustomerInfo } from './agent';
import { Sheet } from './delivery';

type SF = 'All' | Approval;
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

/* ---------- Dashboard ---------- */
export function AdminDashboard({ navigation }: any) {
  const { customers, agents } = useStore();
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

      <MaroonCard style={{ marginTop: 16, padding: 0 }}>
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
  const { approveCustomer, rejectCustomer } = useStore();
  const [sheet, setSheet] = useState<'approve' | 'reject' | null>(null);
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
          <KV k="Account" v={c.status} />
        </Card>
      ) : null}
      <View style={{ height: 14 }} />
      <CustomerInfo c={c} />

      <Sheet open={sheet === 'approve'} onClose={() => setSheet(null)}>
        <H3>Approve {c.name}?</H3>
        <Small style={{ marginTop: 4, marginBottom: 16 }}>Set the credit limit. Use ₹0 for cash or advance only. You can change it later.</Small>
        <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginBottom: 6 }}>CREDIT LIMIT</Text>
        <Row gap={6} style={{ borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.card, paddingHorizontal: 14, height: 52 }}>
          <Text style={{ fontFamily: F.price, fontSize: 20, color: C.mute }}>₹</Text>
          <TextInput value={limit} onChangeText={t => setLimit(t.replace(/\D/g, ''))} keyboardType="number-pad" style={[{ flex: 1, fontFamily: F.price, fontSize: 20, color: C.ink }, noOutline]} />
        </Row>
        <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {LIMITS.map(l => <Chip key={l} label={l ? rupee(l) : 'No credit'} on={lim === l} onPress={() => setLimit(String(l))} />)}
        </Row>
        <Btn title={`Approve${lim ? ` with ${rupee(lim)} credit` : ''}`} icon="checkmark" full style={{ marginTop: 20 }}
          onPress={() => { approveCustomer(c.id, lim); setSheet(null); }} />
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
