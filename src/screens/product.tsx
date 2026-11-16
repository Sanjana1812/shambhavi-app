// Product page: animated hero (floating bag, spinning gold ring, falling grains, shine),
// parallax on scroll, variant switcher, visual pack-size picker, count-up price,
// and a fly-to-cart animation when adding.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Image, Pressable, Animated, Easing, Platform, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, rupee } from '../theme';
import { Ornament, Small, Stepper, Footer, Row } from '../ui';
import { ART, PACKS, PRODUCTS, PackSize, Product, gstRate, priceOf, productById } from '../data';
import { cartCount, useStore } from '../store';

const ND = Platform.OS !== 'web';
const HERO = 430;

// Each rice gets its own hero tint, drawn from its bag colours.
const TINT: Record<string, { bg: [string, string]; dark: boolean; accent: string }> = {
  // Website range-card gradients: sand for everyday rice, maroon for the flagship.
  'rnr-raw': { bg: ['#F3DEC3', '#E9C9A5'], dark: false, accent: C.gold },
  'rnr-steam': { bg: ['#F3DEC3', '#E9C9A5'], dark: false, accent: C.gold },
  'sona-raw': { bg: ['#F3DEC3', '#E9C9A5'], dark: false, accent: C.gold },
  'sona-steam': { bg: ['#F3DEC3', '#E9C9A5'], dark: false, accent: C.gold },
  basmati: { bg: [C.maroon2, C.maroon], dark: true, accent: C.goldSoft },
};

const SPEC = (p: Product) => [
  { k: 'Variety', v: p.family },
  { k: 'Type', v: p.type === 'Flagship' ? 'Aged basmati' : p.type === 'Steam Rice' ? 'Parboiled' : 'Raw' },
  { k: 'Packs', v: '5 · 10 · 26 kg' },
];

