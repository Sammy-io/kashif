import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic';
import { PlusJakartaSans_400Regular, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { I18nManager, Platform } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Routes } from './src/nav';
import { ChequesScreen } from './src/screens/cheques';
import { CompareScreen } from './src/screens/compare';
import { DecideScreen } from './src/screens/decide';
import { ChequeForm, TxnForm } from './src/screens/forms';
import { HomeScreen } from './src/screens/home';
import { MoneyScreen } from './src/screens/money';
import { MoreScreen, SettingsScreen } from './src/screens/more';
import { ReportsScreen } from './src/screens/reports';
import { WelcomeScreen } from './src/screens/welcome';
import { StoreProvider, useApp } from './src/store';
import { font } from './src/theme';
import { Icon, Tap, type IconName } from './src/ui';

// Direction follows the language chosen in the app, not the phone's own language.
I18nManager.allowRTL(false);
void SplashScreen.preventAutoHideAsync();

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<Routes>();

function Tabs() {
  const { c, t, lang } = useApp();
  const inset = useSafeAreaInsets();
  const icon = (name: IconName) => ({ color }: { color: string }) => <Icon name={name} color={color} size={24} />;
  return (
    <Tab.Navigator screenOptions={{
      headerStyle: { backgroundColor: c.bg }, headerShadowVisible: false, headerTintColor: c.ink, headerTitleStyle: { fontFamily: font(lang, 700), fontSize: 19 },
      headerTitleAlign: Platform.OS === 'ios' ? 'center' : 'left',
      tabBarActiveTintColor: c.link, tabBarInactiveTintColor: c.muted, tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, height: 64 + inset.bottom, paddingTop: 5 }, tabBarLabelStyle: { fontFamily: font(lang, 600), fontSize: 12, lineHeight: 19 }, tabBarLabelPosition: 'below-icon',
    }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t('dash.title'), tabBarLabel: t('nav.short.dashboard'), tabBarIcon: icon('home') }} />
      <Tab.Screen name="Money" component={MoneyScreen} options={({ navigation }) => ({ title: t('nav.money'), tabBarLabel: t('nav.short.money'), tabBarIcon: icon('money'), headerRight: Platform.OS === 'android' ? undefined : () => <Tap label={t('qa.txn')} onPress={() => navigation.navigate('Txn', { dir: 'out' })} style={{ padding: 10 }}><Icon name="add" size={26} color={c.link} /></Tap> })} />
      <Tab.Screen name="Decide" component={DecideScreen} options={{ title: t('nav.simulator'), tabBarLabel: t('nav.short.simulator'), tabBarIcon: icon('decide') }} />
      <Tab.Screen name="Cheques" component={ChequesScreen} options={({ navigation }) => ({ title: t('nav.cheques'), tabBarIcon: icon('cheques'), headerRight: Platform.OS === 'android' ? undefined : () => <Tap label={t('qa.chin')} onPress={() => navigation.navigate('Cheque', { dir: 'in' })} style={{ padding: 10 }}><Icon name="add" size={26} color={c.link} /></Tap> })} />
      <Tab.Screen name="More" component={MoreScreen} options={{ title: t('nav.more'), tabBarIcon: icon('more') }} />
    </Tab.Navigator>
  );
}

function Root() {
  const { c, t, lang, rtl, started } = useApp();
  useEffect(() => {
    void SplashScreen.hideAsync();
    if (Platform.OS === 'web') { document.documentElement.dir = rtl ? 'rtl' : 'ltr'; document.documentElement.lang = lang; }
  }, [rtl, lang]);
  if (!started) return <><StatusBar style="light" /><WelcomeScreen /></>;
  return (
    <NavigationContainer direction={rtl ? 'rtl' : 'ltr'} theme={{ ...DefaultTheme, dark: c.dark, colors: { primary: c.link, background: c.bg, card: c.bg, text: c.ink, border: c.line, notification: c.bad } }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: c.bg }, headerShadowVisible: false, headerTintColor: c.link, headerTitleStyle: { fontFamily: font(lang, 700), color: c.ink }, headerBackTitle: t('btn.back') }}>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="Txn" component={TxnForm} options={({ route }) => ({ presentation: 'modal', title: t(route.params.item ? 'money.edit' : 'qa.txn') })} />
        <Stack.Screen name="Cheque" component={ChequeForm} options={({ route }) => ({ presentation: 'modal', title: t(route.params.item ? 'ch.edit' : route.params.dir === 'in' ? 'qa.chin' : 'qa.chout') })} />
        <Stack.Screen name="Compare" component={CompareScreen} options={{ title: t('nav.compare') }} />
        <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: t('nav.reports') }} />
        <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: t('nav.settings') }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const [ready, failed] = useFonts({ IBMPlexSansArabic_400Regular, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold, PlusJakartaSans_400Regular, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold });
  if (!ready && !failed) return null;
  return <SafeAreaProvider><StoreProvider><Root /></StoreProvider></SafeAreaProvider>;
}
