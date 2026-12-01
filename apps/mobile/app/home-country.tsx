import { Text, View, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTrip, HOME_MARKETS } from '../lib/trip';
import { Button, ScreenTitle, SelectRow } from '../lib/ui';
import { useTokens, type } from '../lib/theme';

export default function HomeCountry() {
  const t = useTokens();
  const { home, setHome } = useTrip();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['bottom', 'left', 'right']}>
      <ScreenTitle title="Where do you shop at home?" lede="We compare foreign prices against your home market." />
      <ScrollView style={styles.list} contentContainerStyle={{ gap: 8 }}>
        {HOME_MARKETS.map((m) => (
          <SelectRow key={m.code} selected={m.code === home.code} onPress={() => setHome(m)}>
            <Text style={{ fontSize: 22 }}>{m.flag}</Text>
            <Text style={[type.bodyStrong, { color: t.ink }]}>{m.name}</Text>
            <Text style={[type.mono, { color: t.ink3 }]}>{m.currency}</Text>
          </SelectRow>
        ))}
        <Text style={[type.small, { color: t.ink3, paddingHorizontal: 4, paddingTop: 4 }]}>
          More home markets coming soon.
        </Text>
      </ScrollView>
      <View style={styles.footer}>
        <Button title="Continue" onPress={() => router.push('/dest-country')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  list: { flex: 1, marginTop: 18 },
  footer: { paddingBottom: 16, paddingTop: 8 },
});
