// Notification bell and list, shared by every role.
import React, { useMemo } from 'react';
import { View, Text, Pressable, Platform, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R } from '../theme';
import { Empty, IconBtn, Row, Screen, Small, fmtDate } from '../ui';
import { isMine, useStore } from '../store';
import { useAppInfo } from '../api';

export function useMyNotes() {
  const { notes, role, me } = useStore();
  return useMemo(() => notes.filter(n => isMine(n, role, me)), [notes, role, me]);
}

export function Bell({ navigation }: { navigation: any }) {
  const unread = useMyNotes().filter(n => !n.read).length;
  return (
    <Row gap={4}>
      <SwitchUser />
      <IconBtn name="notifications-outline" onPress={() => navigation.navigate('Notifications')} badge={unread || undefined} />
    </Row>
  );
}

/** Test mode only: a button on every screen's header to log out and pick another test person. */
export function SwitchUser() {
  const testMode = useAppInfo(s => s.testMode);
  const logout = useStore(s => s.logout);
  if (!testMode) return null;
  const ask = () => {
    if (Platform.OS === 'web') { if (globalThis.confirm?.('Switch to another user?') ?? true) logout(); return; }
    Alert.alert('Switch user?', 'You will go back to the test logins.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Switch', onPress: logout }]);
  };
  return (
    <Pressable onPress={ask} hitSlop={6} accessibilityLabel="Switch user"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 32, borderRadius: R.pill, borderWidth: 1, borderColor: C.gold, backgroundColor: pressed ? C.bg2 : C.bg })}>
      <Ionicons name="swap-horizontal" size={15} color={C.maroon} />
      <Text style={{ fontFamily: F.bodySemi, fontSize: 12, color: C.maroon }}>Switch</Text>
    </Pressable>
  );
}

export function NotificationsScreen({ navigation }: any) {
  const list = useMyNotes();
  const { readNote, readAll } = useStore();
  const unread = list.filter(n => !n.read).length;
  if (!list.length) return <Screen><Empty icon="notifications-outline" title="No notifications yet" sub="Updates about orders, payments and approvals will show up here." /></Screen>;
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <Small>{unread ? `${unread} new` : 'All read'}</Small>
        {unread ? <Pressable onPress={readAll} hitSlop={8}><Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.gold }}>Mark all as read</Text></Pressable> : null}
      </Row>
      <View style={{ borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, overflow: 'hidden' }}>
        {list.map((n, i) => (
          <Pressable key={n.id} onPress={() => { readNote(n.id); if (n.link) navigation.navigate(n.link.screen, n.link.params); }}
            style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 14, borderTopWidth: i ? 1 : 0, borderColor: C.line, backgroundColor: pressed ? C.bg2 : n.read ? C.card : C.bg })}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: n.read ? C.bg2 : C.maroon, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={n.icon as any} size={18} color={n.read ? C.maroon : C.goldSoft} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: n.read ? F.bodyMed : F.bodySemi, fontSize: 14.5, color: C.ink }}>{n.title}</Text>
              <Text style={{ fontFamily: F.body, fontSize: 13, lineHeight: 19, color: C.mute, marginTop: 2 }}>{n.body}</Text>
              <Small style={{ fontSize: 11.5, marginTop: 4 }}>{fmtDate(n.at)}</Small>
            </View>
            {!n.read ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.gold, marginTop: 6 }} /> : n.link ? <Ionicons name="chevron-forward" size={16} color={C.mute} style={{ marginTop: 10 }} /> : null}
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}
