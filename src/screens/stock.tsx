// Stock pieces shared by the godown app and the admin's Stock Report.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, TextInput, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R } from '../theme';
import { Btn, Card, Chip, Divider, Row, Small } from '../ui';
import { PACKS, PRODUCTS, PackSize, StockMove, productById } from '../data';
import { minLevelOf, stockOf, stageOf, useStore } from '../store';
import { Sheet } from './delivery';

const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;
const Label = ({ children }: { children: string }) => <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.4, color: C.mute, marginBottom: 6 }}>{children}</Text>;
export const short = (name: string) => name.replace(' Rice', '');

/** Bags still needed by orders that are waiting at a godown (not packed yet). */
export function useNeeded(godownIds: string[]) {
  const orders = useStore(s => s.orders);
  return useMemo(() => {
    const m: Record<string, number> = {};
    orders.filter(o => o.godownId && godownIds.includes(o.godownId) && ['New', 'Processing', 'Approval'].includes(stageOf(o)))
      .forEach(o => o.lines.forEach(l => { const k = `${l.productId}|${l.kg}`; m[k] = (m[k] ?? 0) + l.qty; }));
    return m;
  }, [orders, godownIds.join(',')]);
}

/** Bags per rice and bag size, for one godown or added up for several. Low items in red. */
export function StockGrid({ godownIds, productFilter, showNeeded }: { godownIds: string[]; productFilter?: string; showNeeded?: boolean }) {
  const { stock, minLevels } = useStore();
  const needed = useNeeded(godownIds);
  const rows = PRODUCTS.filter(p => !productFilter || p.id === productFilter);
  const cell = (pid: string, kg: PackSize) => {
    const have = godownIds.reduce((t, g) => t + stockOf(stock, g, pid, kg), 0);
    const low = godownIds.some(g => stockOf(stock, g, pid, kg) < minLevelOf(minLevels, g, pid, kg));
    return { have, low, need: needed[`${pid}|${kg}`] ?? 0 };
  };
  return (
    <Card style={{ paddingVertical: 4 }}>
      <Row gap={0} style={{ paddingVertical: 10 }}>
        <Text style={{ flex: 1, fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.2, color: C.mute }}>RICE · BAGS</Text>
        {PACKS.map(kg => <Text key={kg} style={{ width: 62, textAlign: 'center', fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.2, color: C.mute }}>{kg} KG</Text>)}
      </Row>
      {rows.map(p => (
        <View key={p.id}>
          <Divider style={{ marginVertical: 0 }} />
          <Row gap={0} style={{ paddingVertical: 11 }}>
            <Text style={{ flex: 1, fontFamily: F.bodyMed, fontSize: 13.5, color: C.ink }} numberOfLines={1}>{short(p.name)}</Text>
            {PACKS.map(kg => {
              const c = cell(p.id, kg);
              return (
                <View key={kg} style={{ width: 62, alignItems: 'center' }}>
                  <View style={{ minWidth: 44, paddingHorizontal: 6, paddingVertical: 3, borderRadius: R.sm, backgroundColor: c.low ? '#F6D6D2' : 'transparent', alignItems: 'center' }}>
                    <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: c.low ? C.red : C.ink }}>{c.have}</Text>
                  </View>
                  {showNeeded && c.need ? <Text style={{ fontFamily: F.body, fontSize: 10.5, color: c.need > c.have ? C.red : C.mute, marginTop: 2 }}>need {c.need}</Text> : null}
                </View>
              );
            })}
          </Row>
        </View>
      ))}
    </Card>
  );
}

export const lowList = (stock: StockMove[], minLevels: Record<string, number>, godownId: string) =>
  PRODUCTS.flatMap(p => PACKS.map(kg => ({ p, kg, have: stockOf(stock, godownId, p.id, kg), min: minLevelOf(minLevels, godownId, p.id, kg) }))).filter(x => x.have < x.min);

function Pick({ product, setProduct, kg, setKg }: { product: string; setProduct: (s: string) => void; kg: PackSize; setKg: (k: PackSize) => void }) {
  return (
    <>
      <Label>RICE</Label>
      <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        {PRODUCTS.map(p => <Chip key={p.id} label={short(p.name)} on={product === p.id} onPress={() => setProduct(p.id)} />)}
      </Row>
      <Label>BAG SIZE</Label>
      <Row gap={8} style={{ marginBottom: 12 }}>
        {PACKS.map(k => <Chip key={k} label={`${k} kg`} on={kg === k} onPress={() => setKg(k)} />)}
      </Row>
    </>
  );
}

function Qty({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Row gap={8} style={{ borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.card, paddingHorizontal: 14, height: 52 }}>
      <TextInput value={value} onChangeText={t => onChange(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="0" placeholderTextColor="#C9B49A"
        style={[{ flex: 1, fontFamily: F.price, fontSize: 22, color: C.ink }, noOutline]} />
      <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: C.mute }}>bags</Text>
    </Row>
  );
}

