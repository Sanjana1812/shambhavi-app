import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, TextInput, KeyboardAvoidingView, Platform, ScrollView, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R } from '../theme';
import { Btn, Eyebrow, Field, H1, H2, Logo, Ornament, P, Row, Small } from '../ui';
import { PRODUCTS, ART, digits10 } from '../data';
import { Role, useStore, findAgent, findCustomerByPhone, maskPhone, findStaffByPhone } from '../store';
import { requestOtp, verifyOtp, ApiError, OtpSent, loadAll, finishLogin, ServerUser, useAppInfo, getTestLogins, quickLogin, TestLogin } from '../api';

export function Welcome({ navigation }: any) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: ins.top + 20, paddingBottom: ins.bottom + 24, paddingHorizontal: 24 }}>
        <Row style={{ justifyContent: 'center' }}><Logo size={30} /></Row>
        <TestLogins />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginVertical: 20 }}>
          <View style={{ width: 300, height: 300, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', width: 300, height: 300, borderRadius: 150, borderWidth: 1, borderColor: C.line }} />
            <View style={{ position: 'absolute', width: 250, height: 250, borderRadius: 125, borderWidth: 1, borderStyle: 'dashed', borderColor: C.gold }} />
            <View style={{ position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: C.bg2 }} />
            <Image source={PRODUCTS[1].image} style={{ position: 'absolute', width: 110, height: 145, left: 40, top: 92, transform: [{ rotate: '-6deg' }] }} resizeMode="contain" />
            <Image source={PRODUCTS[3].image} style={{ position: 'absolute', width: 110, height: 145, right: 40, top: 92, transform: [{ rotate: '6deg' }] }} resizeMode="contain" />
            <Image source={PRODUCTS[4].image} style={{ width: 128, height: 190, marginTop: 10 }} resizeMode="contain" />
          </View>
        </View>
        <Eyebrow style={{ textAlign: 'center' }}>Perfectly aged rice · Mysuru</Eyebrow>
        <H1 style={{ textAlign: 'center', marginTop: 6 }}>
          Rice that is <Text style={{ color: C.gold, fontFamily: F.headItalic }}>worth the wait</Text>
        </H1>
        <Ornament />
        <P style={{ textAlign: 'center', color: C.mute, marginBottom: 26 }}>
          Order RNR, Sona Masoori and Classic Basmati straight from the mill. Track every order, pay your way, and download invoices anytime.
        </P>
        <Btn title="Get started" icon="arrow-forward" onPress={() => navigation.navigate('Login')} />
        <Pressable onPress={() => navigation.navigate('Login', { staff: true })} style={{ alignSelf: 'center', marginTop: 16, padding: 6 }}>
          <Text style={{ fontFamily: F.bodyMed, color: C.mute, fontSize: 13.5 }}>Admin, Godown or Delivery <Text style={{ color: C.gold }}>→</Text></Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

/* Test mode only: one tap logs in as any test person. Removed automatically when real login is switched on. */
const ROLE_LOOK: Record<Role, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  admin: { label: 'Admin', icon: 'shield-checkmark-outline' },
  godown: { label: 'Godown', icon: 'cube-outline' },
  delivery: { label: 'Delivery', icon: 'bicycle-outline' },
  agent: { label: 'Agent', icon: 'id-card-outline' },
  customer: { label: 'Shop', icon: 'storefront-outline' },
};
function TestLogins() {
  const testMode = useAppInfo(s => s.testMode);
  const [users, setUsers] = useState<TestLogin[] | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (testMode) getTestLogins().then(setUsers).catch(() => setUsers([])); }, [testMode]);
  if (!testMode || !users?.length) return null;
  const go = (u: TestLogin) => {
    if (busy) return;
    setBusy(u.id); setErr('');
    quickLogin(u).catch((e: ApiError) => { setErr(e.message); setBusy(''); });
  };
  return (
    <View style={{ marginTop: 18, padding: 14, borderRadius: R.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: C.gold, backgroundColor: C.bg2 }}>
      <Text style={{ fontFamily: F.label, fontSize: 11, letterSpacing: 1.8, color: C.gold }}>TEST LOGINS · TAP TO ENTER</Text>
      <Small style={{ marginTop: 2, marginBottom: 10 }}>Only while testing. Use "Switch user" at the top to come back here.</Small>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {users.map(u => {
          const look = ROLE_LOOK[u.role];
          const on = busy === u.id;
          return (
            <Pressable key={u.id} onPress={() => go(u)} disabled={!!busy}
              style={({ pressed }) => ({ flexBasis: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 12,
                borderRadius: R.md, borderWidth: 1, borderColor: on ? C.maroon : C.line, backgroundColor: on ? C.maroon : pressed ? C.bg : C.card, opacity: busy && !on ? 0.5 : 1 })}>
              <Ionicons name={look.icon} size={18} color={on ? C.bg : C.maroon} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.bodySemi, fontSize: 13.5, color: on ? C.bg : C.ink }}>{on ? 'Opening…' : look.label + (u.godown ? ' · ' + u.godown : '')}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: 11.5, color: on ? C.bg : C.mute }}>{u.name}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {err ? <Small style={{ color: C.red, marginTop: 8 }}>{err}</Small> : null}
    </View>
  );
}

