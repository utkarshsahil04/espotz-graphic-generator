import { LAYOUTS, type LayoutId } from './layouts';
import { COLOUR_KEYS, FORMATS, type ColourKey, type Layout, type Standing, type Template } from './template';

/** Invented teams, so the preview never shows a real organization. */
const TEAMS: [string, string][] = [
  ['Monsoon Raiders', '#0ea5a4'], ['Iron Lotus', '#e11d48'], ['Night Ferry', '#4f46e5'], ['Saffron Six', '#f59e0b'],
  ['Kite Runners', '#22c55e'], ['Blue Turban Gang', '#2563eb'], ['Last Zone Club', '#a21caf'], ['Cobalt Foxes', '#0284c7'],
  ['Third Party', '#dc2626'], ['Quiet Storm', '#475569'], ['Paper Tigers', '#ea580c'], ['Bridge Camp', '#65a30d'],
  ['Zero Ping', '#0891b2'], ['Smoke Signal', '#7c3aed'], ['Loot Goblins', '#ca8a04'], ['Hot Drop', '#be123c'],
  ['Wet Bandits', '#0f766e'], ['Tin Rooftops', '#9333ea'], ['Red Flare', '#ef4444'], ['Ghats Eleven', '#16a34a'],
  ['Late Rotation', '#64748b'], ['Pan Handlers', '#d97706'], ['Copper Crows', '#b45309'], ['Final Circle', '#1d4ed8'],
];
const LONG = ['Bharatiya Battlegrounds Brotherhood', 'The Extraordinary Gentlemen of Erangel', 'Thiruvananthapuram Thunderbolts XI', 'WWWWWWWWWWWWWWWWWWWWWWWW'];

