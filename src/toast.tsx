// "Added to cart" pop-up: slides down under the header, shows the bag, and offers View cart.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R } from './theme';
import { productById } from './data';
import { useStore } from './store';
import { useSync } from './api';

export function CartToast({ onViewCart }: { onViewCart: () => void }) {
  const toast = useStore(s => s.toast);
  const hide = useStore(s => s.hideToast);
  const ins = useSafeAreaInsets();
  const y = useRef(new Animated.Value(0)).current;
  const tick = useRef(new Animated.Value(0)).current;
  const nd = Platform.OS !== 'web';

  useEffect(() => {
    if (!toast) return;
    y.setValue(0); tick.setValue(0);
    Animated.parallel([
      Animated.spring(y, { toValue: 1, friction: 7, tension: 90, useNativeDriver: nd }),
      Animated.spring(tick, { toValue: 1, friction: 4, tension: 140, delay: 120, useNativeDriver: nd }),
    ]).start();
    const t = setTimeout(() => {
      Animated.timing(y, { toValue: 0, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: nd }).start(() => hide());
    }, 2200);
    return () => clearTimeout(t);
  }, [toast?.id]);

  if (!toast) return null;
  const p = productById(toast.productId);
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute', left: 0, right: 0, top: ins.top + 66, zIndex: 100, alignItems: 'center',
        opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }, { scale: y.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
      }}>
      <View style={{
        flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.maroon, borderRadius: R.pill,
        paddingLeft: 6, paddingRight: 6, height: 44, maxWidth: '92%', borderWidth: 1, borderColor: 'rgba(232,201,122,.45)',
        shadowColor: C.maroon, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8,
      }}>
        <Animated.View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', transform: [{ scale: tick }] }}>
          <Ionicons name="checkmark" size={18} color={C.maroon} />
        </Animated.View>
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bodyMed, fontSize: 13.5, color: C.onDark }}>
          {p.name} <Text style={{ color: C.goldSoft }}>{toast.kg} kg</Text> added
        </Text>
        <Pressable onPress={() => { hide(); onViewCart(); }} hitSlop={8} style={{ backgroundColor: 'rgba(232,201,122,.16)', borderRadius: R.pill, paddingHorizontal: 12, height: 32, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.bodySemi, fontSize: 12.5, color: C.goldSoft }}>View</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

/** Shows when changes can't be saved (no internet) or the server refused one. */
export function SyncBanner() {
  const { status, message } = useSync();
  const ins = useSafeAreaInsets();
  if (status !== 'offline' && status !== 'error') return null;
  const off = status === 'offline';
  return (
    <Pressable onPress={() => !off && useSync.setState({ status: 'ok', message: '' })}
      style={{ position: 'absolute', left: 12, right: 12, top: ins.top + 8, zIndex: 50, flexDirection: 'row', alignItems: 'center', gap: 10,
        paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: off ? '#5B4A2E' : '#8A1C1C' }}>
      <Ionicons name={off ? 'cloud-offline-outline' : 'alert-circle'} size={20} color="#fff" />
      <Text style={{ flex: 1, color: '#fff', fontFamily: F.bodyMed, fontSize: 13, lineHeight: 18 }}>{message || (off ? 'No internet. Saving when you are back online.' : 'Not saved.')}</Text>
      {!off ? <Ionicons name="close" size={18} color="#fff" /> : null}
    </Pressable>
  );
}