const STAFF_ROLES: { role: Role; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { role: 'godown', label: 'Godown', icon: 'cube-outline' },
  { role: 'delivery', label: 'Delivery', icon: 'bicycle-outline' },
  { role: 'admin', label: 'Admin', icon: 'shield-checkmark-outline' },
];

type LoginMsg = { icon: keyof typeof Ionicons.glyphMap; title: string; body: string } | null;
type Side = 'customer' | 'agent';
const ND = Platform.OS !== 'web';
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

export function Login(props: any) {
  return props.route.params?.staff ? <StaffLogin {...props} /> : <Doorway {...props} />;
}

/* Staff (Admin, Godown, Delivery): phone + role picker */
function StaffLogin({ navigation }: any) {
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<Role>('godown');
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const ins = useSafeAreaInsets();
  const ok = phone.length === 10 && !sending;
  const label = STAFF_ROLES.find(r => r.role === role)?.label ?? '';
  // Only numbers the admin registered can log in as staff.
  const send = () => {
    if (!ok) return;
    setSending(true); setErr('');
    requestOtp(role, phone)
      .then(sent => navigation.navigate('Otp', { phone, role, identifier: phone, sent }))
      .catch((e: ApiError) => setErr(e.message))
      .finally(() => setSending(false));
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: ins.top + 12, paddingBottom: ins.bottom + 30 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ marginBottom: 20 }}>
          <Ionicons name="arrow-back" size={24} color={C.maroon} />
        </Pressable>
        <Eyebrow>Staff sign in</Eyebrow>
        <H1>Sign in to work</H1>
        <P style={{ color: C.mute, marginTop: 8, marginBottom: 26 }}>Use the number your admin registered for you.</P>
        <Text style={{ fontFamily: F.label, fontSize: 12, color: C.mute, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }}>I am</Text>
        <Row gap={10} style={{ marginBottom: 18 }}>
          {STAFF_ROLES.map(r => (
            <Pressable key={r.role} onPress={() => { setRole(r.role); setErr(''); }} style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: R.md, borderWidth: 1, borderColor: role === r.role ? C.maroon : C.line, backgroundColor: role === r.role ? C.maroon : C.card }}>
              <Ionicons name={r.icon} size={22} color={role === r.role ? C.goldSoft : C.gold} />
              <Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: role === r.role ? C.bg : C.ink }}>{r.label}</Text>
            </Pressable>
          ))}
        </Row>
        <Field label="Mobile number" prefix="+91" keyboardType="phone-pad" maxLength={10} value={phone} onChangeText={t => { setPhone(t.replace(/\D/g, '')); setErr(''); }} placeholder="98450 00000" autoFocus returnKeyType="go" enterKeyHint="go" onSubmitEditing={send} />
        {err ? (
          <Row gap={10} style={{ alignItems: 'flex-start', padding: 14, borderRadius: R.md, backgroundColor: C.goldSoft, marginBottom: 6 }}>
            <Ionicons name="lock-closed" size={18} color={C.maroon} />
            <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13, lineHeight: 19, color: C.maroon }}>{err}</Text>
          </Row>
        ) : null}
        <Btn title={sending ? 'Sending…' : 'Send OTP'} disabled={!ok} onPress={send} style={{ marginTop: 8 }} />
        <View style={{ marginTop: 26, padding: 14, borderRadius: R.md, backgroundColor: C.bg2 }}>
          <Small><Text style={{ fontFamily: F.bodySemi, color: C.maroon }}>Preview tip: </Text>Admin number is 98450 00000. Godown and Delivery staff use the number the admin added. A new code comes every time you log in, and works for 5 minutes.</Small>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* Customer / Agent: the screen splits into two doors. The tapped door opens into its sign-in form. */
