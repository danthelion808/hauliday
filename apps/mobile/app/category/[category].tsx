import { useEffect, useMemo, useState } from 'react';
import { Text, View, StyleSheet, SectionList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTrip } from '../../lib/trip';
import { searchVariants, type SearchResult } from '../../lib/catalog';
import { useOpenVariant } from '../../lib/useOpenVariant';
import { useHaulToggle } from '../../lib/haul';
import { ProductRow, Segmented, Label } from '../../lib/ui';
import { useTokens, type } from '../../lib/theme';

type GroupBy = 'brand' | 'form';

export default function CategoryPage() {
  const t = useTokens();
  const { category } = useLocalSearchParams<{ category: string }>();
  const { home } = useTrip();
  const openVariant = useOpenVariant();
  const haulToggle = useHaulToggle();
  const [items, setItems] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupBy, setGroupBy] = useState<GroupBy>('brand');

  useEffect(() => {
    setLoading(true);
    searchVariants('', home.code, category)
      .then(setItems)
      .finally(() => setLoading(false));
  }, [category, home.code]);

  const sections = useMemo(() => {
    const groups = new Map<string, SearchResult[]>();
    for (const it of items) {
      const key =
        groupBy === 'brand'
          ? it.variant.brand
          : (it.form ?? 'Other').replace(/^\w/, (c) => c.toUpperCase());
      const arr = groups.get(key) ?? [];
      arr.push(it);
      groups.set(key, arr);
    }
    return [...groups.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([title, data]) => ({ title, data }));
  }, [items, groupBy]);

  const display = (category ?? '').replace(/^\w/, (c) => c.toUpperCase());

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: display }} />

      <View style={styles.toggle}>
        <Segmented
          options={[
            { value: 'brand', label: 'By brand' },
            { value: 'form', label: 'By type' },
          ]}
          value={groupBy}
          onChange={setGroupBy}
        />
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 32 }} color={t.hero} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(r) => r.variant.variantId}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingBottom: 16, paddingHorizontal: 20 }}
          renderSectionHeader={({ section }) => (
            <View style={{ marginTop: 18, marginBottom: 8 }}>
              <Label>{section.title}</Label>
            </View>
          )}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListEmptyComponent={
            <Text style={[type.body, { color: t.ink3, textAlign: 'center', marginTop: 32 }]}>Nothing here yet.</Text>
          }
          renderItem={({ item }) => (
            <ProductRow
              brand={groupBy === 'brand' ? null : item.variant.brand}
              name={item.variant.productName}
              size={item.variant.sizeValue ? `${item.variant.sizeValue}${item.variant.sizeUnit ?? ''}` : null}
              homePrice={item.homePrice}
              observationCount={item.observationCount}
              watched={haulToggle.has(item.variant.variantId)}
              onToggleWatch={() => haulToggle.toggle(item.variant)}
              onOpen={() => void openVariant(item.variant, item.gtin)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toggle: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 },
});
