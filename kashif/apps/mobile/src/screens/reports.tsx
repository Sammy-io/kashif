import { forecast, formatMonth, riskOf, type Lang } from '@kashif/core';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { ActivityIndicator, Platform } from 'react-native';
import { reportHtml } from '../report-html';
import { useApp } from '../store';
import { Button, Card, Field, Money, RiskBadge, Row, Screen, Segmented, T } from '../ui';

export function ReportsScreen() {
  const { c, t, lang, data, now } = useApp();
  const [rl, setRl] = useState<Lang>(lang);
  const [state, setState] = useState<'idle' | 'busy' | 'fail'>('idle');
  const r = forecast(data);
  const share = async () => {
    setState('busy');
    try {
      const html = reportHtml(data, rl, now);
      if (Platform.OS === 'web') await Print.printAsync({ html });
      else {
        const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: t('rpt.title') });
        else await Print.printAsync({ uri });
      }
      setState('idle');
    } catch { setState('fail'); }
  };
  return (
    <Screen>
      <Card style={{ gap: 14 }}><T size={18} w={700}>{t('rpt.title')}</T><T color={c.muted}>{t('land.f3.d')}</T>
        <Field label={t('rpt.lang')}><Segmented value={rl} onChange={setRl} options={[{ id: 'ar', label: 'العربية' }, { id: 'en', label: 'English' }]} /></Field>
        <Button icon="share" label={t(state === 'busy' ? 'rpt.working' : 'rpt.share')} disabled={state === 'busy'} onPress={() => void share()} />{state === 'busy' && <ActivityIndicator color={c.link} />}
        {state === 'fail' && <T color={c.bad}>{t('rpt.fail')}</T>}</Card>
      <Card><T size={17} w={700} style={{ marginBottom: 6 }}>{t('rpt.s.forecast')}</T>{r.months.map((m) => <Row key={m.key} style={{ borderTopWidth: 1, borderColor: c.line, paddingVertical: 10 }}><T w={600} size={14} style={{ flex: 1 }}>{formatMonth(m.key, lang)}</T><Money v={m.close} size={14} /><RiskBadge risk={riskOf(m.low, r.safety)} /></Row>)}</Card>
      <T size={13} color={c.muted}>{t('disclaimer')}</T>
    </Screen>
  );
}