function Doorway({ navigation, route }: any) {
  const ins = useSafeAreaInsets();
  const start: Side | null = route.params?.tab ?? null;
  const [side, setSide] = useState<Side | null>(start);
  const [shown, setShown] = useState<Side | null>(start); // form visible after the door opens
  const open = useRef(new Animated.Value(start ? 1 : 0)).current; // 0 = both doors, 1 = one door fills the screen
  const enter = useRef(new Animated.Value(start ? 1 : 0)).current;
  const form = useRef(new Animated.Value(start ? 1 : 0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!start) Animated.timing(enter, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 40000, easing: Easing.linear, useNativeDriver: ND })).start();
  }, []);

  const choose = (s: Side) => {
    setSide(s);
    Animated.timing(open, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(() => {
      setShown(s);
      Animated.timing(form, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    });
  };
  const back = () => {
    if (!side) return navigation.goBack();
    Animated.timing(form, { toValue: 0, duration: 180, useNativeDriver: false }).start(() => {
      setShown(null);
      Animated.timing(open, { toValue: 0, duration: 480, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(() => setSide(null));
    });
  };

  // Door sizes: 1.15 : 1 at rest; the chosen door grows to fill, the other folds away.
  const topFlex = open.interpolate({ inputRange: [0, 1], outputRange: [1.15, side === 'agent' ? 0.0001 : 1] });
  const botFlex = open.interpolate({ inputRange: [0, 1], outputRange: [1, side === 'customer' ? 0.0001 : 1] });
  const doorFade = open.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' });
  const slideTop = enter.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] });
  const slideBot = enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] });
  const rot = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Customer door */}
      <Animated.View style={{ flex: topFlex, overflow: 'hidden', opacity: enter }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
        <LinearGradient colors={[C.maroon2, C.maroon]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <Animated.View pointerEvents="none" style={{ position: 'absolute', right: -70, top: ins.top + 10, width: 230, height: 230, borderRadius: 115, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(232,201,122,.35)', transform: [{ rotate: rot }] }} />
        <View pointerEvents="none" style={{ position: 'absolute', right: -30, top: ins.top + 50, width: 150, height: 150, borderRadius: 75, borderWidth: 1, borderColor: 'rgba(232,201,122,.18)' }} />
        <Image source={ART.kolam} pointerEvents="none" style={{ position: 'absolute', left: -26, bottom: -26, width: 110, height: 110, opacity: 0.12 }} resizeMode="contain" />
        </View>
        {shown === 'customer'
          ? <Animated.View style={{ flex: 1, opacity: form, transform: [{ translateY: form.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}><SignIn side="customer" onBack={back} navigation={navigation} /></Animated.View>
          : (
            <Animated.View style={{ flex: 1, opacity: doorFade, transform: [{ translateY: slideTop }] }}>
              <Pressable onPress={() => choose('customer')} disabled={!!side} style={{ flex: 1, paddingTop: ins.top + 14, paddingHorizontal: 24, paddingBottom: 22, justifyContent: 'space-between' }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Pressable onPress={() => navigation.goBack()} hitSlop={10}><Ionicons name="arrow-back" size={22} color={C.goldSoft} /></Pressable>
                  <Logo light size={22} />
                  <View style={{ width: 22 }} />
                </Row>
                <View>
                  <Text style={{ fontFamily: F.label, fontSize: 13, letterSpacing: 2.5, color: C.goldSoft }}>I'M A</Text>
                  <Text style={{ fontFamily: F.head, fontSize: 46, lineHeight: 52, color: C.onDark }}>Customer</Text>
                  <Text style={{ fontFamily: F.body, fontSize: 15, color: C.onDarkMute, marginTop: 4 }}>Order rice, track deliveries, pay your way</Text>
                </View>
                <Row style={{ justifyContent: 'flex-end' }}><DoorArrow dark /></Row>
              </Pressable>
            </Animated.View>
          )}
      </Animated.View>

      {/* gold seam */}
      <Animated.View style={{ height: open.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), backgroundColor: C.gold, opacity: enter }} />

      {/* Agent door */}
      <Animated.View style={{ flex: botFlex, overflow: 'hidden', backgroundColor: C.bg, opacity: enter }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
          <Image source={ART.kolam} style={{ position: 'absolute', right: -30, top: -30, width: 130, height: 130, opacity: 0.1 }} resizeMode="contain" />
        </View>
        {shown === 'agent'
          ? <Animated.View style={{ flex: 1, opacity: form, transform: [{ translateY: form.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}><SignIn side="agent" onBack={back} navigation={navigation} /></Animated.View>
          : (
            <Animated.View style={{ flex: 1, opacity: doorFade, transform: [{ translateY: slideBot }] }}>
              <Pressable onPress={() => choose('agent')} disabled={!!side} style={{ flex: 1, paddingHorizontal: 24, paddingTop: 22, paddingBottom: ins.bottom + 18, justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ fontFamily: F.label, fontSize: 13, letterSpacing: 2.5, color: C.gold }}>I'M A SHAMBHAVI</Text>
                  <Text style={{ fontFamily: F.head, fontSize: 46, lineHeight: 52, color: C.maroon }}>Agent</Text>
                  <Text style={{ fontFamily: F.body, fontSize: 15, color: C.mute, marginTop: 4 }}>Add shops and track their approvals</Text>
                </View>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Pressable onPress={() => navigation.navigate('Login', { staff: true })} hitSlop={10} style={{ paddingVertical: 6 }}>
                    <Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.mute }}>Admin, Godown or Delivery <Text style={{ color: C.gold }}>→</Text></Text>
                  </Pressable>
                  <DoorArrow />
                </Row>
              </Pressable>
            </Animated.View>
          )}
      </Animated.View>
    </View>
  );
}

function DoorArrow({ dark }: { dark?: boolean }) {
  const nudge = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(nudge, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      Animated.timing(nudge, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      Animated.delay(900),
    ])).start();
  }, []);
  return (
    <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? C.gold : 'transparent', borderWidth: dark ? 0 : 1, borderColor: C.maroon }}>
      <Animated.View style={{ transform: [{ translateX: nudge.interpolate({ inputRange: [0, 1], outputRange: [-3, 4] }) }] }}>
        <Ionicons name="arrow-forward" size={22} color={C.maroon} />
      </Animated.View>
    </View>
  );
}

/* The form inside an opened door. Customer = maroon, Agent = cream. */
function SignIn({ side, onBack, navigation }: { side: Side; onBack: () => void; navigation: any }) {
  const ins = useSafeAreaInsets();
  const dark = side === 'customer';
  const [val, setVal] = useState('');
  const [msg, setMsg] = useState<LoginMsg>(null);
  const [sending, setSending] = useState(false);
  const [focus, setFocus] = useState(false);
  const ref = useRef<any>(null);
  // preventScroll: focusing must not scroll the door sideways on web.
  useEffect(() => { const t = setTimeout(() => { const el = ref.current; if (Platform.OS === 'web' && el?.focus) el.focus({ preventScroll: true }); else el?.focus?.(); }, 60); return () => clearTimeout(t); }, []);
  const ok = (dark ? val.length === 10 : val.trim().length >= 3) && !sending;
  const ink = dark ? C.onDark : C.maroon, sub = dark ? C.onDarkMute : C.mute, accent = dark ? C.goldSoft : C.gold;

  const send = () => {
    if (!ok) return;
    setMsg(null);
    if (!dark) return go('agent', val.trim().toUpperCase(), { phone: '', role: 'agent', identifier: val.trim().toUpperCase() });
    go('customer', val, { phone: val, role: 'customer', identifier: val });
  };
  const go = (role: Role, identifier: string, params: any) => {
    setSending(true);
    requestOtp(role, identifier)
      .then(sent => navigation.navigate('Otp', { ...params, sent }))
      .catch((e: ApiError) => setMsg(
        e.status === 404 ? (role === 'agent'
          ? { icon: 'alert-circle', title: 'Agent ID not found', body: 'Check the ID on your joining letter, or ask the admin.' }
          : { icon: 'person-add-outline', title: 'This number is not registered', body: 'Ask a Shambhavi agent to create your account. You can log in once the admin approves it.' })
        : e.status === 403 && /approval/.test(e.message) ? { icon: 'time-outline', title: 'Waiting for approval', body: "Your account is with the admin. Your agent will let you know once it's approved." }
        : e.status === 403 ? { icon: 'lock-closed', title: role === 'agent' ? 'This Agent ID is switched off' : "Your account isn't active", body: role === 'agent' ? 'Please contact the admin.' : 'Please contact your agent or call the mill.' }
        : { icon: 'alert-circle', title: e.status === 429 ? 'Please wait' : e.status === 0 ? 'No internet' : 'Could not send the code', body: e.message }))
      .finally(() => setSending(false));
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: ins.top + 14, paddingHorizontal: 24, paddingBottom: ins.bottom + 24 }} keyboardShouldPersistTaps="handled">
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable onPress={onBack} hitSlop={10}><Ionicons name="arrow-back" size={22} color={dark ? C.goldSoft : C.maroon} /></Pressable>
          <Logo light={dark} size={22} />
          <View style={{ width: 22 }} />
        </Row>

        <View style={{ marginTop: 44 }}>
          <Text style={{ fontFamily: F.label, fontSize: 13, letterSpacing: 2.5, color: accent }}>{dark ? 'CUSTOMER SIGN IN' : 'AGENT SIGN IN'}</Text>
          <Text style={{ fontFamily: F.head, fontSize: 36, lineHeight: 42, color: ink, marginTop: 4 }}>{dark ? 'Welcome back' : 'Your Agent ID'}</Text>
          <Text style={{ fontFamily: F.body, fontSize: 15, lineHeight: 22, color: sub, marginTop: 6 }}>
            {dark ? 'Use the number your Shambhavi agent registered for you.' : "We'll send a code to the mobile number registered with your ID."}
          </Text>
        </View>

        <Text style={{ fontFamily: F.label, fontSize: 12.5, letterSpacing: 1.6, color: sub, marginTop: 36 }}>{dark ? 'MOBILE NUMBER' : 'AGENT ID'}</Text>
        <Row gap={10} style={{ marginTop: 6, borderBottomWidth: focus ? 2 : 1, borderColor: focus ? accent : dark ? 'rgba(232,212,180,.4)' : C.line, paddingBottom: focus ? 7 : 8 }}>
          {dark ? <Text style={{ fontFamily: F.bodyMed, fontSize: 22, color: sub }}>+91</Text> : <Ionicons name="id-card-outline" size={22} color={accent} />}
          <TextInput
            ref={ref} value={val} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
            onChangeText={t => { setVal(dark ? t.replace(/\D/g, '') : t.toUpperCase().replace(/[^A-Z0-9]/g, '')); setMsg(null); }}
            keyboardType={dark ? 'phone-pad' : 'default'} autoCapitalize={dark ? 'none' : 'characters'} autoCorrect={false} maxLength={dark ? 10 : 8}
            placeholder={dark ? '98480 12345' : 'AG1'} placeholderTextColor={dark ? 'rgba(232,212,180,.35)' : '#C9B49A'}
            returnKeyType="go" enterKeyHint="go" onSubmitEditing={send}
            style={[{ flex: 1, fontFamily: F.bodyMed, fontSize: 22, letterSpacing: 1, color: ink, paddingVertical: 4 }, noOutline]}
          />
        </Row>

        {msg ? (
          <Row gap={12} style={{ alignItems: 'flex-start', padding: 14, borderRadius: R.md, marginTop: 18, backgroundColor: dark ? 'rgba(232,201,122,.14)' : C.goldSoft, borderWidth: dark ? 1 : 0, borderColor: 'rgba(232,201,122,.35)' }}>
            <Ionicons name={msg.icon} size={20} color={dark ? C.goldSoft : C.maroon} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: dark ? C.onDark : C.maroon }}>{msg.title}</Text>
              <Text style={{ fontFamily: F.body, fontSize: 13, lineHeight: 19, color: dark ? C.onDarkMute : C.maroon, marginTop: 2 }}>{msg.body}</Text>
            </View>
          </Row>
        ) : null}

        <View style={{ flex: 1, minHeight: 30 }} />
        <Btn title={sending ? 'Sending…' : dark ? 'Send OTP' : 'Continue'} icon="arrow-forward" variant={dark ? 'gold' : 'primary'} disabled={!ok} onPress={send} />
        <Text style={{ fontFamily: F.body, fontSize: 12, lineHeight: 18, color: sub, textAlign: 'center', marginTop: 16 }}>
          Preview: {dark ? 'use the number your agent registered' : 'use the Agent ID the admin gave you'}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const WELCOME_NAME: Record<Role, string> = { customer: 'Ramesh', agent: 'Agent', godown: 'Manjunath', delivery: 'Ravi', admin: 'Admin' };

