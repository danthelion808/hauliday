import { useCallback, useMemo, useState } from 'react';
import { Text, View, StyleSheet, SectionList, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { format } from '@hauliday/money';
import { suggestedShelfTargets } from '@hauliday/verdict';
import { useTrip } from '../../lib/trip';
import { useHaul, type HaulItem, type HaulStatus } from '../../lib/haul';
import { marketByCode, taxFreeRate } from '../../lib/markets';
import { crossRate } from '../../lib/fxSnapshot';
import { Label, Pill, Segmented, Wordmark, type PillTone } from '../../lib/ui';
import { useTokens, type, radius } from '../../lib/theme';

const SECTIONS: { status: HaulStatus; title: string }[] = [
  { status: 'to_find', title: 'to find' },
  { status: 'found', title: 'found' },
  { status: 'bought', title: 'bought' },
  { status: 'skipped', title: 'skipped' },
];
const NEXT: Record<HaulStatus, HaulStatus> = { to_find: 'found', found: 'bought', bought: 'to_find', skipped: 'to_find' };
const TONE: Record<HaulStatus, PillTone> = { to_find: 'stone', found: 'hero', bought: 'sage', skipped: 'butter' };

/** The haul list (D-048): the trip's list by status, plus Someday. */
export default function HaulTab() {
  const t = useTokens();
  const { active, home } = useTrip();
  const haul = useHaul();
  // Default follows the trip, which may load after first render (cache, then server).
  const [picked, setView] = useState<'trip' | 'someday' | null>(null);
  const view = picked ?? (active ? 'trip' : 'someday');
  useFocusEffect(useCallback(() => void haul.refresh(), [haul.refresh]));

  const tripId = view === 'trip' ? active?.trip.id ?? null : null;
  const items = view === 'trip' && !active ? [] : haul.forTrip(tripId);
  const market = view === 'trip' ? active?.city ?? null : null;

  const sections = useMemo(
    () =>
      view === 'someday'
        ? [{ title: 'someday', data: items }]
        : SECTIONS.map((s) => ({ title: s.title, data: items.filter((i) => i.status === s.status) })).filter(
            (s) => s.data.length > 0,
          ),
    [items, view],
  );

  function lookFor(item: HaulItem): string | null {
    const code = market?.code ?? item.wantIn;
    const m = code ? marketByCode(code) : null;
    if (!m || !item.target) return null;
    const rate = crossRate(m.currency, home.currency);
    if (!rate || item.target.currency !== home.currency) return null;
    const tg = suggestedShelfTargets(item.target, { taxFreeRate: taxFreeRate(m.code), rate, destCurrency: m.currency });
    return `pounce under ${format(tg.worthIt)}`;
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['top', 'left', 'right']}>
      <View style={{ paddingTop: 4 }}>
        <Wordmark />
      </View>
      <Segmented
        options={[
          { value: 'trip', label: active?.city ? `${active.city.name}` : 'Trip' },
          { value: 'someday', label: `Someday · ${haul.forTrip(null).length}` },
        ]}
        value={view}
        onChange={setView}
      />
      <SectionList
        sections={sections}
        keyExtractor={(i) => i.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 16 }}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        renderSectionHeader={({ section }) => (
          <View style={{ marginTop: 16, marginBottom: 8 }}>
            <Label>
              {section.title} · {section.data.length}
            </Label>
          </View>
        )}
        ListEmptyComponent={
          <Text style={[type.body, { color: t.ink3, textAlign: 'center', marginTop: 32, paddingHorizontal: 12 }]}>
            {view === 'trip' && !active
              ? 'No trip yet. Add one on the Trip tab and your list lives there.'
              : view === 'trip'
                ? 'Nothing on this trip yet. Bookmark things in Explore or after a scan.'
                : 'Someday is for things you want on whichever trip comes next.'}
          </Text>
        }
        renderItem={({ item }) => {
          const look = lookFor(item);
          const where = item.wantIn ? marketByCode(item.wantIn) : null;
          return (
            <Pressable
              style={({ pressed }) => [styles.row, { backgroundColor: t.surface, opacity: pressed ? 0.85 : 1 }]}
              onPress={() => router.push({ pathname: '/haul-item/[id]', params: { id: item.id } })}
              accessibilityRole="button"
              accessibilityLabel={item.variant.productName}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.label, { color: t.link }]}>{item.variant.brand}</Text>
                <Text style={[type.bodyStrong, { color: t.ink }]} numberOfLines={2}>
                  {item.variant.productName}
                </Text>
                <View style={styles.pills}>
                  {item.paid ? <Pill label={`paid ${format(item.paid)}`} tone="sage" /> : null}
                  {look ? <Pill label={look} tone="sage" /> : null}
                  {item.target ? <Pill label={`target ${format(item.target)}`} tone="hero" /> : null}
                  {view === 'someday' && where ? <Pill label={`${where.flag} ${where.name}`} /> : null}
                </View>
              </View>
              {view === 'trip' ? (
                <Pressable
                  onPress={() => haul.update(item.id, { status: NEXT[item.status], ...(NEXT[item.status] !== 'bought' ? { paid: null } : {}) })}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Mark ${NEXT[item.status].replace('_', ' ')}`}
                >
                  <Pill label={item.status.replace('_', ' ')} tone={TONE[item.status]} />
                </Pressable>
              ) : null}
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.field, padding: 14 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
});
