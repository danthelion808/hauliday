import { useEffect, useState } from 'react';
import {
  Text,
  View,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useCapture } from '../lib/capture';
import { useTrip } from '../lib/trip';
import { listRetailers, type RetailerOption, type Channel } from '../lib/catalog';
import { captureObservation } from '../lib/observations';
import { placesEnabled, placesAutocomplete, placeDetails, type PlaceSuggestion, type PlaceDetail } from '../lib/places';
import { Button, Segmented, SelectRow, Icon } from '../lib/ui';
import { useTokens, makeStyles, fonts, type, radius } from '../lib/theme';

export default function Submit() {
  const t = useTokens();
  const styles = useStyles();
  const { session, clear } = useCapture();
  const { shopping: dest } = useTrip(); // the market you're shopping in (home or abroad)
  const [retailers, setRetailers] = useState<RetailerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [retailerId, setRetailerId] = useState<string | null>(null);
  const [retailerName, setRetailerName] = useState('');
  const [addingRetailer, setAddingRetailer] = useState(false);
  const [channel, setChannel] = useState<Channel>('in_store');
  const [storeName, setStoreName] = useState('');
  const [storeArea, setStoreArea] = useState('');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session?.variant || !dest || session.destShelfMinor == null) {
      router.replace('/scan');
      return;
    }
    listRetailers(dest.code)
      .then(setRetailers)
      .finally(() => setLoading(false));
  }, []);

  const usePlaces = placesEnabled() && !manual;

  useEffect(() => {
    if (channel !== 'in_store' || !usePlaces || place) {
      setSuggestions([]);
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(() => {
      void placesAutocomplete(q, dest?.code).then(setSuggestions);
    }, 250);
    return () => clearTimeout(t);
  }, [query, channel, usePlaces, place]);

  if (!session?.variant || !dest || session.destShelfMinor == null) return null;

  async function pick(placeId: string) {
    const detail = await placeDetails(placeId);
    if (detail) {
      setPlace(detail);
      setQuery('');
      setSuggestions([]);
    }
  }

  const typedRetailer = retailerName.trim();
  const hasRetailer = !!retailerId || typedRetailer.length > 0;

  async function submit() {
    if (!hasRetailer || !session?.variant || session.destShelfMinor == null || !dest) return;
    const inStore = channel === 'in_store';
    setBusy(true);
    try {
      const res = await captureObservation({
        variantId: session.variant.variantId,
        ...(retailerId
          ? { retailerId }
          : { retailerName: typedRetailer, retailerCountry: dest.code }),
        channel,
        amountMinor: Number(session.destShelfMinor),
        currency: dest.currency,
        taxInclusive: true,
        locality: dest.cityId || undefined, // the city this price was seen in (D-036)
        ...(inStore && place
          ? {
              placeId: place.placeId,
              placeName: place.name,
              placeAddress: place.address ?? undefined,
              placeLat: place.lat ?? undefined,
              placeLng: place.lng ?? undefined,
            }
          : {}),
        ...(inStore && !place
          ? { storeName: storeName.trim() || undefined, storeArea: storeArea.trim() || undefined }
          : {}),
      });
      clear();
      router.replace({
        pathname: '/scan',
        params: { toast: res.synced ? 'Thanks — price shared!' : 'Saved. Will sync when online.' },
      });
    } catch {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={styles.title}>Where did you see it?</Text>
        <Text style={styles.sub}>Your price helps the next traveller. Online and in-store stay separate.</Text>

        <View style={styles.channelRow}>
          <Segmented<Channel>
            options={[
              { value: 'in_store', label: 'In-store' },
              { value: 'online', label: 'Online' },
            ]}
            value={channel}
            onChange={setChannel}
          />
        </View>

        <ScrollView style={styles.list} contentContainerStyle={{ gap: 10, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Retailer</Text>
          {loading ? (
            <Text style={styles.note}>Loading stores…</Text>
          ) : (
            <>
              {retailers.map((r) => (
                <SelectRow
                  key={r.id}
                  selected={retailerId === r.id}
                  onPress={() => {
                    setRetailerId(r.id);
                    setRetailerName('');
                    setAddingRetailer(false);
                  }}
                >
                  <Text style={styles.rowName}>{r.name}</Text>
                </SelectRow>
              ))}

              {retailers.length === 0 && (
                <Text style={styles.note}>No {dest.name} retailers yet — add the one you saw.</Text>
              )}

              {retailers.length === 0 || addingRetailer ? (
                <TextInput
                  style={styles.input}
                  value={retailerName}
                  onChangeText={(t) => {
                    setRetailerName(t);
                    setRetailerId(null);
                  }}
                  placeholder={`Store chain, e.g. ${dest.code === 'TH' ? 'Boots' : 'Watsons'}`}
                  placeholderTextColor={t.ink3}
                  autoFocus={addingRetailer}
                />
              ) : (
                <Pressable onPress={() => setAddingRetailer(true)} hitSlop={8}>
                  <Text style={styles.link}>Don't see it? Add a retailer</Text>
                </Pressable>
              )}
            </>
          )}

          {channel === 'in_store' && (
            <View style={styles.storeBlock}>
              <Text style={styles.label}>Which store?</Text>

              {place ? (
                <View style={styles.placeCard}>
                  <Icon name="map-pin" size={18} color={t.onHeroTint} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.placeName}>{place.name}</Text>
                    {place.address ? <Text style={styles.placeAddr}>{place.address}</Text> : null}
                  </View>
                  <Pressable onPress={() => setPlace(null)} hitSlop={8}>
                    <Text style={styles.link}>Change</Text>
                  </Pressable>
                </View>
              ) : usePlaces ? (
                <>
                  <TextInput
                    style={styles.input}
                    value={query}
                    onChangeText={setQuery}
                    placeholder={`Search a store in ${dest.name}…`}
                    placeholderTextColor={t.ink3}
                  />
                  {suggestions.map((s) => (
                    <Pressable key={s.placeId} style={styles.sugRow} onPress={() => void pick(s.placeId)}>
                      <Text style={styles.sugName}>{s.primary}</Text>
                      {!!s.secondary && <Text style={styles.sugAddr}>{s.secondary}</Text>}
                    </Pressable>
                  ))}
                  <Pressable onPress={() => setManual(true)} hitSlop={8}>
                    <Text style={styles.link}>Can't find it? Enter manually</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <TextInput style={styles.input} value={storeName} onChangeText={setStoreName} placeholder="e.g. Matsukiyo Shibuya" placeholderTextColor={t.ink3} />
                  <TextInput style={styles.input} value={storeArea} onChangeText={setStoreArea} placeholder="Area / neighbourhood" placeholderTextColor={t.ink3} />
                  {placesEnabled() && (
                    <Pressable onPress={() => setManual(false)} hitSlop={8}>
                      <Text style={styles.link}>Search Maps instead</Text>
                    </Pressable>
                  )}
                </>
              )}
              <Text style={styles.hint}>Naming the exact store makes the price more useful — and powers "prices near you" later.</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Button title={busy ? 'Saving…' : 'Share this price'} onPress={() => void submit()} disabled={!hasRetailer || busy} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.paper, paddingHorizontal: 20, paddingTop: 8 },
  flex: { flex: 1 },
  title: { ...type.title, color: t.ink },
  sub: { ...type.body, color: t.ink3, marginTop: 6, marginBottom: 14 },
  channelRow: { marginBottom: 14 },
  list: { flex: 1 },
  label: { ...type.label, color: t.ink3 },
  note: { ...type.small, color: t.ink3, paddingVertical: 8 },
  rowName: { ...type.bodyStrong, color: t.ink },
  storeBlock: { gap: 8, marginTop: 10 },
  input: {
    borderRadius: radius.field,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: fonts.body,
    backgroundColor: t.surface,
    color: t.ink,
  },
  sugRow: { backgroundColor: t.surface, borderRadius: radius.field, padding: 13 },
  sugName: { ...type.bodyStrong, color: t.ink },
  sugAddr: { ...type.small, color: t.ink3, marginTop: 2 },
  placeCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.heroTint, borderRadius: radius.field, padding: 14 },
  placeName: { ...type.bodyStrong, color: t.onHeroTint },
  placeAddr: { ...type.small, color: t.onHeroTint, marginTop: 2 },
  link: { ...type.smallStrong, color: t.link },
  hint: { ...type.small, color: t.ink3 },
  footer: { paddingBottom: 16, paddingTop: 8 },
}));