export function Otp({ navigation, route }: any) {
  const { phone, role, identifier, sent: firstSent } = route.params as { phone: string; role: Role; identifier: string; sent: OtpSent };
  const [who, setWho] = useState<ServerUser | null>(null);
  const name = who?.name;
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<OtpSent>(firstSent);
  const [sentAt, setSentAt] = useState(Date.now());
  const [tick, setTick] = useState(Date.now());
  const [resending, setResending] = useState(false);
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(t); }, []);
  const gone = Math.floor((tick - sentAt) / 1000);
  const resendIn = Math.max(0, (sent?.resend_in ?? 30) - gone);
  const expiresIn = Math.max(0, (sent?.expires_in ?? 300) - gone);
  const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  const [err, setErr] = useState('');
  const [phase, setPhase] = useState<'enter' | 'verifying' | 'success'>('enter');
  const ref = useRef<any>(null);
  const whoRef = useRef<ServerUser | null>(null);
  const ins = useSafeAreaInsets();
  const nd = Platform.OS !== 'web';

  // Animations
  const shake = useRef(new Animated.Value(0)).current;
  const fill = useRef(Array.from({ length: 6 }, () => new Animated.Value(0))).current;
  const overlay = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const check = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;

  const doShake = () => {
    shake.setValue(0);
    Animated.sequence([10, -10, 8, -8, 4, 0].map(v => Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: nd }))).start();
  };

  const success = () => {
    setPhase('success');
    Animated.sequence([
      Animated.timing(overlay, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: nd }),
      Animated.parallel([
        Animated.spring(check, { toValue: 1, friction: 5, tension: 120, useNativeDriver: nd }),
        Animated.timing(ring, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: nd }),
        Animated.timing(words, { toValue: 1, duration: 450, delay: 180, useNativeDriver: nd }),
      ]),
      Animated.delay(650),
    ]).start(() => whoRef.current && finishLogin(whoRef.current));
  };

  const verify = (c = code) => {
    if (phase !== 'enter') return;
    if (c.length < 6) { setErr('Enter all 6 digits.'); doShake(); return; }
    setPhase('verifying');
    ref.current?.blur?.();
    // Boxes light up one by one while we verify
    Animated.stagger(70, fill.map(v => Animated.timing(v, { toValue: 1, duration: 180, useNativeDriver: false }))).start();
    verifyOtp(role, identifier, c)
      .then(async u => { await loadAll(); whoRef.current = u; setWho(u); success(); })
      .catch((e: ApiError) => {
        fill.forEach(v => v.setValue(0));
        setPhase('enter'); setErr(e.message); setCode(''); doShake();
        setTimeout(() => ref.current?.focus?.(), 50);
      });
  };

  const resend = () => {
    if (resendIn > 0 || resending || phase !== 'enter') return;
    setResending(true); setErr('');
    requestOtp(role, identifier)
      .then(r => { setSent(r); setSentAt(Date.now()); setTick(Date.now()); setCode(''); ref.current?.focus?.(); })
      .catch((e: ApiError) => setErr(e.message))
      .finally(() => setResending(false));
  };

  const busy = phase !== 'enter';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1, padding: 24, paddingTop: ins.top + 12 }}>
        <Pressable onPress={() => !busy && navigation.goBack()} hitSlop={10} style={{ marginBottom: 20 }}>
          <Ionicons name="arrow-back" size={24} color={C.maroon} />
        </Pressable>
        <Eyebrow>Verify</Eyebrow>
        <H1>Enter the code</H1>
        <P style={{ color: C.mute, marginTop: 8, marginBottom: sent?.test_code ? 16 : 28 }}>{sent?.test_code ? 'Code for' : 'Sent by SMS to'} {sent?.sent_to || (role === 'agent' ? maskPhone(phone) : `+91 ${digits10(phone).slice(0, 5)} ${digits10(phone).slice(5)}`)}</P>
        {sent?.test_code ? (
          <View style={{ marginBottom: 22, padding: 14, borderRadius: R.md, backgroundColor: C.bg2, borderWidth: 1, borderColor: C.line, borderStyle: 'dashed' }}>
            <Text style={{ fontFamily: F.label, fontSize: 10.5, letterSpacing: 1.6, color: C.gold }}>TEST MODE · SMS NOT CONNECTED YET</Text>
            <Row style={{ marginTop: 6, alignItems: 'baseline', gap: 8 }}>
              <Text style={{ fontFamily: F.body, fontSize: 13, color: C.mute }}>Your code is</Text>
              <Text selectable style={{ fontFamily: F.head, fontSize: 26, letterSpacing: 4, color: C.maroon }}>{sent.test_code}</Text>
            </Row>
            <Small>A new code every time. It works once, for 5 minutes.</Small>
          </View>
        ) : null}
        <Pressable onPress={() => !busy && ref.current?.focus()}>
          <Animated.View style={{ flexDirection: 'row', gap: 10, transform: [{ translateX: shake }] }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <Animated.View key={i} style={{
                flex: 1, height: 58, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
                borderColor: err ? C.red : busy ? C.gold : i === code.length ? C.gold : C.line,
                backgroundColor: fill[i].interpolate({ inputRange: [0, 1], outputRange: [C.card, C.gold] }),
                transform: [{ scale: fill[i].interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.08, 1] }) }],
              }}>
                <Text style={{ fontFamily: F.head, fontSize: 24, color: busy ? C.maroon : C.ink }}>{code[i] ?? ''}</Text>
              </Animated.View>
            ))}
          </Animated.View>
        </Pressable>
        <TextInput
          ref={ref} autoFocus value={code} keyboardType="number-pad" maxLength={6} editable={!busy}
          returnKeyType="done" enterKeyHint="done" onSubmitEditing={() => verify()}
          onChangeText={t => { const c = t.replace(/\D/g, ''); setCode(c); setErr(''); if (c.length === 6) verify(c); }}
          style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
        />
        {err ? <Text style={{ fontFamily: F.body, color: C.red, marginTop: 12 }}>{err}</Text> : null}
        <Btn title={busy ? 'Verifying…' : 'Verify and continue'} icon={busy ? 'shield-checkmark-outline' : undefined} disabled={code.length < 6 && !busy} onPress={() => verify()} style={{ marginTop: 28 }} />
        <Small style={{ textAlign: 'center', marginTop: 16, color: expiresIn ? C.mute : C.red }}>{expiresIn ? `Code expires in ${mmss(expiresIn)}` : 'This code has expired. Ask for a new one.'}</Small>
        <Row style={{ justifyContent: 'center', marginTop: 8 }}>
          <Small>Didn't get it? </Small>
          <Pressable onPress={resend} disabled={resendIn > 0 || resending || busy} hitSlop={8}>
            <Text style={{ fontFamily: F.bodySemi, fontSize: 12.5, color: resendIn > 0 || resending ? C.mute : C.gold }}>
              {resending ? 'Sending…' : resendIn > 0 ? `Resend in ${mmss(resendIn)}` : 'Resend code'}
            </Text>
          </Pressable>
        </Row>
      </View>

      {phase === 'success' ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', inset: 0, left: 0, right: 0, top: 0, bottom: 0, opacity: overlay, alignItems: 'center', justifyContent: 'center' } as any}>
          <LinearGradient colors={[C.maroon2, C.maroon]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <Image source={ART.kolam} style={{ position: 'absolute', top: ins.top + 30, left: 20, width: 70, height: 70, opacity: 0.25 }} resizeMode="contain" />
          <Image source={ART.kolam} style={{ position: 'absolute', bottom: ins.bottom + 30, right: 20, width: 70, height: 70, opacity: 0.25, transform: [{ scale: -1 }] }} resizeMode="contain" />
          <View style={{ width: 200, height: 200, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View style={{ position: 'absolute', width: 200, height: 200, borderRadius: 100, borderWidth: 1.5, borderColor: C.gold,
              opacity: ring.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.9, 0.5, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.35] }) }] }} />
            <Animated.View style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(232,201,122,.5)',
              transform: [{ rotate: ring.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }] }} />
            <Animated.View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center',
              transform: [{ scale: check.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }], opacity: check.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }) }}>
              <Ionicons name="checkmark" size={58} color={C.maroon} />
            </Animated.View>
          </View>
          <Animated.View style={{ alignItems: 'center', marginTop: 18, opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
            <Text style={{ fontFamily: F.label, fontSize: 11.5, letterSpacing: 2.5, color: C.goldSoft }}>VERIFIED</Text>
            <Text style={{ fontFamily: F.head, fontSize: 30, color: C.onDark, marginTop: 6 }}>Welcome, {name ? name.split(' ')[0] : WELCOME_NAME[role]}</Text>
            <Ornament color={C.gold} />
            <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.onDarkMute }}>
              {role === 'customer' ? 'Setting up your store…' : 'Opening your workspace…'}
            </Text>
          </Animated.View>
          <View style={{ position: 'absolute', bottom: ins.bottom + 36 }}><Logo light size={22} /></View>
        </Animated.View>
      ) : null}
    </View>
  );
}

