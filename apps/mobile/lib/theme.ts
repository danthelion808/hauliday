import { useMemo } from 'react';
import { useColorScheme, Platform, StyleSheet, type TextStyle } from 'react-native';

/**
 * ss-2 tokens for Hauliday (D-044). Mirrors Sessionist's `--ss-*` vars
 * (../Sessionist/src/index.css): PAPER is light, STAGE is dark, and the app
 * follows the system scheme. Hauliday's hero is ultramarine #2B36CE (Sessionist's
 * hero is persimmon; we don't use persimmon at all).
 *
 * Colour means something here:
 *   hero (ultramarine) — brand, primary action, the "only here" find
 *   sage   — a saving
 *   butter — caution (worth it if it fits, low confidence)
 *   stone  — neutral (about the same, cheaper at home)
 * Gaps not lines: cards are flat surfaces on paper, no borders.
 */
export interface Tokens {
  scheme: 'light' | 'dark';
  paper: string;
  surface: string;
  surface2: string;
  surface3: string;
  ink: string;
  ink2: string;
  ink3: string;
  hero: string;
  onHero: string;
  heroTint: string;
  onHeroTint: string;
  link: string;
  sage: string;
  sageTint: string;
  onSageTint: string;
  butter: string;
  butterTint: string;
  onButterTint: string;
  stone: string;
  stoneTint: string;
  onStoneTint: string;
  danger: string;
  dangerTint: string;
  /** Always-dark backdrop for the camera, both schemes. */
  shell: string;
  onShell: string;
  onShellMuted: string;
}

export const paper: Tokens = {
  scheme: 'light',
  paper: '#EAE5DB',
  surface: '#FBF8F2',
  surface2: '#F4EFE6',
  surface3: '#DDD6C8',
  ink: '#1B1A17',
  ink2: '#4A453C',
  ink3: '#6B6558',
  hero: '#2B36CE',
  onHero: '#F4EFE6',
  heroTint: '#DCDFF7',
  onHeroTint: '#1D2491',
  link: '#2B36CE',
  sage: '#B9C9A6',
  sageTint: '#DFE7D5',
  onSageTint: '#3B4E2E',
  butter: '#F3C85A',
  butterTint: '#FBEFCB',
  onButterTint: '#6B4E0E',
  stone: '#A39D8E',
  stoneTint: '#DDD6C8',
  onStoneTint: '#4A453C',
  danger: '#B03A33',
  dangerTint: '#F7DCD9',
  shell: '#1B1A17',
  onShell: '#F4EFE6',
  onShellMuted: '#CFC8B8',
};

export const stage: Tokens = {
  scheme: 'dark',
  paper: '#141311',
  surface: '#1F1E1B',
  surface2: '#2A2824',
  surface3: '#34312C',
  ink: '#F4EFE6',
  ink2: '#CFC8B8',
  ink3: '#A39D8E',
  hero: '#3D48DC',
  onHero: '#F4EFE6',
  heroTint: '#1E2150',
  onHeroTint: '#B8C5F6',
  link: '#8FA3F0',
  sage: '#A8BC93',
  sageTint: '#2A3324',
  onSageTint: '#CFE0BD',
  butter: '#F3C85A',
  butterTint: '#3E3315',
  onButterTint: '#F3D98A',
  stone: '#A39D8E',
  stoneTint: '#34312C',
  onStoneTint: '#CFC8B8',
  danger: '#F08A80',
  dangerTint: '#3D1C19',
  shell: '#0C0B0A',
  onShell: '#F4EFE6',
  onShellMuted: '#A39D8E',
};

/** Paper or stage, following the system colour scheme. */
export function useTokens(): Tokens {
  return useColorScheme() === 'dark' ? stage : paper;
}

/**
 * Font families. Registered in app/_layout.tsx via expo-font. Native needs one
 * family name per weight, so Satoshi is three families. If a font fails to load
 * RN falls back to the system face — never blocks render.
 */
export const fonts = {
  display: 'CalSans', // Cal Sans, one weight
  body: 'Satoshi-Regular',
  bodyMedium: 'Satoshi-Medium',
  bodyBold: 'Satoshi-Bold',
  mono: 'JetBrainsMono-Regular',
  monoMedium: 'JetBrainsMono-Medium',
} as const;

/**
 * Scheme-aware StyleSheet: define styles from tokens once, get the paper or
 * stage version in the component. `const useStyles = makeStyles((t) => ({...}))`
 * then `const styles = useStyles()`.
 */
export function makeStyles<T extends StyleSheet.NamedStyles<T>>(
  build: (t: Tokens) => T,
): () => T {
  const cache: Partial<Record<'light' | 'dark', T>> = {};
  return function useStyles(): T {
    const t = useTokens();
    return useMemo(() => (cache[t.scheme] ??= StyleSheet.create(build(t))), [t]);
  };
}

/** Type ramp. Numbers are heroes: big prices use display. */
export const type = {
  hero: { fontFamily: fonts.display, fontSize: 44, lineHeight: 48, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30 },
  heading: { fontFamily: fonts.display, fontSize: 19, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  /** System values: barcodes, FX dates, ledger lines. */
  mono: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 17 },
} satisfies Record<string, TextStyle>;

export const radius = { card: 18, sheet: 24, pill: 999, field: 14 } as const;
export const space = (n: number): number => n * 4;

export const monoFallback = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

/**
 * Legacy static palette for screens not yet restyled (catalogue, watchlist,
 * profile, onboarding…). Repointed to ss-2 PAPER values so they follow the new
 * look in light mode; restyle them onto useTokens() as they're touched.
 */
export const theme = {
  coral: paper.hero,
  ink: paper.ink,
  slate: paper.ink3,
  line: paper.surface3,
  bg: paper.paper,
  green: paper.onSageTint,
  white: paper.surface,
} as const;
