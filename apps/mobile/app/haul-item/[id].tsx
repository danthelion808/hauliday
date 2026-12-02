import { useEffect, useState } from 'react';
import { Text, View, TextInput, Pressable, StyleSheet, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { fromDecimal, format, type Money } from '@hauliday/money';
import { suggestedShelfTargets } from '@hauliday/verdict';
import { useTrip } from '../../lib/trip';
import { taxFreeRate, marketByCode, cityById } from '../../lib/markets';
import { useHaul, type HaulStatus } from '../../lib/haul';
import { FX_SNAPSHOT, crossRate } from '../../lib/fxSnapshot';
import { getHomeEstimates, type HomeEstimates } from '../../lib/catalog';
import { useOpenVariant } from '../../lib/useOpenVariant';
import { Button, Card, ChannelPill, ConfidencePill, Field, Label, Segmented, daysAgo, shoppers, sourceNote } from '../../lib/ui';
import { useTokens, type, radius, fonts } from '../../lib/theme';

/** One haul item (D-048): status, which trip, target, note. */
export default function HaulItemDetail() {
  const t = useTokens();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { home, trips } = useTrip();
  const haul = useHaul();
  const openVariant = useOpenVariant();
  const item = haul.items.find((i) => i.id === id) ?? null;
  const [estimates, setEstimates] = useState<HomeEstimates | null>(null);
  const [targetText, setTargetText] = useState(item?.target ? targetToText(item.target) : '');
  const [note, setNote] = useState(item?.note ?? '');
  const [saved, setSaved] = useState(false);
  const loading = false;
  const variantId = item?.variant.variantId;

  useEffect(() => {
    if (variantId) void getHomeEstimates(variantId, home.code).then(setEstimates);
  }, [variantId, home.code]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]}>
        <ActivityIndicator style={{ marginTop: 40 }} color={t.hero} />
      </SafeAreaView>
    );
  }
  if (!item) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]}>
        <Stack.Screen options={{ title: 'Haul' }} />
        <Text style={[type.body, { color: t.ink3, textAlign: 'center', marginTop: 40 }]}>
          This item isn't on your haul any more.
        </Text>
      </SafeAreaView>
    );
  }

  const trip = item.tripId ? trips.find((x) => x.id === item.tripId) ?? null : null;
  const tripCity = trip ? cityById(trip.city) ?? null : null;
  const tripMarket = tripCity ?? (item.wantIn ? marketByCode(item.wantIn) ?? null : null);
  const targetRate = tripMarket ? crossRate(tripMarket.currency, home.currency) : null;
  const homePrice = estimates?.inStore?.price ?? estimates?.online?.price ?? null;
  const targets =
    homePrice && tripMarket && targetRate
      ? suggestedShelfTargets(homePrice, {
          taxFreeRate: taxFreeRate(tripMarket.code),
          rate: targetRate, // home units per dest unit
          destCurrency: tripMarket.currency,
        })
      : null;

  const it = item;
  function saveTarget() {
    haul.update(it.id, { target: parseTarget(targetText, home.currency), note: note.trim() || null });
    setSaved(true);
  }

  function remove() {
    haul.remove(it.id);
    router.back();
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: item.variant.brand }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 2 }}>
            <Text style={[type.label, { color: t.link }]}>{item.variant.brand}</Text>
            <Text style={[type.title, { color: t.ink }]}>{item.variant.productName}</Text>
            <Text style={[type.small, { color: t.ink3 }]}>
              {item.variant.sizeValue ? `${item.variant.sizeValue}${item.variant.sizeUnit ?? ''} · ` : ''}
              {item.variant.market} market
            </Text>
          </View>

          {targets && tripMarket ? (
            <View style={[styles.hero, { backgroundColor: t.sage }]}>
              <Text style={[type.label, { color: 'rgba(27,26,23,0.72)' }]}>A good price in {tripMarket.name}</Text>
              <Text style={[type.hero, { color: '#1B1A17' }]} adjustsFontSizeToFit numberOfLines={1}>
                {format(targets.worthIt)}
              </Text>
              <Text style={[type.smallStrong, { color: '#1B1A17' }]}>worth it under this · great under {format(targets.great)}</Text>
              <Text style={[type.mono, { color: 'rgba(27,26,23,0.72)', marginTop: 6 }]}>
                shelf price, before the {Math.round(taxFreeRate(tripMarket.code) * 100)}% refund · FX as of {FX_SNAPSHOT.asOf}
              </Text>
            </View>
          ) : (
            <Card>
              <Text style={[type.small, { color: t.ink3 }]}>Choose a trip to see what a good price looks like there.</Text>
            </Card>
          )}

          <Label>At home in {home.name}</Label>
          <EstimateLine channel="in_store" est={estimates?.inStore ?? null} />
          <EstimateLine channel="online" est={estimates?.online ?? null} />

          {item.tripId ? (
            <>
              <Label>status</Label>
              <Segmented<HaulStatus>
                options={[
                  { value: 'to_find', label: 'To find' },
                  { value: 'found', label: 'Found' },
                  { value: 'bought', label: 'Bought' },
                  { value: 'skipped', label: 'Skip' },
                ]}
                value={item.status}
                onChange={(s2) => haul.update(item.id, { status: s2, ...(s2 !== 'bought' ? { paid: null } : {}) })}
              />
              {item.paid ? (
                <Text style={[type.mono, { color: t.ink3 }]}>bought at {format(item.paid)} · counts towards your allowance</Text>
              ) : null}
            </>
          ) : null}

          <Label>which trip?</Label>
          <View style={styles.chips}>
            {trips.map((x) => {
              const c = cityById(x.city);
              return (
                <Chip
                  key={x.id}
                  selected={item.tripId === x.id}
                  onPress={() => haul.update(item.id, { tripId: x.id })}
                  label={`${c?.flag ?? ''} ${c?.name ?? x.city} · ${x.startsOn.slice(5).replace('-', '/')}`}
                />
              );
            })}
            <Chip selected={!item.tripId} onPress={() => haul.update(item.id, { tripId: null, status: 'to_find', paid: null })} label="Someday" />
          </View>

          <Label>Your target</Label>
          <View style={[styles.targetRow, { backgroundColor: t.surface }]}>
            <Text style={[styles.cur, { color: t.ink3 }]}>{home.currency}</Text>
            <TextInput
              style={[styles.input, { color: t.ink }]}
              value={targetText}
              onChangeText={(v) => { setTargetText(v); setSaved(false); }}
              placeholder="e.g. 30.00, the home price you'd pounce on"
              placeholderTextColor={t.ink3}
              keyboardType="decimal-pad"
            />
          </View>
          <Field
            value={note}
            onChangeText={(v) => { setNote(v); setSaved(false); }}
            placeholder="Note (optional): colour, size, who it's for…"
          />
          <Button title={saved ? 'Saved' : 'Save target'} icon={saved ? 'check' : undefined} onPress={saveTarget} />
          <Button title="Log the price you see" variant="ghost" onPress={() => void openVariant(item.variant, null)} />
          <Pressable onPress={remove} hitSlop={8} accessibilityRole="button">
            <Text style={[type.small, { color: t.danger, textAlign: 'center', paddingVertical: 12 }]}>Remove from haul</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const t = useTokens();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? t.hero : t.surface }]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[type.smallStrong, { color: selected ? t.onHero : t.ink }]}>{label}</Text>
    </Pressable>
  );
}

