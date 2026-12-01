import { useCallback, useMemo, useState } from 'react';
import { Text, View, StyleSheet, SectionList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { format } from '@hauliday/money';
import { suggestedShelfTargets } from '@hauliday/verdict';
import { useTrip } from '../../lib/trip';
import { marketByCode, taxFreeRate } from '../../lib/markets';
import { crossRate } from '../../lib/fxSnapshot';
import { getWatchlist, removeWatch, type WatchItem } from '../../lib/catalog';
import { Wordmark, ProductRow, Pill, Label, ScreenTitle } from '../../lib/ui';
import { useTokens, type } from '../../lib/theme';

export default function WatchlistTab() {
  const t = useTokens();
  const { home } = useTrip();
  const [items, setItems] = useState<WatchItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    void getWatchlist(home.code).then((r) => {
      setItems(r);
      setLoaded(true);
    });
  }, [home.code]);

  useFocusEffect(useCallback(() => reload(), [reload]));

  async function remove(variantId: string) {
    setItems((prev) => prev.filter((i) => i.variant.variantId !== variantId));
    await removeWatch(variantId);
  }

  const sections = useMemo(() => {
    const groups = new Map<string, WatchItem[]>();
    for (const it of items) {
      const key = it.destCountry ?? 'any';
      const arr = groups.get(key) ?? [];
      arr.push(it);
      groups.set(key, arr);
    }
    return [...groups.entries()]
      .sort((a, b) => (a[0] === 'any' ? 1 : b[0] === 'any' ? -1 : a[0].localeCompare(b[0])))
      .map(([code, data]) => {
        const m = code === 'any' ? null : marketByCode(code);
        return { code, title: m ? `${m.flag} ${m.name}` : 'Any trip', data };
      });
  }, [items]);

  function lookFor(item: WatchItem): string | null {
    const code = item.destCountry;
    const m = code ? marketByCode(code) : null;
    if (!item.homePrice || !m) return null;
    const rate = crossRate(m.currency, home.currency); // home units per dest unit
    if (!rate) return null;
    const targets = suggestedShelfTargets(item.homePrice, {
      taxFreeRate: taxFreeRate(m.code),
      rate,
      destCurrency: m.currency,
    });
    return `worth it under ${format(targets.worthIt)}`;
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['top', 'left', 'right']}>
      <View style={styles.brandRow}>
        <Wordmark />
      </View>
      <ScreenTitle
        title="Watchlist"
        lede="Saved by trip. Tap an item to set a target, change its trip, or log a price."
      />

      <SectionList
        sections={sections}
        keyExtractor={(i) => i.variant.variantId}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 16 }}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        ListEmptyComponent={
          loaded ? (
            <Text style={[type.body, { color: t.ink3, textAlign: 'center', marginTop: 32, paddingHorizontal: 12 }]}>
              Nothing saved yet. Tap the bookmark on any product in the Catalogue to keep it here.
            </Text>
          ) : null
        }
        renderSectionHeader={({ section }) => (
          <View style={{ marginTop: 18, marginBottom: 8 }}>
            <Label>{section.title}</Label>
          </View>
        )}
        renderItem={({ item }) => {
          const look = lookFor(item);
          return (
            <ProductRow
              brand={item.variant.brand}
              name={item.variant.productName}
              size={null}
              homePrice={item.homePrice}
              observationCount={item.observationCount}
              watched
              onToggleWatch={() => void remove(item.variant.variantId)}
              onOpen={() => router.push({ pathname: '/watch/[variantId]', params: { variantId: item.variant.variantId } })}
              footer={
                look || item.target ? (
                  <View style={styles.pills}>
                    {look ? <Pill label={look} tone="sage" /> : null}
                    {item.target ? <Pill label={`target ${format(item.target)}`} tone="hero" /> : null}
                  </View>
                ) : null
              }
            />
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  brandRow: { paddingTop: 4 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
});
