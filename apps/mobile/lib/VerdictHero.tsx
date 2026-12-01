import { Text, View, StyleSheet } from 'react-native';
import { format } from '@hauliday/money';
import type { Verdict } from '@hauliday/verdict';
import { useTokens, type, radius, fonts, type Tokens } from './theme';
import { VERDICT_TONE } from './verdictView';

const FIXED_INK = '#1B1A17';

function heroColors(t: Tokens, v: Verdict): { bg: string; fg: string; fg2: string } {
  switch (VERDICT_TONE[v.state]) {
    case 'sage':
      return { bg: t.sage, fg: FIXED_INK, fg2: 'rgba(27,26,23,0.72)' };
    case 'butter':
      return { bg: t.butter, fg: FIXED_INK, fg2: 'rgba(27,26,23,0.72)' };
    case 'hero':
      return { bg: t.hero, fg: t.onHero, fg2: 'rgba(244,239,230,0.82)' };
    default:
      return { bg: t.stoneTint, fg: t.ink, fg2: t.ink2 };
  }
}

/** The one hero per screen: the saving is the number (D-044). */
export function VerdictHero({ verdict, compact }: { verdict: Verdict; compact?: boolean }) {
  const t = useTokens();
  const c = heroColors(t, verdict);
  const saving = verdict.savings && verdict.savingsPct != null;
  const positive = saving && verdict.savingsPct! > 0;

  const big =
    verdict.state === 'only_here'
      ? 'Only here'
      : positive
        ? format(verdict.savings!)
        : saving
          ? `${verdict.savingsPct! < 0 ? '+' : ''}${Math.abs(verdict.savingsPct!)}%`
          : '';
  const caption =
    verdict.state === 'only_here'
      ? 'not sold at home'
      : positive
        ? `you save · ${verdict.savingsPct}% under home`
        : verdict.savingsPct! < 0
          ? 'dearer than at home'
          : 'same as home';

  return (
    <View style={[s.card, { backgroundColor: c.bg, padding: compact ? 16 : 20 }]}>
      <Text style={[type.label, { color: c.fg2 }]}>{verdict.headline}</Text>
      <Text
        style={[compact ? s.bigCompact : type.hero, { color: c.fg }]}
        adjustsFontSizeToFit
        numberOfLines={1}
      >
        {big}
      </Text>
      <Text style={[type.smallStrong, { color: c.fg }]}>{caption}</Text>
      {!compact ? <Text style={[type.small, { color: c.fg2, marginTop: 6 }]}>{verdict.detail}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: radius.card, gap: 2 },
  bigCompact: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.4 },
});