function EstimateLine({
  channel,
  est,
}: {
  channel: 'in_store' | 'online';
  est: { price: Money | null; observationCount: number; confidence: number; freshestObservedOn: string | null; dominantSource: string | null } | null;
}) {
  const t = useTokens();
  const has = !!est?.price && est.observationCount > 0;
  return (
    <Card style={{ gap: 6 }}>
      <View style={styles.estTop}>
        <ChannelPill channel={channel} />
        <Text style={[has ? styles.estPrice : type.small, { color: has ? t.ink : t.ink3 }]}>
          {has ? format(est!.price!) : 'No price yet'}
        </Text>
      </View>
      {has ? (
        <View style={styles.estTop}>
          <Text style={[type.mono, { color: t.ink3, flexShrink: 1 }]}>
            {[shoppers(est!.observationCount), daysAgo(est!.freshestObservedOn), sourceNote(est!.dominantSource)]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <ConfidencePill score={est!.confidence} />
        </View>
      ) : null}
    </Card>
  );
}

function targetToText(m: Money): string {
  return format(m).replace(/[^\d.]/g, '');
}
function parseTarget(text: string, currency: Money['currency']): Money | null {
  const t = text.trim();
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  try {
    const m = fromDecimal(t, currency);
    return m.amountMinor > 0n ? m : null;
  } catch {
    return null;
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hero: { borderRadius: radius.card, padding: 20, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  estTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  estPrice: { fontFamily: fonts.display, fontSize: 20 },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.field, paddingHorizontal: 14 },
  cur: { fontFamily: fonts.mono, fontSize: 15 },
  input: { flex: 1, paddingVertical: 14, fontSize: 18, fontFamily: fonts.display },
});
