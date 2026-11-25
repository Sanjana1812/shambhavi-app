// Agent app: field staff who add customers. Every customer they add goes to the admin for approval.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Easing, Platform, ScrollView, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R } from '../theme';
import { APPROVAL_TONE, Badge, NextStep, Btn, Card, Chip, Divider, Empty, Eyebrow, Field, Footer, H2, H3, KV, MaroonCard, Ornament, P, Row, Screen, Small, fmtDate } from '../ui';
import { AREAS, Customer, digits10 } from '../data';
import { useStore } from '../store';
import { reserve, saved, useSync } from '../api';

const ND = Platform.OS !== 'web';
type Filter = 'All' | 'Pending' | 'Approved' | 'Rejected';

export function useMyCustomers() {
  const { customers, me } = useStore();
  return customers.filter(c => c.agentId === me).sort((a, b) => b.joined.localeCompare(a.joined));
}

/* ---------- Customer row ---------- */
export function CustomerRow({ c, onPress, showAgent }: { c: Customer; onPress: () => void; showAgent?: boolean }) {
  const agent = useStore(s => s.agents.find(a => a.id === c.agentId));
  return (
    <Card style={{ marginBottom: 10 }} onPress={onPress}>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.head, fontSize: 18, color: C.maroon }}>{c.name[0]}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink, flex: 1 }} numberOfLines={1}>{c.name}</Text>
            <Badge label={c.approval} tone={APPROVAL_TONE[c.approval]} />
          </Row>
          <Small numberOfLines={1}>{c.code} · {c.area}{showAgent && agent ? ` · ${agent.id}` : ''}</Small>
          {c.approval === 'Rejected' && c.rejectReason ? (
            <Row gap={6} style={{ marginTop: 6 }}>
              <Ionicons name="information-circle" size={14} color={C.red} />
              <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.red, flex: 1 }} numberOfLines={2}>{c.rejectReason}</Text>
            </Row>
          ) : null}
        </View>
      </Row>
    </Card>
  );
}

/* ---------- Home ---------- */
export function AgentHome({ navigation }: any) {
  const { me, agents } = useStore();
  const a = agents.find(x => x.id === me)!;
  const mine = useMyCustomers();
  const n = (k: string) => mine.filter(c => c.approval === k).length;
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const open = (filter: Filter) => navigation.navigate('Customers', { filter });
  const tiles: { k: Filter; label: string; v: number; icon: keyof typeof Ionicons.glyphMap }[] = [
    { k: 'All', label: 'Added', v: mine.length, icon: 'people-outline' },
    { k: 'Pending', label: 'Pending', v: n('Pending'), icon: 'time-outline' },
    { k: 'Approved', label: 'Approved', v: n('Approved'), icon: 'checkmark-circle-outline' },
    { k: 'Rejected', label: 'Rejected', v: n('Rejected'), icon: 'close-circle-outline' },
  ];
  return (
    <Screen>
      <Eyebrow>{today.toUpperCase()}</Eyebrow>
      <H2 style={{ marginTop: 2 }}>Namaskara, {a.name.split(' ')[0]}</H2>
      <Row gap={6} style={{ marginTop: 6 }}>
        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: C.maroon }}>
          <Text style={{ fontFamily: F.label, fontSize: 11, letterSpacing: 1.2, color: C.goldSoft }}>{a.id}</Text>
        </View>
        <Small>{a.area}</Small>
      </Row>
      <View style={{ marginTop: 16 }}>
        {mine.length === 0 ? <NextStep icon="person-add" title="Add your first customer" sub="Visit a shop and fill in their details" action="Add" onPress={() => navigation.navigate('AddCustomer')} />
          : n('Rejected') && mine.some(c => c.approval === 'Rejected' && c.reviewedAt && Date.now() - new Date(c.reviewedAt).getTime() < 7 * 864e5)
            ? <NextStep icon="alert-circle" title={`${n('Rejected')} customer${n('Rejected') > 1 ? 's' : ''} not approved`} sub="See the reason and talk to the shop" action="See" onPress={() => open('Rejected')} />
          : n('Pending') ? <NextStep done icon="time" title={`${n('Pending')} waiting for admin approval`} sub="You'll get a notification when the admin decides" onPress={() => open('Pending')} />
          : <NextStep done icon="checkmark-done" title="All your customers are approved" sub="Add more shops anytime" />}
      </View>

      <MaroonCard style={{ marginTop: 18, padding: 20 }}>
        <Text style={{ fontFamily: F.label, fontSize: 11, letterSpacing: 2, color: C.goldSoft }}>NEW SHOP?</Text>
        <Text style={{ fontFamily: F.head, fontSize: 21, color: C.onDark, marginTop: 4 }}>Add a customer in a minute</Text>
        <Text style={{ fontFamily: F.body, fontSize: 13, color: C.onDarkMute, marginTop: 4, lineHeight: 19 }}>They can order once the admin approves the account.</Text>
        <Btn title="Add customer" icon="person-add" variant="gold" full style={{ marginTop: 16 }} onPress={() => navigation.navigate('AddCustomer')} />
      </MaroonCard>

      <Row gap={10} style={{ marginTop: 14, flexWrap: 'wrap' }}>
        {tiles.map(t => (
          <Pressable key={t.k} onPress={() => open(t.k)} style={({ pressed }) => ({ width: '48%', flexGrow: 1, padding: 14, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, opacity: pressed ? 0.85 : 1 })}>
            <Ionicons name={t.icon} size={18} color={C.gold} />
            <Text style={{ fontFamily: F.price, fontSize: 22, color: C.ink, marginTop: 6 }}>{t.v}</Text>
            <Small>{t.label}</Small>
          </Pressable>
        ))}
      </Row>

      <Row style={{ justifyContent: 'space-between', marginTop: 26, marginBottom: 12 }}>
        <H3>Recently added</H3>
        {mine.length ? <Pressable onPress={() => open('All')} hitSlop={8}><Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.gold }}>See all</Text></Pressable> : null}
      </Row>
      {mine.length === 0
        ? <Empty icon="people-outline" title="No customers yet" sub="Customers you add will show up here." />
        : mine.slice(0, 3).map(c => <CustomerRow key={c.id} c={c} onPress={() => navigation.navigate('AgentCustomer', { id: c.id })} />)}
    </Screen>
  );
}

