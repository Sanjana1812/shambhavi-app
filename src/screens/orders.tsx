import React, { useState } from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, rupee } from '../theme';
import { Badge, Btn, Card, Chip, Divider, Empty, Eyebrow, H1, H2, H3, KV, Logo, Ornament, P, ProductThumb, Row, Screen, Small, fmtDate } from '../ui';
import { Order, OrderStatus, PAY_LABEL, gstRate, lineTotal, orderTax, orderTotal, productById } from '../data';
import { useStore, findStaff, deliveryStaff } from '../store';
import { downloadBill, shareBill } from '../bill';

const DONE = ['Completed', 'Cancelled', 'Rejected'];

export function OrderRow({ o, onPress, showCustomer }: { o: Order; onPress: () => void; showCustomer?: boolean }) {
  const cust = useStore(st => st.customers.find(c => c.id === o.customerId));
  return (
    <Card onPress={onPress} style={{ marginBottom: 10 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.ink }}>{o.orderNo}</Text>
          <Small numberOfLines={1}>{showCustomer ? `${cust?.name} · ` : ''}{fmtDate(o.placedAt)}</Small>
        </View>
        <Badge label={o.status} />
      </Row>
      <Row gap={6} style={{ marginTop: 12 }}>
        {o.lines.slice(0, 4).map((l, k) => <ProductThumb key={k} source={productById(l.productId).image} size={40} />)}
        <View style={{ flex: 1 }} />
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontFamily: F.price, fontSize: 15.8, color: C.ink }}>{rupee(orderTotal(o))}</Text>
          <Small>{PAY_LABEL[o.method]}</Small>
        </View>
      </Row>
    </Card>
  );
}

export function Orders({ navigation }: any) {
  const { orders, me } = useStore();
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const mine = orders.filter(o => o.customerId === me);
  const list = mine.filter(o => (tab === 'active' ? !DONE.includes(o.status) : DONE.includes(o.status)));
  return (
    <Screen>
      <H1 style={{ fontSize: 28, marginBottom: 14 }}>Orders</H1>
      <Row gap={8} style={{ marginBottom: 16 }}>
        <Chip label={`Active (${mine.filter(o => !DONE.includes(o.status)).length})`} on={tab === 'active'} onPress={() => setTab('active')} />
        <Chip label="Previous" on={tab === 'past'} onPress={() => setTab('past')} />
      </Row>
      {list.length ? list.map(o => <OrderRow key={o.id} o={o} onPress={() => navigation.navigate('OrderDetail', { id: o.id })} />)
        : <Empty icon="receipt-outline" title={tab === 'active' ? 'No active orders' : 'No previous orders yet'} action="Shop rice" onAction={() => navigation.navigate('Products')} />}
    </Screen>
  );
}

const STEPS: { s: OrderStatus; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { s: 'Order Placed', label: 'Order placed', icon: 'receipt-outline' },
  { s: 'Processing', label: 'Confirmed by godown', icon: 'checkmark-done-outline' },
  { s: 'Packed', label: 'Packed & invoiced', icon: 'cube-outline' },
  { s: 'Out for Delivery', label: 'Out for delivery', icon: 'bicycle-outline' },
  { s: 'Delivered', label: 'Delivered', icon: 'home-outline' },
];
const RANK: Record<string, number> = { 'Order Placed': 0, 'Pending Approval': 0, Approved: 0, Processing: 1, Packed: 2, 'Assigned for Delivery': 2, 'Out for Delivery': 3, Delivered: 4, Completed: 4 };

export function Tracker({ o }: { o: Order }) {
  const at = RANK[o.status] ?? -1;
  const when = (s: OrderStatus) => o.timeline.find(t => t.status === s || (s === 'Out for Delivery' && t.status === 'Out for Delivery'));
  return (
    <View>
      {STEPS.map((st, k) => {
        const done = k <= at, cur = k === at;
        const t = when(st.s);
        return (
          <Row key={st.s} gap={14} style={{ alignItems: 'flex-start' }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? (cur ? C.gold : C.maroon) : C.cream, borderWidth: done ? 0 : 1, borderColor: C.line }}>
                <Ionicons name={st.icon} size={16} color={done ? (cur ? C.maroon : C.goldSoft) : C.mute} />
              </View>
              {k < STEPS.length - 1 ? <View style={{ width: 2, height: 30, backgroundColor: k < at ? C.maroon : C.line }} /> : null}
            </View>
            <View style={{ flex: 1, paddingTop: 6 }}>
              <Text style={{ fontFamily: cur ? F.bodySemi : F.body, fontSize: 14.5, color: done ? C.ink : C.mute }}>{st.label}</Text>
              {t ? <Small>{fmtDate(t.at)}{t.note ? ` · ${t.note}` : ''}</Small> : null}
            </View>
          </Row>
        );
      })}
    </View>
  );
}

