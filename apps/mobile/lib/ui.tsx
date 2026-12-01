import type { ReactNode } from 'react';
import {
  Text,
  View,
  Pressable,
  TextInput,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
  type TextInputProps,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { format, type Money } from '@hauliday/money';
import { useTrip } from './trip';
import { useTokens, type, radius, fonts, type Tokens } from './theme';

export type IconName = keyof typeof Feather.glyphMap;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTokens();
  return <Feather name={name} size={size} color={color ?? t.ink} />;
}

/** The wordmark: "hauliday." with an ultramarine full stop. */
export function Wordmark({ size = 24 }: { size?: number }) {
  const t = useTokens();
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel="Hauliday"
      style={{ fontFamily: fonts.display, fontSize: size, color: t.ink, letterSpacing: -0.3 }}
    >
      hauliday<Text style={{ color: t.link }}>.</Text>
    </Text>
  );
}

/** Back-compat alias: screens that used the PNG mark get the wordmark. */
export function BrandMark({ height = 26 }: { height?: number }) {
  return <Wordmark size={Math.round(height * 0.9)} />;
}

/** Abroad/Home toggle + context strip atop the Scan/Search tabs. */
export function TripHeader() {
  const t = useTokens();
  const { home, dest, mode, setMode } = useTrip();
  return (
    <View style={{ gap: 8 }}>
      <View style={[s.segment, { backgroundColor: t.surface2 }]}>
        {(['abroad', 'home'] as const).map((m) => {
          const sel = mode === m;
          return (
            <Pressable
              key={m}
              style={[s.segItem, sel && { backgroundColor: t.surface }]}
              onPress={() => setMode(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
            >
              <Text style={[type.smallStrong, { color: sel ? t.ink : t.ink3 }]}>
                {m === 'abroad' ? "I'm travelling" : "I'm home"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {mode === 'abroad' ? (
        <Pressable
          style={[s.trip, { backgroundColor: t.surface }]}
          onPress={() => router.push('/dest-country')}
          accessibilityRole="button"
          accessibilityLabel="Change destination"
        >
          <Text style={[type.smallStrong, { color: t.ink, flexShrink: 1 }]}>
            {home.flag} {home.name} <Text style={{ color: t.link }}>→</Text> {dest?.flag ?? ''}{' '}
            {dest?.name ?? 'Pick a destination'}
          </Text>
          <Text style={[type.small, { color: t.link }]}>Change</Text>
        </Pressable>
      ) : (
        <View style={[s.trip, { backgroundColor: t.surface }]}>
          <Text style={[type.smallStrong, { color: t.ink }]}>Comparing stores in {home.name}</Text>
        </View>
      )}
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled,
  variant = 'primary',
  icon,
  style,
}: {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'ghost' | 'quiet';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  const bg = variant === 'primary' ? t.hero : variant === 'ghost' ? t.surface2 : 'transparent';
  const fg = variant === 'primary' ? t.onHero : variant === 'ghost' ? t.ink : t.link;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {icon ? <Feather name={icon} size={17} color={fg} /> : null}
      <Text style={[type.bodyStrong, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

/** Flat rounded card on paper. Gaps not lines — no border. */
export function Card({
  children,
  style,
  tone = 'surface',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'raised';
}) {
  const t = useTokens();
  return (
    <View style={[s.card, { backgroundColor: tone === 'raised' ? t.surface2 : t.surface }, style]}>
      {children}
    </View>
  );
}

export type PillTone = 'hero' | 'sage' | 'butter' | 'stone';

function pillColors(t: Tokens, tone: PillTone): { bg: string; fg: string } {
  switch (tone) {
    case 'hero':
      return { bg: t.heroTint, fg: t.onHeroTint };
    case 'sage':
      return { bg: t.sageTint, fg: t.onSageTint };
    case 'butter':
      return { bg: t.butterTint, fg: t.onButterTint };
    default:
      return { bg: t.stoneTint, fg: t.onStoneTint };
  }
}

export function Pill({ label, tone = 'stone', icon }: { label: string; tone?: PillTone; icon?: IconName }) {
  const t = useTokens();
  const c = pillColors(t, tone);
  return (
    <View style={[s.pill, { backgroundColor: c.bg }]}>
      {icon ? <Feather name={icon} size={11} color={c.fg} /> : null}
      <Text style={[s.pillText, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

/** Confidence level label from the 0..1 score. Never show a bare number (#4). */
export function confidenceLabel(score: number): 'high' | 'medium' | 'low' {
  if (score >= 0.75) return 'high';
  if (score >= 0.5) return 'medium';
  return 'low';
}

export function ConfidencePill({ score }: { score: number }) {
  const c = confidenceLabel(score);
  return <Pill label={`${c} confidence`} tone={c === 'high' ? 'sage' : c === 'medium' ? 'stone' : 'butter'} />;
}

/** Channels never blend (#3) — every price says which one it is. */
export function ChannelPill({ channel }: { channel: 'in_store' | 'online' }) {
  return (
    <Pill
      label={channel === 'in_store' ? 'in-store' : 'online'}
      tone="stone"
      icon={channel === 'in_store' ? 'shopping-bag' : 'globe'}
    />
  );
}

/** Watchlist toggle heart (controlled). */
export function WatchHeart({ active, onPress }: { active: boolean; onPress: () => void }) {
  const t = useTokens();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={active ? 'Remove from watchlist' : 'Add to watchlist'}
    >
      <MaterialCommunityIcons name={active ? 'bookmark' : 'bookmark-outline'} size={24} color={active ? t.hero : t.ink3} />
    </Pressable>
  );
}

/** Age of the freshest observation, in shopper words. */
export function daysAgo(dateISO: string | null): string {
  if (!dateISO) return '';
  const then = new Date(dateISO + 'T00:00:00Z').getTime();
  const days = Math.max(0, Math.round((Date.now() - then) / 86400000));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return `${Math.round(days / 30)} mo ago`;
}

export function shoppers(n: number): string {
  return `${n} shopper${n === 1 ? '' : 's'}`;
}

/** Label for an estimate's dominant source — seed data says so (#4). */
export function sourceNote(dominantSource: string | null): string | null {
  if (dominantSource === 'seed') return 'estimate';
  if (dominantSource === 'scrape') return 'from the web';
  if (dominantSource === 'feed') return 'retailer feed';
  return null;
}

export function moneyText(m: Money): string {
  return format(m);
}

/** Small uppercase section label. */
export function Label({ children }: { children: ReactNode }) {
  const t = useTokens();
  return <Text style={[type.label, { color: t.ink3 }]}>{children}</Text>;
}

/** Selectable flat row: selected = hero tint + check (no borders, D-044). */
export function SelectRow({
  selected,
  onPress,
  children,
  accessibilityLabel,
}: {
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
  accessibilityLabel?: string;
}) {
  const t = useTokens();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        s.selectRow,
        { backgroundColor: selected ? t.heroTint : t.surface, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>{children}</View>
      {selected ? <Feather name="check" size={18} color={t.onHeroTint} /> : null}
    </Pressable>
  );
}

/** Pill segmented control (two or three options). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const t = useTokens();
  return (
    <View style={[s.segment, { backgroundColor: t.surface2 }]}>
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={o.value}
            style={[s.segItem, sel && { backgroundColor: t.surface }]}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
          >
            <Text style={[type.smallStrong, { color: sel ? t.ink : t.ink3 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * A catalogue item in a list: brand label, name, size, and the home price with
 * its shopper count (never a bare number, #4). Tap opens it; heart saves it.
 */
export function ProductRow({
  brand,
  name,
  size,
  homePrice,
  observationCount,
  watched,
  onOpen,
  onToggleWatch,
  trailing,
  footer,
}: {
  brand: string | null;
  name: string;
  size: string | null;
  homePrice: Money | null;
  observationCount: number;
  watched?: boolean;
  onOpen: () => void;
  onToggleWatch?: () => void;
  trailing?: ReactNode;
  /** Extra line(s) under the price, e.g. a watchlist target. */
  footer?: ReactNode;
}) {
  const t = useTokens();
  return (
    <View style={[s.productRow, { backgroundColor: t.surface }]}>
      <Pressable style={{ flex: 1, gap: 2 }} onPress={onOpen} accessibilityRole="button" accessibilityLabel={name}>
        {brand ? <Text style={[type.label, { color: t.link }]}>{brand}</Text> : null}
        <Text style={[type.bodyStrong, { color: t.ink }]} numberOfLines={2}>
          {name}
        </Text>
        <Text style={[type.mono, { color: t.ink3 }]}>
          {[
            size,
            homePrice ? `${format(homePrice)} at home · ${shoppers(observationCount)}` : 'no home price yet',
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {footer}
      </Pressable>
      {trailing}
      {onToggleWatch ? <WatchHeart active={!!watched} onPress={onToggleWatch} /> : null}
    </View>
  );
}

/** Text field on a flat surface. */
export function Field(props: TextInputProps) {
  const t = useTokens();
  return (
    <TextInput
      placeholderTextColor={t.ink3}
      {...props}
      style={[s.field, { backgroundColor: t.surface, color: t.ink }, props.style]}
    />
  );
}

/** Screen title + optional lede, in ss-2 type. */
export function ScreenTitle({ title, lede }: { title: string; lede?: string }) {
  const t = useTokens();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.title, { color: t.ink }]}>{title}</Text>
      {lede ? <Text style={[type.body, { color: t.ink3 }]}>{lede}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.field, padding: 14 },
  selectRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.field, padding: 15 },
  field: { borderRadius: radius.field, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: fonts.body },
  segment: { flexDirection: 'row', borderRadius: radius.pill, padding: 3 },
  segItem: { flex: 1, alignItems: 'center', borderRadius: radius.pill, paddingVertical: 8 },
  trip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.field,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  btn: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  card: { borderRadius: radius.card, padding: 16 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 14 },
});
