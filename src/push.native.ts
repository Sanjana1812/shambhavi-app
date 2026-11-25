// Firebase project: shambhavi-455bd (google-services.json).
// Phone notifications (Android app): ask permission, give the server this phone's address,
// show notifications while the app is open, and open the right screen when one is tapped.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

let myToken: string | null = null;
let openScreen: (screen: string, params?: any) => void = () => {};

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export function onNotificationTap(go: (screen: string, params?: any) => void) {
  openScreen = go;
  const handle = (r: Notifications.NotificationResponse | null) => {
    const d: any = r?.notification.request.content.data ?? {};
    let params: any;
    try { params = typeof d.params === 'string' ? JSON.parse(d.params) : d.params; } catch { params = undefined; }
    if (r) openScreen(d.screen || 'Notifications', params);
  };
  Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}

/** Returns this phone's notification address, or null if the person said no or it isn't set up. */
export async function getPushToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Orders and deliveries',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
        lightColor: '#B8923F',
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    myToken = (await Notifications.getDevicePushTokenAsync()).data as string;
    return myToken;
  } catch {
    return null; // e.g. Firebase not connected in this build yet
  }
}
export const currentPushToken = () => myToken;