/* ---------- My customers ---------- */
export function AgentCustomers({ navigation, route }: any) {
  const mine = useMyCustomers();
  const [f, setF] = useState<Filter>(route.params?.filter ?? 'All');
  useEffect(() => { if (route.params?.filter) setF(route.params.filter); }, [route.params?.filter]);
  const list = f === 'All' ? mine : mine.filter(c => c.approval === f);
  return (
    <Screen>
      <H2>My customers</H2>
      <Small style={{ marginTop: 4 }}>Only customers you added are shown here.</Small>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16, marginBottom: 14, marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
        {(['All', 'Pending', 'Approved', 'Rejected'] as Filter[]).map(k => (
          <Chip key={k} label={`${k} · ${k === 'All' ? mine.length : mine.filter(c => c.approval === k).length}`} on={f === k} onPress={() => setF(k)} />
        ))}
      </ScrollView>
      {list.length === 0
        ? <Empty icon="people-outline" title={f === 'All' ? 'No customers yet' : `No ${f.toLowerCase()} customers`} action={f === 'All' ? 'Add customer' : undefined} onAction={() => navigation.navigate('AddCustomer')} />
        : list.map(c => <CustomerRow key={c.id} c={c} onPress={() => navigation.navigate('AgentCustomer', { id: c.id })} />)}
    </Screen>
  );
}

/* ---------- Customer detail (read-only for agent) ---------- */
export function CustomerInfo({ c }: { c: Customer }) {
  const agent = useStore(s => s.agents.find(a => a.id === c.agentId));
  return (
    <>
      <Card>
        <KV k="Customer ID" v={c.code} bold />
        <KV k="Owner" v={c.owner} />
        <KV k="Mobile" v={c.phone} />
        <KV k="Area" v={c.area} />
        {c.gstin ? <KV k="GSTIN" v={c.gstin} /> : null}
        <Divider />
        <Small>Address</Small>
        <P style={{ marginTop: 2 }}>{c.address}</P>
        {c.notes ? (<><Small style={{ marginTop: 10 }}>Notes</Small><P style={{ marginTop: 2 }}>{c.notes}</P></>) : null}
      </Card>
      <Card style={{ marginTop: 12 }}>
        <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.gold, marginBottom: 4 }}>ADDED BY</Text>
        <KV k="Agent ID" v={c.agentId} bold />
        <KV k="Agent name" v={agent?.name ?? '-'} />
        <KV k="Added on" v={fmtDate(c.joined)} />
        {c.reviewedAt ? <KV k={c.approval === 'Approved' ? 'Approved on' : 'Reviewed on'} v={fmtDate(c.reviewedAt)} /> : null}
      </Card>
    </>
  );
}