// Used by staff role homes until their screens are built.
export function Soon({ title }: { title: string }) {
  const logout = useStore(s => s.logout);
  return (
    <LinearGradient colors={[C.bg, C.bg2]} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
      <Image source={ART.kolam} style={{ width: 90, height: 90, opacity: 0.8, marginBottom: 14 }} resizeMode="contain" />
      <H2 style={{ textAlign: 'center' }}>{title}</H2>
      <Ornament />
      <P style={{ textAlign: 'center', color: C.mute }}>These screens are coming in this week's build.</P>
      <Btn title="Log out" variant="outline" onPress={logout} style={{ marginTop: 22 }} />
    </LinearGradient>
  );
}

// Shown instead of the app when a logged-in customer is put on hold or loses approval.
export function AccountHold() {
  const { logout, customers, me, agents } = useStore();
  const c = customers.find(x => x.id === me);
  const a = agents.find(x => x.id === c?.agentId);
  return (
    <LinearGradient colors={[C.bg, C.bg2]} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
      <View style={{ width: 86, height: 86, borderRadius: 43, backgroundColor: C.maroon, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
        <Ionicons name="lock-closed" size={36} color={C.goldSoft} />
      </View>
      <H2 style={{ textAlign: 'center' }}>Your account is on hold</H2>
      <Ornament />
      <P style={{ textAlign: 'center', color: C.mute }}>You can't place orders right now. Please call the mill{a ? ` or your agent ${a.name} (${a.phone})` : ''} to sort this out.</P>
      <Btn title="Log out" variant="outline" onPress={logout} style={{ marginTop: 22 }} />
    </LinearGradient>
  );
}
