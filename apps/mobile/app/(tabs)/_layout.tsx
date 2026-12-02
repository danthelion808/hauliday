import { View, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTokens, fonts } from '../../lib/theme';
import type { IconName } from '../../lib/ui';

const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Feather name={name} size={size - 2} color={color as string} />;
  };

/** Scan sits in the middle as the raised hero button (ss-2: one hero per screen). */
function ScanIcon() {
  const t = useTokens();
  return (
    <View
      style={{
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: t.hero,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: -18,
      }}
    >
      <Feather name="maximize" size={22} color={t.onHero} />
    </View>
  );
}

export default function TabsLayout() {
  const t = useTokens();
  return (
    <Tabs
      initialRouteName="trip"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.link,
        tabBarInactiveTintColor: t.ink3,
        tabBarLabelStyle: { fontFamily: fonts.mono, fontSize: 10 },
        tabBarStyle: { backgroundColor: t.surface, borderTopWidth: 0, elevation: 0 },
        sceneStyle: { backgroundColor: t.paper },
      }}
    >
      <Tabs.Screen name="trip" options={{ title: 'trip', tabBarIcon: icon('map') }} />
      <Tabs.Screen name="explore" options={{ title: 'explore', tabBarIcon: icon('compass') }} />
      <Tabs.Screen name="scan" options={{ title: 'scan', tabBarIcon: ScanIcon }} />
      <Tabs.Screen name="haul" options={{ title: 'haul', tabBarIcon: icon('shopping-bag') }} />
      <Tabs.Screen name="profile" options={{ title: 'you', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
