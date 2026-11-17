import React, { useRef, useState } from 'react';
import { View, Text, Image, Pressable, TextInput, KeyboardAvoidingView, Platform, ScrollView, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R } from '../theme';
import { Btn, Eyebrow, Field, H1, H2, Logo, Ornament, P, Row, Small } from '../ui';
import { PRODUCTS, ART, digits10 } from '../data';
import { Role, useStore, findAgent, findCustomerByPhone, maskPhone } from '../store';

export function Welcome({ navigation }: any) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: ins.top + 20, paddingBottom: ins.bottom + 24, paddingHorizontal: 24 }}>
        <Row style={{ justifyContent: 'center' }}><Logo size={30} /></Row>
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
        <Btn title="Customer login" icon="arrow-forward" onPress={() => navigation.navigate('Login', { tab: 'customer' })} />
        <Btn title="Agent login" icon="id-card-outline" variant="outline" onPress={() => navigation.navigate('Login', { tab: 'agent' })} style={{ marginTop: 12 }} />
        <Pressable onPress={() => navigation.navigate('Login', { staff: true })} style={{ alignSelf: 'center', marginTop: 16, padding: 6 }}>
          <Text style={{ fontFamily: F.bodyMed, color: C.mute, fontSize: 13.5 }}>Admin, Godown or Delivery <Text style={{ color: C.gold }}>→</Text></Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const STAFF_ROLES: { role: Role; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { role: 'godown', label: 'Godown', icon: 'cube-outline' },
  { role: 'delivery', label: 'Delivery', icon: 'bicycle-outline' },
  { role: 'admin', label: 'Admin', icon: 'shield-checkmark-outline' },
];

type LoginMsg = { icon: keyof typeof Ionicons.glyphMap; title: string; body: string } | null;

