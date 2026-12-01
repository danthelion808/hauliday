import { useEffect, useState } from 'react';
import { Text, View, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTrip } from '../lib/trip';
import { useAuthUser, signInWithGoogle, handleOAuthReturn } from '../lib/auth';
import { getProfile } from '../lib/profile';
import { Button, Wordmark } from '../lib/ui';
import { useTokens, type } from '../lib/theme';

export default function Welcome() {
  const t = useTokens();
  const { dest, hydrated } = useTrip();
  const { user, isAnonymous, loading } = useAuthUser();
  const [deciding, setDeciding] = useState(true);
  const [busy, setBusy] = useState(false);

  const enterApp = () => router.replace(dest ? '/(tabs)/search' : '/dest-country');

  // Safety: never hang on the splash (e.g. an OAuth callback that errored).
  useEffect(() => {
    const t = setTimeout(() => setDeciding(false), 5000);
    return () => clearTimeout(t);
  }, []);

  // Returning signed-in users skip the landing: straight in if they have a
  // profile, into onboarding if they're new. While an OAuth callback is being
  // processed (code/token in the URL), keep the splash so we don't flash the
  // landing before the session resolves.
  useEffect(() => {
    if (loading || !hydrated) return;
    if (user && !isAnonymous) {
      getProfile(user.id).then((profile) => {
        router.replace(profile ? (dest ? '/(tabs)/search' : '/dest-country') : '/onboarding');
      });
      return;
    }
    const url = typeof window !== 'undefined' ? window.location.search + window.location.hash : '';
    if (/[?#&]error=/.test(url)) {
      // The callback errored. If it was a failed anon→Google link attempt we armed
      // a retry — complete a plain sign-in instead; otherwise fall back to landing.
      handleOAuthReturn().then((res) => {
        if (res !== 'redirecting') setDeciding(false);
      });
      return;
    }
    if (/[?#&](code|access_token)=/.test(url)) return; // successful callback still resolving → hold splash
    setDeciding(false); // anonymous / no session → show the landing
  }, [loading, hydrated, user, isAnonymous]);

  if (deciding) {
    return (
      <SafeAreaView style={[styles.screen, styles.center, { backgroundColor: t.paper }]}>
        <Wordmark size={44} />
        <ActivityIndicator color={t.hero} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]}>
      <View style={styles.body}>
        <Wordmark size={56} />
        <Text style={[type.title, { color: t.link, marginTop: 18 }]}>Know before you haul.</Text>
        <Text style={[type.body, { color: t.ink2, marginTop: 8 }]}>
          Scan it on the shelf abroad. See what it costs at home, whether it's even sold there,
          and whether it's worth the luggage space.
        </Text>
      </View>

      <View style={styles.footer}>
        <Button
          title={busy ? 'Opening Google…' : 'Continue with Google'}
          onPress={async () => {
            setBusy(true);
            try {
              await signInWithGoogle();
            } catch {
              setBusy(false);
            }
          }}
          disabled={busy}
        />
        <View style={{ height: 10 }} />
        <Button title="Start comparing" variant="ghost" onPress={enterApp} disabled={busy} />
        <Text style={[type.small, { color: t.ink3, textAlign: 'center', marginTop: 12 }]}>
          No account needed to start. Sign in any time to keep your list.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 20 },
  body: { flex: 1, justifyContent: 'center' },
  footer: { paddingBottom: 24 },
});
