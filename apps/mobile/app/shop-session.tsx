import { useEffect, useMemo, useState } from 'react';
import {
  Text,
  View,
  Pressable,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useTrip } from '../lib/trip';
import { useShopSession } from '../lib/shopSession';
import { listRetailers, type RetailerOption } from '../lib/catalog';
import {
  placesEnabled,
  placesAutocomplete,
  placeDetails,
  placesNearby,
  type PlaceSuggestion,
  type PlaceDetail,
  type NearbyPlace,
} from '../lib/places';
import { Button, Icon, Label } from '../lib/ui';
import { useTokens, type, radius } from '../lib/theme';

/** Best-guess chain for a Google place: the retailer whose name appears in it. */
function matchRetailer(placeName: string, retailers: RetailerOption[]): RetailerOption | null {
  const n = placeName.toLowerCase();
  const hits = retailers.filter((r) => n.includes(r.name.toLowerCase()));
  return hits.sort((a, b) => b.name.length - a.name.length)[0] ?? null;
}

type NearbyState = 'idle' | 'locating' | 'denied' | 'done';

export default function ShopSessionPicker() {
  const t = useTokens();
  const { shopping, hydrated } = useTrip();
  const { start } = useShopSession();
  const [retailers, setRetailers] = useState<RetailerOption[]>([]);
  const [nearbyState, setNearbyState] = useState<NearbyState>('idle');
  const [nearby, setNearby] = useState<NearbyPlace[]>([]);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [manual, setManual] = useState(!placesEnabled());
  const [storeName, setStoreName] = useState('');
  const [storeArea, setStoreArea] = useState('');
  const [retailerId, setRetailerId] = useState<string | null>(null);
  const [chainText, setChainText] = useState('');

  useEffect(() => {
    if (!hydrated) return;
    if (!shopping) {
      router.replace('/scan');
      return;
    }
    void listRetailers(shopping.code).then(setRetailers);
    // Only look up location without asking if it's already been granted; the
    // prompt itself waits for a tap (D-041: foreground only, only on this screen).
    if (placesEnabled()) {
      void Location.getForegroundPermissionsAsync()
        .then((p) => {
          if (p.granted) void findNearby(false);
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, shopping?.code]);

  useEffect(() => {
    if (manual || place) return setSuggestions([]);
    const q = query.trim();
    if (q.length < 2) return setSuggestions([]);
    const timer = setTimeout(() => void placesAutocomplete(q, shopping?.code).then(setSuggestions), 250);
    return () => clearTimeout(timer);
  }, [query, manual, place, shopping?.code]);

  async function findNearby(ask: boolean) {
    setNearbyState('locating');
    try {
      const perm = ask
        ? await Location.requestForegroundPermissionsAsync()
        : await Location.getForegroundPermissionsAsync();
      if (!perm.granted) return setNearbyState('denied');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      // Used for this one ranking request, then dropped — never stored (D-041).
      setNearby(await placesNearby(pos.coords.latitude, pos.coords.longitude));
      setNearbyState('done');
    } catch {
      setNearbyState('denied');
    }
  }

  function choosePlace(p: PlaceDetail) {
    setPlace(p);
    const m = matchRetailer(p.name, retailers);
    setRetailerId(m?.id ?? null);
    setChainText(m ? '' : p.name.split(/\s[-–·|]\s|\s\(/)[0] ?? p.name);
  }

  async function pickSuggestion(id: string) {
    const d = await placeDetails(id);
    if (d) {
      choosePlace(d);
      setQuery('');
    }
  }

  const chosenRetailer = useMemo(() => retailers.find((r) => r.id === retailerId) ?? null, [retailers, retailerId]);
  const chainName = chosenRetailer?.name ?? chainText.trim();
  const haveStore = !!place || (manual && storeName.trim().length > 0);
  const canStart = !!shopping && haveStore && chainName.length > 0;

  function begin() {
    if (!canStart || !shopping) return;
    start({
      marketCode: shopping.code,
      cityId: shopping.cityId,
      currency: shopping.currency,
      retailerName: chainName,
      ...(chosenRetailer ? { retailerId: chosenRetailer.id } : {}),
      ...(place
        ? {
            placeId: place.placeId,
            placeName: place.name,
            placeAddress: place.address ?? undefined,
            placeLat: place.lat ?? undefined,
            placeLng: place.lng ?? undefined,
          }
        : { storeName: storeName.trim(), storeArea: storeArea.trim() || undefined }),
    });
    if (router.canGoBack()) router.back();
    else router.replace('/scan');
  }

  if (!shopping) return null;

  const inputStyle = [styles.input, { backgroundColor: t.surface, color: t.ink }];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
          <Text style={[type.body, { color: t.ink2 }]}>
            Tell us the shop once and every price you check here is shared with the next traveller
            automatically. You can undo any of them.
          </Text>

          {place ? (
            <View style={[styles.chosen, { backgroundColor: t.heroTint }]}>
              <Icon name="map-pin" size={18} color={t.onHeroTint} />
              <View style={{ flex: 1 }}>
                <Text style={[type.bodyStrong, { color: t.onHeroTint }]}>{place.name}</Text>
                {place.address ? <Text style={[type.small, { color: t.onHeroTint }]}>{place.address}</Text> : null}
              </View>
              <Pressable onPress={() => setPlace(null)} hitSlop={8} accessibilityRole="button">
                <Text style={[type.smallStrong, { color: t.link }]}>Change</Text>
              </Pressable>
            </View>
          ) : manual ? (
            <View style={{ gap: 8 }}>
              <Label>Which shop?</Label>
              <TextInput style={inputStyle} value={storeName} onChangeText={setStoreName} placeholder="e.g. Boots Siam Paragon" placeholderTextColor={t.ink3} />
              <TextInput style={inputStyle} value={storeArea} onChangeText={setStoreArea} placeholder="Area / neighbourhood (optional)" placeholderTextColor={t.ink3} />
              {placesEnabled() ? (
                <Pressable onPress={() => setManual(false)} hitSlop={8}>
                  <Text style={[type.smallStrong, { color: t.link }]}>Search Maps instead</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <>
              <View style={{ gap: 8 }}>
                <Label>Near you</Label>
                {nearbyState === 'idle' ? (
                  <Button title="Find shops near me" icon="navigation" variant="ghost" onPress={() => void findNearby(true)} />
                ) : nearbyState === 'locating' ? (
                  <ActivityIndicator color={t.hero} />
                ) : nearbyState === 'denied' ? (
                  <Text style={[type.small, { color: t.ink3 }]}>No location — search or enter the shop below.</Text>
                ) : nearby.length === 0 ? (
                  <Text style={[type.small, { color: t.ink3 }]}>Nothing nearby turned up. Search below.</Text>
                ) : (
                  nearby.slice(0, 8).map((p) => (
                    <Pressable key={p.placeId} style={[styles.row, { backgroundColor: t.surface }]} onPress={() => choosePlace(p)}>
                      <View style={{ flex: 1 }}>
                        <Text style={[type.bodyStrong, { color: t.ink }]}>{p.name}</Text>
                        {p.address ? <Text style={[type.small, { color: t.ink3 }]} numberOfLines={1}>{p.address}</Text> : null}
                      </View>
                      {p.distanceM != null ? (
                        <Text style={[type.mono, { color: t.ink3 }]}>{p.distanceM < 1000 ? `${p.distanceM} m` : `${(p.distanceM / 1000).toFixed(1)} km`}</Text>
                      ) : null}
                    </Pressable>
                  ))
                )}
              </View>
              <View style={{ gap: 8 }}>
                <Label>Or search</Label>
                <TextInput style={inputStyle} value={query} onChangeText={setQuery} placeholder={`Search a shop in ${shopping.name}…`} placeholderTextColor={t.ink3} />
                {suggestions.map((sg) => (
                  <Pressable key={sg.placeId} style={[styles.row, { backgroundColor: t.surface }]} onPress={() => void pickSuggestion(sg.placeId)}>
                    <View style={{ flex: 1 }}>
                      <Text style={[type.bodyStrong, { color: t.ink }]}>{sg.primary}</Text>
                      {sg.secondary ? <Text style={[type.small, { color: t.ink3 }]}>{sg.secondary}</Text> : null}
                    </View>
                  </Pressable>
                ))}
                <Pressable onPress={() => setManual(true)} hitSlop={8}>
                  <Text style={[type.smallStrong, { color: t.link }]}>Can't find it? Enter it manually</Text>
                </Pressable>
              </View>
            </>
          )}

          {haveStore ? (
            <View style={{ gap: 8 }}>
              <Label>Which chain?</Label>
              <View style={styles.chips}>
                {retailers.map((r) => {
                  const sel = r.id === retailerId;
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => {
                        setRetailerId(sel ? null : r.id);
                        setChainText('');
                      }}
                      style={[styles.chip, { backgroundColor: sel ? t.hero : t.surface }]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sel }}
                    >
                      <Text style={[type.smallStrong, { color: sel ? t.onHero : t.ink }]}>{r.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {!retailerId ? (
                <TextInput
                  style={inputStyle}
                  value={chainText}
                  onChangeText={setChainText}
                  placeholder="Not listed? Type the chain, e.g. Boots"
                  placeholderTextColor={t.ink3}
                />
              ) : null}
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Button title="Start shopping here" onPress={begin} disabled={!canStart} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  input: { borderRadius: radius.field, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.field, padding: 14 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.field, padding: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  footer: { paddingBottom: 16, paddingTop: 8 },
});