const uri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const SHAPES = ['M50 4 92 20V54C92 76 74 90 50 97 26 90 8 76 8 54V20Z', 'M50 3 95 27V73L50 97 5 73V27Z', 'M50 3A47 47 0 1 1 49.9 3Z', 'M50 2 98 50 50 98 2 50Z'];
export const emblem = (name: string, colour: string, i: number) => uri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100"><path d="${SHAPES[i % 4]}" fill="${colour}"/><path d="${SHAPES[i % 4]}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4" transform="translate(9 9) scale(.82)"/><text x="50" y="62" font-family="Arial" font-weight="900" font-size="34" text-anchor="middle" fill="#fff">${name.split(' ').map(w => w[0]).join('').slice(0, 2)}</text></svg>`);
const wordmark = (word: string, fill: string, text: string) => uri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="160" viewBox="0 0 240 80"><rect x="2" y="8" width="236" height="64" rx="12" fill="${fill}"/><text x="120" y="54" font-family="Arial" font-weight="900" font-size="36" text-anchor="middle" fill="${text}">${word}</text></svg>`);

const SAMPLE_LOGOS: Record<string, string> = {
  org: emblem('Harbour Esports', '#111827', 1),
  cup: emblem('Winter Cup', '#111827', 0),
  game: uri('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100"><rect x="4" y="22" width="92" height="56" rx="10" fill="#111827"/><rect x="9" y="27" width="82" height="46" rx="6" fill="none" stroke="#fff" stroke-width="3"/><text x="50" y="59" font-family="Arial" font-weight="900" font-size="24" text-anchor="middle" fill="#fff">GAME</text></svg>'),
  sponsor: wordmark('SPONSOR', '#ffffff', '#111827'),
};
/** Stand-in shown until the organizer uploads a logo. */
export const sampleLogo = (id: string) => SAMPLE_LOGOS[id] ?? wordmark('PARTNER', '#ffffff', '#111827');

export const TEST_CASES = { normal: 'Normal teams', long: 'Very long names', noLogos: 'Missing logos', few: 'Only 5 teams', many: '24 teams' } as const;
export type TestCase = keyof typeof TEST_CASES;

export function sampleStandings(test: TestCase = 'normal', withBonus = false): Standing[] {
  return TEAMS.slice(0, test === 'few' ? 5 : test === 'many' ? 24 : 16).map(([team, colour], i) => {
    const wins = [4, 3, 2, 2, 1, 1, 1, 1, 1][i] ?? 0;
    const finish = i > 15 ? 26 - i : 71 - i * 4 + ((i * 7) % 5);
    const position = Math.max(1, 58 - i * 4 + ((i * 3) % 4) - 2);
    const bonus = withBonus ? 25 - i : 0;
    return {
      rank: i + 1,
      team: test === 'long' ? LONG[i % LONG.length] : team,
      logo: test === 'noLogos' ? null : emblem(team, colour, i),
      matches: 18, wins, finish, position, bonus, total: finish + position + bonus,
    };
  });
}
/** Sample results that suit the design: bonus points only count when it has a column for them. */
export const standingsFor = (t: Template, test: TestCase = 'normal') => sampleStandings(test, t.formats.some(f => t.layouts[f].table.columns.bonus.visible));

const BASE_COLOURS: Record<ColourKey, string> = {
  title: '#ffffff', subtitle: '#c9cde4', footer: '#c9cde4', accent: '#fcd34d', accentText: '#141627', panel: '#141627',
  headerBar: '#6366f1', headerText: '#ffffff', rowBar: '#1b1e30', rowBarAlt: '#25293f', rowText: '#ffffff',
  cellBar: '#3b3f63', cellText: '#ffffff', topBar: '#fcd34d', topText: '#141627', points: '#fcd34d', pointsBox: '#141627',
};

export function newTemplate(id: string, designer: string, layout: LayoutId = 'classic'): Template {
  return {
    version: 2, id, name: '', description: '', designer, priceEc: 300, status: 'draft', reviewNote: '', rightsConfirmed: false,
    formats: [...FORMATS], colours: { ...BASE_COLOURS }, editableColours: [...COLOUR_KEYS],
    art: { story: null, portrait: null, square: null }, rowArt: null, rowArtTint: true, ...LAYOUTS[layout].make(),
  };
}

type Seed = { id: string; name: string; description: string; by: string; price: number; layout: LayoutId; colours: Partial<Record<ColourKey, string>>; tweak?: (l: Layout) => void; extra?: Partial<Template> };
const SEEDS: Seed[] = [
  { id: 'voltage', name: 'Voltage', by: 'Dev Kapoor', price: 600, layout: 'spotlight', description: 'The winner takes the top half. Everyone else fits in two lists.',
    colours: { title: '#eaff3b', subtitle: '#ffffff', footer: '#ffffff', accent: '#eaff3b', accentText: '#0a0f2e', panel: '#1b3dff', headerText: '#aab6ff', rowBar: '#0a0f2e', rowBarAlt: '#0a0f2e', rowText: '#dfe4ff', points: '#ffffff', topBar: '#eaff3b', topText: '#0a0f2e' },
    tweak: l => { for (const id of ['winnerName', 'winnerPoints', 'ghost']) l.texts[id].colour = 'subtitle'; } },
  { id: 'drop-zone', name: 'Drop Zone', by: 'Mira Sen', price: 450, layout: 'corner', description: 'A sun-bleached landing map with ink-stamped columns.',
    colours: { title: '#2b1d10', subtitle: '#5a3112', footer: '#f3e3bd', headerBar: '#e4572e', headerText: '#2b1d10', rowBar: '#f7e9c8', rowBarAlt: '#f0dcb0', rowText: '#2b1d10', points: '#9c2a0c', cellBar: '#5a3112', cellText: '#fdf3da' } },
  { id: 'skyway', name: 'Skyway', by: 'Mira Sen', price: 550, layout: 'zones', description: 'Dusk over the hills. The top six are coloured as qualified.',
    colours: { title: '#ffffff', subtitle: '#e6e8ff', footer: '#ffffff', accent: '#f4601f', accentText: '#1c0b24', headerBar: '#0f4c81', headerText: '#ffffff', rowBar: '#5fd0cf', rowBarAlt: '#4fc3c4', rowText: '#0b2030', points: '#0b2030', cellBar: '#4b2a83', cellText: '#ffffff', topBar: '#ffa43a', topText: '#2a1405' } },
  { id: 'summit', name: 'Summit', by: 'Anouk Das', price: 500, layout: 'podium', description: 'First light on the peaks, with the top three on their own steps.',
    colours: { title: '#fff4dc', subtitle: '#ffd79a', footer: '#ffd79a', accent: '#ffb52e', accentText: '#2a1030', panel: '#5b2a5e', headerText: '#ffd79a', rowBar: '#35173f', rowBarAlt: '#43204d', rowText: '#fff4dc', points: '#ffc65c' } },
  { id: 'inkstorm', name: 'Inkstorm', by: 'Anouk Das', price: 400, layout: 'twin', description: 'Wet brush strokes with space for 24 teams.',
    colours: { title: '#ffffff', footer: '#ffffff', accent: '#ff5a3c', accentText: '#1d0a10', headerBar: '#0b3b3c', headerText: '#ffffff', rowBar: '#eefaf6', rowBarAlt: '#dcf1ea', rowText: '#0b2f30', points: '#b3260c', cellBar: '#0f5c5a', cellText: '#ffffff' } },
  { id: 'marigold', name: 'Marigold', by: 'Mira Sen', price: 350, layout: 'pills', description: 'Garland stripes, soft pills, and a clean banner for logos.',
    colours: { title: '#ffc21a', subtitle: '#ffffff', footer: '#d5ecdf', accentText: '#0d3527', panel: '#fffdf4', headerBar: '#ffc21a', headerText: '#0d3527', rowBar: '#14573f', rowBarAlt: '#0f4632', rowText: '#ffffff', points: '#0d3527', pointsBox: '#ffc21a', topBar: '#ffc21a', topText: '#0d3527' } },
  { id: 'redline', name: 'Redline', by: 'Dev Kapoor', price: 300, layout: 'tilt', description: 'Speed slashes, a tilted plate, and a white results sheet.',
    colours: { title: '#ffffff', subtitle: '#ffffff', accent: '#ffd21f', accentText: '#1c060b', panel: '#ffffff', headerBar: '#b30f27', headerText: '#ffffff', rowBar: '#e3c9cd', rowBarAlt: '#e3c9cd', rowText: '#1c060b', points: '#b30f27' } },
  { id: 'glacier', name: 'Glacier', by: 'Mira Sen', price: 380, layout: 'framed', description: 'Faceted ice, light at the top and deep at the bottom.',
    colours: { title: '#0b3a5c', subtitle: '#14527d', footer: '#e6f6fb', accent: '#0b3a5c', accentText: '#ffffff', panel: '#f4fbfd', headerBar: '#0b3a5c', headerText: '#ffffff', rowBar: '#a9d3e0', rowBarAlt: '#a9d3e0', rowText: '#0b2f4a', points: '#b4234a' }, extra: { status: 'review' } },
];

export function seedTemplates(): Template[] {
  return SEEDS.map(s => {
    const t: Template = { ...newTemplate(`sample-${s.id}`, s.by, s.layout), name: s.name, description: s.description, priceEc: s.price, status: 'live', rightsConfirmed: true, ...s.extra };
    t.colours = { ...t.colours, ...s.colours };
    for (const f of FORMATS) { t.art[f] = `/art/${s.id}-${f}.webp`; s.tweak?.(t.layouts[f]); }
    return t;
  });
}
