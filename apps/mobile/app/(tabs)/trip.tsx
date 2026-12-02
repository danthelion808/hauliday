import { useCallback, useMemo, useState } from 'react';
import { Text, View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { add, format, money, type Money } from '@hauliday/money';
import { homeRelief } from '@hauliday/trip';
import { useTrip } from '../../lib/trip';
import { useHaul } from '../../lib/haul';
import { toHome } from '../../lib/fxSnapshot';
import { cityById } from '../../lib/markets';
import { getBestBuys, rankBestBuys, onlyHere, type BestBuy } from '../../lib/bestBuys';
import { BestBuyRow } from '../../lib/BestBuyRow';
import { useOpenVariant } from '../../lib/useOpenVariant';
import { Button, Label, Pill, Wordmark } from '../../lib/ui';
import { useTokens, type, radius, fonts } from '../../lib/theme';

const range = (a: string, b: string) => {
  const f = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });
  return `${f(a, { day: 'numeric', month: 'short' })} – ${f(b, { day: 'numeric', month: 'short' })}`;
};

/** The trip is the home screen (D-047). */
export default function TripTab() {
  const t = useTokens();
  const { active, trips, home, rulesFor } = useTrip();
  const haul = useHaul();
  const openVariant = useOpenVariant();
  const [buys, setBuys] = useState<BestBuy[] | null>(null);

  const city = active?.city ?? null;
  useFocusEffect(
    useCallback(() => {
      void haul.refresh();
      if (city) void getBestBuys(city.code, home.code, home.currency).then(setBuys);
      else setBuys(null);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [city?.code, home.code, home.currency]),
  );

  const items = active ? haul.forTrip(active.trip.id) : [];
  const onlyHereIds = useMemo(() => new Set((buys ? onlyHere(buys) : []).map((b) => b.variant.variantId)), [buys]);
  const count = (s: string) => items.filter((i) => i.status === s).length;

  // What you're carrying home, in home currency, against the relief for this trip's length.
  const relief = active ? homeRelief(rulesFor(home.code) ?? emptyRules(home.code), active.trip) : null;
  let carried: Money = money(0n, home.currency);
  let unpriced = 0;
  for (const it of items.filter((i) => i.status === 'bought')) {
    const h = it.paid ? toHome(it.paid, home.currency) : null;
    if (h) carried = add(carried, h);
    else unpriced += 1;
  }
  const homeRules = rulesFor(home.code);
  const later = trips.filter((x) => x.id !== active?.trip.id && x.startsOn > (active?.trip.startsOn ?? ''));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
        <View style={styles.brandRow}>
          <Wordmark />
          <Pill label={`${home.code.toLowerCase()} home`} />
        </View>

        {!active || !city ? (
          <View style={[styles.hero, { backgroundColor: t.hero }]}>
            <Text style={[type.label, { color: t.onHero, opacity: 0.8 }]}>no trip yet</Text>
            <Text style={[type.title, { color: t.onHero }]}>Where to next?</Text>
            <Text style={[type.small, { color: t.onHero, opacity: 0.85 }]}>
              Add a city and dates. Hauliday switches to travelling on day one, keeps your haul list, and
              watches the tax-free and customs limits for you.
            </Text>
            <Button title="Add a trip" variant="ghost" onPress={() => router.push('/trip-edit')} />
          </View>
        ) : (
          <>
            <Pressable
              style={[styles.hero, { backgroundColor: t.hero }]}
              onPress={() => router.push({ pathname: '/trip-edit', params: { id: active.trip.id } })}
              accessibilityRole="button"
              accessibilityLabel="Edit trip"
            >
              <Text style={[type.label, { color: t.onHero, opacity: 0.8 }]}>
                {active.phase === 'on'
                  ? 'on now'
                  : `next trip · in ${active.daysUntil} day${active.daysUntil === 1 ? '' : 's'}`}
              </Text>
              <Text style={[styles.city, { color: t.onHero }]}>
                {city.flag} {city.name}
              </Text>
              <Text style={[type.small, { color: t.onHero, opacity: 0.9 }]}>
                {range(active.trip.startsOn, active.trip.endsOn)} · {items.length} on your haul list
                {onlyHereIds.size > 0 ? ` · ${items.filter((i) => onlyHereIds.has(i.variant.variantId)).length} only here` : ''}
              </Text>
              <Text style={[type.mono, { color: t.onHero, opacity: 0.75 }]}>edit trip ›</Text>
            </Pressable>

            <View style={[styles.card, { backgroundColor: t.surface }]}>
              <View style={styles.rowBetween}>
                <Label>haul</Label>
                <Text style={[type.smallStrong, { color: t.link }]} onPress={() => router.push('/haul')}>
                  open ›
                </Text>
              </View>
              <View style={styles.counts}>
                <Count n={count('to_find')} label="to find" />
                <Count n={count('found')} label="found" />
                <Count n={count('bought')} label="bought" />
                <Count n={count('skipped')} label="skipped" />
              </View>
              {items.length > 0 ? (
                <Meter fraction={(count('bought') + count('skipped')) / items.length} tone={t.sage} />
              ) : (
                <Text style={[type.small, { color: t.ink3 }]}>
                  Nothing on it yet. Bookmark things in Explore or after a scan.
                </Text>
              )}
            </View>

            {relief ? (
              <View style={[styles.card, { backgroundColor: t.surface }]}>
                <View style={styles.rowBetween}>
                  <Label>haul vs {home.code === 'SG' ? 'gst relief' : 'home allowance'}</Label>
                  <Text style={[type.mono, { color: t.ink2 }]}>
                    {format(carried)} / {format(relief.allowance)}
                  </Text>
                </View>
                <Meter
                  fraction={Number(carried.amountMinor) / Number(relief.allowance.amountMinor)}
                  tone={carried.amountMinor > relief.allowance.amountMinor ? t.butter : t.sage}
                />
                <Text style={[type.small, { color: t.ink3 }]}>
                  {relief.long ? 'Away 2+ days' : 'Away under 2 days'}, so {format(relief.allowance)} of goods come in
                  GST-free. Liquor and tobacco don't count towards it.
                  {unpriced > 0 ? ` ${unpriced} bought item${unpriced === 1 ? ' has' : 's have'} no price yet.` : ''}
                </Text>
                {homeRules && !homeRules.verified ? <Pill label="unverified" tone="butter" /> : null}
              </View>
            ) : null}

            <View style={styles.rowBetween}>
              <Label>best buys in {city.name}</Label>
              <Text style={[type.smallStrong, { color: t.link }]} onPress={() => router.push('/explore')}>
                all ›
              </Text>
            </View>
            {buys === null ? (
              <ActivityIndicator color={t.hero} />
            ) : rankBestBuys(buys).length === 0 ? (
              <Text style={[type.small, { color: t.ink3 }]}>No crowd prices here beat home yet.</Text>
            ) : (
              rankBestBuys(buys)
                .slice(0, 3)
                .map((b) => <BestBuyRow key={b.variant.variantId} b={b} onPress={() => void openVariant(b.variant, b.gtin)} />)
            )}
          </>
        )}

        {later.length > 0 ? (
          <>
            <Label>later</Label>
            {later.map((x) => {
              const c = cityById(x.city);
              return (
                <Pressable
                  key={x.id}
                  style={[styles.card, styles.rowBetween, { backgroundColor: t.surface }]}
                  onPress={() => router.push({ pathname: '/trip-edit', params: { id: x.id } })}
                >
                  <Text style={[type.bodyStrong, { color: t.ink }]}>
                    {c?.flag} {c?.name ?? x.city}
                  </Text>
                  <Text style={[type.mono, { color: t.ink3 }]}>{range(x.startsOn, x.endsOn)}</Text>
                </Pressable>
              );
            })}
          </>
        ) : null}
        {active ? <Button title="Plan another trip" variant="ghost" onPress={() => router.push('/trip-edit')} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Count({ n, label }: { n: number; label: string }) {
  const t = useTokens();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 24, color: t.ink }}>{n}</Text>
      <Text style={[type.mono, { color: t.ink3 }]}>{label}</Text>
    </View>
  );
}

function Meter({ fraction, tone }: { fraction: number; tone: string }) {
  const t = useTokens();
  const pct = Math.max(0, Math.min(1, fraction)) * 100;
  return (
    <View style={[styles.track, { backgroundColor: t.surface3 }]}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: tone }]} />
    </View>
  );
}

const emptyRules = (market: string) => ({
  market,
  vatRate: null,
  taxfreeMinPerShopDay: null,
  taxfreeMinPerTrip: null,
  taxfreeMinCurrency: null,
  taxfreeMinTaxInclusive: null,
  refundModel: null,
  homeReliefLong: null,
  homeReliefShort: null,
  homeReliefLongMinDays: null,
  homeReliefCurrency: null,
  verified: false,
});

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 },
  hero: { borderRadius: radius.card, padding: 20, gap: 6 },
  city: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.5 },
  card: { borderRadius: radius.card, padding: 16, gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  counts: { flexDirection: 'row' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
