// Shambhavi design tokens, taken from the Shambhavi Trading website.
export const C = {
  bg: '#FAF4EB',
  bg2: '#E8D4B4',
  card: '#FAF4EB',
  cream: '#FAF4EB',
  bar: '#FAF4EB', // website main background: header, tab bar, bottom bars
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
  // Status / feedback colours mapped onto the website palette (no off-brand greens, reds or blues)
  green: '#6B4A1C',
  greenBg: '#E8D4B4',
  red: '#561919',
  redBg: '#F2E3CD',
  blue: '#2A0808',
  blueBg: '#E8D4B4',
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
