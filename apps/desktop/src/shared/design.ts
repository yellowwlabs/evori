// Evori design system tokens and layout metrics

export const Metrics = {
  stripHeight: 52,
  compactStripHeight: 36,
  cardGap: 8,
  cardRadius: 10,
  tabWidth: 186,
  tabMinWidth: 36,
  tabTitled: 104,
  tabGap: 2,
  pinWidth: 30,
  plusWidth: 30,
  fieldWidth: 560,
  sideDefault: 232,
  sideMin: 176,
  narrowLine: 200,
  sideMax: 440,
  iconStripWidth: 52,
  sideRowCompact: 30,
  sideRowRoomy: 36,
  pinSquareCompact: 34,
  pinSquareRoomy: 44,
  sidePanelMin: 300,
  sidePanelMax: 640,
  sidePanelDefault: 380,
  windowsCaptionWidth: 114,
  windowsCaptionHeight: 32,
} as const;

export const Palette = {
  light: {
    ground: '#ffffff',
    ink: 'rgb(23, 23, 23)',
    muted: 'rgb(140, 140, 140)',
    faint: 'rgb(212, 212, 212)',
    hairline: 'rgb(232, 232, 232)',
    wash: 'rgb(239, 239, 239)',
    hover: 'rgb(246, 246, 246)',
    frame: 'rgb(244, 244, 244)',
    safe: 'rgb(20, 128, 61)',
    unsafe: 'rgb(181, 84, 10)',
  },
  dark: {
    ground: 'rgb(28, 28, 28)',
    ink: 'rgb(237, 237, 237)',
    muted: 'rgb(148, 148, 148)',
    faint: 'rgb(82, 82, 82)',
    hairline: 'rgb(51, 51, 51)',
    wash: 'rgb(45, 45, 45)',
    hover: 'rgb(38, 38, 38)',
    frame: 'rgb(19, 19, 19)',
    safe: 'rgb(74, 222, 128)',
    unsafe: 'rgb(250, 191, 36)',
  },
} as const;

export const SPACE_COLORS = [
  { name: 'None', hex: '#737885', rgb: '115, 120, 133' },
  { name: 'Blue', hex: '#4285f5', rgb: '66, 133, 245' },
  { name: 'Green', hex: '#33a873', rgb: '51, 168, 115' },
  { name: 'Orange', hex: '#f59e33', rgb: '245, 158, 51' },
  { name: 'Red', hex: '#e65466', rgb: '230, 84, 102' },
  { name: 'Violet', hex: '#9e66e6', rgb: '158, 102, 230' },
] as const;

export const SPACE_ICONS = [
  { id: 'briefcase', label: 'Work' },
  { id: 'building', label: 'Office' },
  { id: 'monitor', label: 'Desktop' },
  { id: 'laptop', label: 'Laptop' },
  { id: 'code', label: 'Code' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'sparkles', label: 'AI' },
  { id: 'brain', label: 'Thinking' },
  { id: 'lightbulb', label: 'Ideas' },
  { id: 'gamepad', label: 'Games' },
  { id: 'umbrella', label: 'Leisure' },
  { id: 'coffee', label: 'Café' },
  { id: 'music', label: 'Music' },
  { id: 'film', label: 'Film' },
  { id: 'palette', label: 'Art' },
  { id: 'camera', label: 'Photos' },
  { id: 'home', label: 'Home' },
  { id: 'book', label: 'Reading' },
  { id: 'graduation', label: 'Studies' },
  { id: 'cart', label: 'Shopping' },
  { id: 'plane', label: 'Travel' },
  { id: 'dumbbell', label: 'Sport' },
  { id: 'leaf', label: 'Nature' },
  { id: 'heart', label: 'Personal' },
] as const;

export const GRADIENT_PRESETS = [
  { id: 'dusk', title: 'Dusk', a: '#E9B8A0', b: '#8E86B8', angle: 150 },
  { id: 'sea', title: 'Sea', a: '#BFE0DC', b: '#5E8FA8', angle: 160 },
  { id: 'peach', title: 'Peach', a: '#FBE0C8', b: '#F0A58F', angle: 135 },
  { id: 'mint', title: 'Mint', a: '#DDF0DC', b: '#8FC7AA', angle: 140 },
  { id: 'mono', title: 'Mono', a: '#F1EFEB', b: '#B9B5AE', angle: 90 },
] as const;

export const SOLID_PRESETS = [
  '#E8DFD0',
  '#DDE5E7',
  '#E3E6DF',
  '#ECE2E1',
  '#E1E0EA',
  '#232428',
] as const;

export const PANEL_SITES = [
  { name: 'Claude', url: 'https://claude.ai/new' },
  { name: 'ChatGPT', url: 'https://chatgpt.com/' },
  { name: 'Gemini', url: 'https://gemini.google.com/app' },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/' },
] as const;
