import { useApp } from '../store';
import { Button, Icon, Logo, T, Tap } from '../ui';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

/** First launch: say what Kashif does and open the demo in one tap. */
export function WelcomeScreen() {
  const { c, t, lang, setLang, rtl, setStarted, startEmpty } = useApp();
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.hero, direction: rtl ? 'rtl' : 'ltr', paddingTop: inset.top + 16, paddingBottom: inset.bottom + 20, paddingHorizontal: 24 }}>
      <Svg viewBox="0 0 400 300" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, start: 0, end: 0, height: 320 }} width="100%" height={320}><Path d="M0 90Q160 250 400 270V300H0Z" fill="#0b6b5d" opacity={0.6} /><Path d="M0 190Q130 270 300 300H0Z" fill="#0f8a6c" opacity={0.7} /></Svg>
      <View style={{ alignItems: 'flex-end' }}>
        <Tap onPress={() => setLang(lang === 'ar' ? 'en' : 'ar')} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 46, paddingHorizontal: 16, borderRadius: 23, borderWidth: 1, borderColor: 'rgba(255,255,255,.25)' }}><Icon name="globe" size={18} color="#fff" /><T w={600} color="#fff">{t('lang.other')}</T></Tap>
      </View>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
        <Logo onDark height={84} />
        <T size={36} w={700} color="#fff">{t('tagline')}</T>
        <T size={17} color="rgba(255,255,255,.85)">{t('land.lead')}</T>
      </View>
      <View style={{ gap: 10 }}>
        <Button kind="mint" icon="play" label={t('auth.demo.b')} onPress={() => setStarted(true)} />
        <Tap onPress={() => { startEmpty(); setStarted(true); }} style={{ minHeight: 48, justifyContent: 'center' }}><T center w={600} color="#fff">{t('start.title')}</T></Tap>
        <T size={13} center color="rgba(255,255,255,.75)">{t('demo.badge')}</T>
      </View>
    </View>
  );
}
