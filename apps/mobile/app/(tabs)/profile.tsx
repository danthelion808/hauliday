import { useEffect, useState } from 'react';
import {
  Text,
  View,
  Image,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { User } from '@supabase/supabase-js';
import { router } from 'expo-router';
import { useAuthUser, signInWithGoogle, signOut } from '../../lib/auth';
import {
  getProfile,
  getProfileStats,
  saveProfile,
  googleDefaults,
  emptyProfile,
  GENDER_OPTIONS,
  type ProfileForm,
  type ProfileStats,
  type TrustTier,
} from '../../lib/profile';
import { useTrip } from '../../lib/trip';
import { HOME_MARKETS, marketByCode } from '../../lib/markets';
import { Button, Icon, Wordmark, Pill, Segmented, Label } from '../../lib/ui';
import type { ModeOverride } from '../../lib/trip';
import { useTokens, makeStyles, fonts, type, radius } from '../../lib/theme';

const TIER: Record<TrustTier, { label: string; tone: 'stone' | 'sage' | 'hero' | 'butter' }> = {
  new: { label: 'New', tone: 'stone' },
  trusted: { label: 'Trusted', tone: 'sage' },
  verified: { label: 'Verified', tone: 'hero' },
  flagged: { label: 'Flagged', tone: 'butter' },
};

export default function ProfileTab() {
  const t = useTokens();
  const styles = useStyles();
  const { user, email, isAnonymous, loading } = useAuthUser();
  const [busy, setBusy] = useState(false);

  async function google() {
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      setBusy(false);
    }
  }
  async function out() {
    setBusy(true);
    try {
      await signOut();
    } finally {
      setBusy(false);
    }
  }

  const signedIn = !!email && !isAnonymous;

  if (loading) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <ActivityIndicator style={{ marginTop: 40 }} color={t.hero} />
      </SafeAreaView>
    );
  }

  if (!signedIn) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <View style={styles.landingBody}>
          <Wordmark size={48} />
          <Text style={styles.landingTagline}>Know before you haul.</Text>
          <Text style={styles.landingSub}>
            You're browsing anonymously. Sign in to save your watchlist and contributions across
            devices, and build your contributor trust.
          </Text>
        </View>
        <TravelSettings />
        <View style={styles.footer}>
          <Button
            title={busy ? 'Opening Google…' : 'Continue with Google'}
            onPress={() => void google()}
            disabled={busy}
          />
          <Pressable onPress={() => router.push('/history')} hitSlop={8} style={styles.historyLink}>
            <Text style={styles.historyLinkText}>View your contributions</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return <SignedIn user={user!} email={email!} onSignOut={out} busy={busy} />;
}

function SignedIn({
  user,
  email,
  onSignOut,
  busy,
}: {
  user: User;
  email: string;
  onSignOut: () => void;
  busy: boolean;
}) {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <ProfileEditor userId={user.id} user={user} onDone={() => setEditing(false)} />
  ) : (
    <ProfileView
      userId={user.id}
      user={user}
      email={email}
      onEdit={() => setEditing(true)}
      onSignOut={onSignOut}
      busy={busy}
    />
  );
}

