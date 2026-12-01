import { useCallback, useState } from 'react';
import { Text, View, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { format, money, isCurrencyCode } from '@hauliday/money';
import { pending, flush, type PendingObservation } from '../lib/queue';
import { Button, Card, ChannelPill, Pill, Icon } from '../lib/ui';
import { useTokens, type } from '../lib/theme';

function fmtAmount(it: PendingObservation): string {
  return isCurrencyCode(it.currency)
    ? format(money(BigInt(it.amountMinor), it.currency))
    : `${it.currency} ${it.amountMinor}`;
}
function seenAgo(dateISO: string): string {
  const days = Math.max(0, Math.round((Date.now() - new Date(dateISO + 'T00:00:00Z').getTime()) / 86400000));
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

export default function History() {
  const t = useTokens();
  const [items, setItems] = useState<PendingObservation[]>([]);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    void pending().then(setItems);
  }, []);

  useFocusEffect(useCallback(() => reload(), [reload]));

  async function sync() {
    setBusy(true);
    try {
      await flush();
      reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="check-circle" size={34} color={t.onSageTint} />
          <Text style={[type.heading, { color: t.ink, textAlign: 'center' }]}>Everything's synced</Text>
          <Text style={[type.body, { color: t.ink3, textAlign: 'center' }]}>
            Prices you share go up on their own as soon as you have signal.
          </Text>
        </View>
      ) : (
        <>
          <Text style={[type.title, { color: t.ink }]}>{items.length}</Text>
          <Text style={[type.body, { color: t.ink3, marginBottom: 14 }]}>
            price{items.length === 1 ? '' : 's'} waiting for signal
          </Text>
          <ScrollView style={styles.list} contentContainerStyle={{ gap: 8 }}>
            {items.map((it) => (
              <Card key={it.localId} style={styles.row}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[type.bodyStrong, { color: t.ink }]}>{fmtAmount(it)}</Text>
                  <Text style={[type.mono, { color: t.ink3 }]}>
                    {[it.retailerName ?? it.placeName ?? it.storeName, `seen ${seenAgo(it.observedOn)}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <ChannelPill channel={it.channel} />
                  <Pill label="pending" tone="butter" />
                </View>
              </Card>
            ))}
          </ScrollView>
          <View style={styles.footer}>
            <Button title={busy ? 'Syncing…' : 'Sync now'} onPress={() => void sync()} disabled={busy} />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 20 },
  list: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: { paddingBottom: 16, paddingTop: 8 },
});