/** Stock received from the mill. Several lines can be added before saving. */
export function StockInSheet({ godownId, open, onClose }: { godownId: string; open: boolean; onClose: () => void }) {
  const { addStock, stock } = useStore();
  const [product, setProduct] = useState(PRODUCTS[0].id);
  const [kg, setKg] = useState<PackSize>(26);
  const [qty, setQty] = useState('');
  const [items, setItems] = useState<{ productId: string; kg: PackSize; qty: number }[]>([]);
  useEffect(() => { if (open) { setItems([]); setQty(''); } }, [open]);
  const n = Number(qty) || 0;
  const add = () => { if (!n) return; setItems(x => [...x, { productId: product, kg, qty: n }]); setQty(''); };
  const all = n ? [...items, { productId: product, kg, qty: n }] : items;
  return (
    <Sheet open={open} onClose={onClose}>
      <Text style={{ fontFamily: F.head, fontSize: 20, color: C.ink }}>Bags received</Text>
      <Small style={{ marginTop: 2, marginBottom: 14 }}>Count the bags that came in from the mill.</Small>
      <Pick product={product} setProduct={setProduct} kg={kg} setKg={setKg} />
      <Label>HOW MANY BAGS</Label>
      <Row gap={10}>
        <View style={{ flex: 1 }}><Qty value={qty} onChange={setQty} /></View>
        <Btn title="Add" icon="add" variant="outline" disabled={!n} onPress={add} style={{ height: 52 }} />
      </Row>
      <Small style={{ marginTop: 6 }}>Now in stock: {stockOf(stock, godownId, product, kg)} bags</Small>
      {items.length ? (
        <View style={{ marginTop: 12, padding: 12, borderRadius: R.md, backgroundColor: C.bg2 }}>
          {items.map((i, k) => <Text key={k} style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.maroon }}>{short(productById(i.productId).name)} {i.kg} kg × {i.qty}</Text>)}
        </View>
      ) : null}
      <Btn title={all.length ? `Save ${all.reduce((t, i) => t + i.qty, 0)} bags` : 'Enter the bags'} icon="checkmark" full disabled={!all.length} style={{ marginTop: 16 }}
        onPress={() => { addStock(godownId, all); onClose(); }} />
    </Sheet>
  );
}

const REASONS = ['Damaged bags', 'Count was wrong', 'Given as sample', 'Found extra bags'];
/** Remove (or add) bags with a reason: damage, a recount and so on. */
export function AdjustSheet({ godownId, open, onClose }: { godownId: string; open: boolean; onClose: () => void }) {
  const { adjustStock, stock } = useStore();
  const [product, setProduct] = useState(PRODUCTS[0].id);
  const [kg, setKg] = useState<PackSize>(26);
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) { setQty(''); setReason(''); } }, [open]);
  const n = Number(qty) || 0;
  const add = reason === 'Found extra bags';
  const have = stockOf(stock, godownId, product, kg);
  return (
    <Sheet open={open} onClose={onClose}>
      <Text style={{ fontFamily: F.head, fontSize: 20, color: C.ink }}>Correct the stock</Text>
      <Small style={{ marginTop: 2, marginBottom: 14 }}>For damaged bags or a count that doesn't match. The admin sees every correction.</Small>
      <Pick product={product} setProduct={setProduct} kg={kg} setKg={setKg} />
      <Label>WHY</Label>
      <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        {REASONS.map(r => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}
      </Row>
      <Label>{add ? 'BAGS TO ADD' : 'BAGS TO REMOVE'}</Label>
      <Qty value={qty} onChange={setQty} />
      <Small style={{ marginTop: 6, color: !add && n > have ? C.red : C.mute }}>In stock now: {have} bags{n ? ` → ${add ? have + n : have - n} after` : ''}</Small>
      <Btn title={reason ? (add ? `Add ${n} bags` : `Remove ${n} bags`) : 'Pick a reason'} icon="checkmark" full variant={add ? 'primary' : 'danger'}
        disabled={!n || !reason || (!add && n > have)} style={{ marginTop: 16 }}
        onPress={() => { adjustStock(godownId, product, kg, add ? n : -n, reason); onClose(); }} />
    </Sheet>
  );
}

const KIND_ICON: Record<string, keyof typeof Ionicons.glyphMap> = { Opening: 'flag-outline', Received: 'arrow-down-circle-outline', Packed: 'cube-outline', Returned: 'return-down-back-outline', Adjusted: 'create-outline' };
/** Record of stock changes, newest first. */
export function MovesList({ moves, showGodown, limit = 30 }: { moves: StockMove[]; showGodown?: boolean; limit?: number }) {
  const godowns = useStore(s => s.godowns);
  const list = [...moves].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!list.length) return <Card><Small>No stock changes in this period.</Small></Card>;
  return (
    <Card style={{ paddingVertical: 4 }}>
      {list.map((m, i) => (
        <Row key={m.id} gap={12} style={{ paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={KIND_ICON[m.kind]} size={17} color={C.maroon} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bodyMed, fontSize: 13.5, color: C.ink }} numberOfLines={1}>{short(productById(m.productId).name)} {m.kg} kg</Text>
            <Small numberOfLines={1}>
              {m.kind === 'Packed' ? `Packed for ${m.ref}` : m.kind === 'Returned' ? `Back from ${m.ref}` : m.note ?? m.kind}
              {showGodown ? ` · ${godowns.find(g => g.id === m.godownId)?.code}` : ''} · {m.by} · {new Date(m.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}
            </Small>
          </View>
          <Text style={{ fontFamily: F.price, fontSize: 15, color: m.qty < 0 ? C.red : C.ink }}>{m.qty > 0 ? '+' : ''}{m.qty}</Text>
        </Row>
      ))}
    </Card>
  );
}
