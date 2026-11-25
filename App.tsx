import React from 'react';
import { View, Platform, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { CartToast, SyncBanner } from './src/toast';
import { restoreLogin } from './src/api';
import { onNotificationTap } from './src/push';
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
import { Welcome, Login, Otp, Soon, AccountHold } from './src/screens/auth';
import { Home, Products, Cart, Checkout, OrderPlaced, ShopHeader } from './src/screens/shop';
import { ProductDetail } from './src/screens/product';
import { Orders, OrderDetail, Invoice } from './src/screens/orders';
import { RoleHeader, DeliveryToday, DeliveryDetail, DeliveryConfirm, DeliveryDone, DeliveryCash, DeliveryProfile } from './src/screens/delivery';
import { AgentHome, AgentCustomers, AgentCustomer, AddCustomer, CustomerAdded, AgentProfile } from './src/screens/agent';
import { AdminDashboard, AdminCustomers, AdminCustomer, AdminAgents, AgentForm, AdminMore, AdminOrders, AdminOrder } from './src/screens/admin';
import { AdminPayments, AdminCash, AdminReports, AdminStaff, StaffForm } from './src/screens/admin2';
import { NotificationsScreen } from './src/screens/notify';
import { AdminGodowns, GodownForm, StockReport, DayReport } from './src/screens/admin3';
import { GodownQueue, GodownOrder, GodownStock, GodownProfile } from './src/screens/godown';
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
  AgentHome: ['home', 'home-outline'],
  Customers: ['people', 'people-outline'],
  Me: ['person', 'person-outline'],
  Dashboard: ['grid', 'grid-outline'],
  Agents: ['id-card', 'id-card-outline'],
  More: ['menu', 'menu-outline'],
  Queue: ['layers', 'layers-outline'],
  Stock: ['cube', 'cube-outline'],
  GProfile: ['person', 'person-outline'],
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

function DeliveryTabs() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({ header: p => <RoleHeader navigation={p.navigation} />, ...tabBar(route) })}>
      <Tab.Screen name="Today" component={DeliveryToday} />
      <Tab.Screen name="Cash" component={DeliveryCash} />
      <Tab.Screen name="Profile" component={DeliveryProfile} />
    </Tab.Navigator>
  );
}

function AgentTabs() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({ header: p => <RoleHeader tag="AGENT" icon="id-card" navigation={p.navigation} />, ...tabBar(route) })}>
      <Tab.Screen name="AgentHome" component={AgentHome} options={{ title: 'Home' }} />
      <Tab.Screen name="Customers" component={AgentCustomers} />
      <Tab.Screen name="Me" component={AgentProfile} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

function AdminTabs() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({ header: p => <RoleHeader tag="ADMIN" icon="shield-checkmark" navigation={p.navigation} />, ...tabBar(route) })}>
      <Tab.Screen name="Dashboard" component={AdminDashboard} />
      <Tab.Screen name="Orders" component={AdminOrders} />
      <Tab.Screen name="Customers" component={AdminCustomers} />
      <Tab.Screen name="Agents" component={AdminAgents} />
      <Tab.Screen name="More" component={AdminMore} />
    </Tab.Navigator>
  );
}

function GodownTabs() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({ header: p => <RoleHeader tag="GODOWN" icon="cube" navigation={p.navigation} />, ...tabBar(route) })}>
      <Tab.Screen name="Queue" component={GodownQueue} />
      <Tab.Screen name="Stock" component={GodownStock} options={{ title: 'Stock' }} />
      <Tab.Screen name="GProfile" component={GodownProfile} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