export function OrderDetail({ navigation, route }: any) {
  const o = useStore(s => s.orders.find(x => x.id === route.params.id))!;
  const cancel = useStore(s => s.cancelOrder);
  const [confirm, setConfirm] = useState(false);
  const agent = findStaff(o.deliveryId);
  const total = orderTotal(o);
  const canCancel = ['Order Placed', 'Pending Approval', 'Approved', 'Processing'].includes(o.status);
  const special = ['Pending Approval', 'Rejected', 'Cancelled'].includes(o.status);
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <H2>{o.orderNo}</H2>
          <Small>Placed {fmtDate(o.placedAt)}</Small>
        </View>
        <Badge label={o.status} />
      </Row>

      {special ? (
        <Row gap={10} style={{ marginTop: 16, padding: 14, borderRadius: R.md, backgroundColor: o.status === 'Pending Approval' ? C.goldSoft : C.redBg, alignItems: 'flex-start' }}>
          <Ionicons name={o.status === 'Pending Approval' ? 'hourglass-outline' : 'close-circle-outline'} size={20} color={o.status === 'Pending Approval' ? C.maroon : C.red} />
          <Small style={{ flex: 1, color: o.status === 'Pending Approval' ? C.maroon : C.red }}>
            {o.timeline[o.timeline.length - 1].note ?? (o.status === 'Pending Approval' ? 'Waiting for admin approval.' : 'This order will not be delivered.')}
            {o.payStatus === 'Refunded' ? ' Your payment will be refunded in 5–7 days.' : ''}
          </Small>
        </Row>
      ) : (
        <Card style={{ marginTop: 16 }}><Tracker o={o} /></Card>
      )}

      {agent && !DONE.includes(o.status) && o.status !== 'Delivered' ? (
        <Card style={{ marginTop: 12 }}>
          <Row gap={12}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="person" size={20} color={C.maroon} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink }}>{agent.name}</Text>
              <Small>Delivery · {agent.vehicle}</Small>
            </View>
            <Pressable style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.maroon, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="call" size={18} color={C.goldSoft} />
            </Pressable>
          </Row>
        </Card>
      ) : null}

      <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginTop: 22, marginBottom: 8 }}>ITEMS</Text>
      <Card>
        {o.lines.map((l, k) => {
          const p = productById(l.productId);
          return (
            <Row key={k} gap={12} style={{ marginBottom: k < o.lines.length - 1 ? 12 : 0 }}>
              <ProductThumb source={p.image} size={52} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.bodyMed, fontSize: 14.5, color: C.ink }}>{p.name}</Text>
                <Small>{l.kg} kg × {l.qty} · {rupee(l.price)} each</Small>
              </View>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.ink }}>{rupee(lineTotal(l))}</Text>
            </Row>
          );
        })}
        <Divider />
        <KV k="GST included" v={rupee(orderTax(o))} />
        <KV k="Delivery" v="Free" />
        <KV k="Total" v={rupee(total)} bold />
      </Card>

      <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginTop: 22, marginBottom: 8 }}>PAYMENT & DELIVERY</Text>
      <Card>
        <KV k="Method" v={PAY_LABEL[o.method]} />
        <Row style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
          <Small style={{ fontSize: 13.5 }}>Payment status</Small>
          <Badge label={o.payStatus} />
        </Row>
        <Divider />
        <Small>Delivery address</Small>
        <P style={{ fontSize: 13.5 }}>{o.address}</P>
      </Card>

      <Row gap={10} style={{ marginTop: 20 }}>
        {o.invoiceNo ? <Btn title="Invoice" icon="document-text-outline" variant="outline" style={{ flex: 1 }} onPress={() => navigation.navigate('Invoice', { id: o.id })} /> : null}
        {canCancel ? <Btn title="Cancel order" variant="ghost" style={{ flex: 1 }} onPress={() => setConfirm(true)} /> : null}
      </Row>
      {confirm ? (
        <Card style={{ marginTop: 12, borderColor: C.red }}>
          <P>Cancel {o.orderNo}?{o.payStatus === 'Paid' ? ' Your advance payment will be refunded.' : ''}</P>
          <Row gap={10} style={{ marginTop: 12 }}>
            <Btn small title="Keep order" variant="outline" style={{ flex: 1 }} onPress={() => setConfirm(false)} />
            <Btn small title="Yes, cancel" variant="danger" style={{ flex: 1 }} onPress={() => { cancel(o.id); setConfirm(false); }} />
          </Row>
        </Card>
      ) : null}
    </Screen>
  );
}

