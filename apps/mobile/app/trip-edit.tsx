import { useEffect, useMemo, useState } from 'react';
import { Text, View, StyleSheet, ScrollView, Pressable, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, Stack } from 'expo-router';
import { daysBetween, homeRelief } from '@hauliday/trip';
import { format } from '@hauliday/money';
import { useTrip, destinationsByCountry } from '../lib/trip';
import { useHaul } from '../lib/haul';
import { cityById, type DestinationCity } from '../lib/markets';
import { localDateISO } from '../lib/observations';
import { Button, Icon, Label, SelectRow } from '../lib/ui';
import { useTokens, type, radius, fonts } from '../lib/theme';

const addDays = (iso: string, n: number) =>
  new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const pretty = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Create or edit a trip: where, and when (D-047). */
export default function TripEdit() {
  const t = useTokens();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { trips, saveTrip, deleteTrip, rulesFor, home } = useTrip();
  const haul = useHaul();
  const existing = useMemo(() => trips.find((x) => x.id === id), [trips, id]);
  const today = localDateISO();

  const [city, setCity] = useState<DestinationCity | null>(existing ? cityById(existing.city) ?? null : null);
  const [startsOn, setStartsOn] = useState(existing?.startsOn ?? addDays(today, 7));
  const [nights, setNights] = useState(existing ? daysBetween(existing.startsOn, existing.endsOn) : 4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Trips can arrive after first render (cache, then server): fill the form once they do.
  useEffect(() => {
    if (!existing) return;
    setCity(cityById(existing.city) ?? null);
    setStartsOn(existing.startsOn);
    setNights(daysBetween(existing.startsOn, existing.endsOn));
  }, [existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const endsOn = addDays(startsOn, nights);
  const homeRules = rulesFor(home.code);
  const relief = homeRules ? homeRelief(homeRules, { startsOn, endsOn }) : null;
  const someday = haul.forTrip(null).filter((i) => !city || i.wantIn === city.code);

  async function save() {
    if (!city) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await saveTrip({ id: existing?.id, city, startsOn, endsOn });
      // New trip: pull in the Someday items you'd tagged for this country.
      if (!existing) for (const it of someday) haul.update(it.id, { tripId: saved.id });
      router.back();
    } catch {
      setError("Couldn't save the trip. Check your connection and try again.");
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    const go = async () => {
      await deleteTrip(existing.id).catch(() => setError("Couldn't delete the trip."));
      await haul.refresh();
      router.back();
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this trip? Its haul items move to Someday.')) void go();
    } else {
      Alert.alert('Delete this trip?', 'Its haul items move to Someday.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void go() },
      ]);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: existing ? 'Edit trip' : 'New trip' }} />
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 16 }}>
        <Label>when</Label>
        <View style={[styles.dates, { backgroundColor: t.surface }]}>
          <Stepper
            label="leave"
            value={pretty(startsOn)}
            onMinus={() => setStartsOn((d) => (d > today ? addDays(d, -1) : d))}
            onPlus={() => setStartsOn((d) => addDays(d, 1))}
          />
          <Stepper
            label="nights"
            value={String(nights)}
            onMinus={() => setNights((n) => Math.max(0, n - 1))}
            onPlus={() => setNights((n) => Math.min(60, n + 1))}
          />
          <Text style={[type.mono, { color: t.ink3 }]}>
            back {pretty(endsOn)}
            {relief ? ` · ${format(relief.allowance)} ${home.code === 'SG' ? 'GST relief' : 'allowance'}` : ''}
          </Text>
        </View>

        <Label>where</Label>
        {destinationsByCountry().map(({ country, cities }) => (
          <View key={country.code} style={{ gap: 6 }}>
            <Text style={[type.smallStrong, { color: t.ink2 }]}>
              {country.flag} {country.name}
            </Text>
            {cities.map((c) => (
              <SelectRow key={c.cityId} selected={city?.cityId === c.cityId} onPress={() => setCity(c)}>
                <Text style={[type.bodyStrong, { color: t.ink }]}>{c.city}</Text>
              </SelectRow>
            ))}
          </View>
        ))}

        {!existing && city && someday.length > 0 ? (
          <Text style={[type.small, { color: t.ink2 }]}>
            {someday.length} Someday item{someday.length === 1 ? '' : 's'} for {city.country} will move onto this trip.
          </Text>
        ) : null}
        {error ? <Text style={[type.small, { color: t.danger }]}>{error}</Text> : null}
        {existing ? (
          <Pressable onPress={() => void remove()} hitSlop={8} accessibilityRole="button">
            <Text style={[type.small, { color: t.danger, textAlign: 'center', paddingVertical: 8 }]}>Delete this trip</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          title={busy ? 'Saving…' : existing ? 'Save trip' : city ? `Plan ${city.name}` : 'Pick a city'}
          onPress={() => void save()}
          disabled={!city || busy}
        />
      </View>
    </SafeAreaView>
  );
}

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  const t = useTokens();
  return (
    <View style={styles.stepper}>
      <Text style={[type.label, { color: t.ink3, width: 60 }]}>{label}</Text>
      <Pressable onPress={onMinus} style={[styles.stepBtn, { backgroundColor: t.surface2 }]} accessibilityRole="button" accessibilityLabel={`Earlier ${label}`}>
        <Icon name="minus" size={16} />
      </Pressable>
      <Text style={[styles.stepValue, { color: t.ink }]}>{value}</Text>
      <Pressable onPress={onPlus} style={[styles.stepBtn, { backgroundColor: t.surface2 }]} accessibilityRole="button" accessibilityLabel={`Later ${label}`}>
        <Icon name="plus" size={16} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  dates: { borderRadius: radius.card, padding: 14, gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepValue: { flex: 1, textAlign: 'center', fontFamily: fonts.display, fontSize: 18 },
  footer: { paddingBottom: 16, paddingTop: 8 },
});