function ProfileView({
  userId,
  user,
  email,
  onEdit,
  onSignOut,
  busy,
}: {
  userId: string;
  user: User;
  email: string;
  onEdit: () => void;
  onSignOut: () => void;
  busy: boolean;
}) {
  const t = useTokens();
  const styles = useStyles();
  const [profile, setProfile] = useState<ProfileForm | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getProfile(userId), getProfileStats(userId)])
      .then(([p, s]) => {
        setProfile(p ?? { ...emptyProfile, ...googleDefaults(user) });
        setStats(s);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  if (loading || !profile) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <ActivityIndicator style={{ marginTop: 40 }} color={t.hero} />
      </SafeAreaView>
    );
  }

  const name = profile.displayName || [profile.firstName, profile.lastName].filter(Boolean).join(' ');
  const homeMarket = marketByCode(profile.country) ?? HOME_MARKETS[0]!;
  const genderLabel = GENDER_OPTIONS.find((o) => o.value === profile.gender)?.label ?? profile.gender;
  const tier = TIER[stats?.tier ?? 'new'];
  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : null;
  const hasDetails = !!(profile.firstName || profile.lastName || profile.birthYear || profile.gender);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }}>
        {/* Social-style header */}
        <View style={styles.hero}>
          {profile.avatarUrl ? (
            <Image source={{ uri: profile.avatarUrl }} style={styles.heroAvatar} />
          ) : (
            <View style={[styles.heroAvatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitial}>{(name || email)[0]?.toUpperCase()}</Text>
            </View>
          )}
          <Text style={styles.heroName}>{name || 'Your profile'}</Text>
          <Text style={styles.heroEmail}>{email}</Text>
          <View style={styles.heroChips}>
            <Pill label={`${homeMarket.flag} ${homeMarket.name}`} />
            <Pill label={`${tier.label.toLowerCase()} contributor`} tone={tier.tone} />
          </View>
          {memberSince && <Text style={styles.memberSince}>Member since {memberSince}</Text>}
          <View style={styles.editWrap}>
            <Button title="Edit profile" variant="ghost" onPress={onEdit} />
          </View>
        </View>

        {/* Stat tiles */}
        <View style={styles.stats}>
          <Stat n={stats?.contributions ?? 0} label="contributions" />
          <Stat n={stats?.watchlist ?? 0} label="on haul" />
          <Stat n={tier.label} label="trust" small />
        </View>

        {/* About */}
        <Text style={styles.sectionLabel}>About</Text>
        {hasDetails ? (
          <View style={styles.card}>
            {(profile.firstName || profile.lastName) && (
              <DetailRow k="Name" v={[profile.firstName, profile.lastName].filter(Boolean).join(' ')} />
            )}
            {profile.birthYear ? <DetailRow k="Birth year" v={profile.birthYear} /> : null}
            {genderLabel ? <DetailRow k="Gender" v={genderLabel} last /> : null}
          </View>
        ) : (
          <Pressable style={styles.emptyCard} onPress={onEdit}>
            <Text style={styles.emptyText}>Add your details so we know who Hauliday is for.</Text>
            <Text style={styles.emptyCta}>Complete profile ›</Text>
          </Pressable>
        )}

        <Text style={styles.privacyNote}>Private to you; never shared.</Text>

        <TravelSettings />

        {/* Nav + sign out */}
        <Pressable style={styles.navRow} onPress={() => router.push('/history')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="list" size={18} color={t.hero} />
            <Text style={styles.navRowText}>Your contributions</Text>
          </View>
          <Icon name="chevron-right" size={18} color={t.ink3} />
        </Pressable>

        <View style={styles.signOut}>
          <Button title={busy ? '…' : 'Sign out'} variant="ghost" onPress={onSignOut} disabled={busy} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}


/**
 * Manual override for travelling/home (D-047). Normally the active trip decides;
 * this is for scanning abroad without a trip, or checking local prices mid-trip.
 */
function TravelSettings() {
  const t = useTokens();
  const { override, setOverride, dest, home, active } = useTrip();
  return (
    <View style={{ gap: 8, marginTop: 20 }}>
      <Label>travelling</Label>
      <Segmented<ModeOverride>
        options={[
          { value: 'auto', label: 'From my trip' },
          { value: 'abroad', label: 'Abroad' },
          { value: 'home', label: 'At home' },
        ]}
        value={override}
        onChange={setOverride}
      />
      <Text style={[type.small, { color: t.ink3 }]}>
        {override === 'auto'
          ? active?.phase === 'on'
            ? `You're in ${active.city?.name ?? 'your trip city'}, so scans compare against ${home.name}.`
            : `No trip on right now, so you're in home mode. It switches by itself on day one of a trip.`
          : override === 'abroad'
            ? `Scanning as if you're in ${dest?.name ?? 'a destination'}.`
            : `Comparing stores in ${home.name}, even mid-trip.`}
      </Text>
      {override === 'abroad' ? (
        <Button title={dest ? `Destination: ${dest.name}` : 'Pick a destination'} variant="ghost" onPress={() => router.push('/dest-country')} />
      ) : null}
      <Button title={`Home market: ${home.name}`} variant="ghost" onPress={() => router.push('/home-country')} />
    </View>
  );
}

function Stat({ n, label, small }: { n: number | string; label: string; small?: boolean }) {
  const t = useTokens();
  const styles = useStyles();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statN, small && styles.statNsmall]}>{n}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function DetailRow({ k, v, last }: { k: string; v: string; last?: boolean }) {
  const t = useTokens();
  const styles = useStyles();
  return (
    <View style={[styles.detailRow, !last && styles.detailRowBorder]}>
      <Text style={styles.detailK}>{k}</Text>
      <Text style={styles.detailV}>{v}</Text>
    </View>
  );
}

