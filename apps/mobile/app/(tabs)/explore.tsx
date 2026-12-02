import { useCallback, useEffect, useState } from 'react';
import { Text, View, Pressable, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useTrip } from '../../lib/trip';
import { searchVariants, listCategories, type SearchResult, type CategoryTile } from '../../lib/catalog';
import { useOpenVariant } from '../../lib/useOpenVariant';
import { useHaulToggle } from '../../lib/haul';
import { getBestBuys, rankBestBuys, onlyHere, type BestBuy } from '../../lib/bestBuys';
import { BestBuyRow } from '../../lib/BestBuyRow';
import { TripHeader, Wordmark, ProductRow, Field, Icon, Label, Button, type IconName } from '../../lib/ui';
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

export default function ExploreTab() {
  const t = useTokens();
  const { home, dest } = useTrip();
  const openVariant = useOpenVariant();
  const haulToggle = useHaulToggle();
  const [buys, setBuys] = useState<BestBuy[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<CategoryTile[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      void listCategories().then(setCategories);
      if (dest) void getBestBuys(dest.code, home.code, home.currency).then(setBuys);
      else setBuys([]);
    }, [dest, home.code, home.currency]),
  );

  const best = buys ? rankBestBuys(buys) : [];
  const only = buys ? onlyHere(buys) : [];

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
              watched={haulToggle.has(item.variant.variantId)}
              onToggleWatch={() => haulToggle.toggle(item.variant)}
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
            <View style={{ gap: 10, marginTop: 6 }}>
              {dest ? (
                <>
                  <View style={styles.sectionHead}>
                    <Label>best buys in {dest.name}</Label>
                    {best.length > 4 ? (
                      <Text style={[type.smallStrong, { color: t.link }]} onPress={() => setShowAll((v) => !v)}>
                        {showAll ? 'less' : `all ${best.length}`}
                      </Text>
                    ) : null}
                  </View>
                  {buys === null ? (
                    <ActivityIndicator color={t.hero} />
                  ) : best.length === 0 ? (
                    <Text style={[type.small, { color: t.ink3 }]}>
                      No crowd prices in {dest.name} beat home yet. Scan a few and this fills up.
                    </Text>
                  ) : (
                    (showAll ? best : best.slice(0, 4)).map((b) => (
                      <BestBuyRow key={b.variant.variantId} b={b} onPress={() => void openVariant(b.variant, b.gtin)} />
                    ))
                  )}
                  {only.length > 0 ? (
                    <>
                      <View style={styles.sectionHead}>
                        <Label>only here</Label>
                      </View>
                      {only.slice(0, showAll ? only.length : 3).map((b) => (
                        <BestBuyRow key={b.variant.variantId} b={b} onPress={() => void openVariant(b.variant, b.gtin)} />
                      ))}
                    </>
                  ) : null}
                </>
              ) : (
                <View style={[styles.empty, { backgroundColor: t.heroTint }]}>
                  <Text style={[type.bodyStrong, { color: t.onHeroTint }]}>Add a trip to see what's worth buying there.</Text>
                  <Button title="Add a trip" onPress={() => router.push('/trip-edit')} />
                </View>
              )}
              <View style={[styles.sectionHead, { marginTop: 8 }]}>
                <Label>browse</Label>
              </View>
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
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  empty: { borderRadius: radius.card, padding: 16, gap: 12 },
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  brandRow: { paddingTop: 4 },
  // maxWidth keeps an odd last tile at half width instead of stretching across.
  tile: { flex: 1, maxWidth: '48.6%', borderRadius: radius.card, padding: 16, gap: 6 },
  tileIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
