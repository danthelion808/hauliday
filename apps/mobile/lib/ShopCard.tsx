import { Text, View, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { format, money } from '@hauliday/money';
import { taxFreeProgress, type TaxFreeProgress } from '@hauliday/trip';
import { useShopSession } from './shopSession';
import { useTrip } from './trip';
import { localDateISO } from './observations';
import { useTokens, type, radius } from './theme';
import { Icon, Pill } from './ui';

/**
 * "Shopping at Boots · Siam Paragon · change" — the shop-session strip on the
 * scan screen, with the per-shop tax-free meter read from market_rules (D-049)
 * and, where the market has one (TH), the trip-wide minimum too. Unverified
 * thresholds say so.
 */
export function ShopCard() {
  const t = useTokens();
  const { shopping, mode, rulesFor, active } = useTrip();
  const { shop, label, todayTotal, end, spendBetween } = useShopSession();
  const live = !!shop && !!shopping && shop.marketCode === shopping.code;

  if (!live) {
    if (mode !== 'abroad' || !shopping) return null;
    return (
      <Pressable
        style={[styles.card, { backgroundColor: t.surface }]}
        onPress={() => router.push('/shop-session')}
        accessibilityRole="button"
      >
        <Icon name="shopping-bag" size={18} color={t.link} />
        <Text style={[type.smallStrong, { color: t.ink, flex: 1 }]}>In a shop? Tell us which one</Text>
        <Text style={[type.small, { color: t.link }]}>Start</Text>
      </Pressable>
    );
  }

  const rules = rulesFor(shop.marketCode);
  const shopP = rules && todayTotal ? taxFreeProgress(todayTotal, rules, 'shop') : null;
  const tripRange =
    active?.phase === 'on' && active.trip.destMarket === shop.marketCode
      ? { from: active.trip.startsOn, to: active.trip.endsOn }
      : { from: localDateISO(), to: localDateISO() };
  const tripSpend = spendBetween(shop.marketCode, tripRange.from, tripRange.to);
  const tripP =
    rules && rules.taxfreeMinPerTrip != null
      ? taxFreeProgress(tripSpend ?? money(0n, todayTotal?.currency ?? 'THB'), rules, 'trip')
      : null;
  const departure = rules?.refundModel === 'departure_refund';
  const exTax = rules?.taxfreeMinTaxInclusive === false;

  return (
    <View style={[styles.card, styles.col, { backgroundColor: t.surface }]}>
      <View style={styles.row}>
        <Icon name="map-pin" size={16} color={t.link} />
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
      {shopP ? (
        <MeterLine
          p={shopP}
          text={
            shopP.reached
              ? `tax-free unlocked here · ${format(shopP.counted)}${exTax ? ' ex-tax' : ''} today`
              : `${format(shopP.counted)} of ${format(shopP.minimum)}${exTax ? ' (ex-tax)' : ''} for ${
                  departure && shop.marketCode === 'JP' ? 'a tax refund when you leave' : 'a VAT refund here'
                }`
          }
        />
      ) : null}
      {tripP ? (
        <MeterLine
          p={tripP}
          text={`${format(tripP.counted)} of ${format(tripP.minimum)} across the trip, the minimum to claim at the airport`}
        />
      ) : null}
      {shopP && departure && shop.marketCode === 'JP' ? (
        <Text style={[type.small, { color: t.ink3 }]}>
          You pay full price; the refund comes after customs confirms export when you leave.
        </Text>
      ) : null}
    </View>
  );
}

function MeterLine({ p, text }: { p: TaxFreeProgress; text: string }) {
  const t = useTokens();
  return (
    <View style={{ gap: 4 }}>
      <View style={[styles.track, { backgroundColor: t.surface3 }]}>
        <View
          style={[styles.fill, { width: `${Math.round(p.fraction * 100)}%`, backgroundColor: p.reached ? t.sage : t.butter }]}
        />
      </View>
      <View style={styles.row}>
        <Text style={[type.mono, { color: t.ink3, flex: 1 }]}>{text}</Text>
        {!p.verified ? <Pill label="unverified" tone="butter" /> : null}
      </View>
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
