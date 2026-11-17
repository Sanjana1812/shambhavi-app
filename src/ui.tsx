import React from 'react';
import {
  View, Text, Pressable, StyleSheet, ScrollView, TextInput, Image, ViewStyle, TextStyle,
  TextInputProps, StyleProp, ImageSourcePropType, Animated, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, shadow } from './theme';
import { OrderStatus, PackSize, PACKS } from './data';

type TP = { children?: React.ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number };
export const H1 = ({ children, style }: TP) => <Text style={[s.h1, style]}>{children}</Text>;
export const H2 = ({ children, style }: TP) => <Text style={[s.h2, style]}>{children}</Text>;
export const H3 = ({ children, style, numberOfLines }: TP) => <Text numberOfLines={numberOfLines} style={[s.h3, style]}>{children}</Text>;
export const P = ({ children, style, numberOfLines }: TP) => <Text numberOfLines={numberOfLines} style={[s.p, style]}>{children}</Text>;
export const Small = ({ children, style, numberOfLines }: TP) => <Text numberOfLines={numberOfLines} style={[s.small, style]}>{children}</Text>;
export const Eyebrow = ({ children, style }: TP) => <Text style={[s.eyebrow, style]}>{children}</Text>;

export const Logo = ({ size = 24, light }: { size?: number; light?: boolean }) => (
  <Text style={{ fontFamily: F.head, fontSize: size, color: light ? C.onDark : C.maroon, lineHeight: size * 1.15 }}>
    Shambhavi<Text style={{ color: C.gold }}>.</Text>
  </Text>
);

export const Ornament = ({ color = C.gold, style }: { color?: string; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, marginVertical: 8 }, style]}>
    <View style={{ width: 22, height: 1, backgroundColor: color }} />
    <View style={{ width: 7, height: 7, transform: [{ rotate: '45deg' }], borderWidth: 1, borderColor: color }} />
    <View style={{ width: 5, height: 5, transform: [{ rotate: '45deg' }], backgroundColor: color }} />
    <View style={{ width: 7, height: 7, transform: [{ rotate: '45deg' }], borderWidth: 1, borderColor: color }} />
    <View style={{ width: 22, height: 1, backgroundColor: color }} />
  </View>
);

export const SectionTitle = ({ eyebrow, title, center, action, onAction }: { eyebrow?: string; title: string; center?: boolean; action?: string; onAction?: () => void }) => (
  <View style={{ marginTop: 32, marginBottom: 16, flexDirection: center ? 'column' : 'row', alignItems: center ? 'center' : 'flex-end', justifyContent: 'space-between', gap: 12 }}>
    <View style={{ alignItems: center ? 'center' : 'flex-start', flexShrink: 1 }}>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <H2>{title}</H2>
      {center ? <Ornament /> : null}
    </View>
    {action ? <Pressable onPress={onAction} hitSlop={10} style={{ paddingBottom: 4 }}><Text style={s.link}>{action}</Text></Pressable> : null}
  </View>
);

type BtnProps = { title: string; onPress?: () => void; variant?: 'primary' | 'gold' | 'outline' | 'ghost' | 'danger' | 'light'; icon?: keyof typeof Ionicons.glyphMap; style?: StyleProp<ViewStyle>; small?: boolean; disabled?: boolean; full?: boolean };
export const Btn = ({ title, onPress, variant = 'primary', icon, style, small, disabled, full }: BtnProps) => {
  const bg = { primary: C.maroon, gold: C.gold, outline: 'transparent', ghost: 'transparent', danger: C.red, light: 'transparent' }[variant];
  const fg = { primary: C.bg, gold: C.maroon, outline: C.maroon, ghost: C.maroon, danger: '#fff', light: C.onDark }[variant];
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, borderWidth: variant === 'outline' || variant === 'light' ? 1 : 0, borderColor: variant === 'light' ? 'rgba(232,201,122,.6)' : C.maroon, opacity: disabled ? 0.45 : 1, transform: [{ translateY: pressed ? 1 : 0 }] },
        full && { alignSelf: 'stretch' },
        variant === 'primary' && !disabled && shadow,
        style,
      ]}>
      {icon ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} /> : null}
      <Text style={[s.btnText, small && { fontSize: 13 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
};

export const Card = ({ children, style, onPress, dark }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; dark?: boolean }) => {
  const inner = <View style={[s.card, dark && { backgroundColor: C.maroon, borderColor: C.maroon }, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>{inner}</Pressable> : inner;
};

export const MaroonCard = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => (
  <LinearGradient colors={[C.maroon2, C.maroon]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: R.lg, padding: 18, overflow: 'hidden' }, style]}>
    <View style={{ position: 'absolute', right: -40, top: -40, width: 140, height: 140, borderRadius: 70, borderWidth: 1, borderColor: 'rgba(255,255,255,.15)' }} />
    {children}
  </LinearGradient>
);

export const Divider = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[{ height: 1, backgroundColor: C.line, marginVertical: 12 }, style]} />;

