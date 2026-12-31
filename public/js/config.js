// Dwa samochody, personalizacja, ustawienia grafiki i zapis profilu.
export const VERSION = '3.1';
const S50 = [[600, 120], [1000, 190], [1500, 240], [2500, 300], [3250, 345], [4500, 342], [5500, 336], [6500, 322], [7400, 306], [7900, 240], [8400, 0]];
const JZ = [[600, 130], [1000, 190], [1800, 270], [2600, 380], [3600, 440], [4400, 436], [5400, 415], [6200, 372], [6900, 300], [7400, 0]];
const BP = [[600, 92], [1000, 112], [2000, 140], [3000, 153], [4500, 165], [5500, 162], [6500, 150], [7200, 128], [7700, 0]];
const V8T = [[600, 190], [1000, 300], [1500, 480], [2050, 800], [4500, 800], [5200, 770], [6000, 702], [6500, 610], [6900, 420], [7400, 0]];
export const CARS = {
  e36: { name: 'BMW M3 E36', short: 'M3 E36', year: '1997', text: 'Rzędowa szóstka 3.2, napęd na tył. Lekka i czytelna w poślizgu.', file: 'cars/e36.glb', mass: 1460, curve: S50, turbo: 0, red: 7850, idle: 880, lock: 50, hp: 321, nm: 350, gears: [4.23, 2.51, 1.67, 1.23, 1.0, 0.83], fd: 3.45, diff: .8, cg: .49, inertia: 2250, grip: 1, awd: 0, cap: 1050, drive: 'napęd na tył', geo: { a: 1.28, b: 1.42, t: .712, r: .32, hx: .86, zf: 2.05, zr: -2.39 }, paint: '#e4e6e8', rimColor: '#a9adb1' },
  rs6: { name: 'Audi RS6 Avant', short: 'RS6 Avant', year: '2020', text: 'Podwójnie doładowane V8 4.0 i quattro z przewagą tyłu. Ciężkie, szybkie, długo ciągnie bokiem.', file: 'cars/rs6.glb', mass: 2075, curve: V8T, turbo: 1, red: 6850, idle: 720, lock: 46, hp: 600, nm: 800, gears: [4.2, 2.6, 1.75, 1.3, 1.0, .8], fd: 3.08, diff: .85, cg: .54, inertia: 3700, grip: 1.05, awd: 1, cap: 2100, drive: 'napęd quattro', geo: { a: 1.32, b: 1.62, t: .835, r: .355, hx: .95, zf: 2.27, zr: -2.72 }, paint: '#6d7276', rimColor: '#15171a' },
  supra: { name: 'Toyota Supra MK4', short: 'Supra MK4', year: '1997', text: 'Rzędowa szóstka 2JZ z podwójnym turbo i napęd na tył. Ciągnie falą i trzyma długie, szybkie łuki.', file: 'cars/supra.glb', mass: 1570, curve: JZ, turbo: 1, red: 6900, idle: 760, lock: 50, hp: 326, nm: 440, gears: [3.83, 2.36, 1.69, 1.31, 1.0, .79], fd: 3.45, diff: .85, cg: .48, inertia: 2500, grip: 1.02, awd: 0, cap: 1350, drive: 'napęd na tył', geo: { a: 1.27, b: 1.29, t: .76, r: .3125, hx: .9, zf: 2.18, zr: -2.28 }, paint: '#e9ebec', rimColor: '#a9adb1' },
  mx5: { name: 'Mazda MX-5 Miata', short: 'MX-5 Miata', year: '1994', text: 'Tysiąc kilo, silnik 1.8 i napęd na tył. Najzwinniejsza, wchodzi w poślizg od samego ruchu kierownicą.', file: 'cars/mx5.glb', mass: 1010, curve: BP, turbo: 0, red: 7300, idle: 850, lock: 52, hp: 133, nm: 165, gears: [3.14, 1.89, 1.33, 1.0, .81], fd: 4.3, diff: .8, cg: .44, inertia: 1250, grip: 1, awd: 0, cap: 560, drive: 'napęd na tył', geo: { a: 1.13, b: 1.13, t: .7, r: .3, hx: .86, zf: 1.92, zr: -1.96 }, paint: '#5b1a78', rimColor: '#a9adb1' },
};
export const TYRE = { snow: .64, fresh: .5, asphalt: .84 };
export const PAINTS = ['#e4e6e8', '#0c0d0f', '#6d7276', '#17335f', '#1477e6', '#8d1a1c', '#c8a21c', '#2f4a3a', '#5b3a24', '#5a2a6b'];
export const RIMCOL = ['#a9adb1', '#e6e8ea', '#15171a', '#4a4d52', '#9b7436', '#1a4fa3', '#8a1d1d'];
export const TRIMS = ['#0f1012', '#3a2418', '#6b5a45', '#5c1416', '#2b3038', '#c9c4ba'];
export const DASH = ['#ff8a3c', '#ff4a3a', '#ffffff', '#3b93ff', '#3fd6a0', '#a96bff'];
export const LISTS = {
  finish: [['gloss', 'Połysk'], ['metal', 'Metalik'], ['pearl', 'Perła'], ['matte', 'Mat']],
  rim: [['oem', 'Fabryczne'], ['six', '6 ramion'], ['mesh', 'Siatka'], ['turbine', 'Turbina'], ['five', '5 ramion'], ['ten', '10 ramion'], ['fork', 'Widełki'], ['disc', 'Pełne']],
  wheel: [['oem', 'Fabryczna'], ['sport', 'Sportowa'], ['dish', 'Rajdowa'], ['flat', 'Spłaszczona'], ['wood', 'Drewniana'], ['race', 'Wyścigowa'], ['deep', 'Driftowa']],
  knob: [['oem', 'Fabryczna'], ['ball', 'Kula'], ['tall', 'Wysoka'], ['hex', 'Sześciokąt'], ['wood', 'Drewniana'], ['grip', 'Pistolet']],
  brake: [['oem', 'Fabryczny'], ['hydro', 'Hydrauliczny'], ['race', 'Wyścigowy'], ['tbar', 'Uchwyt T']],
  lamp: [['oem', 'Fabryczne'], ['warm', 'Ciepłe'], ['yellow', 'Żółte'], ['cold', 'Zimne']],
  stripe: [['none', 'Brak'], ['one', 'Pojedynczy'], ['two', 'Podwójny'], ['side', 'Boczny']],
};
export const defTune = id => ({ paint: CARS[id].paint, finish: id === 'rs6' ? 'metal' : 'gloss', rim: 'oem', rimColor: CARS[id].rimColor, tint: .25, hf: 0, hr: 0, stiff: 1, camber: 1, caliper: '#5a1512', lamp: 'oem', stripe: 'none', stripeC: '#1477e6', wheel: 'oem', knob: 'oem', brake: 'oem', trim: TRIMS[0], dash: id === 'rs6' ? DASH[2] : DASH[0] });

