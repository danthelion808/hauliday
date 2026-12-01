import { Text, View, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTrip, destinationsByCountry } from '../lib/trip';
import { taxFreeRate } from '../lib/markets';
import { Button, Pill, ScreenTitle, SelectRow } from '../lib/ui';
import { useTokens, type } from '../lib/theme';

export default function DestCountry() {
  const t = useTokens();
  const { dest, setDest } = useTrip();
  const groups = destinationsByCountry();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <ScreenTitle
        title="Where are you travelling?"
        lede="Pick the city: prices differ by city. We handle the tax refund and real card FX."
      />
      <ScrollView style={styles.list} contentContainerStyle={{ gap: 18, paddingBottom: 8 }}>
        {groups.map(({ country, cities }) => {
          const tf = Math.round(taxFreeRate(country.code) * 100);
          return (
            <View key={country.code} style={{ gap: 8 }}>
              <View style={styles.groupHead}>
                <Text style={[type.heading, { color: t.ink }]}>
                  {country.flag} {country.name}
                </Text>
                {tf > 0 ? <Pill label={`${tf}% tax refund`} tone="sage" /> : null}
              </View>
              {cities.map((c) => (
                <SelectRow key={c.cityId} selected={c.cityId === dest?.cityId} onPress={() => setDest(c)}>
                  <Text style={[type.bodyStrong, { color: t.ink }]}>{c.city}</Text>
                </SelectRow>
              ))}
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <Button title="Start scanning" onPress={() => router.replace('/scan')} disabled={!dest} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  list: { flex: 1, marginTop: 18 },
  groupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  footer: { paddingBottom: 16, paddingTop: 8 },
});