export function AgentCustomer({ route }: any) {
  const c = useStore(s => s.customers.find(x => x.id === route.params.id));
  if (!c) return <Screen><Empty icon="person-outline" title="Customer not found" /></Screen>;
  const note = c.approval === 'Pending' ? { icon: 'time-outline' as const, t: 'Waiting for admin approval', b: "The customer can't log in yet. You'll see the result here." }
    : c.approval === 'Approved' ? { icon: 'checkmark-circle' as const, t: 'Approved. The customer can log in now', b: `They log in with ${c.phone} and an OTP.` }
    : { icon: 'close-circle' as const, t: 'Not approved', b: c.rejectReason ?? 'Contact the admin for details.' };
  return (
    <Screen>
      <Eyebrow>{c.code}</Eyebrow>
      <H2 style={{ marginTop: 2 }}>{c.name}</H2>
      <Row gap={12} style={{ alignItems: 'flex-start', marginTop: 16, marginBottom: 14, padding: 14, borderRadius: R.md, backgroundColor: c.approval === 'Approved' ? C.maroon : C.goldSoft }}>
        <Ionicons name={note.icon} size={20} color={c.approval === 'Approved' ? C.goldSoft : C.maroon} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: c.approval === 'Approved' ? C.onDark : C.maroon }}>{note.t}</Text>
          <Text style={{ fontFamily: F.body, fontSize: 13, color: c.approval === 'Approved' ? C.onDarkMute : C.maroon, marginTop: 2 }}>{note.b}</Text>
        </View>
      </Row>
      <CustomerInfo c={c} />
    </Screen>
  );
}

/* ---------- Add customer ---------- */
export function AddCustomer({ navigation }: any) {
  const { me, agents, customers, addCustomer } = useStore();
  const a = agents.find(x => x.id === me)!;
  const [f, setF] = useState({ name: '', owner: '', phone: '', address: '', area: '', gstin: '', notes: '' });
  const [newArea, setNewArea] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({ ...x, [k]: v }));
  const nextCode = 'CUST-' + String(Math.max(...customers.map(x => Number(x.code.replace(/\D/g, '')))) + 1).padStart(6, '0');
  const dup = f.phone.length === 10 ? customers.find(c => digits10(c.phone) === f.phone) : undefined;
  const errs = {
    name: !f.name.trim() && 'Enter the shop or customer name',
    owner: !f.owner.trim() && "Enter the owner's name",
    phone: f.phone.length !== 10 ? 'Enter a 10-digit mobile number' : dup ? `Already registered as ${dup.name} (${dup.code})` : '',
    address: !f.address.trim() && 'Enter the address',
    area: !f.area.trim() && 'Pick or type an area',
    gstin: f.gstin && f.gstin.length !== 15 ? 'GSTIN has 15 characters' : '',
  };
  const valid = !Object.values(errs).some(Boolean);
  const E = (k: keyof typeof errs) => (tried || (k === 'phone' && dup)) && errs[k] ? <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.red, marginTop: -8, marginBottom: 12 }}>{errs[k]}</Text> : null;
  const [sending, setSending] = useState(false);
  const submit = async () => {
    setTried(true);
    if (!valid || sending) return;
    setSending(true);
    if (!(await reserve('customer'))) return setSending(false);
    const c = addCustomer({ name: f.name.trim(), owner: f.owner.trim(), phone: f.phone, address: f.address.trim(), area: f.area.trim(), gstin: f.gstin || undefined, notes: f.notes.trim() || undefined });
    const ok = await saved();
    setSending(false);
    if (!ok || useSync.getState().status === 'error') return;
    navigation.replace('CustomerAdded', { id: c.id });
  };
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card style={{ backgroundColor: C.bg2, borderColor: C.bg2, marginBottom: 20 }}>
          <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.maroon, marginBottom: 4 }}>FILLED IN AUTOMATICALLY</Text>
          <KV k="Customer ID" v={nextCode} bold />
          <KV k="Agent" v={`${a.id} · ${a.name}`} />
          <KV k="Date" v={today} />
        </Card>

        <H3 style={{ marginBottom: 12 }}>Shop details</H3>
        <Field label="Shop / customer name" icon="storefront-outline" value={f.name} onChangeText={set('name')} placeholder="Sri Ganesh Stores" />{E('name')}
        <Field label="Owner name" icon="person-outline" value={f.owner} onChangeText={set('owner')} placeholder="Nagaraj B" />{E('owner')}
        <Field label="Mobile number" prefix="+91" keyboardType="phone-pad" maxLength={10} value={f.phone} onChangeText={t => set('phone')(t.replace(/\D/g, ''))} placeholder="98480 12345" />{E('phone')}
        <Small style={{ marginTop: -8, marginBottom: 14 }}>The customer logs in with this number.</Small>

        <H3 style={{ marginTop: 10, marginBottom: 12 }}>Location</H3>
        <Field label="Address" icon="location-outline" value={f.address} onChangeText={set('address')} placeholder="Door no, street, landmark" multiline style={{ minHeight: 48 }} />{E('address')}
        <Text style={{ fontFamily: F.label, fontSize: 12, color: C.mute, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }}>Area</Text>
        <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 12 }}>
          {AREAS.map(ar => <Chip key={ar} label={ar} on={!newArea && f.area === ar} onPress={() => { setNewArea(false); set('area')(ar); }} />)}
          <Chip label="+ Other" on={newArea} onPress={() => { setNewArea(true); set('area')(''); }} />
        </Row>
        {newArea ? <Field icon="map-outline" value={f.area} onChangeText={set('area')} placeholder="Type the area name" autoFocus /> : null}
        {E('area')}

        <H3 style={{ marginTop: 10, marginBottom: 12 }}>More (optional)</H3>
        <Field label="GSTIN" icon="document-text-outline" autoCapitalize="characters" maxLength={15} value={f.gstin} onChangeText={t => set('gstin')(t.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="29ABCDE1234F1Z5" />{E('gstin')}
        <Field label="Notes for admin" icon="chatbox-ellipses-outline" value={f.notes} onChangeText={set('notes')} placeholder="Weekly need, preferred rice, best time to deliver…" multiline style={{ minHeight: 48 }} />
      </ScrollView>
      <Footer>
        {tried && !valid ? <Small style={{ textAlign: 'center', marginBottom: 8, color: C.red }}>Please fix the highlighted fields</Small> : null}
        <Btn title="Send to admin for approval" icon="paper-plane" full onPress={submit} />
      </Footer>
    </KeyboardAvoidingView>
  );
}

