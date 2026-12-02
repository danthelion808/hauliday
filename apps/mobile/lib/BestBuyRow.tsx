import { Text, View, Pressable, StyleSheet } from 'react-native';
import { format } from '@hauliday/money';
import type { BestBuy } from './bestBuys';
import { useTokens, type, radius, fonts } from './theme';
import { ConfidencePill, Pill, shoppers } from './ui';

/** One row of "best buys" / "only here": the saving or the availability is the point. */
export function BestBuyRow({ b, onPress }: { b: BestBuy; onPress: () => void }) {
  const t = useTokens();
  const only = !b.homePrice;
  const pct = b.verdict?.savingsPct ?? null;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: t.surface, opacity: pressed ? 0.85 : 1 }]}
      accessibilityRole="button"
      accessibilityLabel={`${b.variant.brand} ${b.variant.productName}`}
    >
      <View style={[styles.badge, { backgroundColor: only ? t.heroTint : t.sageTint }]}>
        <Text style={[styles.badgeText, { color: only ? t.onHeroTint : t.onSageTint }]}>
          {only ? 'only' : pct != null ? `−${pct}%` : '—'}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.label, { color: t.link }]}>{b.variant.brand}</Text>
        <Text style={[type.bodyStrong, { color: t.ink }]} numberOfLines={1}>
          {b.variant.productName}
        </Text>
        <View style={styles.meta}>
          <Text style={[type.mono, { color: t.ink3 }]}>{shoppers(b.destCount)}</Text>
          <ConfidencePill score={b.destConfidence} />
          {b.destSource === 'seed' ? <Pill label="estimate" tone="butter" /> : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={[styles.price, { color: t.ink }]}>{format(b.destPrice)}</Text>
        {b.homePrice ? (
          <Text style={[type.mono, { color: t.ink3 }]}>home {format(b.homePrice)}</Text>
        ) : (
          <Text style={[type.mono, { color: t.ink3 }]}>not at home</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.field, padding: 12 },
  badge: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.display, fontSize: 16 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 },
  price: { fontFamily: fonts.monoMedium, fontSize: 14 },
});
