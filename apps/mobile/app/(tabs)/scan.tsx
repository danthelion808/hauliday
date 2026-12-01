import { useEffect, useRef, useState } from 'react';
import {
  Text,
  View,
  TextInput,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useTrip } from '../../lib/trip';
import { useCapture } from '../../lib/capture';
import { resolveBarcode, getHomeEstimates, getDestEstimate } from '../../lib/catalog';
import { Button, TripHeader, Wordmark } from '../../lib/ui';
import { ScanSheet } from '../../lib/ScanSheet';
import { ShopCard } from '../../lib/ShopCard';
import { useTokens, type, radius, fonts } from '../../lib/theme';

export default function ScanTab() {
  const t = useTokens();
  const { home, dest, mode } = useTrip();
  const { session, begin, setDestShelfMinor, clear } = useCapture();
  const { toast } = useLocalSearchParams<{ toast?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const handled = useRef(false);

  // Success toast from a prior submit — auto-dismiss after 3s.
  useEffect(() => {
    if (!toast) return;
    setNotice(toast);
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function handleGtin(gtin: string) {
    if (handled.current || !gtin) return;
    handled.current = true;
    setBusy(true);
    setError(null);
    try {
      const variant = await resolveBarcode(gtin);
      const abroad = mode === 'abroad' && !!dest;
      const [estimates, destEst] = variant
        ? await Promise.all([
            getHomeEstimates(variant.variantId, home.code),
            abroad && dest ? getDestEstimate(variant.variantId, dest.code) : Promise.resolve(null),
          ])
        : [null, null];
      begin({ gtin, variant, home: estimates, dest: destEst });
      // Abroad with a known product: answer over the camera. Home mode keeps
      // its per-store comparison; unknown barcodes go to the product screen.
      if (variant && abroad) setSheetOpen(true);
      else router.push('/product');
    } catch {
      setError("Couldn't look that up. Check your connection and try again.");
    } finally {
      handled.current = false;
      setBusy(false);
    }
  }

  const onBarcode = (r: BarcodeScanningResult) => {
    if (r.data) void handleGtin(r.data.trim());
  };

  const closeSheet = () => {
    setSheetOpen(false);
    clear();
  };

  const canRequest = permission?.canAskAgain ?? true;
  const showSheet = sheetOpen && !!session?.variant && !!dest;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.paper }]} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.brandRow}>
          <Wordmark />
        </View>
        {notice ? (
          <View style={[styles.toast, { backgroundColor: t.sageTint }]}>
            <Text style={[type.smallStrong, { color: t.onSageTint, textAlign: 'center' }]}>{notice}</Text>
          </View>
        ) : null}
        <TripHeader />
        <ShopCard />

        <View style={[styles.camWrap, { backgroundColor: t.shell }]}>
          {permission?.granted ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'qr'] }}
              onBarcodeScanned={busy || showSheet ? undefined : onBarcode}
            />
          ) : (
            <View style={styles.permBox}>
              {!permission ? (
                <ActivityIndicator color={t.onShell} />
              ) : (
                <>
                  <Text style={[type.body, { color: t.onShell, textAlign: 'center' }]}>
                    Camera access is needed to scan barcodes.
                  </Text>
                  <Button
                    title={canRequest ? 'Allow camera' : 'Open Settings'}
                    onPress={() => (canRequest ? void requestPermission() : void Linking.openSettings())}
                  />
                </>
              )}
            </View>
          )}
          {!showSheet ? <View style={styles.reticle} pointerEvents="none" /> : null}
          {showSheet && session && dest ? (
            <ScanSheet
              session={session}
              destCode={dest.code}
              homeCurrency={home.currency}
              homeName={home.name}
              onSame={() => {
                const p = session.dest?.estimate.price;
                if (!p) return;
                setDestShelfMinor(p.amountMinor, true);
                setSheetOpen(false);
                router.push('/result');
              }}
              onDifferent={() => {
                setSheetOpen(false);
                router.push('/price');
              }}
              onDetails={() => {
                setSheetOpen(false);
                router.push('/product');
              }}
              onClose={closeSheet}
            />
          ) : null}
        </View>

        <Text style={[type.small, { textAlign: 'center', color: error ? t.danger : t.ink3 }]}>
          {error ?? (busy ? 'Looking it up…' : 'Point at the barcode on the package.')}
        </Text>

        <View style={styles.manual}>
          <View style={styles.manualRow}>
            <TextInput
              style={[styles.input, { backgroundColor: t.surface, color: t.ink }]}
              value={manual}
              onChangeText={setManual}
              placeholder="No camera? Type the barcode"
              placeholderTextColor={t.ink3}
              keyboardType="number-pad"
              editable={!busy}
              returnKeyType="search"
              onSubmitEditing={() => void handleGtin(manual.trim())}
            />
            <Pressable
              style={[styles.go, { backgroundColor: t.hero }, (!manual || busy) && { opacity: 0.4 }]}
              disabled={!manual || busy}
              onPress={() => void handleGtin(manual.trim())}
              accessibilityRole="button"
            >
              <Text style={[type.smallStrong, { color: t.onHero }]}>Look up</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  flex: { flex: 1, gap: 10 },
  brandRow: { paddingTop: 4 },
  toast: { borderRadius: radius.field, padding: 10 },
  camWrap: { flex: 1, borderRadius: radius.card, overflow: 'hidden' },
  permBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  reticle: {
    position: 'absolute',
    top: '30%',
    bottom: '30%',
    left: '12%',
    right: '12%',
    borderWidth: 2,
    borderColor: 'rgba(244,239,230,0.7)',
    borderRadius: 14,
  },
  manual: { paddingBottom: 12 },
  manualRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: fonts.mono,
  },
  go: { borderRadius: radius.pill, paddingHorizontal: 18, justifyContent: 'center', minHeight: 46 },
});