function Root() {
  const role = useStore(s => s.role);
  const myCust = useStore(s => (s.role === 'customer' ? s.customers.find(c => c.id === s.me) : undefined));
  if (!role)
    return (
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="Welcome" component={Welcome} />
        <Stack.Screen name="Login" component={Login} />
        <Stack.Screen name="Otp" component={Otp} />
      </Stack.Navigator>
    );
  if (role === 'customer' && (!myCust || myCust.status !== 'Active' || myCust.approval !== 'Approved')) return <AccountHold />;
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
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
      </Stack.Navigator>
    );
  if (role === 'delivery')
    return (
      <Stack.Navigator screenOptions={stackHeader}>
        <Stack.Screen name="DeliveryTabs" component={DeliveryTabs} options={{ headerShown: false }} />
        <Stack.Screen name="Delivery" component={DeliveryDetail} options={{ title: 'Delivery' }} />
        <Stack.Screen name="Invoice" component={Invoice} />
        <Stack.Screen name="Deliver" component={DeliveryConfirm} options={{ title: 'Mark delivered' }} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Delivered" component={DeliveryDone} options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Navigator>
    );
  if (role === 'agent')
    return (
      <Stack.Navigator screenOptions={stackHeader}>
        <Stack.Screen name="AgentTabs" component={AgentTabs} options={{ headerShown: false }} />
        <Stack.Screen name="AddCustomer" component={AddCustomer} options={{ title: 'Add customer' }} />
        <Stack.Screen name="CustomerAdded" component={CustomerAdded} options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="AgentCustomer" component={AgentCustomer} options={{ title: 'Customer' }} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
      </Stack.Navigator>
    );
  if (role === 'admin')
    return (
      <Stack.Navigator screenOptions={stackHeader}>
        <Stack.Screen name="AdminTabs" component={AdminTabs} options={{ headerShown: false }} />
        <Stack.Screen name="AdminCustomer" component={AdminCustomer} options={{ title: 'Customer' }} />
        <Stack.Screen name="AdminOrder" component={AdminOrder} options={{ title: 'Order' }} />
        <Stack.Screen name="Invoice" component={Invoice} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="AgentForm" component={AgentForm} options={{ title: 'Agent' }} />
        <Stack.Screen name="AdminPayments" component={AdminPayments} options={{ title: 'Payments and dues' }} />
        <Stack.Screen name="AdminCash" component={AdminCash} options={{ title: 'Cash from delivery' }} />
        <Stack.Screen name="AdminReports" component={AdminReports} options={{ title: 'Reports' }} />
        <Stack.Screen name="AdminStaff" component={AdminStaff} options={{ title: 'Staff' }} />
        <Stack.Screen name="StaffForm" component={StaffForm} options={{ title: 'Staff' }} />
        <Stack.Screen name="AdminGodowns" component={AdminGodowns} options={{ title: 'Godowns' }} />
        <Stack.Screen name="GodownForm" component={GodownForm} options={{ title: 'Godown' }} />
        <Stack.Screen name="StockReport" component={StockReport} options={{ title: 'Stock Report' }} />
        <Stack.Screen name="DayReport" component={DayReport} options={{ title: 'Day Report' }} />
      </Stack.Navigator>
    );
  if (role === 'godown')
    return (
      <Stack.Navigator screenOptions={stackHeader}>
        <Stack.Screen name="GodownTabs" component={GodownTabs} options={{ headerShown: false }} />
        <Stack.Screen name="GodownOrder" component={GodownOrder} options={{ title: 'Order' }} />
        <Stack.Screen name="Invoice" component={Invoice} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
      </Stack.Navigator>
    );
  const titles: Record<string, string> = { godown: 'Godown in-charge' };
  const RoleSoon = () => <Soon title={titles[role]} />;
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Staff" component={RoleSoon} />
    </Stack.Navigator>
  );
}

export default function App() {
  React.useEffect(() => { restoreLogin(); }, []);
  // Tapping a phone notification opens that screen (once the person is logged in).
  React.useEffect(() => onNotificationTap((screen, params) => {
    const go = (tries = 0) => {
      if (navRef.isReady() && useStore.getState().role) { try { (navRef as any).navigate(screen, params); } catch { (navRef as any).navigate('Notifications'); } }
      else if (tries < 20) setTimeout(() => go(tries + 1), 500);
    };
    go();
  }), []);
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
          <SyncBanner />
          {role === 'customer' ? <CartToast onViewCart={() => navRef.isReady() && navRef.navigate('Cart')} /> : null}
        </View>
      </View>
    </SafeAreaProvider>
  );
}
