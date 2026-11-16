// Shambhavi design tokens, taken from the Shambhavi Trading website.
export const C = {
  bg: '#F2E3CD',
  bg2: '#E8D4B4',
  card: '#F8EEDC',
  cream: '#FAF4EB',
  maroon: '#2A0808',
  maroon2: '#4A1414',
  maroon3: '#5A1A1A',
  wine: '#561919',
  gold: '#B8923F',
  goldDark: '#6B4A1C',
  goldSoft: '#E8C97A',
  ink: '#2A0808',
  mute: '#6A4A44',
  line: '#D8C09A',
  onDark: '#F6EBD9',
  onDarkMute: '#E8D4B4',
  white: '#FFFFFF',
  green: '#3E6B3A',
  greenBg: '#E3EBD3',
  red: '#9B2C2C',
  redBg: '#F4D9D2',
  blue: '#2F4A6B',
  blueBg: '#DCE3EC',
};

export const F = {
  head: 'PlayfairDisplay_700Bold',
  headMed: 'PlayfairDisplay_500Medium',
  headItalic: 'PlayfairDisplay_500Medium_Italic',
  body: 'Poppins_400Regular',
  bodyMed: 'Poppins_500Medium',
  bodySemi: 'Poppins_600SemiBold',
  price: 'Poppins_600SemiBold',
  label: 'Jost_600SemiBold',
  labelMed: 'Jost_500Medium',
};

export const R = { sm: 10, md: 16, lg: 20, xl: 26, pill: 40 };

export const shadow = {
  shadowColor: '#4A3426',
  shadowOpacity: 0.18,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

export const rupee = (n: number) =>
  '₹' + Math.round(n).toLocaleString('en-IN');
