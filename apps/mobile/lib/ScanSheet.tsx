import { Text, View, Pressable, StyleSheet } from 'react-native';
import { format } from '@hauliday/money';
import type { CaptureSession } from './capture';
import type { Estimate } from './catalog';
import { useTokens, type, radius } from './theme';
import { Button, ConfidencePill, ChannelPill, Icon, daysAgo, shoppers, sourceNote } from './ui';
import { VerdictHero } from './VerdictHero';
import { buildVerdict } from './verdictView';
import type { CurrencyCode } from '@hauliday/money';

/** "usually ฿299 · Boots · 6 shoppers · 3 days ago" — never a bare number (#4). */
export function ledgerLine(est: Estimate, where: string | null, prefix = 'usually'): string {
  const bits = [
    `${prefix} ${est.price ? format(est.price) : '—'}`,
    where,
    shoppers(est.observationCount),
    daysAgo(est.freshestObservedOn),
    sourceNote(est.dominantSource),
  ].filter(Boolean);
  return bits.join(' · ');
}

/**
 * The instant verdict, as a bottom sheet over the camera. If the crowd already
 * knows the destination shelf price we answer straight away and ask one
 * question: is the shelf in front of you the same? Otherwise we show the home
 * side and go to price entry.
 */
export function ScanSheet({
  session,
  destCode,
  homeCurrency,
  homeName,
  onSame,
  onDifferent,
  onDetails,
  onClose,
}: {
  session: CaptureSession;
  destCode: string;
  homeCurrency: CurrencyCode;
  homeName: string;
  onSame: () => void;
  onDifferent: () => void;
  onDetails: () => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const v = session.variant;
  if (!v) return null;
  const crowd = session.dest?.estimate.price ? session.dest : null;
  const view = crowd
    ? buildVerdict(crowd.estimate.price!, destCode, homeCurrency, session.home)
    : null;

  return (
    <View style={[s.sheet, { backgroundColor: t.surface }]} accessibilityViewIsModal>
      <View style={[s.grabber, { backgroundColor: t.surface3 }]} />
      <View style={s.head}>
        <Pressable style={{ flex: 1 }} onPress={onDetails} accessibilityRole="button" accessibilityLabel="Product details">
          <Text style={[type.label, { color: t.hero }]}>{v.brand}</Text>
          <Text style={[type.heading, { color: t.ink }]} numberOfLines={2}>
            {v.productName}
          </Text>
          <Text style={[type.small, { color: t.ink3 }]}>
            {v.sizeValue ? `${v.sizeValue}${v.sizeUnit ?? ''} · ` : ''}
            {v.market} market · details ›
          </Text>
        </Pressable>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="x" size={22} color={t.ink3} />
        </Pressable>
      </View>

      {crowd ? (
        <>
          {view ? (
            <VerdictHero verdict={view.verdict} compact />
          ) : (
            <Text style={[type.small, { color: t.ink2 }]}>
              We can't convert {crowd.estimate.price!.currency} to {homeCurrency} yet, so no verdict.
            </Text>
          )}
          <View style={s.ledger}>
            <Text style={[type.mono, { color: t.ink2, flexShrink: 1 }]}>
              {ledgerLine(crowd.estimate, crowd.topRetailer)}
            </Text>
            <View style={s.pills}>
              <ChannelPill channel="in_store" />
              <ConfidencePill score={crowd.estimate.confidence} />
            </View>
          </View>
          <Text style={[type.smallStrong, { color: t.ink }]}>Is that the price on the shelf?</Text>
          <View style={s.row}>
            <Button title="Same price" icon="check" onPress={onSame} style={{ flex: 1 }} />
            <Button title="It's different" variant="ghost" onPress={onDifferent} style={{ flex: 1 }} />
          </View>
        </>
      ) : (
        <>
          <Text style={[type.small, { color: t.ink2 }]}>
            Nobody's logged the shelf price here yet. Tell us what it says and you'll get the verdict.
          </Text>
          <HomeLines session={session} homeName={homeName} />
          <Button title="Enter the shelf price" onPress={onDifferent} />
        </>
      )}
    </View>
  );
}

function HomeLines({ session, homeName }: { session: CaptureSession; homeName: string }) {
  const t = useTokens();
  const h = session.home;
  if (!h?.soldAtHome) {
    return (
      <View style={[s.homeCard, { backgroundColor: t.heroTint }]}>
        <Text style={[type.smallStrong, { color: t.onHeroTint }]}>Not sold in {homeName}</Text>
        <Text style={[type.small, { color: t.onHeroTint }]}>If you want it, this is the trip to buy it.</Text>
      </View>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      {(['inStore', 'online'] as const).map((k) => {
        const est = h[k];
        if (!est?.price) return null;
        return (
          <View key={k} style={[s.homeCard, { backgroundColor: t.surface2 }]}>
            <View style={s.pills}>
              <Text style={[type.label, { color: t.ink3 }]}>At home</Text>
              <ChannelPill channel={k === 'inStore' ? 'in_store' : 'online'} />
              <ConfidencePill score={est.confidence} />
            </View>
            <Text style={[type.mono, { color: t.ink2 }]}>{ledgerLine(est, homeName, 'typically')}</Text>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    padding: 18,
    paddingTop: 10,
    gap: 12,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 2 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  ledger: { gap: 6 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  homeCard: { borderRadius: radius.field, padding: 12, gap: 6 },
});