export const Row = ({ children, style, gap = 8 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
);

export const KV = ({ k, v, bold, color }: { k: string; v: string; bold?: boolean; color?: string }) => (
  <Row style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
    <Text style={[s.p, { color: C.mute, fontSize: 13.5 }]}>{k}</Text>
    <Text style={[bold ? s.kvBold : s.kv, color ? { color } : null]}>{v}</Text>
  </Row>
);

export const Field = (props: TextInputProps & { label?: string; icon?: keyof typeof Ionicons.glyphMap; prefix?: string; inputRef?: React.Ref<any> }) => {
  const { label, icon, prefix, style, inputRef, ...rest } = props;
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={s.field}>
        {icon ? <Ionicons name={icon} size={18} color={C.mute} /> : null}
        {prefix ? <Text style={{ fontFamily: F.bodyMed, fontSize: 15.5, color: C.mute }}>{prefix}</Text> : null}
        <TextInput ref={inputRef} placeholderTextColor="#A08A7A" style={[s.input, style]} {...rest} />
      </View>
    </View>
  );
};

// Badges use only website colours: sand = in progress, gold = needs attention,
// maroon = done, outline = cancelled/inactive.
type Tone = [bg: string, fg: string, border?: string];
const SAND: Tone = [C.bg2, C.maroon], GOLD: Tone = [C.goldSoft, C.maroon], DONE: Tone = [C.maroon, C.goldSoft], OFF: Tone = ['transparent', C.mute, C.line];
const STATUS_COLORS: Record<string, Tone> = {
  'Order Placed': SAND, Approved: SAND, Processing: SAND, Packed: SAND, 'Assigned for Delivery': SAND, Submitted: SAND, Collected: SAND,
  'Pending Approval': GOLD, 'Out for Delivery': GOLD, Unpaid: GOLD, 'On Credit': GOLD, Mismatch: GOLD,
  Delivered: DONE, Completed: DONE, Paid: DONE, Verified: DONE, Settled: DONE, Received: DONE, Active: DONE,
  Cancelled: OFF, Rejected: OFF, Refunded: OFF, Blocked: OFF, Inactive: OFF,
};
const TONES = { sand: SAND, gold: GOLD, done: DONE, off: OFF };
export const APPROVAL_TONE = { Pending: 'gold', Approved: 'done', Rejected: 'off' } as const;
export const Badge = ({ label, style, tone }: { label: OrderStatus | string; style?: StyleProp<ViewStyle>; tone?: keyof typeof TONES }) => {
  const [bg, fg, border] = tone ? TONES[tone] : STATUS_COLORS[label] ?? SAND;
  return (
    <View style={[{ backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, alignSelf: 'flex-start', borderWidth: border ? 1 : 0, borderColor: border }, style]}>
      <Text style={{ fontFamily: F.label, fontSize: 11.5, color: fg, letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
};

export const Chip = ({ label, on, onPress, dark }: { label: string; on?: boolean; onPress?: () => void; dark?: boolean }) => (
  <Pressable onPress={onPress} style={[s.chip, dark && { borderColor: C.mute }, on && { backgroundColor: dark ? C.gold : C.maroon, borderColor: dark ? C.gold : C.maroon }]}>
    <Text style={[s.chipText, dark && { color: C.onDark }, on && { color: dark ? C.maroon : C.bg }]}>{label}</Text>
  </Pressable>
);

export const PackSelector = ({ value, onChange, compact }: { value: PackSize; onChange: (k: PackSize) => void; compact?: boolean }) => (
  <Row gap={compact ? 6 : 8}>
    {PACKS.map(k => (
      <Pressable key={k} onPress={() => onChange(k)} style={[s.pack, compact && { paddingHorizontal: 9, paddingVertical: 4 }, value === k && { backgroundColor: C.maroon, borderColor: C.maroon }]}>
        <Text style={[s.packText, compact && { fontSize: 12 }, value === k && { color: C.bg }]}>{k} kg</Text>
      </Pressable>
    ))}
  </Row>
);

export const Stepper = ({ value, onChange, small, min = 0 }: { value: number; onChange: (n: number) => void; small?: boolean; min?: number }) => (
  <Row gap={0} style={s.stepper}>
    <Pressable hitSlop={6} disabled={value <= min} onPress={() => onChange(value - 1)} style={[s.stepBtn, small && { width: 28, height: 28 }, value <= min && { opacity: 0.35 }]}>
      <Ionicons name={value <= 1 && min === 0 ? 'trash-outline' : 'remove'} size={small ? 14 : 16} color={C.maroon} />
    </Pressable>
    <Text style={[s.stepVal, small && { minWidth: 24, fontSize: 13 }]}>{value}</Text>
    <Pressable hitSlop={6} onPress={() => onChange(value + 1)} style={[s.stepBtn, small && { width: 28, height: 28 }]}>
      <Ionicons name="add" size={small ? 14 : 16} color={C.maroon} />
    </Pressable>
  </Row>
);

export const ProductThumb = ({ source, size = 64, bg = C.bg2 }: { source: ImageSourcePropType; size?: number; bg?: string }) => (
  <View style={{ width: size, height: size, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
    <Image source={source} style={{ width: size * 0.78, height: size * 0.86 }} resizeMode="contain" />
  </View>
);

export const Screen = ({ children, scroll = true, style, pad = true, footer }: { children: React.ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle>; pad?: boolean; footer?: React.ReactNode }) => {
  const body = scroll ? (
    <ScrollView contentContainerStyle={[pad && { padding: 18, paddingBottom: 40 }, style]} showsVerticalScrollIndicator={false}>{children}</ScrollView>
  ) : <View style={[{ flex: 1 }, pad && { padding: 18 }, style]}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {body}
      {footer}
    </View>
  );
};

export const Footer = ({ children }: { children: React.ReactNode }) => {
  const ins = useSafeAreaInsets();
  return <View style={[s.footer, { paddingBottom: 14 + ins.bottom }]}>{children}</View>;
};

export const Empty = ({ icon, title, sub, action, onAction }: { icon: keyof typeof Ionicons.glyphMap; title: string; sub?: string; action?: string; onAction?: () => void }) => (
  <View style={{ alignItems: 'center', paddingVertical: 50, paddingHorizontal: 20 }}>
    <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
      <Ionicons name={icon} size={36} color={C.gold} />
    </View>
    <H3 style={{ textAlign: 'center' }}>{title}</H3>
    {sub ? <P style={{ textAlign: 'center', color: C.mute, marginTop: 6 }}>{sub}</P> : null}
    {action ? <Btn title={action} onPress={onAction} style={{ marginTop: 18 }} /> : null}
  </View>
);

export const IconBtn = ({ name, onPress, badge, color = C.maroon, bg }: { name: keyof typeof Ionicons.glyphMap; onPress?: () => void; badge?: number; color?: string; bg?: string }) => (
  <Pressable onPress={onPress} hitSlop={6} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
    <Ionicons name={name} size={22} color={color} />
    {badge ? <BadgeDot n={badge} /> : null}
  </Pressable>
);

function BadgeDot({ n }: { n: number }) {
  const pop = React.useRef(new Animated.Value(1)).current;
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    pop.setValue(1.7);
    Animated.spring(pop, { toValue: 1, friction: 3, tension: 160, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [n]);
  return (
    <Animated.View style={{ position: 'absolute', top: 2, right: 0, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, transform: [{ scale: pop }] }}>
      <Text style={{ fontFamily: F.label, fontSize: 10.5, color: C.maroon }}>{n}</Text>
    </Animated.View>
  );
}

/* Horizontal slider that always settles on a card edge, so left and right gaps stay equal.
   Native uses snapToInterval; web snaps in JS after the user stops scrolling. */
export const SnapScroll = React.forwardRef<any, { step: number; pad?: number; gap?: number; children: React.ReactNode; onIndex?: (i: number) => void }>(
  ({ step, pad = 0, gap = 0, children, onIndex }, fwd) => {
    const ref = React.useRef<any>(null);
    React.useImperativeHandle(fwd, () => ref.current);
    const timer = React.useRef<any>(null);
    const dims = React.useRef({ view: 0, content: 0 });
    const settle = (x: number) => {
      const max = Math.max(0, dims.current.content - dims.current.view);
      const atEnd = x >= max - 2;
      const idx = atEnd ? Math.round(max / step) : Math.round(x / step);
      onIndex?.(idx);
      if (Platform.OS !== 'web' || atEnd) return;
      const target = Math.min(idx * step, max);
      if (Math.abs(target - x) > 1) ref.current?.scrollTo({ x: target, animated: true });
    };
    return (
      <ScrollView
        ref={ref} horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: pad, gap }}
        snapToInterval={Platform.OS === 'web' ? undefined : step} snapToAlignment="start" decelerationRate="fast" disableIntervalMomentum
        onLayout={e => { dims.current.view = e.nativeEvent.layout.width; }}
        onContentSizeChange={w => { dims.current.content = w; }}
        scrollEventThrottle={16}
        onScroll={e => {
          const x = e.nativeEvent.contentOffset.x;
          if (Platform.OS === 'web') { clearTimeout(timer.current); timer.current = setTimeout(() => settle(x), 140); }
        }}
        onMomentumScrollEnd={e => settle(e.nativeEvent.contentOffset.x)}>
        {children}
      </ScrollView>
    );
  });

export const Stat = ({ label, value, icon, tone = 'light', style }: { label: string; value: string; icon?: keyof typeof Ionicons.glyphMap; tone?: 'light' | 'dark' | 'gold'; style?: StyleProp<ViewStyle> }) => {
  const dark = tone === 'dark', gold = tone === 'gold';
  return (
    <View style={[s.stat, dark && { backgroundColor: C.maroon, borderColor: C.maroon }, gold && { backgroundColor: C.gold, borderColor: C.gold }, style]}>
      {icon ? <Ionicons name={icon} size={18} color={dark ? C.goldSoft : gold ? C.maroon : C.gold} /> : null}
      <Text style={[s.statVal, dark && { color: C.onDark }]}>{value}</Text>
      <Text style={[s.statLabel, dark && { color: C.onDarkMute }, gold && { color: C.maroon }]}>{label}</Text>
    </View>
  );
};

export const bags = (n: number) => `${n} ${n === 1 ? 'bag' : 'bags'}`;

export const fmtDate = (iso: string, withTime = true) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  if (!withTime) return date;
  return date + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
};

export const s = StyleSheet.create({
  h1: { fontFamily: F.head, fontSize: 32, color: C.ink, lineHeight: 38 },
  h2: { fontFamily: F.head, fontSize: 23, color: C.ink, lineHeight: 30 },
  h3: { fontFamily: F.head, fontSize: 17.5, color: C.ink, lineHeight: 23 },
  p: { fontFamily: F.body, fontSize: 14.5, color: C.ink, lineHeight: 22 },
  small: { fontFamily: F.body, fontSize: 12.5, color: C.mute, lineHeight: 19 },
  eyebrow: { fontFamily: F.label, fontSize: 11, lineHeight: 15, color: C.gold, letterSpacing: 2.2, textTransform: 'uppercase', marginBottom: 6 },
  link: { fontFamily: F.bodyMed, fontSize: 13, color: C.gold },
  label: { fontFamily: F.label, fontSize: 12, color: C.mute, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24, height: 50, borderRadius: R.pill },
  btnSmall: { height: 38, paddingHorizontal: 16 },
  btnText: { fontFamily: F.bodyMed, fontSize: 15 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.lg, padding: 18 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.md, paddingHorizontal: 14, height: 52 },
  input: { flex: 1, fontFamily: F.body, fontSize: 15.5, color: C.ink, height: '100%', outlineStyle: 'none' as any },
  kv: { fontFamily: F.bodyMed, fontSize: 13.5, color: C.ink },
  kvBold: { fontFamily: F.price, fontSize: 16.5, color: C.ink },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.line },
  chipText: { fontFamily: F.body, fontSize: 13, color: C.ink },
  pack: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.cream },
  packText: { fontFamily: F.label, fontSize: 13, color: C.ink },
  stepper: { borderWidth: 1, borderColor: C.line, borderRadius: R.pill, backgroundColor: C.cream },
  stepBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  stepVal: { minWidth: 28, textAlign: 'center', fontFamily: F.label, fontSize: 15, color: C.ink },
  footer: { backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.line, paddingHorizontal: 18, paddingTop: 14 },
  stat: { flex: 1, minWidth: 140, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.lg, padding: 14, gap: 4 },
  statVal: { fontFamily: F.price, fontSize: 20, color: C.ink },
  statLabel: { fontFamily: F.body, fontSize: 12, color: C.mute },
});

