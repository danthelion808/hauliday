import { useEffect, useState } from 'react';
import { Text, View, StyleSheet, ScrollView, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useCapture } from '../lib/capture';
import { useTrip } from '../lib/trip';
import {
  getRetailerPrices,
  searchVariants,
  type Estimate,
  type RetailerPrice,
  type SearchResult,
} from '../lib/catalog';
import { proposeLink, type LinkResult } from '../lib/links';
import { useHaulToggle } from '../lib/haul';
import {
  Button,
  Card,
  ChannelPill,
  ConfidencePill,
  Icon,
  Label,
  Pill,
  WatchHeart,
  daysAgo,
  moneyText,
  shoppers,
  sourceNote,
} from '../lib/ui';
import { useTokens, type, radius } from '../lib/theme';

function EstimateCard({ channel, est }: { channel: 'in_store' | 'online'; est: Estimate | null }) {
  const t = useTokens();
  return (
    <Card style={{ gap: 6 }}>
      <View style={styles.pills}>
        <ChannelPill channel={channel} />
        {est?.price && est.observationCount > 0 ? <ConfidencePill score={est.confidence} /> : null}
      </View>
      {!est?.price || est.observationCount === 0 ? (
        <Text style={[type.body, { color: t.ink3 }]}>No price yet</Text>
      ) : (
        <>
          <Text style={[type.title, { color: t.ink }]}>{moneyText(est.price)}</Text>
          <Text style={[type.mono, { color: t.ink3 }]}>
            {[shoppers(est.observationCount), daysAgo(est.freshestObservedOn), sourceNote(est.dominantSource)]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </>
      )}
    </Card>
  );
}

const LINK_COPY: Record<LinkResult, string> = {
  linked: "That's two of you agreeing, so this barcode now finds it for everyone.",
  proposed: "Thanks. Once one more shopper agrees, this barcode will find it for everyone.",
  already_proposed: "You've already matched this barcode. We're waiting on a second shopper.",
  already_known: 'Someone matched this barcode in the meantime. Scan it again.',
  queued: "Saved on your phone. It'll go through when you're back online.",
};

/**
 * Unknown barcode (D-043, loosening D-016): no new variants, but the shopper can
 * say which catalogue item this is. Two agreeing shoppers resolve it for everyone.
 */
function UnknownBarcode({ gtin }: { gtin: string }) {
  const t = useTokens();
  const { home } = useTrip();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [sent, setSent] = useState<{ name: string; result: LinkResult } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return setResults([]);
    setSearching(true);
    const timer = setTimeout(() => {
      void searchVariants(q, home.code)
        .then(setResults)
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, home.code]);

  async function link(r: SearchResult) {
    setBusyId(r.variant.variantId);
    const result = await proposeLink(gtin, r.variant.variantId).catch((): LinkResult => 'queued');
    setBusyId(null);
    setSent({ name: `${r.variant.brand} ${r.variant.productName}`, result });
  }

  if (sent) {
    return (
      <View style={styles.center}>
        <Icon name={sent.result === 'linked' ? 'check-circle' : 'clock'} size={36} color={t.hero} />
        <Text style={[type.title, { color: t.ink, textAlign: 'center' }]}>{sent.name}</Text>
        <Text style={[type.body, { color: t.ink2, textAlign: 'center' }]}>{LINK_COPY[sent.result]}</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
      <Text style={[type.title, { color: t.ink }]}>We haven't matched this barcode yet</Text>
      <View style={styles.idRow}>
        <Pill label="barcode" />
        <Text style={[type.mono, { color: t.ink }]} selectable>
          {gtin}
        </Text>
      </View>
      <Text style={[type.body, { color: t.ink2 }]}>
        Is it something in our catalogue? Find it and tap "this one". When another shopper agrees, the
        barcode works for everyone.
      </Text>
      <TextInput
        style={[styles.input, { backgroundColor: t.surface, color: t.ink }]}
        value={query}
        onChangeText={setQuery}
        placeholder="Brand or product, e.g. Snail White"
        placeholderTextColor={t.ink3}
        autoFocus
      />
      {searching ? <ActivityIndicator color={t.hero} /> : null}
      {results.map((r) => (
        <Card key={r.variant.variantId} style={styles.resultRow}>
          <View style={{ flex: 1 }}>
            <Text style={[type.label, { color: t.link }]}>{r.variant.brand}</Text>
            <Text style={[type.bodyStrong, { color: t.ink }]}>{r.variant.productName}</Text>
            <Text style={[type.small, { color: t.ink3 }]}>
              {r.variant.sizeValue ? `${r.variant.sizeValue}${r.variant.sizeUnit ?? ''} · ` : ''}
              {r.variant.market} market
            </Text>
          </View>
          <Pressable
            style={[styles.thisOne, { backgroundColor: t.heroTint }]}
            onPress={() => void link(r)}
            disabled={!!busyId}
            accessibilityRole="button"
            accessibilityLabel={`This one: ${r.variant.productName}`}
          >
            {busyId === r.variant.variantId ? (
              <ActivityIndicator color={t.onHeroTint} />
            ) : (
              <Text style={[type.smallStrong, { color: t.onHeroTint }]}>this one</Text>
            )}
          </Pressable>
        </Card>
      ))}
      {query.trim().length >= 2 && !searching && results.length === 0 ? (
        <Text style={[type.small, { color: t.ink3 }]}>
          Not in the catalogue yet. We've noted the barcode; the most-scanned go in first.
        </Text>
      ) : null}
    </ScrollView>
  );
}

export default function Product() {
  const t = useTokens();
  const { session } = useCapture();
  const haulToggle = useHaulToggle();
  const { mode, home, dest } = useTrip();
  const [retailerPrices, setRetailerPrices] = useState<RetailerPrice[] | null>(null);

  const variantId = session?.variant?.variantId;
  useEffect(() => {
    if (mode === 'home' && variantId) {
      void getRetailerPrices(variantId, home.code, 'in_store').then(setRetailerPrices);
    }
  }, [mode, variantId, home.code]);

  // Guard: no active scan -> back to main.
  useEffect(() => {
    if (!session) router.replace('/scan');
  }, [session]);
  if (!session) return null;

  if (!session.variant) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
        <UnknownBarcode gtin={session.gtin} />
        <View style={styles.footer}>
          <Button title="Scan another" variant="ghost" onPress={() => router.replace('/scan')} />
        </View>
      </SafeAreaView>
    );
  }

  const v = session.variant;
  const soldAtHome = session.home?.soldAtHome ?? false;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.label, { color: t.link }]}>{v.brand}</Text>
            <Text style={[type.title, { color: t.ink }]}>{v.productName}</Text>
            <Text style={[type.small, { color: t.ink3 }]}>
              {v.sizeValue ? `${v.sizeValue}${v.sizeUnit ?? ''} · ` : ''}
              {v.market} market
            </Text>
            {session.gtin ? (
              <View style={[styles.idRow, { marginTop: 4 }]}>
                <Pill label="barcode" />
                <Text style={[type.mono, { color: t.ink }]} selectable>
                  {session.gtin}
                </Text>
              </View>
            ) : null}
          </View>
          <WatchHeart active={haulToggle.has(v.variantId)} onPress={() => haulToggle.toggle(v)} />
        </View>

        {mode === 'home' ? (
          <>
            <Label>In-store prices in {home.name}</Label>
            {retailerPrices === null ? (
              <ActivityIndicator color={t.hero} />
            ) : retailerPrices.length === 0 ? (
              <Card>
                <Text style={[type.body, { color: t.ink3 }]}>No in-store prices logged here yet. Be the first.</Text>
              </Card>
            ) : (
              retailerPrices.map((rp, i) => (
                <Card key={rp.retailerId} style={styles.resultRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[type.bodyStrong, { color: t.ink }]}>{rp.retailerName}</Text>
                    <Text style={[type.mono, { color: t.ink3 }]}>
                      {shoppers(rp.observationCount)} · {daysAgo(rp.freshestObservedOn)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[type.heading, { color: t.ink }]}>{moneyText(rp.price)}</Text>
                    {i === 0 && retailerPrices.length > 1 ? <Pill label="cheapest" tone="sage" /> : null}
                  </View>
                </Card>
              ))
            )}
          </>
        ) : !soldAtHome ? (
          <Card style={{ backgroundColor: t.heroTint, gap: 4 }}>
            <Text style={[type.heading, { color: t.onHeroTint }]}>Not sold at home</Text>
            <Text style={[type.small, { color: t.onHeroTint }]}>
              We can't find this in {home.name}. If you want it, this is the trip to buy it.
            </Text>
          </Card>
        ) : (
          <>
            <Label>At home in {home.name}</Label>
            <EstimateCard channel="in_store" est={session.home?.inStore ?? null} />
            <EstimateCard channel="online" est={session.home?.online ?? null} />
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {mode === 'abroad' && !dest ? (
          <Button title="Pick a destination first" onPress={() => router.push('/dest-country')} />
        ) : (
          <Button
            title={mode === 'home' ? 'Log a local price' : 'Log the price you see'}
            onPress={() => router.push('/price')}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thisOne: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9, minWidth: 80, alignItems: 'center' },
  input: { borderRadius: radius.field, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  footer: { paddingBottom: 16, paddingTop: 8 },
});
