/** Deep Forest Serenity. The only place colour values may be written. */
export const colors = {
  background: '#10231D',
  backgroundRaised: '#19372B',
  surface: '#244335',
  sage: '#83AA8D',
  champagne: '#C7AA7C',
  ivory: '#F3F0E7',
  textOnDark: '#F4F1E8',
  textOnDarkMuted: '#B9C6BB',
  textOnLight: '#252C26',
  textOnLightMuted: '#687168',
  borderOnDark: '#334D40',
  borderOnLight: '#DDD9CE',
  success: '#587D63',
  warning: '#B98545',
  error: '#B65E57',
  info: '#6D9290',
} as const;
export type ColorName = keyof typeof colors;

/** Tints are always a token at reduced opacity, never a new colour. */
export const tint = (name: ColorName, opacity: number) =>
  `${colors[name]}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`;

export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 32, xxl: 48 } as const;
export const radius = { control: 14, panel: 20, sheet: 28 } as const;

const inter = { regular: 'Inter_400Regular', medium: 'Inter_500Medium', semibold: 'Inter_600SemiBold' };
const serif = 'SourceSerif4_600SemiBold';

export const type = {
  display: { fontFamily: serif, fontSize: 38, lineHeight: 43, letterSpacing: -0.6 },
  title: { fontFamily: serif, fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: inter.semibold, fontSize: 18, lineHeight: 24 },
  medicine: { fontFamily: inter.semibold, fontSize: 21, lineHeight: 27, letterSpacing: -0.2 },
  body: { fontFamily: inter.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: inter.medium, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: inter.medium, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: inter.regular, fontSize: 13, lineHeight: 19 },
} as const;
export type TextVariant = keyof typeof type;
