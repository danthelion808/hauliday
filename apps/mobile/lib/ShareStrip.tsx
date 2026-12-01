import { Text, View, Pressable, StyleSheet } from 'react-native';
import type { ShareState } from './autoShare';
import { useTokens, type, radius } from './theme';
import { Icon } from './ui';

const COPY: Record<Exclude<ShareState, 'off'>, string> = {
  sharing: 'Sharing with the next traveller…',
  shared: 'Shared',
  queued: 'Shared · will sync when you have signal',
  undone: 'Not shared. Your price stayed on your phone.',
  already: "Already shared, so it's in the ledger now. Flagging a wrong price comes later.",
  failed: "Couldn't save that. Try contributing it manually.",
};

/** "shared ✓ · undo" (D-042). */
export function ShareStrip({ state, onUndo }: { state: ShareState; onUndo: () => void }) {
  const t = useTokens();
  if (state === 'off') return null;
  const good = state === 'shared' || state === 'queued';
  const canUndo = good;
  return (
    <View style={[styles.strip, { backgroundColor: good ? t.sageTint : t.surface2 }]}>
      {good ? <Icon name="check" size={16} color={t.onSageTint} /> : null}
      <Text style={[type.smallStrong, { flex: 1, color: good ? t.onSageTint : t.ink2 }]}>{COPY[state]}</Text>
      {canUndo ? (
        <Pressable onPress={onUndo} hitSlop={10} accessibilityRole="button" accessibilityLabel="Undo sharing this price">
          <Text style={[type.smallStrong, { color: t.link }]}>undo</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 11 },
});
