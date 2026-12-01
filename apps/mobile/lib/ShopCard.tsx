import { Text, View, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { format } from '@hauliday/money';
import { useShopSession } from './shopSession';
import { useTrip } from './trip';
import { taxFreeMinSpend, taxFreeRate } from './markets';
import { useTokens, type, radius } from './theme';
import { Icon } from './ui';

/**
 * "Shopping at Boots · Siam Paragon · change" — the compact shop-session strip on
 * the scan screen, with the per-shop tax-free meter (Iteration 1, D-042). With no
 * session it's an invitation to start one.
 */
export function ShopCard() {
  const t = useTokens();
  const { shopping, mode } = useTrip();
  const { shop, label, todayTotal, end } = useShopSession();
  const live = !!shop && !!shopping && shop.marketCode === shopping.code;

  if (!live) {
    if (mode !== 'abroad' || !shopping) return null;
    return (
      <Pressable
        style={[styles.card, { backgroundColor: t.surface }]}
        onPress={() => router.push('/shop-session')}
        accessibilityRole="button"
      >
        <Icon name="shopping-bag" size={18} color={t.hero} />
        <Text style={[type.smallStrong, { color: t.ink, flex: 1 }]}>In a shop? Tell us which one</Text>
        <Text style={[type.small, { color: t.link }]}>Start</Text>
      </Pressable>
    );
  }

  const min = taxFreeMinSpend(shop.marketCode);
  const showMeter = taxFreeRate(shop.marketCode) > 0 && !!min && !!todayTotal && todayTotal.currency === min.currency;
  const frac = showMeter ? Math.min(1, Number(todayTotal!.amountMinor) / Number(min!.amountMinor)) : 0;
  const reached = frac >= 1;

  return (
    <View style={[styles.card, styles.col, { backgroundColor: t.surface }]}>
      <View style={styles.row}>
        <Icon name="map-pin" size={16} color={t.hero} />
        <Text style={[type.smallStrong, { color: t.ink, flex: 1 }]} numberOfLines={1}>
          Shopping at {label}
        </Text>
        <Pressable onPress={() => router.push('/shop-session')} hitSlop={8} accessibilityRole="button">
          <Text style={[type.small, { color: t.link }]}>change</Text>
        </Pressable>
        <Pressable onPress={end} hitSlop={8} accessibilityRole="button" accessibilityLabel="Leave this shop">
          <Text style={[type.small, { color: t.ink3 }]}>done</Text>
        </Pressable>
      </View>
      {showMeter ? (
        <View style={{ gap: 4 }}>
          <View style={[styles.track, { backgroundColor: t.surface3 }]}>
            <View style={[styles.fill, { width: `${Math.round(frac * 100)}%`, backgroundColor: reached ? t.sage : t.butter }]} />
          </View>
          <Text style={[type.mono, { color: t.ink3 }]}>
            {reached
              ? `tax-free unlocked here · ${format(todayTotal!)} today`
              : `${format(todayTotal!)} of ${format(min!)} for tax-free at this shop today`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.field, paddingHorizontal: 14, paddingVertical: 11 },
  col: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
