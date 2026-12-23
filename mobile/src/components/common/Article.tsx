import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { Header } from './Header';

export function Article({ title, sections }: { title: string; sections: { heading: string; body: string }[] }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <Header />
      <ScrollView style={{ backgroundColor: colors.ivory, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet }}
        contentContainerStyle={{ padding: space.l, paddingBottom: bottom + space.xl, gap: space.l, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
        <AppText variant="title" color="textOnLight" accessibilityRole="header">{title}</AppText>
        {sections.map((s) => (
          <View key={s.heading} style={{ gap: 4 }}>
            <AppText variant="heading" color="textOnLight" accessibilityRole="header">{s.heading}</AppText>
            <AppText color="textOnLight">{s.body}</AppText>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
