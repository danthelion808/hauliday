import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { CalSans_400Regular } from '@expo-google-fonts/cal-sans';
import { JetBrainsMono_400Regular, JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { ensureAnonymousSession } from '../lib/supabase';
import { flush } from '../lib/queue';
import { flushLinks } from '../lib/links';
import { TripProvider } from '../lib/trip';
import { CaptureProvider } from '../lib/capture';
import { ShopSessionProvider } from '../lib/shopSession';
import { HaulProvider, flushHaul } from '../lib/haul';
import { useTokens, fonts, type Tokens } from '../lib/theme';

// Shared options for the capture-flow screens: a native header with a back
// button so users are never stuck going only forward.
const flowHeader = (t: Tokens, title: string) => ({
  headerShown: true,
  title,
  headerBackButtonDisplayMode: 'minimal' as const,
  headerTintColor: t.link,
  headerStyle: { backgroundColor: t.paper },
  headerShadowVisible: false,
  headerTitleStyle: { color: t.ink, fontSize: 17, fontFamily: fonts.display },
});

export default function RootLayout() {
  const t = useTokens();
  // ss-2 type (D-044). Satoshi is self-hosted under the ITF FFL (assets/fonts/
  // Satoshi-FFL.txt) — this repo must stay private. We never block render on
  // fonts: until they load (or if they fail), RN uses the system face.
  useFonts({
    [fonts.display]: CalSans_400Regular,
    [fonts.mono]: JetBrainsMono_400Regular,
    [fonts.monoMedium]: JetBrainsMono_500Medium,
    [fonts.body]: require('../assets/fonts/Satoshi-Regular.woff2'),
    [fonts.bodyMedium]: require('../assets/fonts/Satoshi-Medium.woff2'),
    [fonts.bodyBold]: require('../assets/fonts/Satoshi-Bold.woff2'),
  });

  useEffect(() => {
    void ensureAnonymousSession().then(async () => {
      await flush().catch(() => {});
      await flushLinks().catch(() => {});
      await flushHaul().catch(() => {});
    });
  }, []);

  return (
    <SafeAreaProvider>
      <TripProvider>
        <HaulProvider>
        <ShopSessionProvider>
          <CaptureProvider>
            <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
            {/* Page backdrop + phone-width app shell (centres the app on wide/web screens). */}
            <View style={[styles.page, { backgroundColor: t.paper }]}>
              <View style={styles.shell}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: t.paper },
                  }}
                >
                  <Stack.Screen name="index" />
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="onboarding" />
                  <Stack.Screen name="home-country" options={flowHeader(t, 'Home market')} />
                  <Stack.Screen name="dest-country" options={flowHeader(t, 'Destination')} />
                  <Stack.Screen name="category/[category]" options={flowHeader(t, 'Category')} />
                  <Stack.Screen name="haul-item/[id]" options={flowHeader(t, 'Haul')} />
                  <Stack.Screen name="trip-edit" options={{ ...flowHeader(t, 'Trip'), presentation: 'modal' }} />
                  <Stack.Screen name="history" options={flowHeader(t, 'Your contributions')} />
                  <Stack.Screen name="product" options={flowHeader(t, 'Product')} />
                  <Stack.Screen name="price" options={flowHeader(t, 'Shelf price')} />
                  <Stack.Screen name="result" options={flowHeader(t, 'Verdict')} />
                  <Stack.Screen name="submit" options={flowHeader(t, 'Contribute')} />
                  <Stack.Screen name="shop-session" options={flowHeader(t, 'Where are you shopping?')} />
                </Stack>
              </View>
            </View>
          </CaptureProvider>
        </ShopSessionProvider>
        </HaulProvider>
      </TripProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center' },
  shell: { flex: 1, width: '100%', maxWidth: 480 },
});
