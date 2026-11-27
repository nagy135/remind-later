import { StyleSheet } from 'react-native';

export const color = {
  paper: '#F4FAF8',
  ink: '#15322E',
  faded: '#49645F',
  edge: '#D5E5DF',
  brand: '#0D4F45',
  mint: '#DBEFE7',
  selected: '#E2EFE9',
  peach: '#FFC3AA',
  peachInk: '#49291D',
  white: '#FFFFFF',
  paleBlue: '#DBEAF4',
  paleGold: '#F6ECD2',
  danger: '#9A3B30',
};

export const type = StyleSheet.create({
  title: { color: color.ink, fontSize: 34, fontWeight: '800', letterSpacing: -1.55 },
  screenTitle: { color: color.ink, fontSize: 27, fontWeight: '800', letterSpacing: -0.9, flexShrink: 1 },
  section: { color: color.ink, fontSize: 16, fontWeight: '700' },
  label: { color: color.ink, fontSize: 15, fontWeight: '700' },
  body: { color: color.ink, fontSize: 15, lineHeight: 22 },
  secondary: { color: color.faded, fontSize: 13, lineHeight: 18 },
  time: { color: color.brand, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  displayTime: { color: color.brand, fontSize: 41, fontWeight: '800', letterSpacing: -1.9, fontVariant: ['tabular-nums'] },
});
