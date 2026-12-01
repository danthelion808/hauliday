import { useEffect, useState } from 'react';
import { Text, View, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { fromDecimal, scale, format, minorUnits, type Money } from '@hauliday/money';
import { useCapture } from '../lib/capture';
import { useTrip } from '../lib/trip';
import { taxFreeRate } from '../lib/markets';
import { toHome, FX_SNAPSHOT } from '../lib/fxSnapshot';
import { Button, Icon } from '../lib/ui';
import { ledgerLine } from '../lib/ScanSheet';
import { useTokens, type, radius, fonts } from '../lib/theme';

function tryParse(text: string, currency: Money['currency']): Money | null {
  // Zero-decimal currencies (JPY/KRW) take whole numbers only.
  const pattern = minorUnits(currency) === 0 ? /^\d+$/ : /^\d+(\.\d+)?$/;
  if (!pattern.test(text)) return null;
  try {
    const m = fromDecimal(text, currency);
    return m.amountMinor > 0n ? m : null;
  } catch {
    return null;
  }
}

export default function Price() {
  const t = useTokens();
  const { mode, shopping, home } = useTrip();
  const { session, setDestShelfMinor } = useCapture();
  const [text, setText] = useState('');

  useEffect(() => {
    if (!session || !shopping) router.replace('/scan');
  }, [session, shopping]);
  if (!session || !shopping) return null;

  const atHome = mode === 'home';
  const cur = shopping.currency;
  const tf = atHome ? 0 : taxFreeRate(shopping.code);
  const parsed = tryParse(text, cur);
  const crowd = !atHome && session.dest?.estimate.price ? session.dest : null;

  let convLine = '';
  if (parsed && !atHome) {
    const homeAmt = toHome(parsed, home.currency);
    if (homeAmt) {
      convLine = `≈ ${format(homeAmt)}`;
      if (tf > 0) {
        const effective = toHome(scale(parsed, 1 - tf), home.currency);
        if (effective) convLine += `  ·  tax-free ≈ ${format(effective)}`;
      }
    } else {
      convLine = `No ${cur}→${home.currency} rate yet`;
    }
  }

  const confirm = () => {
    if (!parsed) return;
    setDestShelfMinor(parsed.amountMinor);
    router.push(atHome ? '/submit' : '/result');
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.body}>
          <Text style={[type.title, { color: t.ink }]}>
            {atHome ? "What's the price here?" : "What's on the shelf?"}
          </Text>
          <Text style={[type.body, { color: t.ink3, marginTop: 6 }]}>
            Enter the price in {cur}, exactly as shown.
          </Text>

          <View style={[styles.amountCard, { backgroundColor: t.surface }]}>
            <Text style={[styles.cur, { color: t.ink3 }]}>{cur}</Text>
            <TextInput
              style={[styles.amount, { color: t.ink }]}
              value={text}
              onChangeText={setText}
              placeholder="0"
              placeholderTextColor={t.surface3}
              keyboardType={minorUnits(cur) === 0 ? 'number-pad' : 'decimal-pad'}
              autoFocus
              maxLength={12}
            />
          </View>
          <Text style={[type.bodyStrong, { color: t.onSageTint, minHeight: 22, marginTop: 10 }]}>{convLine}</Text>

          {crowd ? (
            <Text style={[type.mono, { color: t.ink3, marginTop: 4 }]}>
              {ledgerLine(crowd.estimate, crowd.topRetailer, 'others saw')}
            </Text>
          ) : null}

          {tf > 0 && (
            <View style={[styles.taxnote, { backgroundColor: t.butterTint }]}>
              <Icon name="tag" size={16} color={t.onButterTint} />
              <Text style={[type.small, { flex: 1, color: t.onButterTint }]}>
                Tax-free available here. Enter the shelf price; we'll show both the sticker and the
                after-refund price.
              </Text>
            </View>
          )}
          {!atHome && (
            <Text style={[type.mono, { color: t.ink3, marginTop: 10 }]}>card FX as of {FX_SNAPSHOT.asOf}</Text>
          )}
        </View>

        <View style={styles.footer}>
          <Button title={atHome ? 'Log this price' : 'See the verdict'} onPress={confirm} disabled={!parsed} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24 },
  flex: { flex: 1 },
  body: { flex: 1, paddingTop: 8 },
  amountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.card,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginTop: 24,
  },
  cur: { fontFamily: fonts.mono, fontSize: 18 },
  amount: { flex: 1, fontFamily: fonts.display, fontSize: 40, padding: 0 },
  taxnote: { flexDirection: 'row', gap: 9, borderRadius: radius.field, padding: 12, marginTop: 14 },
  footer: { paddingBottom: 16, paddingTop: 8 },
});