function ProfileEditor({ userId, user, onDone }: { userId: string; user: User; onDone: () => void }) {
  const t = useTokens();
  const styles = useStyles();
  const { home, setHome } = useTrip();
  const [form, setForm] = useState<ProfileForm>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getProfile(userId).then((existing) => {
      const base = existing ?? { ...emptyProfile, ...googleDefaults(user) };
      if (!base.country) base.country = home.code; // default home market
      setForm(base);
      setLoading(false);
    });
  }, [userId]);

  const set = (k: keyof ProfileForm) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      await saveProfile(userId, form);
      const m = marketByCode(form.country); // apply chosen home market to comparisons
      if (m) setHome(m);
      onDone();
    } finally {
      setSaving(false);
    }
  }

  const isPreset = GENDER_OPTIONS.some((o) => o.value === form.gender);

  if (loading) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <ActivityIndicator style={{ marginTop: 40 }} color={t.hero} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.editHeader}>
          <Pressable onPress={onDone} hitSlop={8}>
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
          <Text style={styles.editTitle}>Edit profile</Text>
          <View style={{ width: 52 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Field label="Display name" value={form.displayName} onChangeText={set('displayName')} />
          <View style={styles.rowTwo}>
            <Field label="First name" value={form.firstName} onChangeText={set('firstName')} style={{ flex: 1 }} />
            <Field label="Last name" value={form.lastName} onChangeText={set('lastName')} style={{ flex: 1 }} />
          </View>
          <Field
            label="Birth year"
            value={form.birthYear}
            onChangeText={set('birthYear')}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="e.g. 1990"
          />

          <Text style={styles.label}>Gender</Text>
          <View style={styles.chips}>
            {GENDER_OPTIONS.map((o) => (
              <Pressable
                key={o.value}
                style={[styles.chip, form.gender === o.value && styles.chipSel]}
                onPress={() => set('gender')(o.value)}
              >
                <Text style={[styles.chipText, form.gender === o.value && styles.chipTextSel]}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.input}
            value={isPreset ? '' : form.gender}
            onChangeText={set('gender')}
            placeholder="Or self-describe"
            placeholderTextColor={t.ink3}
          />

          <Text style={styles.label}>Home market</Text>
          <Text style={styles.homeHint}>Where you shop at home — we compare foreign prices against this.</Text>
          {HOME_MARKETS.length > 1 ? (
            <View style={styles.chips}>
              {HOME_MARKETS.map((m) => (
                <Pressable
                  key={m.code}
                  style={[styles.chip, form.country === m.code && styles.chipSel]}
                  onPress={() => set('country')(m.code)}
                >
                  <Text style={[styles.chipText, form.country === m.code && styles.chipTextSel]}>
                    {m.flag} {m.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.singleHome}>
              <Text style={styles.singleHomeText}>
                {HOME_MARKETS[0]!.flag} {HOME_MARKETS[0]!.name}
              </Text>
              <Text style={styles.singleHomeNote}>Only market we support today — more coming.</Text>
            </View>
          )}

          <View style={styles.actions}>
            <Button title={saving ? 'Saving…' : 'Save profile'} onPress={() => void save()} disabled={saving} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  style,
  ...props
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: 'default' | 'number-pad';
  maxLength?: number;
  placeholder?: string;
  style?: object;
}) {
  const t = useTokens();
  const styles = useStyles();
  return (
    <View style={[styles.fieldWrap, style]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} placeholderTextColor={t.ink3} {...props} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.paper, paddingHorizontal: 20, paddingTop: 12 },
  footer: { flex: 1, justifyContent: 'flex-end', paddingBottom: 24 },
  landingBody: { flex: 1, justifyContent: 'center', gap: 12 },
  landingTagline: { ...type.title, color: t.link },
  landingSub: { ...type.body, color: t.ink2 },

  // Social header
  hero: { alignItems: 'center', paddingTop: 8, gap: 6 },
  heroAvatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: t.surface3 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: t.hero },
  avatarInitial: { fontFamily: fonts.display, fontSize: 36, color: t.onHero },
  heroName: { ...type.title, color: t.ink, marginTop: 6 },
  heroEmail: { ...type.mono, color: t.ink3 },
  heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 8 },
  memberSince: { ...type.small, color: t.ink3, marginTop: 6 },
  editWrap: { alignSelf: 'stretch', marginTop: 14 },

  // Stats — three flat tiles, numbers are heroes
  stats: { flexDirection: 'row', gap: 8, marginTop: 20 },
  stat: { flex: 1, alignItems: 'center', gap: 2, backgroundColor: t.surface, borderRadius: radius.card, paddingVertical: 16 },
  statN: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: t.ink },
  statNsmall: { fontSize: 18, lineHeight: 32 },
  statLabel: { ...type.label, color: t.ink3, textTransform: 'none' },

  // About
  sectionLabel: { ...type.label, color: t.ink3, marginTop: 24, marginBottom: 8 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 4 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  detailRowBorder: {},
  detailK: { ...type.small, color: t.ink3 },
  detailV: { ...type.bodyStrong, color: t.ink },
  emptyCard: { backgroundColor: t.heroTint, borderRadius: radius.card, padding: 16, gap: 6 },
  emptyText: { ...type.small, color: t.onHeroTint },
  emptyCta: { ...type.smallStrong, color: t.link },
  privacyNote: { ...type.small, color: t.ink3, marginTop: 10 },

  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: t.surface,
    borderRadius: radius.field,
    padding: 15,
    marginTop: 20,
  },
  navRowText: { ...type.bodyStrong, color: t.ink },
  navChev: { color: t.ink3 },
  signOut: { marginTop: 12 },
  historyLink: { alignItems: 'center', paddingVertical: 14 },
  historyLinkText: { ...type.smallStrong, color: t.link },

  // Editor
  editHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 },
  editTitle: { ...type.heading, color: t.ink },
  cancel: { ...type.body, color: t.ink3, width: 52 },
  fieldWrap: { marginTop: 4 },
  rowTwo: { flexDirection: 'row', gap: 10 },
  label: { ...type.label, color: t.ink3, marginTop: 14, marginBottom: 6 },
  input: {
    borderRadius: radius.field,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: fonts.body,
    backgroundColor: t.surface,
    color: t.ink,
  },
  homeHint: { ...type.small, color: t.ink3, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: t.surface },
  chipSel: { backgroundColor: t.hero },
  chipText: { ...type.smallStrong, color: t.ink },
  chipTextSel: { color: t.onHero },
  singleHome: { backgroundColor: t.surface, borderRadius: radius.field, padding: 14, gap: 3 },
  singleHomeText: { ...type.bodyStrong, color: t.ink },
  singleHomeNote: { ...type.small, color: t.ink3 },
  actions: { marginTop: 24 },
}));
