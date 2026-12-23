import { Tabs } from 'expo-router';
import { Icon, type IconName } from '@/components/common/Icon';
import { colors } from '@/theme/tokens';

const tab = (title: string, icon: IconName) => ({
  title, tabBarIcon: ({ focused }: { focused: boolean }) => <Icon name={icon} color={focused ? 'sage' : 'textOnDarkMuted'} />,
});

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false, sceneStyle: { backgroundColor: colors.background },
      tabBarActiveTintColor: colors.sage, tabBarInactiveTintColor: colors.textOnDarkMuted,
      tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.borderOnDark, elevation: 0 },
      tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 12 },
    }}>
      <Tabs.Screen name="index" options={tab('Home', 'home')} />
      <Tabs.Screen name="history" options={tab('History', 'history')} />
      <Tabs.Screen name="settings" options={tab('Settings', 'settings')} />
    </Tabs>
  );
}
