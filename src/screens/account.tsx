import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Image, Animated, Easing, Platform, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PaymentPurpose, startPayment } from '../payments';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, rupee } from '../theme';
import { Badge, Btn, Card, Chip, Divider, Empty, Eyebrow, Field, Footer, H1, H2, H3, KV, MaroonCard, Ornament, P, Row, Screen, Small, fmtDate } from '../ui';
import { ART, PAY_LABEL, digits10 } from '../data';
import { useStore } from '../store';
import { reserve } from '../api';
import { Sheet } from './delivery';

export function Account({ navigation }: any) {
  const { customers, me, logout, orders, agents, requestDeletion } = useStore();
  const [del, setDel] = useState(false);
  const c = customers.find(x => x.id === me)!;
  const agent = agents.find(a => a.id === c.agentId);
  const agentOk = !!agent?.active;
  const MILL = '+919845000000';
  const call = (p: string) => Linking.openURL(`tel:${p.replace(/\s/g, '')}`);
  const used = c.creditLimit ? c.outstanding / c.creditLimit : 0;
  const items: { icon: keyof typeof Ionicons.glyphMap; label: string; sub: string; to?: string; tel?: string }[] = [
    { icon: 'wallet-outline', label: 'Dues & credit', sub: `${rupee(c.outstanding)} outstanding`, to: 'Dues' },
    { icon: 'swap-vertical-outline', label: 'Payment history', sub: 'All payments and repayments', to: 'Payments' },
    { icon: 'document-text-outline', label: 'Invoices', sub: `${orders.filter(o => o.customerId === me && o.invoiceNo).length} invoices`, to: 'Invoices' },
    { icon: 'location-outline', label: 'Delivery address', sub: `${c.address}. To change it, ask your agent.` },
    { icon: 'notifications-outline', label: 'Notifications', sub: 'Order and payment alerts', to: 'Notifications' },
    { icon: 'help-buoy-outline', label: 'Help & support', sub: agentOk ? `Call your agent, ${agent!.name.split(' ')[0]} (${agent!.id}), or the mill` : 'Call or WhatsApp the mill', tel: agentOk ? agent!.phone : MILL },
  ];
  return (
    <Screen>
      <MaroonCard style={{ padding: 20 }}>
        <Row gap={14}>
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.head, fontSize: 24, color: C.maroon }}>{c.owner[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.head, fontSize: 20, color: C.onDark }}>{c.owner}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }} numberOfLines={1}>{c.name}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>{c.phone}</Text>
          </View>
        </Row>
        <Row style={{ marginTop: 16, justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,.08)', borderRadius: R.sm, padding: 10 }}>
          <Text style={{ fontFamily: F.label, fontSize: 11, color: C.goldSoft, letterSpacing: 1.5 }}>CUSTOMER ID</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.onDark }}>{c.code}</Text>
        </Row>
      </MaroonCard>

      {agent ? (
        <Card style={{ marginTop: 14 }}>
          <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2 }}>YOUR AGENT</Text>
          <Row gap={12} style={{ marginTop: 12 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: agentOk ? C.gold : C.bg2, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.head, fontSize: 20, color: C.maroon }}>{agent.name[0]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink }}>{agent.name}</Text>
              <Small>{agent.id} · {agent.area}</Small>
            </View>
          </Row>
          {agentOk ? (
            <>
              <Row gap={10} style={{ marginTop: 14 }}>
                <Btn title="Call" icon="call" variant="outline" small style={{ flex: 1 }} onPress={() => call(agent.phone)} />
                <Btn title="WhatsApp" icon="logo-whatsapp" small style={{ flex: 1 }} onPress={() => Linking.openURL(`https://wa.me/91${digits10(agent.phone)}`)} />
              </Row>
              <Small style={{ marginTop: 10 }}>Added you on {new Date(c.joined).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}</Small>
            </>
          ) : (
            <Row gap={8} style={{ marginTop: 12, padding: 10, borderRadius: R.sm, backgroundColor: C.goldSoft }}>
              <Ionicons name="information-circle" size={16} color={C.maroon} />
              <Text style={{ flex: 1, fontFamily: F.body, fontSize: 12.5, color: C.maroon }}>Your agent is no longer active. Please call the mill.</Text>
            </Row>
          )}
        </Card>
      ) : null}

      <Card style={{ marginTop: 14 }} onPress={() => navigation.navigate('Dues')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2 }}>CREDIT ACCOUNT</Text>
          <Badge label={c.status} />
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 10, alignItems: 'flex-end' }}>
          <View>
            <Small>Available</Small>
            <Text style={{ fontFamily: F.price, fontSize: 21.1, color: C.ink }}>{rupee(Math.max(0, c.creditLimit - c.outstanding))}</Text>
          </View>
          <Small>Limit {rupee(c.creditLimit)}</Small>
        </Row>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.bg2, marginTop: 10, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, used * 100)}%`, height: '100%', backgroundColor: used > 0.8 ? C.red : C.gold }} />
        </View>
        <Small style={{ marginTop: 6 }}>{rupee(c.outstanding)} used{c.outstanding > c.creditLimit ? ` · ${rupee(c.outstanding - c.creditLimit)} over the limit` : ''}</Small>
      </Card>

      <Card style={{ marginTop: 14, paddingVertical: 4 }}>
        {items.map((it, k) => (
          <Pressable key={it.label} disabled={!it.to && !it.tel} onPress={() => (it.to ? navigation.navigate(it.to) : it.tel ? call(it.tel) : undefined)}>
            <Row gap={14} style={{ paddingVertical: 13, borderBottomWidth: k < items.length - 1 ? 1 : 0, borderColor: C.line }}>
              <Ionicons name={it.icon} size={21} color={C.gold} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodyMed, fontSize: 14.5, color: C.ink }}>{it.label}</Text>
                <Small>{it.sub}</Small>
              </View>
              {it.to || it.tel ? <Ionicons name="chevron-forward" size={18} color={C.mute} /> : null}
            </Row>
          </Pressable>
        ))}
      </Card>
      <Btn title="Log out" variant="outline" icon="log-out-outline" onPress={logout} style={{ marginTop: 18 }} />
      {c.deleteRequestedAt
        ? <Small style={{ textAlign: 'center', marginTop: 14 }}>Account deletion requested on {fmtDate(c.deleteRequestedAt, false)}. The mill will contact you.</Small>
        : <Pressable onPress={() => setDel(true)} style={{ alignSelf: 'center', marginTop: 14 }}><Small style={{ color: C.red }}>Delete my account</Small></Pressable>}
      <Sheet open={del} onClose={() => setDel(false)}>
        <H3>Delete your account?</H3>
        <Small style={{ marginTop: 4, marginBottom: 6 }}>We'll send your request to the mill. {c.outstanding ? `You still owe ${rupee(c.outstanding)}, which must be paid first. ` : ''}After that, your account and data are removed.</Small>
        <Btn title="Send delete request" variant="danger" full style={{ marginTop: 14 }} onPress={() => { requestDeletion(); setDel(false); }} />
        <Btn title="Keep my account" variant="ghost" full style={{ marginTop: 6 }} onPress={() => setDel(false)} />
      </Sheet>
      <Small style={{ textAlign: 'center', marginTop: 16 }}>Shambhavi · version 1.0.0</Small>
    </Screen>
  );
}

export function Dues({ navigation }: any) {
  const { customers, me, ledger, requestCredit, creditRequests } = useStore();
  const c = customers.find(x => x.id === me)!;
  const pendingReq = creditRequests.find(r => r.customerId === me && r.status === 'Pending');
  const [sheet, setSheet] = useState<'none' | 'limit'>('none');
  const [done, setDone] = useState('');
  const [limit, setLimit] = useState('');
  const [reason, setReason] = useState('');
  const reasonRef = useRef<any>(null);
  const request = () => {
    if (!Number(limit)) return;
    requestCredit(Number(limit), reason.trim() || undefined);
    setSheet('none'); setLimit(''); setReason(''); setDone('Credit request sent to admin. You will get a notification when they decide.');
  };
  return (
    <Screen>
      <MaroonCard style={{ padding: 22, alignItems: 'center' }}>
        <Text style={{ fontFamily: F.label, fontSize: 11, color: C.goldSoft, letterSpacing: 2 }}>OUTSTANDING DUES</Text>
        <Text style={{ fontFamily: F.price, fontSize: 33.4, color: C.onDark, marginTop: 4 }}>{rupee(c.outstanding)}</Text>
        <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>Credit limit {rupee(c.creditLimit)} · Available {rupee(Math.max(0, c.creditLimit - c.outstanding))}</Text>
        <Row gap={10} style={{ marginTop: 16 }}>
          <Btn small variant="gold" title="Pay dues" icon="card-outline" disabled={!c.outstanding} onPress={() => navigation.navigate('PayDues')} />
          <Pressable disabled={!!pendingReq} onPress={() => setSheet(sheet === 'limit' ? 'none' : 'limit')} style={{ height: 38, paddingHorizontal: 16, borderRadius: R.pill, borderWidth: 1, borderColor: C.goldSoft, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.onDark }}>{pendingReq ? `Asked for ${rupee(pendingReq.amount)}` : 'Request more credit'}</Text>
          </Pressable>
        </Row>
      </MaroonCard>

      {sheet === 'limit' ? (
        <Card style={{ marginTop: 14 }}>
          <H3>Request a higher limit</H3>
          <Small style={{ marginBottom: 12 }}>The admin will review and reply in the app.</Small>
          <Field label="New limit you need" prefix="₹" keyboardType="number-pad" placeholder="75,000" autoFocus value={limit} onChangeText={setLimit} returnKeyType="next" enterKeyHint="next" onSubmitEditing={() => reasonRef.current?.focus()} />
          <Field label="Reason (optional)" placeholder="e.g. festival season stock" inputRef={reasonRef} value={reason} onChangeText={setReason} returnKeyType="send" enterKeyHint="send" onSubmitEditing={request} />
          <Btn title="Send request" disabled={!Number(limit)} onPress={request} />
        </Card>
      ) : null}
      {done ? (
        <Row gap={8} style={{ marginTop: 12, padding: 12, borderRadius: R.md, backgroundColor: C.greenBg }}>
          <Ionicons name="checkmark-circle" size={18} color={C.green} /><Small style={{ color: C.green, flex: 1 }}>{done}</Small>
        </Row>
      ) : null}

      <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginTop: 22, marginBottom: 8 }}>CREDIT HISTORY</Text>
      <Card style={{ paddingVertical: 4 }}>
        {ledger.filter(l => l.customerId === me).map((l, k, arr) => (
          <Row key={l.id} gap={12} style={{ paddingVertical: 12, borderBottomWidth: k < arr.length - 1 ? 1 : 0, borderColor: C.line }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: l.amount > 0 ? C.bg2 : C.greenBg, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={l.amount > 0 ? 'arrow-up' : 'arrow-down'} size={16} color={l.amount > 0 ? C.maroon : C.green} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.ink }}>{l.type}</Text>
              <Small>{l.ref} · {fmtDate(l.at, false)}</Small>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: l.amount > 0 ? C.ink : C.green }}>{l.amount > 0 ? '+' : '−'}{rupee(Math.abs(l.amount))}</Text>
              <Small style={{ fontSize: 11 }}>Bal {rupee(l.balance)}</Small>
            </View>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}

export function Payments() {
  const { payments, me } = useStore();
  const list = payments.filter(p => p.customerId === me);
  return (
    <Screen>
      {list.length ? (
        <Card style={{ paddingVertical: 4 }}>
          {list.map((p, k) => (
            <View key={p.id} style={{ paddingVertical: 13, borderBottomWidth: k < list.length - 1 ? 1 : 0, borderColor: C.line }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>{rupee(p.amount)}</Text>
                <Badge label={p.status} />
              </Row>
              <Small>{p.payNo} · {p.method === 'repayment' ? 'Credit repayment' : PAY_LABEL[p.method]} · {p.mode}</Small>
              <Small>{fmtDate(p.at)}{p.orderNo ? ` · ${p.orderNo}` : ''}{p.ref ? ` · Ref ${p.ref}` : ''}</Small>
            </View>
          ))}
        </Card>
      ) : <Empty icon="swap-vertical-outline" title="No payments yet" />}
    </Screen>
  );
}

export function Invoices({ navigation }: any) {
  const { orders, me } = useStore();
  const list = orders.filter(o => o.customerId === me && o.invoiceNo);
  return (
    <Screen>
      {list.map(o => (
        <Card key={o.id} onPress={() => navigation.navigate('Invoice', { id: o.id })} style={{ marginBottom: 10 }}>
          <Row gap={12}>
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="document-text" size={20} color={C.maroon} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.ink }}>{o.invoiceNo}</Text>
              <Small>{o.orderNo} · {fmtDate(o.placedAt, false)}</Small>
            </View>
            <Ionicons name="download-outline" size={20} color={C.gold} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

const NOTES = [
  { icon: 'bicycle-outline', title: 'SO-1048 is out for delivery', body: 'Ravi is on the way with your order.', at: '2026-11-14T09:15:00+05:30', unread: true },
  { icon: 'cube-outline', title: 'SO-1048 packed', body: 'Invoice INV/2026-27/00212 is ready to download.', at: '2026-11-13T15:40:00+05:30', unread: true },
  { icon: 'wallet-outline', title: 'Payment reminder', body: '₹18,450 is outstanding on your credit account.', at: '2026-11-12T10:00:00+05:30' },
  { icon: 'checkmark-done-outline', title: 'SO-1041 delivered', body: 'Thank you! ₹8,310 received in cash.', at: '2026-11-08T16:25:00+05:30' },
] as const;
export function Notifications() {
  return (
    <Screen>
      {NOTES.map((n, k) => (
        <Row key={k} gap={12} style={{ alignItems: 'flex-start', paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'unread' in n ? C.maroon : C.bg2, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={n.icon as any} size={18} color={'unread' in n ? C.goldSoft : C.maroon} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: 'unread' in n ? F.bodySemi : F.bodyMed, fontSize: 14.5, color: C.ink }}>{n.title}</Text>
            <Small>{n.body}</Small>
            <Small style={{ fontSize: 11, marginTop: 2 }}>{fmtDate(n.at)}</Small>
          </View>
        </Row>
      ))}
    </Screen>
  );
}

/* ---------- Pay dues: choose amount, then hand over to the payment gateway ---------- */
export function PayDues({ navigation }: any) {
  const { customers, me } = useStore();
  const c = customers.find(x => x.id === me)!;
  const [mode, setMode] = useState<'full' | 'custom'>('full');
  const [custom, setCustom] = useState('');
  const amount = mode === 'full' ? c.outstanding : Number(custom.replace(/\D/g, '')) || 0;
  const tooMuch = amount > c.outstanding;
  const valid = amount >= 1 && !tooMuch;
  const go = () => valid && navigation.navigate('Gateway', { amount, purpose: 'dues' });
  // Plain render helper (not a component) so the amount field keeps focus while typing.
  const opt = (m: 'full' | 'custom', title: string, sub: string, children?: React.ReactNode) => {
    const on = mode === m;
    return (
      <Pressable key={m} onPress={() => setMode(m)} style={{ padding: 16, borderRadius: R.lg, borderWidth: 1.5, borderColor: on ? C.maroon : C.line, backgroundColor: on ? C.card : C.cream }}>
        <Row gap={12}>
          <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? C.maroon : C.mute} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink }}>{title}</Text>
            <Small>{sub}</Small>
          </View>
          {m === 'full' ? <Text style={{ fontFamily: F.price, fontSize: 16.7, color: C.ink }}>{rupee(c.outstanding)}</Text> : null}
        </Row>
        {on && children ? <View style={{ marginTop: 14 }}>{children}</View> : null}
      </Pressable>
    );
  };
  return (
    <Screen footer={
      <Footer>
        <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <Small>Paying to Shambhavi Trading</Small>
          <Text style={{ fontFamily: F.price, fontSize: 17.6, color: C.ink }}>{rupee(amount)}</Text>
        </Row>
        <Btn title={`Pay ${rupee(amount)} securely`} icon="lock-closed" disabled={!valid} onPress={go} />
      </Footer>
    }>
      <MaroonCard style={{ padding: 20 }}>
        <Text style={{ fontFamily: F.label, fontSize: 11, color: C.goldSoft, letterSpacing: 2 }}>OUTSTANDING DUES</Text>
        <Text style={{ fontFamily: F.price, fontSize: 28.2, color: C.onDark, marginTop: 4 }}>{rupee(c.outstanding)}</Text>
        <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.onDarkMute }}>{c.name} · {c.code}</Text>
      </MaroonCard>

      <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginTop: 22, marginBottom: 8 }}>HOW MUCH DO YOU WANT TO PAY?</Text>
      <View style={{ gap: 10 }}>
        {opt('full', 'Full outstanding', 'Clear all your dues')}
        {opt('custom', 'Part payment', 'Pay any amount now, the rest later', <>
          <Field label="Amount" prefix="₹" keyboardType="number-pad" placeholder="10,000" autoFocus value={custom}
            onChangeText={t => setCustom(t.replace(/\D/g, ''))} returnKeyType="go" enterKeyHint="go" onSubmitEditing={go} />
          {tooMuch ? <Small style={{ color: C.red, marginTop: -6 }}>That is more than your outstanding of {rupee(c.outstanding)}.</Small> : null}
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {[5000, 10000, 15000].filter(v => v < c.outstanding).map(v => (
              <Chip key={v} label={rupee(v)} on={amount === v} onPress={() => setCustom(String(v))} />
            ))}
          </Row>
        </>)}
      </View>

      <Card style={{ marginTop: 20 }}>
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="shield-checkmark" size={22} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.ink }}>Secure payment by Razorpay</Text>
            <Small>You'll pay on Razorpay's secure page. Your dues update as soon as the payment is confirmed.</Small>
          </View>
        </Row>
        <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
          {[['phone-portrait-outline', 'UPI'], ['card-outline', 'Cards'], ['business-outline', 'Netbanking'], ['wallet-outline', 'Wallets']].map(([i, t]) => (
            <Row key={t} gap={5} style={{ backgroundColor: C.bg2, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Ionicons name={i as any} size={13} color={C.maroon} />
              <Text style={{ fontFamily: F.body, fontSize: 12, color: C.ink }}>{t}</Text>
            </Row>
          ))}
        </Row>
      </Card>
    </Screen>
  );
}

/* ---------- Gateway handoff: opens Razorpay, never fakes a success ---------- */
export function Gateway({ navigation, route }: any) {
  const { amount, purpose } = route.params as { amount: number; purpose: PaymentPurpose };
  const me = useStore(s => s.me);
  const placeOrder = useStore(s => s.placeOrder);
  const ins = useSafeAreaInsets();
  const [state, setState] = useState<'connecting' | 'error'>('connecting');
  const [msg, setMsg] = useState('');
  const spin = useRef(new Animated.Value(0)).current;
  const nd = Platform.OS !== 'web';

  const run = async () => {
    setState('connecting');
    const r = await startPayment({ amount, purpose, customerId: me });
    if (r.ok && purpose === 'order') {
      // The order is only created after the payment is confirmed.
      if (!(await reserve('order'))) { setMsg('Payment received, but the order could not be saved. Please call the mill.'); setState('error'); return; }
      const o = placeOrder('advance', r.paymentId);
      navigation.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'OrderPlaced', params: { id: o.id } }] });
    } else if (r.ok) navigation.replace('Dues');
    else { setMsg(r.message); setState('error'); }
  };
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: nd }));
    loop.start(); run();
    return () => loop.stop();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 20, paddingBottom: ins.bottom + 24, paddingHorizontal: 24 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 150, height: 150, alignItems: 'center', justifyContent: 'center' }}>
          {state === 'connecting' ? (
            <Animated.View style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 2, borderColor: C.line, borderTopColor: C.gold,
              transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }} />
          ) : <View style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 1, borderStyle: 'dashed', borderColor: C.gold }} />}
          <View style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: state === 'error' ? C.redBg : C.maroon, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={state === 'error' ? 'alert' : 'lock-closed'} size={42} color={state === 'error' ? C.red : C.goldSoft} />
          </View>
        </View>
        <Text style={{ fontFamily: F.label, fontSize: 11.5, color: C.gold, letterSpacing: 2.5, marginTop: 26 }}>
          {state === 'error' ? 'PAYMENT NOT STARTED' : 'SECURE PAYMENT'}
        </Text>
        <H2 style={{ textAlign: 'center', marginTop: 6 }}>{state === 'error' ? "Couldn't open payment page" : 'Taking you to Razorpay'}</H2>
        <Ornament />
        <Text style={{ fontFamily: F.price, fontSize: 26.4, color: C.ink }}>{rupee(amount)}</Text>
        <P style={{ textAlign: 'center', color: C.mute, marginTop: 8, maxWidth: 320 }}>
          {state === 'error' ? msg : "Please don't press back or close the app while we open the secure payment page."}
        </P>
      </View>
      {state === 'error' ? (
        <>
          <Btn title="Try again" icon="refresh" onPress={run} />
          <Btn title={purpose === 'order' ? 'Choose another way to pay' : 'Back to dues'} variant="ghost" onPress={() => navigation.goBack()} style={{ marginTop: 6 }} />
        </>
      ) : (
        <Row gap={6} style={{ justifyContent: 'center' }}>
          <Ionicons name="shield-checkmark-outline" size={15} color={C.mute} />
          <Small>256-bit encrypted · Powered by Razorpay</Small>
        </Row>
      )}
    </View>
  );
}
