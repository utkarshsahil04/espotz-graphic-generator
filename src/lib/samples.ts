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
    const wins = [3, 4, 2, 2, 1, 1, 1, 1, 1][i] ?? 0;
    const finish = i > 15 ? 26 - i : 71 - i * 4 + ((i * 7) % 5);
    const position = Math.max(1, 58 - i * 4 + ((i * 3) % 4) - 2);
    // Third place fights more than it survives, so "most finishes" is not simply the winner.
    const fights = i === 2 ? 9 : 0;
    const bonus = withBonus ? 25 - i : 0;
    return {
      rank: i + 1,
      team: test === 'long' ? LONG[i % LONG.length] : team,
      logo: test === 'noLogos' ? null : emblem(team, colour, i),
      matches: 18, wins, finish: finish + fights, position: position - fights, bonus, total: finish + position + bonus,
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
    art: { story: null, portrait: null, square: null }, rowArt: null, rowArtTint: true, auto: { main: 'portrait', source: null, fits: {}, ownArt: [], ownLayout: [] }, ...LAYOUTS[layout].make(),
  };
}

type Seed = { id: string; name: string; description: string; by: string; price: number; layout: LayoutId; colours: Partial<Record<ColourKey, string>>; tweak?: (l: Layout) => void; extra?: Partial<Template>; picture?: string };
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
  { id: 'sortie', name: 'Sortie', by: 'Anouk Das', price: 650, layout: 'sidePicture', description: 'A cut-out pilot stands beside the results. The picture is its own layer.',
    colours: { title: '#2b0f0a', subtitle: '#2b0f0a', footer: '#ffffff', accent: '#fff0c2', headerBar: '#2b0f0a', headerText: '#fff0c2', rowBar: '#2b0f0a', rowBarAlt: '#3d1710', rowText: '#ffffff', points: '#ffc94d', topBar: '#fff0c2', topText: '#2b0f0a' } },
  { id: 'coin-op', name: 'Coin-op', by: 'Dev Kapoor', price: 550, layout: 'tiles', description: 'Arcade tiles for the champion, the most finishes and the most wins.',
    colours: { title: '#ffffff', footer: '#ffffff', accent: '#ffd23f', accentText: '#10143a', panel: '#1f2870', headerBar: '#ff5d8f', headerText: '#10143a', rowBar: '#171d57', rowBarAlt: '#1f2870', rowText: '#ffffff', points: '#10143a', pointsBox: '#8fe3ff', topBar: '#ffd23f', topText: '#10143a' }, tweak: l => { l.texts.winnerPoints.colour = 'rowText'; } },
  { id: 'late-edition', name: 'Late Edition', by: 'Mira Sen', price: 500, layout: 'frontPage', description: 'Tomorrow morning’s paper, with the winner as the headline.',
    colours: { title: '#1b1015', subtitle: '#3a1c22', footer: '#3a1c22', accent: '#1b1015', headerBar: '#1b1015', headerText: '#ffd9d1', rowBar: '#c98b82', rowBarAlt: '#c98b82', rowText: '#1b1015', points: '#0b2f8f' } },
  { id: 'downpour', name: 'Downpour', by: 'Anouk Das', price: 450, layout: 'race', description: 'Monsoon rain, and bars that show how close the race was.',
    colours: { title: '#ffe14d', subtitle: '#d8fbf7', footer: '#d8fbf7', rowBar: '#062029', rowBarAlt: '#062029', rowText: '#ffffff', cellBar: '#14707a', points: '#ffffff', topBar: '#ffe14d', topText: '#062029' } },
  { id: 'slipstream', name: 'Slipstream', by: 'Dev Kapoor', price: 500, layout: 'stairs', description: 'Every row steps sideways, so the whole list leans into the corner.',
    colours: { title: '#0d2680', subtitle: '#0d2680', footer: '#0d2680', accent: '#ff6a2b', accentText: '#1a0a02', headerText: '#0d2680', rowBar: '#1746d1', rowBarAlt: '#12389f', rowText: '#ffffff', points: '#ffffff', topBar: '#ff6a2b', topText: '#1a0a02' } },
  { id: 'night-market', name: 'Night Market', by: 'Mira Sen', price: 420, layout: 'sidebar', description: 'A glowing sign up the side and warm bulbs overhead.',
    colours: { title: '#ffe9f1', subtitle: '#ffffff', footer: '#ffffff', accent: '#27d5cc', accentText: '#0d0718', headerBar: '#ff3d81', headerText: '#ffb9d1', rowBar: '#26123a', rowBarAlt: '#321a4a', rowText: '#ffffff', points: '#ffd27a', topBar: '#ff3d81', topText: '#14040b' } },
  { id: 'final-call', name: 'Final Call', by: 'Anouk Das', price: 480, layout: 'ticket', description: 'A boarding pass for the grand finals, with the winner on the stub.',
    colours: { title: '#ffffff', footer: '#e9f7f2', panel: '#fff6e0', headerBar: '#0f6b74', headerText: '#ffffff', rowBar: '#dccfa9', rowBarAlt: '#dccfa9', rowText: '#0a3140', points: '#b8391a' } },
  { id: 'strike', name: 'Strike', by: 'Dev Kapoor', price: 520, layout: 'centre', description: 'An old matchbox label, with the winner lit up in the middle.',
    colours: { title: '#ffd62e', subtitle: '#fff3d6', footer: '#ffe9c9', accent: '#cf2a1b', accentText: '#fff3d6', panel: '#ffcf2b', headerBar: '#0b3b3a', headerText: '#ffe28a', rowBar: '#fff3d6', rowBarAlt: '#ffe6b0', rowText: '#1c1210', points: '#a81d10', topBar: '#0b3b3a', topText: '#ffe28a' } },
  { id: 'maidan', name: 'Maidan', by: 'Ravi Menon', price: 400, layout: 'scoreboard', description: 'A ground scoreboard under floodlights, figures first and the heading below.',
    colours: { title: '#ffe27a', subtitle: '#ffffff', footer: '#ffffff', accent: '#ffd54a', accentText: '#10231a', panel: '#10231a', headerBar: '#ffd54a', headerText: '#10231a', rowBar: '#1d3b2c', rowBarAlt: '#244833', rowText: '#ffffff', cellBar: '#f4ecd2', cellText: '#14251b', points: '#ffd54a' } },
  { id: 'dangal', name: 'Dangal', by: 'Ravi Menon', price: 550, layout: 'faceOff', description: 'A fight bill that puts the top two teams face to face.',
    colours: { title: '#ffd23c', subtitle: '#ffe9c4', footer: '#ffe9c4', accent: '#ffd23c', accentText: '#2a0a0a', panel: '#2a0a0a', headerBar: '#0e6b5c', headerText: '#ffffff', rowBar: '#f6e4bd', rowBarAlt: '#eed7a6', rowText: '#2a0a0a', points: '#a3140f' } },
  { id: 'first-show', name: 'First Show', by: 'Sana Sheikh', price: 600, layout: 'hoarding', picture: '/art/champion.webp', description: 'A painted film hoarding with the champions billed as the stars.',
    colours: { title: '#fff4d6', subtitle: '#fff4d6', footer: '#fff4d6', accent: '#ffcf33', accentText: '#2a0620', panel: '#2a0620', headerBar: '#8c3a72', headerText: '#ffcf33', rowBar: '#6a2457', rowBarAlt: '#6a2457', rowText: '#fff4d6', points: '#ffcf33', topBar: '#ffcf33', topText: '#2a0620' } },
  { id: 'instant', name: 'Instant Print', by: 'Sana Sheikh', price: 300, layout: 'snapshot', description: 'A photo of the night with the results written plainly underneath.',
    colours: { title: '#17161c', subtitle: '#17161c', footer: '#17161c', accent: '#c2361b', accentText: '#ffffff', panel: '#fbfaf6', headerBar: '#17161c', headerText: '#17161c', rowBar: '#d5d0c3', rowBarAlt: '#d5d0c3', rowText: '#17161c', points: '#b02e14', topBar: '#17161c', topText: '#ffffff' } },
  { id: 'last-stop', name: 'Last Stop', by: 'Ravi Menon', price: 450, layout: 'routeMap', description: 'A metro map where every place is a stop. Holds 24 teams.',
    colours: { title: '#ffffff', subtitle: '#14171f', footer: '#14171f', accent: '#e5252f', accentText: '#ffffff', panel: '#ffffff', headerBar: '#0b4f9c', headerText: '#ffffff', rowBar: '#c5ccd9', rowBarAlt: '#c5ccd9', rowText: '#14171f', cellBar: '#c81e28', cellText: '#ffffff', points: '#b51a24', topBar: '#ffd400', topText: '#14171f' } },
  { id: 'chai-bill', name: 'Chai Bill', by: 'Sana Sheikh', price: 350, layout: 'bill', description: 'The bill from the tea stall, totted up to the champions.',
    colours: { title: '#2b2118', subtitle: '#fdf3de', footer: '#2b2118', accent: '#fbf6e9', accentText: '#2b2118', panel: '#fbf6e9', headerBar: '#2b2118', headerText: '#2b2118', rowBar: '#cdbf9f', rowBarAlt: '#cdbf9f', rowText: '#2b2118', points: '#9d2f12', topBar: '#2b2118', topText: '#fbf6e9' } },
];

export function seedTemplates(): Template[] {
  return SEEDS.map(s => {
    const t: Template = { ...newTemplate(`sample-${s.id}`, s.by, s.layout), name: s.name, description: s.description, priceEc: s.price, status: 'live', rightsConfirmed: true, auto: undefined, ...s.extra };
    t.colours = { ...t.colours, ...s.colours };
    for (const f of FORMATS) { t.art[f] = `/art/${s.id}-${f}.webp`; s.tweak?.(t.layouts[f]); }
    // Samples show the finished look, so an empty picture space gets the sample pilot.
    t.logos = t.logos.map(d => (d.picture === '' ? { ...d, picture: s.picture ?? '/art/pilot.webp' } : d));
    return t;
  });
}
