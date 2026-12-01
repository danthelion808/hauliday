import { useEffect, useState } from 'react';
import { Text, View, TextInput, Pressable, StyleSheet, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { fromDecimal, format, type Money } from '@hauliday/money';
import { suggestedShelfTargets } from '@hauliday/verdict';
import { useTrip } from '../../lib/trip';
import { taxFreeRate, marketByCode, DESTINATION_COUNTRIES } from '../../lib/markets';
import { FX_SNAPSHOT, crossRate } from '../../lib/fxSnapshot';
import {
  getWatchlist,
  getHomeEstimates,
  setWatchlistTarget,
  setWatchlistCountry,
  removeWatch,
  type WatchItem,
  type HomeEstimates,
} from '../../lib/catalog';
import { useOpenVariant } from '../../lib/useOpenVariant';
import { Button, Card, ChannelPill, ConfidencePill, Field, Label, daysAgo, shoppers, sourceNote } from '../../lib/ui';
import { useTokens, type, radius, fonts } from '../../lib/theme';

export default function WatchDetail() {
  const t = useTokens();
  const { variantId } = useLocalSearchParams<{ variantId: string }>();
  const { home, dest } = useTrip();
  const openVariant = useOpenVariant();
  const [item, setItem] = useState<WatchItem | null>(null);
  const [estimates, setEstimates] = useState<HomeEstimates | null>(null);
  const [targetText, setTargetText] = useState('');
  const [note, setNote] = useState('');
  const [itemDest, setItemDest] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      const list = await getWatchlist(home.code);
      const found = list.find((i) => i.variant.variantId === variantId) ?? null;
      setItem(found);
      if (found) {
        setTargetText(found.target ? targetToText(found.target) : '');
        setNote(found.note ?? '');
        setItemDest(found.destCountry);
        setEstimates(await getHomeEstimates(variantId, home.code));
      }
      setLoading(false);
    })();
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
        <Stack.Screen options={{ title: 'Watchlist' }} />
        <Text style={[type.body, { color: t.ink3, textAlign: 'center', marginTop: 40 }]}>
          This item isn't on your watchlist.
        </Text>
      </SafeAreaView>
    );
  }

  const tripMarket = itemDest ? marketByCode(itemDest) ?? null : dest;
  const targetRate = tripMarket ? crossRate(tripMarket.currency, home.currency) : null;
  const targets =
    item.homePrice && tripMarket && targetRate
      ? suggestedShelfTargets(item.homePrice, {
          taxFreeRate: taxFreeRate(tripMarket.code),
          rate: targetRate, // home units per dest unit
          destCurrency: tripMarket.currency,
        })
      : null;

  function chooseTrip(code: string | null) {
    setItemDest(code);
    void setWatchlistCountry(variantId, code);
  }

  async function saveTarget() {
    setSaving(true);
    try {
      const target = parseTarget(targetText, home.currency);
      await setWatchlistTarget(variantId, target, note);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    await removeWatch(variantId);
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

          <Label>For which trip?</Label>
          <View style={styles.chips}>
            {DESTINATION_COUNTRIES.map((m) => (
              <Chip key={m.code} selected={itemDest === m.code} onPress={() => chooseTrip(m.code)} label={`${m.flag} ${m.name}`} />
            ))}
            <Chip selected={!itemDest} onPress={() => chooseTrip(null)} label="Any trip" />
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
          <Button
            title={saving ? 'Saving…' : saved ? 'Saved' : 'Save target'}
            icon={saved ? 'check' : undefined}
            onPress={() => void saveTarget()}
            disabled={saving}
          />
          <Button title="Log the price you see" variant="ghost" onPress={() => void openVariant(item!.variant, item!.gtin)} />
          <Pressable onPress={() => void remove()} hitSlop={8} accessibilityRole="button">
            <Text style={[type.small, { color: t.danger, textAlign: 'center', paddingVertical: 12 }]}>Remove from watchlist</Text>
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
