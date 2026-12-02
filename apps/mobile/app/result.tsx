import { useEffect } from 'react';
import { Text, View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { money, format } from '@hauliday/money';
import { useCapture } from '../lib/capture';
import { useTrip } from '../lib/trip';
import { useHaulToggle, useHaul } from '../lib/haul';
import { useAutoShare } from '../lib/autoShare';
import { useShopSession } from '../lib/shopSession';
import { ShareStrip } from '../lib/ShareStrip';
import { VerdictHero } from '../lib/VerdictHero';
import { PriceLadder } from '../lib/PriceLadder';
import { buildVerdict } from '../lib/verdictView';
import { Button, daysAgo, shoppers } from '../lib/ui';
import { useTokens, type } from '../lib/theme';

export default function Result() {
  const t = useTokens();
  const { session, clear } = useCapture();
  const { dest, home } = useTrip();
  const haulToggle = useHaulToggle();
  const haul = useHaul();
  const share = useAutoShare(dest?.code ?? null, dest?.currency ?? null);
  const { shop, addToBasket, removeFromBasket } = useShopSession();

  useEffect(() => {
    if (!session || !dest || session.destShelfMinor == null) router.replace('/scan');
  }, [session, dest]);
  if (!session || !dest || session.destShelfMinor == null) return null;

  const destShelf = money(session.destShelfMinor, dest.currency);
  const view = buildVerdict(destShelf, dest.code, home.currency, session.home);
  const scanAnother = () => {
    clear();
    router.replace('/scan');
  };

  if (!view) {
    // No card FX for this corridor yet — don't fabricate a verdict (#4).
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]}>
        <View style={styles.noFx}>
          <Text style={[type.title, { color: t.ink, textAlign: 'center' }]}>Can't convert this one yet</Text>
          <Text style={[type.body, { color: t.ink3, textAlign: 'center' }]}>
            We don't have a card FX rate for {dest.currency} → {home.currency} yet. The shelf price is{' '}
            {format(destShelf)}.
          </Text>
        </View>
        <View style={styles.footer}>
          <Button title="Scan another" onPress={scanAnother} />
        </View>
      </SafeAreaView>
    );
  }

  const crowd = session.dest;
  const shelfNote =
    session.confirmedEstimate && crowd
      ? `crowd price you confirmed · ${shoppers(crowd.estimate.observationCount)} · ${daysAgo(crowd.estimate.freshestObservedOn)}`
      : 'you entered it';

  const variantId = session.variant?.variantId ?? null;
  const inBasket =
    !!shop && !!variantId && shop.basket.some((b) => b.variantId === variantId);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
        {session.variant ? (
          <View>
            <Text style={[type.label, { color: t.link }]}>{session.variant.brand}</Text>
            <Text style={[type.heading, { color: t.ink }]}>{session.variant.productName}</Text>
          </View>
        ) : null}

        <VerdictHero verdict={view.verdict} />

        <PriceLadder
          verdict={view.verdict}
          destShelf={destShelf}
          shelfNote={shelfNote}
          taxFree={view.taxFree}
          rate={view.rate}
          homeEst={view.homeEst}
          homeChannel={view.homeChannel}
          homeName={home.name}
        />

        {share.live && variantId ? (
          <Pressable
            onPress={() => {
              // The basket and the haul move together (D-048): out of the basket
              // means found-not-bought; back in means bought at this shelf price.
              const ticked = share.tick ? haul.items.find((i) => i.id === share.tick!.id) : undefined;
              if (inBasket) {
                removeFromBasket(variantId);
                if (ticked) haul.update(ticked.id, { status: 'found', paid: null });
              } else {
                addToBasket({
                  variantId,
                  name: session.variant!.productName,
                  shelfMinor: destShelf.amountMinor.toString(),
                  currency: destShelf.currency,
                  obsLocalId: null,
                });
                if (ticked) haul.update(ticked.id, { status: 'bought', paid: destShelf });
              }
            }}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={[type.small, { color: t.ink3, textAlign: 'center' }]}>
              {inBasket ? 'Counted towards tax-free at this shop · ' : 'Not in your basket · '}
              <Text style={{ color: t.link }}>{inBasket ? 'not buying it' : 'add it back'}</Text>
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {share.tick ? (
          <View style={[styles.tick, { backgroundColor: t.heroTint }]}>
            <Text style={[type.smallStrong, { color: t.onHeroTint, flex: 1 }]}>
              {inBasket ? 'Ticked off your haul: bought' : 'On your haul: found, not bought'}
            </Text>
            <Text style={[type.smallStrong, { color: t.link }]} onPress={share.undoTick} accessibilityRole="button">
              undo
            </Text>
          </View>
        ) : null}
        {share.live ? (
          <ShareStrip state={share.state} onUndo={() => void share.undo()} />
        ) : (
          <Button title="Contribute this price" onPress={() => router.push('/submit')} />
        )}
        <View style={styles.row}>
          {session.variant ? (
            <Button
              title={haulToggle.has(session.variant.variantId) ? 'On your haul' : 'Add to haul'}
              icon="bookmark"
              variant="ghost"
              onPress={() => haulToggle.toggle(session.variant!)}
              style={{ flex: 1 }}
            />
          ) : null}
          <Button title="Scan another" icon="maximize" variant="ghost" onPress={scanAnother} style={{ flex: 1 }} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  noFx: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  footer: { paddingBottom: 16, paddingTop: 8, gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  tick: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11 },
});