export function Invoice({ route }: any) {
  const o = useStore(s => s.orders.find(x => x.id === route.params.id))!;
  const cust = useStore(st => st.customers.find(c => c.id === o.customerId))!;
  const [note, setNote] = useState('');
  const [noteErr, setNoteErr] = useState(false);
  const [busy, setBusy] = useState<'' | 'dl' | 'share'>('');
  const run = async (what: 'dl' | 'share') => {
    setBusy(what); setNote('');
    const info = { orderId: o.id, invoiceNo: o.invoiceNo ?? '', total: rupee(orderTotal(o)), shopName: cust.name, phone: cust.phone };
    try { setNote(await (what === 'dl' ? downloadBill(info) : shareBill(info))); setNoteErr(false); }
    catch (e: any) { setNote(e?.message ?? 'Could not get the bill.'); setNoteErr(true); }
    finally { setBusy(''); }
  };
  const placed = o.timeline.find(t => t.status === 'Packed')?.at ?? o.placedAt;
  const taxable = orderTotal(o) - orderTax(o);
  return (
    <Screen>
      <View style={{ backgroundColor: C.cream, borderRadius: R.md, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
        <View style={{ height: 6, backgroundColor: C.maroon }} />
        <View style={{ padding: 18 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Logo size={22} />
              <Small style={{ fontSize: 11 }}>Shambhavi Trading · Mysuru, Karnataka</Small>
              <Small style={{ fontSize: 11 }}>GSTIN: 29XXXXX0000X1Z0</Small>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontFamily: F.label, fontSize: 12, color: C.gold, letterSpacing: 2 }}>TAX INVOICE</Text>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 12, color: C.ink }}>{o.invoiceNo}</Text>
              <Small style={{ fontSize: 11 }}>{fmtDate(placed, false)} 2026</Small>
            </View>
          </Row>
          <Divider />
          <Small style={{ fontSize: 11 }}>BILL TO</Small>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 13.5, color: C.ink }}>{cust.name}</Text>
          <Small style={{ fontSize: 11.5 }}>{cust.code}{cust.gstin ? ` · GSTIN ${cust.gstin}` : ''}</Small>
          <Small style={{ fontSize: 11.5 }}>{cust.address}</Small>
          <View style={{ marginTop: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 6 }}>
            <Row style={{ paddingVertical: 4 }}>
              <Text style={[th, { flex: 3 }]}>Item</Text><Text style={[th, { flex: 1, textAlign: 'right' }]}>Qty</Text>
              <Text style={[th, { flex: 1.4, textAlign: 'right' }]}>Rate</Text><Text style={[th, { flex: 0.9, textAlign: 'right' }]}>GST</Text>
              <Text style={[th, { flex: 1.6, textAlign: 'right' }]}>Amount</Text>
            </Row>
            {o.lines.map((l, k) => (
              <Row key={k} style={{ paddingVertical: 5 }}>
                <Text style={[td, { flex: 3 }]}>{productById(l.productId).name} {l.kg}kg{'\n'}<Text style={{ color: C.mute, fontSize: 10.5 }}>HSN 1006</Text></Text>
                <Text style={[td, { flex: 1, textAlign: 'right' }]}>{l.qty}</Text>
                <Text style={[td, { flex: 1.4, textAlign: 'right' }]}>{rupee(l.price)}</Text>
                <Text style={[td, { flex: 0.9, textAlign: 'right' }]}>{gstRate(l.kg) * 100}%</Text>
                <Text style={[td, { flex: 1.6, textAlign: 'right' }]}>{rupee(lineTotal(l))}</Text>
              </Row>
            ))}
          </View>
          <View style={{ marginTop: 8 }}>
            <KV k="Taxable value" v={rupee(taxable)} />
            <KV k="CGST" v={rupee(orderTax(o) / 2)} />
            <KV k="SGST" v={rupee(orderTax(o) / 2)} />
            <KV k="Discount" v="₹0" />
            <Divider style={{ marginVertical: 6 }} />
            <KV k="Total payable" v={rupee(orderTotal(o))} bold />
            <KV k="Payment" v={`${PAY_LABEL[o.method]} · ${o.payStatus}`} />
          </View>
          <Ornament style={{ marginTop: 14 }} />
          <Small style={{ textAlign: 'center', fontSize: 11 }}>Thank you for choosing Shambhavi · Perfectly aged rice</Small>
        </View>
      </View>
      <Row gap={10} style={{ marginTop: 18 }}>
        <Btn title={busy === 'dl' ? 'Getting PDF…' : 'Download'} icon="download-outline" style={{ flex: 1 }} disabled={!!busy} onPress={() => run('dl')} />
        <Btn title={busy === 'share' ? 'Getting PDF…' : 'WhatsApp'} icon="logo-whatsapp" variant="outline" style={{ flex: 1 }} disabled={!!busy} onPress={() => run('share')} />
      </Row>
      {note ? <Small style={{ textAlign: 'center', marginTop: 10, color: noteErr ? C.red : C.mute }}>{note}</Small> : null}
    </Screen>
  );
}
const th = { fontFamily: F.label, fontSize: 10.5, color: C.mute, letterSpacing: 0.5 } as const;
const td = { fontFamily: F.body, fontSize: 11.5, color: C.ink } as const;