export const PRESETS = {
  low: { shadows: 0, ao: 0, tex: 0, refl: 0, snow: .35, parts: .4, range: 130, veg: 0, aa: 0, post: 0 },
  medium: { shadows: 1, ao: 0, tex: 1, refl: 1, snow: .6, parts: .7, range: 180, veg: 1, aa: 2, post: 1 },
  high: { shadows: 2, ao: 1, tex: 2, refl: 1, snow: .7, parts: .9, range: 210, veg: 2, aa: 2, post: 2 },
  ultra: { shadows: 3, ao: 2, tex: 2, refl: 2, snow: 1, parts: 1, range: 290, veg: 3, aa: 4, post: 2 },
  hyper: { shadows: 4, ao: 2, tex: 3, refl: 2, snow: 1, parts: 1.5, range: 340, veg: 4, aa: 4, post: 3 },
};
export const BINDS = { thr: 'KeyW', brk: 'KeyS', left: 'KeyA', right: 'KeyD', hb: 'Space', clutch: 'ShiftLeft', up: 'KeyE', down: 'KeyQ', engine: 'KeyI', camera: 'KeyV', wipers: 'KeyB', lights: 'KeyL', horn: 'KeyH', reset: 'KeyR', box: 'KeyT', players: 'Tab', menu: 'Escape', exit: 'KeyF', nav: 'KeyN' };
export const DEFAULTS = {
  car: 'e36', tunes: {}, quality: 'high', gfx: { ...PRESETS.high }, auto: true, scale: 1, fov: 72, shake: .8, fps: false,
  time: 'zmierzch', snow: 1, box: 'manual', assist: .85, stab: .5, master: .8, engine: 1, ambient: .8, best: 0, nav: true, navSound: true, visib: 1, road: 0,
  binds: { ...BINDS }, wheel: { axis: 0, invert: false, deadzone: .04, throttleButton: 7, brakeButton: 6, throttleAxis: -1, brakeAxis: -1, throttleInvert: false, brakeInvert: false }, touch: { steer: 'wheel', alpha: .6, pos: {} },
};
const KEY = 'driftcore.v1';
export const cfg = (() => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} const c = { ...DEFAULTS, ...s, gfx: { ...DEFAULTS.gfx, ...s.gfx }, binds: { ...BINDS, ...s.binds }, touch: { ...DEFAULTS.touch, ...s.touch }, wheel: { ...DEFAULTS.wheel, ...s.wheel }, tunes: { ...s.tunes } }; if (!CARS[c.car]) c.car = 'e36'; return c; })();
export const fresh = (() => { try { return !localStorage.getItem(KEY); } catch { return true; } })();
let hook = null; export const onSave = f => hook = f;
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} hook?.(); };
export const tuneOf = id => { const t = cfg.tunes[id] ||= {}, d = defTune(id); for (const k in d) if (t[k] === undefined) t[k] = d[k]; return t; };
export function setPreset(q) { cfg.quality = q; if (PRESETS[q]) cfg.gfx = { ...PRESETS[q] }; }
export function buildSpec(id, t = tuneOf(id)) { const c = CARS[id]; return { ...c, id, stiff: t.stiff, damp: Math.sqrt(t.stiff), cg: c.cg + (t.hf + t.hr) / 2000, camber: t.camber, bias: .62, power: 1, tyre: TYRE }; }
