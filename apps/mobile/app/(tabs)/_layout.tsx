import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTokens, fonts } from '../../lib/theme';
import type { IconName } from '../../lib/ui';

const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Feather name={name} size={size - 2} color={color as string} />;
  };

export default function TabsLayout() {
  const t = useTokens();
  return (
    <Tabs
      initialRouteName="search"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.link,
        tabBarInactiveTintColor: t.ink3,
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 11 },
        tabBarStyle: { backgroundColor: t.surface, borderTopWidth: 0, elevation: 0 },
        sceneStyle: { backgroundColor: t.paper },
      }}
    >
      <Tabs.Screen name="search" options={{ title: 'Catalogue', tabBarIcon: icon('book-open') }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan', tabBarIcon: icon('maximize') }} />
      <Tabs.Screen name="watchlist" options={{ title: 'Watchlist', tabBarIcon: icon('bookmark') }} />
      <Tabs.Screen name="profile" options={{ title: 'Account', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