/* "Your next step" card: one plain sentence telling each person what to do now. */
export const NextStep = ({ icon, title, sub, action, onPress, done }: { icon: keyof typeof Ionicons.glyphMap; title: string; sub?: string; action?: string; onPress?: () => void; done?: boolean }) => (
  <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.lg, borderWidth: 1, borderColor: done ? C.line : C.gold, backgroundColor: done ? C.card : C.goldSoft, opacity: pressed ? 0.85 : 1 }]}>
    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: done ? C.bg2 : C.maroon, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={19} color={done ? C.maroon : C.goldSoft} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 1.5, color: done ? C.mute : C.maroon }}>{done ? 'ALL CAUGHT UP' : 'YOUR NEXT STEP'}</Text>
      <Text style={{ fontFamily: F.bodySemi, fontSize: 14.5, color: C.ink, marginTop: 1 }}>{title}</Text>
      {sub ? <Text style={{ fontFamily: F.body, fontSize: 12.5, color: done ? C.mute : C.maroon, marginTop: 1 }}>{sub}</Text> : null}
    </View>
    {onPress ? (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
        {action ? <Text style={{ fontFamily: F.bodySemi, fontSize: 13, color: C.maroon }}>{action}</Text> : null}
        <Ionicons name="chevron-forward" size={17} color={C.maroon} />
      </View>
    ) : null}
  </Pressable>
);
