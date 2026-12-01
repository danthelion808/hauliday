import { useCallback, useEffect, useState } from 'react';
import { Text, View, Pressable, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useTrip } from '../../lib/trip';
import { searchVariants, listCategories, type SearchResult, type CategoryTile } from '../../lib/catalog';
import { useOpenVariant } from '../../lib/useOpenVariant';
import { useWatch } from '../../lib/useWatch';
import { TripHeader, Wordmark, ProductRow, Field, Icon, Label, type IconName } from '../../lib/ui';
import { useTokens, type, radius } from '../../lib/theme';

const CATEGORY_ICON: Record<string, IconName> = {
  skincare: 'droplet',
  cosmetics: 'feather',
  baby: 'smile',
  snacks: 'coffee',
  health: 'plus-square',
  other: 'shopping-bag',
};

const sizeText = (r: SearchResult) =>
  r.variant.sizeValue ? `${r.variant.sizeValue}${r.variant.sizeUnit ?? ''}` : null;

export default function CatalogueTab() {
  const t = useTokens();
  const { home } = useTrip();
  const openVariant = useOpenVariant();
  const { ids, toggle } = useWatch();
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<CategoryTile[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      void listCategories().then(setCategories);
    }, []),
  );

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      searchVariants(q, home.code)
        .then(setResults)
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(timer);
  }, [query, home.code]);

  const searching = query.trim().length > 0;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['top', 'left', 'right']}>
      <View style={styles.brandRow}>
        <Wordmark />
      </View>
      <TripHeader />
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder="Search brand or product…"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />

      {searching ? (
        <FlatList
          data={results}
          keyExtractor={(r) => r.variant.variantId}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator style={{ marginTop: 24 }} color={t.hero} />
            ) : (
              <Text style={[type.body, { color: t.ink3, textAlign: 'center', marginTop: 24 }]}>
                No matches. Try “Anessa” or “Merries”.
              </Text>
            )
          }
          renderItem={({ item }) => (
            <ProductRow
              brand={item.variant.brand}
              name={item.variant.productName}
              size={sizeText(item)}
              homePrice={item.homePrice}
              observationCount={item.observationCount}
              watched={ids.has(item.variant.variantId)}
              onToggleWatch={() => void toggle(item.variant.variantId)}
              onOpen={() => void openVariant(item.variant, item.gtin)}
            />
          )}
        />
      ) : (
        <FlatList
          data={categories}
          numColumns={2}
          keyExtractor={(c) => c.category}
          columnWrapperStyle={{ gap: 10 }}
          contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
          ListHeaderComponent={
            <View style={{ marginTop: 6 }}>
              <Label>browse</Label>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.tile, { backgroundColor: t.surface, opacity: pressed ? 0.85 : 1 }]}
              onPress={() => router.push({ pathname: '/category/[category]', params: { category: item.category } })}
              accessibilityRole="button"
            >
              <View style={[styles.tileIcon, { backgroundColor: t.heroTint }]}>
                <Icon name={CATEGORY_ICON[item.category] ?? 'shopping-bag'} size={18} color={t.onHeroTint} />
              </View>
              <Text style={[type.heading, { color: t.ink, textTransform: 'capitalize' }]}>{item.category}</Text>
              <Text style={[type.mono, { color: t.ink3 }]}>
                {item.itemCount} item{item.itemCount === 1 ? '' : 's'}
              </Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  brandRow: { paddingTop: 4 },
  // maxWidth keeps an odd last tile at half width instead of stretching across.
  tile: { flex: 1, maxWidth: '48.6%', borderRadius: radius.card, padding: 16, gap: 6 },
  tileIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
