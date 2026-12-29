import { formatDate, isOverdue, say, type Dir, type Key } from '@kashif/core';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useNav } from '../nav';
import { useApp } from '../store';
import { Badge, Fab, Input, Money, Segmented, T, Tap, Button } from '../ui';

export function MoneyScreen() {
  const { c, t, lang, rtl, data, now } = useApp();
  const nav = useNav();
  const [dir, setDir] = useState<'all' | Dir>('all');
  const [q, setQ] = useState('');
  const rows = data.txns.filter((x) => (dir === 'all' || x.dir === dir) && say(x.description, lang).toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (a.date < b.date ? -1 : 1));
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, direction: rtl ? 'rtl' : 'ltr' }}>
      <FlatList data={rows} keyExtractor={(x) => x.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListHeaderComponent={<View style={{ gap: 12, marginBottom: 12 }}><Segmented value={dir} onChange={setDir} options={[{ id: 'all', label: t('money.all') }, { id: 'in', label: t('dir.in') }, { id: 'out', label: t('dir.out') }]} /><Input placeholder={t('money.search')} accessibilityLabel={t('money.search')} value={q} onChangeText={setQ} /></View>}
        ListEmptyComponent={<View style={{ paddingVertical: 40, gap: 16 }}><T center color={c.muted}>{t(data.txns.length ? 'money.nomatch' : 'money.empty')}</T>{!data.txns.length && <Button label={t('money.addin')} onPress={() => nav.navigate('Txn', { dir: 'in' })} />}</View>}
        renderItem={({ item: x, index }) => (
          <Tap onPress={() => nav.navigate('Txn', { dir: x.dir, item: x })} style={{ backgroundColor: c.surface, borderWidth: 1, borderTopWidth: index ? 0 : 1, borderColor: c.line, padding: 14, borderTopStartRadius: index ? 0 : 20, borderTopEndRadius: index ? 0 : 20, borderBottomStartRadius: index === rows.length - 1 ? 20 : 0, borderBottomEndRadius: index === rows.length - 1 ? 20 : 0 }}>
            <View style={{ flexDirection: 'row', gap: 12 }}><T w={600} style={{ flex: 1 }}>{say(x.description, lang)}</T><Money v={x.dir === 'in' ? x.amount : -x.amount} d="auto" w={700} color={x.dir === 'in' ? c.good : c.ink} /></View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}><T size={13} color={c.muted}>{`${t(`cat.${x.category}` as Key)}, ${formatDate(x.date, lang)}`}</T>
              {x.repeat !== 'none' ? <Badge text={t(`rep.${x.repeat}`)} fg={c.link} bg={c.infoBg} /> : x.status === 'done' ? <Badge text={t(x.dir === 'in' ? 'money.done.in' : 'money.done.out')} fg={c.good} bg={c.goodBg} /> : isOverdue(x, now) ? <Badge text={t('money.late')} fg={c.bad} bg={c.badBg} /> : <Badge text={t('cash.expected')} fg={c.muted} bg={c.sunken} />}</View>
          </Tap>)} />
      <Fab label={t('qa.txn')} onPress={() => nav.navigate('Txn', { dir: 'out' })} />
    </View>
  );
}