/* ---------- small animated pieces ---------- */
function Grains({ dark }: { dark: boolean }) {
  const grains = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ left: 8 + ((i * 37) % 84), delay: (i * 530) % 4200, dur: 4200 + ((i * 290) % 1800), rot: (i % 2 ? 1 : -1) * (160 + i * 12) })), []);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
      {grains.map((g, i) => <Grain key={i} {...g} dark={dark} />)}
    </View>
  );
}
function Grain({ left, delay, dur, rot, dark }: { left: number; delay: number; dur: number; rot: number; dark: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(t, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: ND }), Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: ND })]));
    loop.start(); return () => loop.stop();
  }, []);
  return (
    <Animated.View style={{
      position: 'absolute', top: -10, left: `${left}%` as any, width: 10, height: 4, borderRadius: 3,
      backgroundColor: dark ? '#F3E3BB' : '#FFF9EC', borderWidth: 0.5, borderColor: dark ? 'rgba(232,201,122,.6)' : '#C8B484',
      opacity: t.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 0.95, 0.95, 0] }),
      transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, HERO] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${rot}deg`] }) }],
    }} />
  );
}

function useLoop(duration: number, easing = Easing.linear) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing, useNativeDriver: ND })); l.start(); return () => l.stop(); }, []);
  return v;
}

function CountUp({ value, style }: { value: number; style: any }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current, diff = value - start, t0 = Date.now(), dur = 380;
    let raf: any;
    const step = () => { const k = Math.min(1, (Date.now() - t0) / dur); const e = 1 - Math.pow(1 - k, 3); setShown(Math.round(start + diff * e)); if (k < 1) raf = requestAnimationFrame(step); else from.current = value; };
    step(); return () => cancelAnimationFrame(raf);
  }, [value]);
  return <Text style={style}>{rupee(shown)}</Text>;
}

/* ---------- page ---------- */
export function ProductDetail({ navigation, route }: any) {
  const [id, setId] = useState<string>(route.params.id);
  const p = productById(id);
  const tint = TINT[p.id];
  const [kg, setKg] = useState<PackSize>(26);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const add = useStore(s => s.addToCart);
  const count = useStore(s => cartCount(s.cart));
  const ins = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const [W, setW] = useState(Math.min(winW, 480));
  const price = priceOf(p, kg);
  const perKg26 = priceOf(p, 26) / 26, perKg5 = priceOf(p, 5) / 5;

  // Scroll-driven effects
  const scrollY = useRef(new Animated.Value(0)).current;
  const heroScale = scrollY.interpolate({ inputRange: [-120, 0, HERO], outputRange: [1.18, 1, 0.86], extrapolate: 'clamp' });
  const heroShift = scrollY.interpolate({ inputRange: [0, HERO], outputRange: [0, HERO * 0.35], extrapolate: 'clamp' });
  const barBg = scrollY.interpolate({ inputRange: [HERO - 160, HERO - 90], outputRange: [0, 1], extrapolate: 'clamp' });

  // Ambient loops
  const spin = useLoop(26000);
  const bob = useLoop(5200, Easing.inOut(Easing.sin));
  const shine = useLoop(4800, Easing.inOut(Easing.quad));

  // Entrance + variant switch
  const enter = useRef(new Animated.Value(0)).current;
  const bagIn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0); bagIn.setValue(0);
    Animated.parallel([
      Animated.spring(bagIn, { toValue: 1, friction: 6, tension: 60, useNativeDriver: ND }),
      Animated.timing(enter, { toValue: 1, duration: 650, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
    ]).start();
  }, [id]);
  const rise = (i: number) => ({
    opacity: enter.interpolate({ inputRange: [0, 0.3 + i * 0.12, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [24 + i * 6, 0] }) }],
  });

  // Fly-to-cart
  const fly = useRef(new Animated.Value(0)).current;
  const [flying, setFlying] = useState(false);
  const btnPop = useRef(new Animated.Value(1)).current;
  const onAdd = () => {
    add(p.id, kg, qty);
    setAdded(true); setFlying(true); fly.setValue(0);
    Animated.sequence([Animated.timing(btnPop, { toValue: 0.94, duration: 90, useNativeDriver: ND }), Animated.spring(btnPop, { toValue: 1, friction: 4, useNativeDriver: ND })]).start();
    Animated.timing(fly, { toValue: 1, duration: 750, easing: Easing.bezier(0.5, 0, 0.3, 1), useNativeDriver: ND }).start(() => setFlying(false));
    setTimeout(() => { setAdded(false); setQty(1); }, 1600);
  };
  const startX = W / 2 - 40, startY = ins.top + 170, endX = W - 52, endY = ins.top + 12;

  const iconColor = tint.dark ? C.onDark : C.maroon;
  const others = PRODUCTS.filter(x => x.id !== p.id);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }} onLayout={e => setW(e.nativeEvent.layout.width)}>
      <Animated.ScrollView
        scrollEventThrottle={16} showsVerticalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: ND })}
        contentContainerStyle={{ paddingBottom: 30 }}>

        {/* HERO */}
        <View style={{ height: HERO + ins.top, overflow: 'hidden' }}>
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, transform: [{ translateY: heroShift }] }}>
            <LinearGradient colors={tint.bg} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ flex: 1 }} />
            <Image source={ART.kolam} style={{ position: 'absolute', left: -18, top: ins.top + 70, width: 80, height: 110, tintColor: tint.dark ? C.gold : tint.accent, opacity: tint.dark ? 0.25 : 0.14 }} resizeMode="contain" />
            <Image source={ART.kolam} style={{ position: 'absolute', right: -18, bottom: 40, width: 80, height: 110, tintColor: tint.dark ? C.gold : tint.accent, opacity: tint.dark ? 0.2 : 0.12, transform: [{ rotate: '180deg' }] }} resizeMode="contain" />
            <Grains dark={tint.dark} />
          </Animated.View>

          <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: ins.top + 40, height: 330, alignItems: 'center', justifyContent: 'center', transform: [{ translateY: heroShift }, { scale: heroScale }] }}>
            {/* rings */}
            <View style={{ position: 'absolute', width: 300, height: 300, borderRadius: 150, borderWidth: 1, borderColor: tint.dark ? 'rgba(232,201,122,.25)' : 'rgba(42,8,8,.12)' }} />
            <Animated.View style={{ position: 'absolute', width: 250, height: 250, borderRadius: 125, borderWidth: 1.2, borderStyle: 'dashed', borderColor: C.gold, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }} />
            <View style={{ position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: tint.dark ? 'rgba(255,240,210,.08)' : 'rgba(255,250,236,.45)' }} />
            {/* floor shadow */}
            <Animated.View style={{ position: 'absolute', bottom: 22, width: 150, height: 18, borderRadius: 75, backgroundColor: 'rgba(42,8,8,.28)', opacity: bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.55, 0.3, 0.55] }), transform: [{ scaleX: bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.82, 1] }) }] }} />
            {/* bag */}
            <Animated.View style={{
              opacity: bagIn, transform: [
                { translateY: Animated.add(bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -12, 0] }), bagIn.interpolate({ inputRange: [0, 1], outputRange: [40, 0] })) },
                { rotate: bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-1.2deg', '1.2deg', '-1.2deg'] }) },
                { scale: bagIn.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
              ],
            }}>
              <Image source={p.image} style={{ width: 200, height: 270 }} resizeMode="contain" />
              {/* shine sweep */}
              <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden', borderRadius: 12 }} pointerEvents="none">
                <Animated.View style={{ position: 'absolute', top: -40, bottom: -40, width: 60, opacity: 0.5, transform: [{ translateX: shine.interpolate({ inputRange: [0, 0.55, 1], outputRange: [-120, -120, 260] }) }, { rotate: '18deg' }] }}>
                  <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,.55)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
                </Animated.View>
              </View>
            </Animated.View>
            {p.flagship ? (
              <View style={{ position: 'absolute', right: 34, top: 18, width: 76, height: 76, borderRadius: 38, borderWidth: 1, borderStyle: 'dashed', borderColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.label, fontSize: 9.5, letterSpacing: 1.5, color: C.goldSoft, textAlign: 'center', lineHeight: 13 }}>NATURALLY{'\n'}AGED</Text>
              </View>
            ) : null}
          </Animated.View>

          {/* variant switcher */}
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 44, flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            {PRODUCTS.map(x => {
              const on = x.id === p.id;
              return (
                <Pressable key={x.id} onPress={() => { setId(x.id); navigation.setParams({ id: x.id }); }} hitSlop={4}
                  style={{ width: on ? 46 : 38, height: on ? 46 : 38, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (tint.dark ? C.gold : C.maroon) : tint.dark ? 'rgba(255,255,255,.1)' : 'rgba(255,250,236,.6)', borderWidth: on ? 0 : 1, borderColor: tint.dark ? 'rgba(232,201,122,.35)' : 'rgba(42,8,8,.12)' }}>
                  <Image source={x.image} style={{ width: on ? 26 : 22, height: on ? 34 : 28 }} resizeMode="contain" />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* SHEET */}
        <View style={{ marginTop: -28, backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 26 }}>
          <Animated.View style={rise(0)}>
            <Text style={{ fontFamily: F.head, fontSize: 32, lineHeight: 38, color: C.ink }}>{p.name}</Text>
            <Text style={{ fontFamily: F.headItalic, fontSize: 18, lineHeight: 24, color: C.gold, marginTop: 2 }}>{p.tagline}</Text>
          </Animated.View>

          {/* price */}
          <Animated.View style={[{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 18 }, rise(1)]}>
            <View>
              <CountUp value={price * qty} style={{ fontFamily: F.price, fontSize: 30, lineHeight: 36, color: C.ink }} />
              <Small>{rupee(price / kg)} per kg · {gstRate(kg) ? 'incl. 5% GST' : 'GST exempt'}</Small>
            </View>
            {kg === 26 ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.green }}>YOU SAVE</Text>
                <Text style={{ fontFamily: F.price, fontSize: 15, color: C.green }}>{rupee((perKg5 - perKg26) * 26 * qty)}</Text>
              </View>
            ) : null}
          </Animated.View>

          {/* pack size picker: bag grows with the pack */}
          <Animated.View style={[{ marginTop: 22 }, rise(2)]}>
            <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginBottom: 12 }}>CHOOSE PACK</Text>
            <Row gap={10} style={{ alignItems: 'stretch' }}>
              {PACKS.map((k, i) => (
                <PackCard key={k} p={p} kg={k} on={kg === k} onPress={() => setKg(k)} bagH={[40, 52, 66][i]} best={k === 26} />
              ))}
            </Row>
          </Animated.View>

          {/* specs: website-style columns divided by gold rules */}
          <Animated.View style={[{ flexDirection: 'row', marginTop: 24, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 14 }, rise(3)]}>
            {SPEC(p).map((s, i) => (
              <View key={s.k} style={{ flex: 1, paddingHorizontal: 8, borderLeftWidth: i ? 1 : 0, borderColor: C.line, alignItems: 'center' }}>
                <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 1.6, color: C.mute }}>{s.k.toUpperCase()}</Text>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 13, color: C.ink, marginTop: 4, textAlign: 'center' }}>{s.v}</Text>
              </View>
            ))}
          </Animated.View>

          <Animated.View style={[{ marginTop: 22 }, rise(4)]}>
            <Text style={{ fontFamily: F.body, fontSize: 15, lineHeight: 24, color: C.mute }}>{p.description}</Text>
          </Animated.View>

          {/* best for: editorial list with gold diamonds */}
          <Animated.View style={[{ marginTop: 22 }, rise(5)]}>
            <Text style={{ fontFamily: F.label, fontSize: 11, color: C.gold, letterSpacing: 2, marginBottom: 10 }}>BEST FOR</Text>
            {p.bestFor.split(',').map(t => (
              <Row key={t} gap={12} style={{ paddingVertical: 9, borderBottomWidth: 1, borderColor: 'rgba(216,192,154,.6)' }}>
                <View style={{ width: 7, height: 7, backgroundColor: C.gold, transform: [{ rotate: '45deg' }] }} />
                <Text style={{ fontFamily: F.head, fontSize: 17, color: C.ink }}>{t.trim().replace(/^\w/, c => c.toUpperCase())}</Text>
              </Row>
            ))}
          </Animated.View>

          <Ornament style={{ marginTop: 26 }} />
        </View>

        {/* more rice */}
        <Text style={{ fontFamily: F.head, fontSize: 21, color: C.ink, paddingHorizontal: 22, marginTop: 12, marginBottom: 12 }}>More from Shambhavi</Text>
        <Animated.ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 12 }}>
          {others.map(x => (
            <Pressable key={x.id} onPress={() => { setId(x.id); navigation.setParams({ id: x.id }); }} style={{ width: 132 }}>
              <LinearGradient colors={TINT[x.id].bg} style={{ height: 150, borderRadius: R.lg, alignItems: 'center', justifyContent: 'center' }}>
                <Image source={x.image} style={{ width: 86, height: 120 }} resizeMode="contain" />
              </LinearGradient>
              <Text numberOfLines={1} style={{ fontFamily: F.head, fontSize: 15, color: C.ink, marginTop: 8 }}>{x.name}</Text>
              <Text style={{ fontFamily: F.price, fontSize: 13, color: C.mute }}>from {rupee(priceOf(x, 5))}</Text>
            </Pressable>
          ))}
        </Animated.ScrollView>
      </Animated.ScrollView>

      {/* top bar: transparent over hero, cream with title after scrolling */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, paddingTop: ins.top + 6, paddingBottom: 8, paddingHorizontal: 12 }}>
        <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.bar, borderBottomWidth: 1, borderColor: C.line, opacity: barBg }} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable onPress={() => navigation.goBack()} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: tint.dark ? 'rgba(255,255,255,.12)' : 'rgba(255,250,236,.7)' }}>
            <Ionicons name="arrow-back" size={22} color={iconColor} />
          </Pressable>
          <Animated.Text numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontFamily: F.head, fontSize: 18, color: C.ink, opacity: barBg }}>{p.name}</Animated.Text>
          <Pressable onPress={() => navigation.navigate('Cart')} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: tint.dark ? 'rgba(255,255,255,.12)' : 'rgba(255,250,236,.7)' }}>
            <Ionicons name="bag-handle-outline" size={22} color={iconColor} />
            {count ? (
              <View style={{ position: 'absolute', top: 0, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                <Text style={{ fontFamily: F.label, fontSize: 10.5, color: C.maroon }}>{count}</Text>
              </View>
            ) : null}
          </Pressable>
        </Row>
      </View>

      {/* flying bag */}
      {flying ? (
        <Animated.Image source={p.image} resizeMode="contain" pointerEvents="none" style={{
          position: 'absolute', left: 0, top: 0, width: 80, height: 108, zIndex: 50,
          opacity: fly.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [startX, endX - 20] }) },
            { translateY: fly.interpolate({ inputRange: [0, 0.35, 1], outputRange: [startY, startY - 60, endY - 34] }) },
            { scale: fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.2] }) },
            { rotate: fly.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-25deg'] }) },
          ],
        }} />
      ) : null}

      <Footer>
        <Row gap={12}>
          <Stepper min={1} value={qty} onChange={n => setQty(Math.max(1, n))} />
          <Animated.View style={{ flex: 1, transform: [{ scale: btnPop }] }}>
            <Pressable onPress={onAdd} style={{ height: 52, borderRadius: R.pill, backgroundColor: added ? C.green : C.maroon, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Ionicons name={added ? 'checkmark-circle' : 'bag-add-outline'} size={19} color={C.bg} />
              <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: C.bg }}>{added ? 'Added to cart' : `Add to cart · ${rupee(price * qty)}`}</Text>
            </Pressable>
          </Animated.View>
        </Row>
      </Footer>
    </View>
  );
}

function PackCard({ p, kg, on, onPress, bagH, best }: { p: Product; kg: PackSize; on: boolean; onPress: () => void; bagH: number; best?: boolean }) {
  const s = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.spring(s, { toValue: on ? 1 : 0, friction: 6, tension: 120, useNativeDriver: false }).start(); }, [on]);
  return (
    <Pressable onPress={onPress} style={{ flex: 1 }}>
      <Animated.View style={{
        flex: 1, borderRadius: R.lg, paddingTop: 14, paddingBottom: 12, alignItems: 'center', borderWidth: 1.5,
        borderColor: s.interpolate({ inputRange: [0, 1], outputRange: [C.line, C.gold] }),
        backgroundColor: s.interpolate({ inputRange: [0, 1], outputRange: [C.cream, C.maroon] }),
        transform: [{ scale: s.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }],
      }}>
        {best ? (
          <View style={{ position: 'absolute', top: -9, backgroundColor: C.gold, borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text style={{ fontFamily: F.label, fontSize: 9.5, letterSpacing: 1, color: C.maroon }}>BEST VALUE</Text>
          </View>
        ) : null}
        <View style={{ height: 70, justifyContent: 'flex-end' }}>
          <Image source={p.image} style={{ width: bagH * 0.75, height: bagH }} resizeMode="contain" />
        </View>
        <Text style={{ fontFamily: F.bodySemi, fontSize: 15, color: on ? C.onDark : C.ink, marginTop: 8 }}>{kg} kg</Text>
        <Text style={{ fontFamily: F.price, fontSize: 12.5, color: on ? C.goldSoft : C.mute }}>{rupee(priceOf(p, kg))}</Text>
      </Animated.View>
    </Pressable>
  );
}