export function Login({ navigation, route }: any) {
  const staff = !!route.params?.staff;
  const [tab, setTab] = useState<'customer' | 'agent'>(route.params?.tab ?? 'customer');
  const [phone, setPhone] = useState('');
  const [agentId, setAgentId] = useState('');
  const [role, setRole] = useState<Role>(staff ? 'godown' : 'customer');
  const [msg, setMsg] = useState<LoginMsg>(null);
  const ins = useSafeAreaInsets();
  const isAgent = !staff && tab === 'agent';
  const ok = isAgent ? agentId.trim().length >= 3 : phone.length === 10;

  const send = () => {
    if (!ok) return;
    setMsg(null);
    if (staff) return navigation.navigate('Otp', { phone, role });
    if (isAgent) {
      const a = findAgent(agentId);
      if (!a) return setMsg({ icon: 'alert-circle', title: 'Agent ID not found', body: 'Check the ID on your joining letter, or ask the admin.' });
      if (!a.active) return setMsg({ icon: 'lock-closed', title: 'This Agent ID is deactivated', body: 'Please contact the admin to activate your account.' });
      return navigation.navigate('Otp', { phone: a.phone, role: 'agent', id: a.id, name: a.name });
    }
    const c = findCustomerByPhone(phone);
    if (!c) return setMsg({ icon: 'person-add-outline', title: 'This number is not registered', body: 'Ask a Shambhavi agent to create your account. You can log in once the admin approves it.' });
    if (c.approval === 'Pending') return setMsg({ icon: 'time-outline', title: 'Waiting for approval', body: `Your account (${c.code}) is with the admin for approval. Your agent will let you know once it's approved.` });
    if (c.approval === 'Rejected') return setMsg({ icon: 'close-circle-outline', title: "Your account wasn't approved", body: `${c.rejectReason ? c.rejectReason + '. ' : ''}Please contact your agent.` });
    if (c.status !== 'Active') return setMsg({ icon: 'lock-closed', title: 'Your account is on hold', body: 'Please call the mill to sort this out.' });
    navigation.navigate('Otp', { phone, role: 'customer', id: c.id, name: c.owner.split(' ')[0] });
  };

  const TabBtn = (k: 'customer' | 'agent', label: string, icon: keyof typeof Ionicons.glyphMap) => (
    <Pressable key={k} onPress={() => { setTab(k); setMsg(null); }} style={{ flex: 1, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', height: 44, borderRadius: R.pill, backgroundColor: tab === k ? C.maroon : 'transparent' }}>
      <Ionicons name={icon} size={16} color={tab === k ? C.goldSoft : C.mute} />
      <Text style={{ fontFamily: F.bodyMed, fontSize: 14, color: tab === k ? C.bg : C.mute }}>{label}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: ins.top + 12, paddingBottom: ins.bottom + 30 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ marginBottom: 20 }}>
          <Ionicons name="arrow-back" size={24} color={C.maroon} />
        </Pressable>

        {!staff ? (
          <Row gap={4} style={{ padding: 4, borderRadius: R.pill, backgroundColor: C.bg2, marginBottom: 26 }}>
            {TabBtn('customer', 'Customer', 'storefront-outline')}
            {TabBtn('agent', 'Agent', 'id-card-outline')}
          </Row>
        ) : null}

        <Eyebrow>{staff ? 'Staff sign in' : isAgent ? 'Agent sign in' : 'Customer sign in'}</Eyebrow>
        <H1>{staff ? 'Sign in to work' : isAgent ? 'Enter your Agent ID' : 'Enter your mobile number'}</H1>
        <P style={{ color: C.mute, marginTop: 8, marginBottom: 26 }}>
          {staff ? 'Use the number your admin registered for you.'
            : isAgent ? "We'll send a code to the mobile number registered with your ID."
            : 'Use the number your Shambhavi agent registered for you.'}
        </P>

        {staff ? (
          <View style={{ marginBottom: 18 }}>
            <Text style={{ fontFamily: F.label, fontSize: 12, color: C.mute, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }}>I am</Text>
            <Row gap={10}>
              {STAFF_ROLES.map(r => (
                <Pressable key={r.role} onPress={() => setRole(r.role)} style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: R.md, borderWidth: 1, borderColor: role === r.role ? C.maroon : C.line, backgroundColor: role === r.role ? C.maroon : C.card }}>
                  <Ionicons name={r.icon} size={22} color={role === r.role ? C.goldSoft : C.gold} />
                  <Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: role === r.role ? C.bg : C.ink }}>{r.label}</Text>
                </Pressable>
              ))}
            </Row>
          </View>
        ) : null}

        {isAgent ? (
          <Field key="agent" label="Agent ID" icon="id-card-outline" autoCapitalize="characters" autoCorrect={false} maxLength={8} value={agentId}
            onChangeText={t => { setAgentId(t.toUpperCase().replace(/[^A-Z0-9]/g, '')); setMsg(null); }} placeholder="AG1" autoFocus
            returnKeyType="go" enterKeyHint="go" onSubmitEditing={send} />
        ) : (
          <Field key="phone" label="Mobile number" prefix="+91" keyboardType="phone-pad" maxLength={10} value={phone}
            onChangeText={t => { setPhone(t.replace(/\D/g, '')); setMsg(null); }} placeholder="98480 12345" autoFocus
            returnKeyType="go" enterKeyHint="go" onSubmitEditing={send} />
        )}

        {msg ? (
          <Row gap={12} style={{ alignItems: 'flex-start', padding: 14, borderRadius: R.md, backgroundColor: C.goldSoft, marginBottom: 6 }}>
            <Ionicons name={msg.icon} size={20} color={C.maroon} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 14, color: C.maroon }}>{msg.title}</Text>
              <Text style={{ fontFamily: F.body, fontSize: 13, lineHeight: 19, color: C.maroon, marginTop: 2 }}>{msg.body}</Text>
            </View>
          </Row>
        ) : null}

        <Btn title={isAgent ? 'Continue' : 'Send OTP'} disabled={!ok} onPress={send} style={{ marginTop: 8 }} />

        {!staff ? (
          <Pressable onPress={() => navigation.navigate('Login', { staff: true })} style={{ alignSelf: 'center', marginTop: 20, padding: 6 }}>
            <Text style={{ fontFamily: F.bodyMed, color: C.mute, fontSize: 13.5 }}>Admin, Godown or Delivery? <Text style={{ color: C.gold }}>Staff login →</Text></Text>
          </Pressable>
        ) : null}

        <View style={{ marginTop: 26, padding: 14, borderRadius: R.md, backgroundColor: C.bg2 }}>
          <Small>
            <Text style={{ fontFamily: F.bodySemi, color: C.maroon }}>Preview tip: </Text>
            {staff ? 'enter any 10-digit number. ' : isAgent ? 'try AG1 to AG4. AG5 is deactivated. '
              : 'approved 98480 12345 · pending 97311 44556 · rejected 90190 33445. '}
            The OTP is 123456.
          </Small>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const WELCOME_NAME: Record<Role, string> = { customer: 'Ramesh', agent: 'Agent', godown: 'Manjunath', delivery: 'Ravi', admin: 'Admin' };

export function Otp({ navigation, route }: any) {
  const { phone, role, id, name } = route.params as { phone: string; role: Role; id?: string; name?: string };
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [phase, setPhase] = useState<'enter' | 'verifying' | 'success'>('enter');
  const ref = useRef<any>(null);
  const login = useStore(s => s.login);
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
    ]).start(() => login(role, phone, id));
  };

  const verify = (c = code) => {
    if (phase !== 'enter') return;
    if (c.length < 6) { setErr('Enter all 6 digits.'); doShake(); return; }
    setPhase('verifying');
    ref.current?.blur?.();
    // Boxes light up one by one while we verify
    Animated.stagger(70, fill.map(v => Animated.timing(v, { toValue: 1, duration: 180, useNativeDriver: false }))).start();
    setTimeout(() => {
      if (c === '123456') success();
      else {
        fill.forEach(v => v.setValue(0));
        setPhase('enter'); setErr('That code is not right. Try again.'); setCode(''); doShake();
        setTimeout(() => ref.current?.focus?.(), 50);
      }
    }, 900);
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
        <P style={{ color: C.mute, marginTop: 8, marginBottom: 28 }}>Sent by SMS to {role === 'agent' ? maskPhone(phone) : `+91 ${digits10(phone).slice(0, 5)} ${digits10(phone).slice(5)}`}</P>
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
        <Row style={{ justifyContent: 'center', marginTop: 18 }}>
          <Small>Didn't get it? </Small>
          <Pressable><Text style={{ fontFamily: F.bodyMed, fontSize: 12.5, color: C.gold }}>Resend in 0:30</Text></Pressable>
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