/* ---------- Added success ---------- */
export function CustomerAdded({ navigation, route }: any) {
  const ins = useSafeAreaInsets();
  const c = useStore(s => s.customers.find(x => x.id === route.params.id))!;
  const pop = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: ND }),
      Animated.sequence([Animated.delay(250), Animated.timing(fly, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: ND })]),
      Animated.sequence([Animated.delay(300), Animated.timing(words, { toValue: 1, duration: 420, useNativeDriver: ND })]),
    ]).start();
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <LinearGradient colors={[C.maroon2, C.maroon]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Animated.View style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>
          <Animated.View style={{ transform: [
            { translateX: fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 6, 0] }) },
            { translateY: fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -6, 0] }) },
            { rotate: fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '-12deg', '0deg'] }) }] }}>
            <Ionicons name="paper-plane" size={50} color={C.maroon} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={{ alignItems: 'center', marginTop: 22, opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
          <Text style={{ fontFamily: F.label, fontSize: 11.5, letterSpacing: 2.5, color: C.goldSoft }}>{c.code} · SENT FOR APPROVAL</Text>
          <Text style={{ fontFamily: F.head, fontSize: 28, color: C.onDark, marginTop: 6, textAlign: 'center' }}>{c.name}</Text>
          <Ornament color={C.gold} />
          <Text style={{ fontFamily: F.body, fontSize: 14, color: C.onDarkMute, textAlign: 'center', lineHeight: 21 }}>
            The admin will review it. Once approved, {c.owner.split(' ')[0]} can log in with {c.phone}.
          </Text>
        </Animated.View>
      </View>
      <View style={{ padding: 20, paddingBottom: 20 + ins.bottom, gap: 10 }}>
        <Btn title="Add another customer" icon="person-add" variant="gold" full onPress={() => navigation.replace('AddCustomer')} />
        <Btn title="Done" variant="light" full onPress={() => navigation.popToTop()} />
      </View>
    </View>
  );
}

/* ---------- Profile ---------- */
export function AgentProfile() {
  const { me, agents, logout } = useStore();
  const a = agents.find(x => x.id === me)!;
  const mine = useMyCustomers();
  return (
    <Screen>
      <MaroonCard style={{ padding: 20 }}>
        <Row gap={14}>
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.head, fontSize: 24, color: C.maroon }}>{a.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.head, fontSize: 20, color: C.onDark }}>{a.name}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>Agent · {a.phone}</Text>
          </View>
        </Row>
        <Row style={{ marginTop: 16, justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,.08)', borderRadius: R.sm, padding: 10 }}>
          <Text style={{ fontFamily: F.label, fontSize: 11, color: C.goldSoft, letterSpacing: 1.5 }}>AGENT ID</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.onDark }}>{a.id}</Text>
        </Row>
      </MaroonCard>
      <Card style={{ marginTop: 14 }}>
        <KV k="Area" v={a.area} />
        <KV k="Joined" v={fmtDate(a.joined, false)} />
        <KV k="Customers added" v={String(mine.length)} />
        <KV k="Approved" v={String(mine.filter(c => c.approval === 'Approved').length)} />
      </Card>
      <Btn title="Log out" icon="log-out-outline" variant="outline" full style={{ marginTop: 20 }} onPress={logout} />
      <Small style={{ textAlign: 'center', marginTop: 14 }}>Shambhavi · version 1.0.0</Small>
    </Screen>
  );
}
