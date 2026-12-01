import type { ReactNode } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { format, type Money } from '@hauliday/money';
import type { Verdict } from '@hauliday/verdict';
import type { Estimate } from './catalog';
import { FX_SNAPSHOT } from './fxSnapshot';
import { useTokens, type, radius, fonts } from './theme';
import { ChannelPill, ConfidencePill, daysAgo, shoppers, sourceNote } from './ui';

/**
 * hd-1 — the price ladder (D-044). Hauliday's signature part: every step from
 * the sticker on the shelf to what you actually save, each rung showing where
 * its number came from. Nothing is a bare number (#4); the home rung names its
 * channel (#3).
 */
export function PriceLadder({
  verdict,
  destShelf,
  shelfNote,
  taxFree,
  rate,
  homeEst,
  homeChannel,
  homeName,
}: {
  verdict: Verdict;
  destShelf: Money;
  shelfNote: string;
  taxFree: number;
  rate: string;
  homeEst: Estimate | null;
  homeChannel: 'in_store' | 'online' | null;
  homeName: string;
}) {
  const t = useTokens();
  const homePrice = homeEst?.price ?? null;
  const saving = verdict.savings;
  const positive = !!saving && saving.amountMinor > 0n;
  const rateShort = Number(rate).toPrecision(3);

  return (
    <View style={[styles.wrap, { backgroundColor: t.surface }]}>
      <Text style={[type.label, { color: t.ink3, marginBottom: 6 }]}>hd-1 · price ladder</Text>

      <Rung label="Shelf price" value={format(destShelf)}>
        <Text style={[type.mono, { color: t.ink3 }]}>{shelfNote}</Text>
      </Rung>

      {taxFree > 0 ? (
        <Rung label="After tax-free refund" value={format(verdict.effectiveDest)}>
          <Text style={[type.mono, { color: t.ink3 }]}>−{Math.round(taxFree * 100)}% refund, claimed at the airport</Text>
        </Rung>
      ) : null}

      <Rung label="On your card" value={`≈ ${format(verdict.effectiveHome)}`}>
        <Text style={[type.mono, { color: t.ink3 }]}>
          card FX {rateShort} · as of {FX_SNAPSHOT.asOf}
        </Text>
      </Rung>

      <Rung label={`At home in ${homeName}`} value={homePrice ? format(homePrice) : 'not sold'}>
        {homeEst && homePrice ? (
          <View style={{ gap: 5 }}>
            <Text style={[type.mono, { color: t.ink3 }]}>
              {[shoppers(homeEst.observationCount), daysAgo(homeEst.freshestObservedOn), sourceNote(homeEst.dominantSource)]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <View style={styles.pills}>
              {homeChannel ? <ChannelPill channel={homeChannel} /> : null}
              <ConfidencePill score={homeEst.confidence} />
            </View>
            {homeChannel === 'online' ? (
              <Text style={[type.small, { color: t.ink3 }]}>No in-store price at home yet, so this is the online one.</Text>
            ) : null}
          </View>
        ) : (
          <Text style={[type.mono, { color: t.ink3 }]}>nobody's seen it on a shelf at home</Text>
        )}
      </Rung>

      <Rung
        label={positive ? 'You save' : saving ? 'Difference' : 'Verdict'}
        value={
          saving
            ? positive
              ? format(saving)
              : `${format({ ...saving, amountMinor: -saving.amountMinor })} more`
            : 'only here'
        }
        last
        accent={positive ? t.onSageTint : saving ? t.ink2 : t.onHeroTint}
      >
        {verdict.savingsPct != null ? (
          <Text style={[type.mono, { color: t.ink3 }]}>
            {verdict.savingsPct > 0 ? `${verdict.savingsPct}% under home` : verdict.savingsPct < 0 ? `${-verdict.savingsPct}% over home` : 'level with home'} · excl. shipping
          </Text>
        ) : null}
      </Rung>
    </View>
  );
}

function Rung({
  label,
  value,
  children,
  last,
  accent,
}: {
  label: string;
  value: string;
  children?: ReactNode;
  last?: boolean;
  accent?: string;
}) {
  const t = useTokens();
  return (
    <View style={styles.rung}>
      <View style={styles.railCol}>
        <View style={[styles.dot, { backgroundColor: last ? t.hero : t.surface3 }]} />
        {!last ? <View style={[styles.rail, { backgroundColor: t.surface3 }]} /> : null}
      </View>
      <View style={[styles.body, !last && { paddingBottom: 14 }]}>
        <View style={styles.top}>
          <Text style={[last ? type.bodyStrong : type.small, { color: t.ink2, flexShrink: 1 }]}>{label}</Text>
          <Text style={[last ? styles.lastValue : styles.value, { color: accent ?? t.ink }]}>{value}</Text>
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.card, padding: 16 },
  rung: { flexDirection: 'row', gap: 12 },
  railCol: { width: 10, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  rail: { flex: 1, width: 2, marginTop: 2 },
  body: { flex: 1, gap: 3 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  value: { fontFamily: fonts.monoMedium, fontSize: 15 },
  lastValue: { fontFamily: fonts.display, fontSize: 22 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
