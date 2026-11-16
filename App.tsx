import React from 'react';
import { View, Platform, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { CartToast } from './src/toast';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PlayfairDisplay_500Medium } from '@expo-google-fonts/playfair-display/500Medium';
import { PlayfairDisplay_500Medium_Italic } from '@expo-google-fonts/playfair-display/500Medium_Italic';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold';
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Jost_500Medium } from '@expo-google-fonts/jost/500Medium';
import { Jost_600SemiBold } from '@expo-google-fonts/jost/600SemiBold';
import { C, F } from './src/theme';
import { useStore } from './src/store';
import { Welcome, Login, Otp, Soon } from './src/screens/auth';
import { Home, Products, Cart, Checkout, OrderPlaced, ShopHeader } from './src/screens/shop';
import { ProductDetail } from './src/screens/product';
import { Orders, OrderDetail, Invoice } from './src/screens/orders';
import { AgentHeader, AgentToday, AgentDelivery, AgentDeliver, AgentDelivered, AgentCash, AgentProfile } from './src/screens/delivery';
import { Account, Dues, Payments, Invoices, Notifications, PayDues, Gateway } from './src/screens/account';

const Stack = createNativeStackNavigator();
const navRef = createNavigationContainerRef<any>();
const Tab = createBottomTabNavigator();

const navTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, card: C.bg, text: C.ink, primary: C.maroon, border: C.line } };
const stackHeader = {
  headerStyle: { backgroundColor: C.bar },
  headerShadowVisible: false,
  headerTintColor: C.maroon,
  headerTitleStyle: { fontFamily: F.head, fontSize: 19, color: C.ink },
  headerBackTitleVisible: false,
  contentStyle: { backgroundColor: C.bg },
} as const;

const TAB_ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Home: ['home', 'home-outline'],
  Products: ['grid', 'grid-outline'],
  Orders: ['receipt', 'receipt-outline'],
  Account: ['person', 'person-outline'],
  Today: ['bicycle', 'bicycle-outline'],
  Cash: ['wallet', 'wallet-outline'],
  Profile: ['person', 'person-outline'],
};

function CustomerTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        header: props => <ShopHeader {...props} />,
        tabBarActiveTintColor: C.maroon,
        tabBarInactiveTintColor: C.mute,
        tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.line, height: Platform.OS === 'web' ? 76 : undefined, paddingTop: 8, paddingBottom: Platform.OS === 'web' ? 14 : undefined },
        tabBarLabelStyle: { fontFamily: F.bodyMed, fontSize: 11.5, marginTop: 2 },
        tabBarIcon: ({ focused, color }) => <Ionicons name={TAB_ICONS[route.name][focused ? 0 : 1]} size={22} color={color} />,
      })}>
      <Tab.Screen name="Home" component={Home} />
      <Tab.Screen name="Products" component={Products} options={{ title: 'Shop' }} />
      <Tab.Screen name="Orders" component={Orders} />
      <Tab.Screen name="Account" component={Account} />
    </Tab.Navigator>
  );
}

const tabBar = (route: any) => ({
  tabBarActiveTintColor: C.maroon,
  tabBarInactiveTintColor: C.mute,
  tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.line, height: Platform.OS === 'web' ? 76 : undefined, paddingTop: 8, paddingBottom: Platform.OS === 'web' ? 14 : undefined },
  tabBarLabelStyle: { fontFamily: F.bodyMed, fontSize: 11.5, marginTop: 2 },
  tabBarIcon: ({ focused, color }: any) => <Ionicons name={TAB_ICONS[route.name][focused ? 0 : 1]} size={22} color={color} />,
});

function AgentTabs() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({ header: () => <AgentHeader />, ...tabBar(route) })}>
      <Tab.Screen name="Today" component={AgentToday} />
      <Tab.Screen name="Cash" component={AgentCash} />
      <Tab.Screen name="Profile" component={AgentProfile} />
    </Tab.Navigator>
  );
}

function Root() {
  const role = useStore(s => s.role);
  if (!role)
    return (
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="Welcome" component={Welcome} />
        <Stack.Screen name="Login" component={Login} />
        <Stack.Screen name="Otp" component={Otp} />
      </Stack.Navigator>
    );
  if (role === 'customer')
    return (
      <Stack.Navigator screenOptions={stackHeader}>
        <Stack.Screen name="Tabs" component={CustomerTabs} options={{ headerShown: false }} />
        <Stack.Screen name="Product" component={ProductDetail} options={{ headerShown: false }} />
        <Stack.Screen name="Cart" component={Cart} options={{ title: 'Your cart' }} />
        <Stack.Screen name="Checkout" component={Checkout} />
        <Stack.Screen name="OrderPlaced" component={OrderPlaced} options={{ headerShown: false }} />
        <Stack.Screen name="OrderDetail" component={OrderDetail} options={{ title: 'Order details' }} />
        <Stack.Screen name="Invoice" component={Invoice} />
        <Stack.Screen name="Dues" component={Dues} options={{ title: 'Dues & credit' }} />
        <Stack.Screen name="PayDues" component={PayDues} options={{ title: 'Pay dues' }} />
        <Stack.Screen name="Gateway" component={Gateway} options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="Payments" component={Payments} options={{ title: 'Payment history' }} />
        <Stack.Screen name="Invoices" component={Invoices} />
        <Stack.Screen name="Notifications" component={Notifications} />
      </Stack.Navigator>
    );
  if (role === 'delivery')
    return (
      <Stack.Navigator screenOptions={stackHeader}>
        <Stack.Screen name="AgentTabs" component={AgentTabs} options={{ headerShown: false }} />
        <Stack.Screen name="Delivery" component={AgentDelivery} options={{ title: 'Delivery' }} />
        <Stack.Screen name="Deliver" component={AgentDeliver} options={{ title: 'Mark delivered' }} />
        <Stack.Screen name="Delivered" component={AgentDelivered} options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Navigator>
    );
  const titles = { godown: 'Godown in-charge', delivery: 'Delivery agent', admin: 'Admin' } as const;
  const RoleSoon = () => <Soon title={titles[role]} />;
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Staff" component={RoleSoon} />
    </Stack.Navigator>
  );
}

export default function App() {
  const [loaded, fontError] = useFonts({
    PlayfairDisplay_500Medium, PlayfairDisplay_500Medium_Italic, PlayfairDisplay_700Bold,
    Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Jost_500Medium, Jost_600SemiBold,
    ...Ionicons.font,
  });
  const role = useStore(s => s.role);
  // Never block the app on fonts: if they fail to load, render with system fonts.
  if (!loaded && !fontError)
    return <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.maroon} /></View>;
  // On a desktop browser, show the app in a phone-width column.
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? C.bg2 : C.bg, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 480 : undefined, backgroundColor: C.bg, overflow: 'hidden' }}>
          <NavigationContainer ref={navRef} theme={navTheme} key={role ?? 'out'}>
            <StatusBar style="dark" />
            <Root />
          </NavigationContainer>
          {role === 'customer' ? <CartToast onViewCart={() => navRef.isReady() && navRef.navigate('Cart')} /> : null}
        </View>
      </View>
    </SafeAreaProvider>
  );
}
