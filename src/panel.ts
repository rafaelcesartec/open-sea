// The control panel: docked on the left, the height it keeps whatever it shows; on a narrow host, a sheet along the
// bottom, so the sea stays in sight above it while it is set. Collapsible, into a button. It lives in its own shadow
// root so neither its styles nor the page's leak across. It only reads the settings and reports changes;
// mountOpenWater applies them.
//
// A head always in reach (what is on screen, pause, light or dark, hide), then tabs: the animals (the open sea, where
// they come and go, or one watched alone), the looks (how the sea is drawn: smooth, as a mosaic, or, in the WebGPU
// sea, in a shape and a colour chosen apart, each with what is its own to set), and the scene (the light, how far off, how fast). What
// is either on or off is a switch, named for what it turns on; what has three choices, a row of three. At the foot,
// Export, where there is one.
// Keys: space pauses, H hides the panel, the arrows step through the animals while watching, Esc back to the sea.

import type { Colour, Look, Shape } from './gpu/look.ts'
import { MONO_DAY, MONO_NIGHT, OCEAN_DAY, OCEAN_NIGHT } from './mosaic.ts'
import { KINDS, type Kind } from './sim.ts'

export type Settings = {
  theme: 'dark' | 'light'
  style: 'mosaic' | 'smooth'
  /** How far off the sea is seen (1 as designed). */
  zoomOut: number
  /** The mosaic's tile, in sea units. */
  cell: number
  /** At most this many animals in view at once. */
  atOnce: number
  /** The kinds that may come in. */
  species: Kind['name'][]
  /** How fast time runs, and whether it is stopped. */
  speed: number
  paused: boolean
  /** One animal watched alone, kept in the middle of the view; null for the open sea. */
  observe: Kind['name'] | null
  /** The level the watched animal swims at: 1 under the surface, 2 midwater, 3 deep. */
  level: 1 | 2 | 3
  /** Light from the surface: caustics rippling over the animals. */
  surface: boolean
  /** The sea's colour: the blue of the open ocean, or black and white. */
  colour: boolean
  /** Mosaic only: the faint grid and loose dashes over the water; off, the water is plain. */
  grid: boolean
  /** The WebGPU sea only: a look drawn over the smooth sea (src/gpu/look.ts); null, the sea as it is. */
  look?: Look | null
}

type Name = Kind['name']
type Tab = 'animals' | 'looks' | 'scene'

/** Each kind: its short name, its full name, and a dot of its real colour. */
const LABELS: Record<Name, [string, string, string]> = {
  white: ['Great white', 'Great white shark', '#7b8388'],
  hammer: ['Hammerhead', 'Hammerhead shark', '#88877a'],
  tiger: ['Tiger', 'Tiger shark', '#7b8580'],
  blacktip: ['Blacktip', 'Blacktip shark', '#8b877b'],
  blue: ['Blue whale', 'Blue whale', '#6d8799'],
  orca: ['Orca', 'Orca', '#2a2d31'],
  dolphin: ['Dolphin', 'Dolphin', '#7d858c'],
  turtle: ['Turtle', 'Green turtle', '#8a7a50'],
  manta: ['Manta', 'Manta ray', '#33373c'],
  squid: ['Giant squid', 'Giant squid', '#8a3a33'],
  jacks: ['Jacks', 'School of jacks', '#a3afb5'],
  whaleshark: ['Whale shark', 'Whale shark', '#5f7a86'],
  humpback: ['Humpback', 'Humpback whale', '#4a5860'],
}
const GROUPS: [string, Name[]][] = [
  ['Sharks', ['white', 'hammer', 'tiger', 'blacktip', 'whaleshark']],
  ['Mammals', ['blue', 'orca', 'dolphin', 'humpback']],
  ['Others', ['turtle', 'manta', 'squid', 'jacks']],
]
const ORDER: Name[] = GROUPS.flatMap(([, names]) => names)
/** What of a look the panel lets you tune: its key in the look, its name, and how far it goes. */
const TUNE: [keyof Look, string, number][] = [['contrast', 'Contrast', 2], ['glow', 'Glow', 1], ['wake', 'Wake', 1], ['scanlines', 'Scanlines', 1], ['grain', 'Grain', 0.4]]
/** A host narrower than this (CSS pixels) gets the sheet along the bottom, and the panel folded at first. */
const NARROW = 640
/** The panel's gap from the host's edges. */
const GAP = 16

const metres = (n: number): string => `${n.toLocaleString('en', { maximumFractionDigits: 1 })} m`
const sizeOf = (name: Name): string => {
  const k = KINDS.find(x => x.name === name)!
  return k.plan === 'school' ? `${metres(k.length / 80)} each` : metres(k.length / 80)
}
const percent = (n: number): string => `${Math.round(n * 100)}%`
const esc = (s: string): string => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)

const icon = (path: string, size = 18): string =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const ICONS = {
  pause: icon('<path d="M9 5v14M15 5v14"/>'),
  play: icon('<path d="M7 5l12 7-12 7z" fill="currentColor"/>'),
  sun: icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: icon('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  sliders: icon('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
  prev: icon('<path d="M15 6l-6 6 6 6"/>'),
  next: icon('<path d="M9 6l6 6-6 6"/>'),
  minus: icon('<path d="M6 12h12"/>', 16),
  plus: icon('<path d="M12 6v12M6 12h12"/>', 16),
}

const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
/* The whole host, to measure it by: the panel is a dock or a sheet as the host is wide or narrow, not the window. */
.wrap {
  --surface: rgba(24, 24, 25, 0.84);
  --solid: #1c1c1d;
  --line: rgba(255, 255, 255, 0.09);
  --text: #f1f1f1;
  --muted: rgba(241, 241, 241, 0.64);
  --faint: rgba(241, 241, 241, 0.4);
  --track: rgba(255, 255, 255, 0.14);
  --raise: rgba(255, 255, 255, 0.06);
  --raise-hover: rgba(255, 255, 255, 0.11);
  --raise-on: rgba(255, 255, 255, 0.16);
  --accent: #f1f1f1;
  --accent-ink: #161616;
  --live: #7ee0a1;
  --shadow: 0 16px 44px rgba(0, 0, 0, 0.42);
  color-scheme: dark;
  position: absolute; inset: 0; z-index: 10;
  container-type: size;
  pointer-events: none;
  font: 13px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  -webkit-tap-highlight-color: transparent;
}
.wrap.light {
  --surface: rgba(250, 250, 250, 0.86);
  --solid: #f5f5f5;
  --line: rgba(0, 0, 0, 0.11);
  --text: #161616;
  --muted: rgba(22, 22, 22, 0.66);
  --faint: rgba(22, 22, 22, 0.42);
  --track: rgba(0, 0, 0, 0.16);
  --raise: rgba(0, 0, 0, 0.055);
  --raise-hover: rgba(0, 0, 0, 0.1);
  --raise-on: rgba(0, 0, 0, 0.15);
  --accent: #161616;
  --accent-ink: #ffffff;
  --live: #1f8f56;
  --shadow: 0 16px 44px rgba(0, 0, 0, 0.2);
  color-scheme: light;
}

.panel {
  position: absolute; left: calc(${GAP}px + env(safe-area-inset-left, 0px)); top: ${GAP}px; width: 328px; height: min(calc(100% - ${GAP * 2}px), 700px);
  display: flex; flex-direction: column; overflow: hidden; pointer-events: auto;
  border-radius: 18px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow);
  -webkit-backdrop-filter: blur(10px) saturate(140%); backdrop-filter: blur(10px) saturate(140%);
  transition: opacity 0.18s, transform 0.18s, visibility 0s;
}
.closed .panel { opacity: 0; visibility: hidden; transform: translateX(-14px); transition: opacity 0.18s, transform 0.18s, visibility 0s 0.18s; }
.fab {
  position: absolute; left: calc(${GAP}px + env(safe-area-inset-left, 0px)); top: ${GAP}px; width: 46px; height: 46px; display: grid; place-items: center; pointer-events: auto;
  border-radius: 15px; border: 1px solid var(--line); background: var(--solid); box-shadow: var(--shadow); color: var(--text);
}
.wrap:not(.closed) .fab { display: none; }

button { font: inherit; color: inherit; background: none; border: 0; margin: 0; padding: 0; cursor: pointer; border-radius: 10px; touch-action: manipulation; }
button:focus-visible, input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.icon { width: 34px; height: 34px; display: grid; place-items: center; color: var(--muted); flex: none; transition: background 0.15s, color 0.15s; }
.icon:hover { background: var(--raise-hover); color: var(--text); }
.icon:disabled { opacity: 0.3; cursor: default; background: none; }

.grip { display: none; }
header { flex: none; display: flex; align-items: center; gap: 2px; padding: 12px 8px 10px 16px; }
.title { flex: 1; min-width: 0; }
h1 { margin: 0; font-size: 15px; font-weight: 650; letter-spacing: 0.01em; }
.status { margin-top: 1px; font-size: 12px; color: var(--muted); display: flex; align-items: center; gap: 7px; white-space: nowrap; }
.status span:last-child { overflow: hidden; text-overflow: ellipsis; }
.pulse { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--live); box-shadow: 0 0 0 3px color-mix(in srgb, var(--live) 25%, transparent); }
.paused .pulse { background: var(--faint); box-shadow: none; }

.tabs { flex: none; display: flex; padding: 0 8px; border-bottom: 1px solid var(--line); }
.tabs button { flex: 1; min-height: 40px; border-radius: 0; color: var(--muted); font-weight: 600; position: relative; transition: color 0.15s; }
.tabs button:hover { color: var(--text); }
.tabs button::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: -1px; height: 2px; border-radius: 2px 2px 0 0; background: transparent; }
.tabs button[aria-selected="true"] { color: var(--text); }
.tabs button[aria-selected="true"]::after { background: var(--accent); }

.body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--track) transparent; }
.pane { padding: 6px 16px 18px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; padding: 5px 0; }
.row > span:first-child, .row > label { font-weight: 600; }
.hint { display: block; font-weight: 400; font-size: 12px; color: var(--muted); }
.head { margin: 14px 0 7px; font-size: 12px; font-weight: 600; color: var(--muted); }
.links { display: flex; gap: 2px; }
.links button { font-size: 12px; font-weight: 600; color: var(--accent); padding: 5px 8px; border-radius: 8px; }
.links button:hover { background: var(--raise-hover); }
.rule, .sep > :not([hidden]) ~ :not([hidden]) { border-top: 1px solid var(--line); }

/* On or off: named for what it turns on, the whole row pressable. */
.switch { width: 100%; min-height: 46px; padding: 6px 0; display: flex; align-items: center; justify-content: space-between; gap: 14px; text-align: left; border-radius: 0; }
.switch b { font-weight: 600; }
.knob { flex: none; width: 38px; height: 22px; border-radius: 11px; background: var(--track); position: relative; transition: background 0.15s; }
.knob::after { content: ""; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.35); transition: transform 0.15s, background 0.15s; }
.switch[aria-checked="true"] .knob { background: var(--accent); }
.switch[aria-checked="true"] .knob::after { transform: translateX(16px); background: var(--accent-ink); }

.stepper { flex: none; display: flex; align-items: center; background: var(--raise); border-radius: 11px; padding: 3px; }
.stepper .icon { width: 32px; height: 30px; border-radius: 8px; color: var(--text); }
.stepper output { min-width: 30px; text-align: center; font-size: 15px; font-weight: 650; font-variant-numeric: tabular-nums; }

.segmented { flex: none; width: 60%; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 2px; padding: 3px; background: var(--raise); border-radius: 11px; }
.segmented button { min-height: 30px; padding: 0 6px; border-radius: 8px; color: var(--muted); transition: background 0.15s, color 0.15s; }
.segmented button:hover { color: var(--text); }
.segmented button[aria-pressed="true"] { background: var(--raise-on); color: var(--text); font-weight: 600; }

.chips, .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); gap: 6px; }
.chip, .card {
  min-width: 0; min-height: 36px; display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; text-align: left;
  background: var(--raise); border: 1px solid transparent; transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.chip { color: var(--muted); }
.chip:hover, .card:hover { background: var(--raise-hover); }
.chip[aria-pressed="true"] { color: var(--text); background: var(--raise-on); }
.chip .dot { opacity: 0.3; }
.chip[aria-pressed="true"] .dot { opacity: 1; }
.name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dot { width: 10px; height: 10px; border-radius: 50%; box-shadow: 0 0 0 1px var(--line); flex: none; }
.here { width: 6px; height: 6px; border-radius: 50%; background: var(--live); flex: none; visibility: hidden; }
.here.on { visibility: visible; }
.card[aria-pressed="true"] { border-color: var(--accent); background: var(--raise-on); }
.card { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 8px; gap: 0 8px; padding: 7px 10px; }
.card .name { font-weight: 600; }
.card .size { grid-column: 2; color: var(--muted); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }

.who { margin: 8px 0 4px; padding: 8px; border-radius: 13px; background: var(--raise); display: flex; align-items: center; gap: 6px; }
.who div { flex: 1; min-width: 0; text-align: center; }
.who b { display: block; font-size: 14px; }
.who span { color: var(--muted); font-size: 12px; }

/* A look, shown as it draws: its own paper, its ink, and marks of the kind it makes. */
.looks { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; margin-top: 10px; }
.swatch { min-width: 0; padding: 4px 4px 5px; border-radius: 11px; border: 1px solid transparent; background: var(--raise); color: var(--muted); font-size: 12px; text-align: center; transition: background 0.15s, color 0.15s, border-color 0.15s; }
.swatch:hover { background: var(--raise-hover); color: var(--text); }
.swatch[aria-pressed="true"] { border-color: var(--accent); background: var(--raise-on); color: var(--text); font-weight: 600; }
.swatch .name { display: block; margin-top: 4px; }
.sample { display: block; position: relative; height: 40px; border-radius: 7px; overflow: hidden; background: var(--paper); }
.sample i {
  position: absolute; inset: 0; display: grid; place-items: center; background: var(--ink); color: transparent;
  -webkit-background-clip: text; background-clip: text; white-space: nowrap; font: normal 700 11px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
/* On the light sea a look's own paper is the water's, its ink dark on it: one ink as dark as its paper was. */
.light .day .sample, .light .flip .sample { background: var(--sea); }
.light .day .sample i { filter: brightness(0.55) saturate(1.5); }
.light .flip .sample i { background-color: var(--paper); }
.sample.tiles i { letter-spacing: 2px; padding-left: 2px; }
/* A colour: a band of its ink on its paper. */
.head + .looks { margin-top: 0; }
#pane-looks .head { margin: 10px 0 6px; }
#pane-looks .sample { height: 34px; }
.tones .swatch { font-size: 11px; padding: 3px 3px 4px; }
#pane-looks .tones .sample { height: 22px; }
.tones .swatch .sample.band i { inset: 6px 7px; border-radius: 3px; }
.sample:not(.glyphs):not(.tiles) i { inset: 7px 9px; -webkit-background-clip: border-box; background-clip: border-box; }
.sample.none i { -webkit-mask: radial-gradient(ellipse 40% 34% at 50% 50%, #000 92%, transparent); mask: radial-gradient(ellipse 40% 34% at 50% 50%, #000 92%, transparent); }
.sample.mosaic i { -webkit-mask: linear-gradient(90deg, #000 5px, transparent 0) 0 0 / 6px 100%, linear-gradient(#000 5px, transparent 0) 0 0 / 100% 6px; mask: linear-gradient(90deg, #000 5px, transparent 0) 0 0 / 6px 100%, linear-gradient(#000 5px, transparent 0) 0 0 / 100% 6px; -webkit-mask-composite: source-in; mask-composite: intersect; }
.sample.dots i { -webkit-mask: radial-gradient(circle, #000 0 36%, transparent 41%) 0 0 / 8px 8px; mask: radial-gradient(circle, #000 0 36%, transparent 41%) 0 0 / 8px 8px; }
.sample.braille i { -webkit-mask: radial-gradient(circle, #000 0 30%, transparent 38%) 0 0 / 4px 5px; mask: radial-gradient(circle, #000 0 30%, transparent 38%) 0 0 / 4px 5px; }
.sample.dither i { -webkit-mask: conic-gradient(#000 25%, transparent 0 50%, #000 0 75%, transparent 0) 0 0 / 4px 4px; mask: conic-gradient(#000 25%, transparent 0 50%, #000 0 75%, transparent 0) 0 0 / 4px 4px; }
.sample.specks i {
  -webkit-mask: radial-gradient(circle at 30% 40%, #000 0 13%, transparent 18%) 0 0 / 11px 11px, radial-gradient(circle at 70% 65%, #000 0 8%, transparent 13%) 5px 3px / 13px 13px;
  mask: radial-gradient(circle at 30% 40%, #000 0 13%, transparent 18%) 0 0 / 11px 11px, radial-gradient(circle at 70% 65%, #000 0 8%, transparent 13%) 5px 3px / 13px 13px;
}
.sample.studs i::after {
  content: ""; position: absolute; inset: 0;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.3) 0 27%, transparent 31%) 0 0 / 9px 9px, linear-gradient(rgba(0, 0, 0, 0.3) 1px, transparent 1px) 0 0 / 9px 9px, linear-gradient(90deg, rgba(0, 0, 0, 0.3) 1px, transparent 1px) 0 0 / 9px 9px;
}
.tune { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 16px; margin-top: 6px; }

.field { padding: 6px 0 2px; }
.field .row { min-height: 0; padding: 0; }
.field output { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
input[type="range"] { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 28px; margin: 0; background: none; cursor: pointer; touch-action: pan-y; --p: 50%; }
input[type="range"]::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: linear-gradient(90deg, var(--accent) var(--p), var(--track) var(--p)); }
input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; margin-top: -6px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.1); }
input[type="range"]::-moz-range-track { height: 6px; border-radius: 3px; background: var(--track); }
input[type="range"]::-moz-range-progress { height: 6px; border-radius: 3px; background: var(--accent); }
input[type="range"]::-moz-range-thumb { width: 18px; height: 18px; border: 0; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.1); }

footer { flex: none; padding: 10px 16px 14px; border-top: 1px solid var(--line); }
.keys { display: flex; justify-content: space-between; margin-bottom: 10px; color: var(--muted); font-size: 11.5px; white-space: nowrap; }
.bare .keys { margin-bottom: 0; }
kbd { font: inherit; font-weight: 600; margin-right: 3px; padding: 1px 4px; border-radius: 5px; background: var(--raise-on); color: var(--text); }
.export { display: block; width: 100%; min-height: 40px; border-radius: 11px; background: var(--accent); color: var(--accent-ink); font-weight: 650; transition: filter 0.15s; }
.export:hover { filter: brightness(1.08); }
.export:disabled { opacity: 0.6; cursor: default; }
.note { font-size: 12px; color: var(--muted); overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; max-height: 5.6em; overflow-y: auto; }
.note:not(:empty) { margin-top: 8px; }

/* A finger, not a pointer: everything pressed is at least a fingertip tall, and no keys to tell of. */
@media (pointer: coarse) {
  .wrap { font-size: 14px; }
  .icon { width: 44px; height: 44px; }
  .tabs button { min-height: 46px; }
  .chip, .card { min-height: 44px; }
  .switch { min-height: 52px; }
  .segmented button { min-height: 38px; }
  .stepper .icon { width: 44px; height: 38px; }
  .links button { padding: 10px 12px; }
  .export { min-height: 46px; }
  input[type="range"] { height: 40px; }
  input[type="range"]::-webkit-slider-thumb { width: 24px; height: 24px; margin-top: -9px; }
  input[type="range"]::-moz-range-thumb { width: 24px; height: 24px; }
}
@media (hover: none) { .keys, .bare { display: none; } }
/* Too short for all of it: the keys go first. */
@container (max-height: 560px) { .keys, .bare { display: none; } .note { max-height: 2.8em; } }
/* A narrow host: a sheet along the bottom, the sea in sight above it; the looks in one row, to slide through. No
   blur: over a sea that repaints every frame, a phone pays for it. */
@container (max-width: ${NARROW - 1}px) {
  .panel {
    left: 0; right: 0; top: auto; bottom: 0; width: auto; height: min(62cqh, 520px); padding-bottom: env(safe-area-inset-bottom, 0px);
    border-radius: 20px 20px 0 0; border-width: 1px 0 0; background: var(--solid); -webkit-backdrop-filter: none; backdrop-filter: none;
  }
  /* A drawer: it slides up from under the edge, and is pulled back down by its head. */
  .panel, .closed .panel { opacity: 1; transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1), visibility 0s; }
  .closed .panel { transform: translateY(calc(100% + 24px)); transition-delay: 0s, 0.3s; }
  .grip { display: block; position: absolute; top: 7px; left: 50%; width: 36px; height: 4px; margin-left: -18px; border-radius: 2px; background: var(--track); pointer-events: none; }
  header { padding-top: 18px; touch-action: none; cursor: grab; }
  .fab { top: auto; bottom: calc(${GAP}px + env(safe-area-inset-bottom, 0px)); }
  [data-collapse] svg { transform: rotate(-90deg); }
  .keys, .bare { display: none; }
  .looks { display: flex; overflow-x: auto; margin: 10px -16px 0; padding: 0 16px 4px; scroll-snap-type: x proximity; scrollbar-width: none; }
  .looks::-webkit-scrollbar { display: none; }
  .swatch { flex: 0 0 88px; scroll-snap-align: center; }
  .tones .swatch { flex-basis: 68px; }
}
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`

const title = (name: string): string => name[0]!.toUpperCase() + name.slice(1)

/** A shape as a button showing how it draws, in the sea's own colours: a few of its marks. */
function shapeSwatch(shape: Shape): string {
  // A few of its glyphs, from the emptiest to the fullest as the list has them; a short list, round again.
  const chars = [...new Set(shape.glyphs.replace(/ /g, ''))]
  const n = shape.mode === 'tiles' ? 5 : 7
  const marks = shape.mode !== 'glyphs' && shape.mode !== 'tiles' ? '' : Array.from({ length: n }, (_, i) => chars[chars.length > n ? Math.round((i * (chars.length - 1)) / (n - 1)) : i % chars.length]!).join('')
  return `<button type="button" class="swatch" data-shape="${shape.shape}" style="--ink:var(--sea-ink);--paper:var(--sea)"><span class="sample ${shape.mode}" aria-hidden="true"><i>${esc(marks)}</i></span><span class="name">${title(shape.shape)}</span></button>`
}

/** A colour as a button: a band of its ink on its paper. */
function colourSwatch(colour: Colour): string {
  const ink = Array.isArray(colour.ink) ? `linear-gradient(90deg, ${colour.ink.join(', ')})` : colour.ink !== 'scene' ? colour.ink : 'var(--sea-ink)'
  const paper = colour.paper === 'water' ? 'var(--sea)' : colour.paper
  return `<button type="button" class="swatch${colour.flip ? ' flip' : colour.paper === 'water' ? '' : ' day'}" data-colour="${colour.colour}" style="--ink:${ink};--paper:${paper}"><span class="sample band" aria-hidden="true"><i></i></span><span class="name">${title(colour.colour)}</span></button>`
}

/**
 * Builds the panel in `host`. `change` is told every change the viewer makes; `inView` says which kinds are in view
 * now. Returns how to remove it, and how much of the host it covers while open, in CSS pixels: `covered` of its
 * width, from the left (the dock), `under` of its height, from the bottom (the sheet). Both are kept, not measured
 * when asked: they are asked every frame.
 */
export function mountPanel(
  host: HTMLElement,
  settings: Settings,
  change: (patch: Partial<Settings>) => void,
  inView: () => Name[],
  /** Given, an Export button: it makes a file of the sea as set, and says what it made. */
  exportFile?: () => Promise<string>,
  /** Given (the WebGPU sea), a choice of a shape and of a colour, and what to tune of the look they make. */
  looks?: { shapes: Shape[]; colours: Colour[] },
): { remove: () => void; covered: () => number; under: () => number } {
  const root = document.createElement('div')
  host.appendChild(root)
  const shadow = root.attachShadow({ mode: 'open' })
  const dot = (n: Name): string => `<span class="dot" style="background:${LABELS[n][2]}"></span>`
  const seg = (name: string, label: string, options: [string, string][]): string =>
    `<div class="segmented" role="group" aria-label="${label}">${options.map(([v, t]) => `<button type="button" data-${name}="${v}">${t}</button>`).join('')}</div>`
  const toggle = (name: string, label: string, hint: string): string =>
    `<button type="button" class="switch" role="switch" data-switch="${name}"><span><b>${label}</b><span class="hint">${hint}</span></span><span class="knob"></span></button>`
  const slider = (id: string, attr: string, label: string, min: number, max: number, step: number): string =>
    `<div class="field"><div class="row"><label for="${id}">${label}</label><output for="${id}"></output></div><input id="${id}" ${attr} type="range" min="${min}" max="${max}" step="${step}"></div>`
  // Folded away at first on a narrow host, where it would cover half the sea: built folded, not seen folding.
  const tabs: [Tab, string][] = [['animals', 'Animals'], ['looks', 'Looks'], ['scene', 'Scene']]
  // How the sea is drawn without a look, offered among them: the drawn animals themselves, or the mosaic.
  const plain = (style: Settings['style'], label: string): string =>
    `<button type="button" class="swatch" data-plain="${style}" style="--ink:var(--sea-ink);--paper:var(--sea)"><span class="sample ${style === 'mosaic' ? 'mosaic' : 'none'}" aria-hidden="true"><i></i></span><span class="name">${label}</span></button>`

  shadow.innerHTML = `<style>${CSS}</style>
  <div class="wrap${host.clientWidth < NARROW ? ' closed' : ''}">
    <section class="panel" id="panel" aria-label="Open Sea controls">
      <div class="grip"></div>
      <header>
        <div class="title"><h1>Open Sea</h1><div class="status" aria-live="polite"><span class="pulse"></span><span data-status></span></div></div>
        <button type="button" class="icon" data-pause></button>
        <button type="button" class="icon" data-theme-toggle></button>
        <button type="button" class="icon" data-collapse aria-label="Hide controls (H)" title="Hide (H)" aria-controls="panel">${ICONS.prev}</button>
      </header>
      <div class="tabs" role="tablist" aria-label="Settings">${tabs.map(([t, label]) => `<button type="button" role="tab" id="tab-${t}" data-tab="${t}" aria-controls="pane-${t}">${label}</button>`).join('')}</div>

      <div class="body">
        <div class="pane sep" id="pane-animals" role="tabpanel" aria-labelledby="tab-animals">
          ${toggle('watch', 'Watch one animal', 'Alone, kept in the middle')}
          <div id="page-sea">
            <div class="row"><span>Animals at once<span class="hint">A school counts as one</span></span><div class="stepper"><button type="button" class="icon" data-less aria-label="Fewer animals">${ICONS.minus}</button><output data-count aria-live="polite"></output><button type="button" class="icon" data-more aria-label="More animals">${ICONS.plus}</button></div></div>
            <div class="row rule"><span>Species</span><span class="links"><button type="button" data-all>All</button><button type="button" data-none>None</button></span></div>
            ${GROUPS.map(([group, names], i) => `<div class="head"${i === 0 ? ' style="margin-top:2px"' : ''}>${group}</div><div class="chips">${names.map(n => `<button type="button" class="chip" data-kind="${n}" title="${LABELS[n][1]}">${dot(n)}<span class="name">${LABELS[n][0]}</span><span class="here" data-here="${n}" title="On screen now"></span></button>`).join('')}</div>`).join('')}
          </div>
          <div id="page-watch">
            <div class="who">
              <button type="button" class="icon" data-step="-1" aria-label="Previous animal (←)" title="Previous (←)">${ICONS.prev}</button>
              <div><b data-who></b><span data-who-size></span></div>
              <button type="button" class="icon" data-step="1" aria-label="Next animal (→)" title="Next (→)">${ICONS.next}</button>
            </div>
            <div class="row"><span>Depth</span>${seg('level', 'Depth', [['1', 'Shallow'], ['2', 'Mid'], ['3', 'Deep']])}</div>
            <div class="cards" style="margin-top:8px">${ORDER.map(n => `<button type="button" class="card" data-watch="${n}" title="${LABELS[n][1]}">${dot(n)}<span class="name">${LABELS[n][0]}</span><span class="size">${sizeOf(n)}</span></button>`).join('')}</div>
          </div>
        </div>

        <div class="pane" id="pane-looks" role="tabpanel" aria-labelledby="tab-looks">
          ${looks === undefined ? '' : '<div class="head">Shape</div>'}
          <div class="looks">${plain('smooth', 'Smooth')}${plain('mosaic', 'Mosaic')}${(looks?.shapes ?? []).map(shapeSwatch).join('')}</div>
          <div data-row="colour"><div class="head">Colour</div><div class="looks tones">${(looks?.colours ?? []).map(colourSwatch).join('')}</div></div>
          <div class="tune">${TUNE.map(([key, label, max]) => `<div data-row="tune">${slider(`tune-${key}`, `data-tune="${key}"`, label, 0, max, 0.01)}</div>`).join('')}<div data-row="cell">${slider('cell', 'data-set="cell"', 'Cell size', 6, 20, 1)}</div></div>
        </div>

        <div class="pane sep" id="pane-scene" role="tabpanel" aria-labelledby="tab-scene">
          ${toggle('surface', 'Surface light', 'Ripples of light from above')}
          <div>${slider('zoomOut', 'data-set="zoomOut"', 'Distance', 0.6, 3, 0.1)}</div>
          <div class="row"><span>Speed</span>${seg('speed', 'Speed', [['0.5', '0.5×'], ['1', '1×'], ['2', '2×']])}</div>
        </div>
      </div>

      <footer${exportFile === undefined ? ' class="bare"' : ''}>
        <div class="keys"><span><kbd>Space</kbd>pause</span><span><kbd>H</kbd>hide</span><span><kbd>←</kbd><kbd>→</kbd>animal</span><span><kbd>Esc</kbd>sea</span></div>
        ${exportFile === undefined ? '' : '<button type="button" class="export" data-export>Export</button><div class="note" data-export-note aria-live="polite"></div>'}
      </footer>
    </section>
    <button type="button" class="fab" data-open aria-label="Show controls (H)" title="Show controls (H)" aria-controls="panel">${ICONS.sliders}</button>
  </div>`

  const $ = <T extends Element>(sel: string): T => shadow.querySelector(sel) as T
  const $$ = <T extends Element>(sel: string): T[] => [...shadow.querySelectorAll(sel)] as T[]
  const wrap = $<HTMLDivElement>('.wrap')
  const panel = $<HTMLElement>('.panel')
  // The last animal watched: back to it when watching again.
  let last: Name = settings.observe ?? 'white'
  let tab: Tab = 'animals'
  let left = 0
  let below = 0

  /** How much of the host the open panel covers: from layout, so its slide in or out does not skew it. */
  const measure = (): void => {
    const open = !wrap.classList.contains('closed')
    const sheet = wrap.clientWidth < NARROW
    left = open && !sheet ? panel.offsetLeft + panel.offsetWidth : 0
    below = open && sheet ? wrap.clientHeight - panel.offsetTop : 0
  }
  const set = (patch: Partial<Settings>): void => {
    // What the last export said is of the sea as it was: gone with the next change, and its room given back.
    const note = shadow.querySelector('[data-export-note]')
    if (note !== null) note.textContent = ''
    Object.assign(settings, patch)
    change(patch)
    refresh()
  }
  const watch = (name: Name | null): void => {
    if (name !== null) last = name
    set({ observe: name })
  }
  /** The next or previous kind to watch, round the list. */
  const step = (by: number): void => {
    const i = settings.observe === null ? (by > 0 ? -1 : 0) : ORDER.indexOf(settings.observe)
    watch(ORDER[(i + by + ORDER.length) % ORDER.length]!)
  }
  const fold = (open: boolean): void => {
    wrap.classList.toggle('closed', !open)
    measure()
    $<HTMLButtonElement>(open ? '[data-collapse]' : '[data-open]').focus()
  }
  const show = (to: Tab): void => {
    tab = to
    for (const b of $$<HTMLButtonElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab))
    for (const [t] of tabs) $<HTMLDivElement>(`#pane-${t}`).hidden = t !== tab
    $<HTMLDivElement>('.body').scrollTop = 0
    // In the sheet the shapes are one row and the colours another: the one chosen, in the middle of each.
    for (const row of $$<HTMLDivElement>('.looks')) {
      const on = row.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      if (tab === 'looks' && on != null && row.scrollWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2
    }
  }

  function status(): void {
    const here = inView()
    const text =
      settings.observe !== null
        ? `Watching: ${LABELS[settings.observe][1]}`
        : settings.paused
          ? 'Paused'
          : here.length === 0
            ? 'Waiting for the next animal'
            : `${here.length} ${here.length === 1 ? 'animal' : 'animals'} on screen`
    const line = $<HTMLSpanElement>('[data-status]')
    if (line.textContent !== text) line.textContent = text
    wrap.classList.toggle('paused', settings.paused)
    for (const el of $$<HTMLSpanElement>('[data-here]')) el.classList.toggle('on', settings.observe === null && here.includes(el.dataset.here as Name))
  }

  /** A slider as it stands: where its track is filled to, and its value in words. */
  const range = (input: HTMLInputElement, value: number, text: string): void => {
    input.value = String(value)
    input.style.setProperty('--p', `${((value - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100}%`)
    ;(input.previousElementSibling!.lastElementChild as HTMLOutputElement).textContent = text
  }

  function refresh(): void {
    const dark = settings.theme === 'dark'
    wrap.classList.toggle('light', !dark)
    // The sea as it is now, for the looks that draw on its water or in its colours.
    wrap.style.setProperty('--sea', settings.colour ? (dark ? OCEAN_NIGHT : OCEAN_DAY) : dark ? MONO_NIGHT : MONO_DAY)
    wrap.style.setProperty('--sea-ink', settings.colour ? (dark ? '#86a9bd' : '#123247') : dark ? '#a3a3a3' : '#2c3438')
    const pause = $<HTMLButtonElement>('[data-pause]')
    pause.innerHTML = settings.paused ? ICONS.play : ICONS.pause
    pause.setAttribute('aria-label', settings.paused ? 'Resume (space)' : 'Pause (space)')
    pause.title = settings.paused ? 'Resume (space)' : 'Pause (space)'
    // Shows where it takes you: the sun on the night sea, the moon in pale water.
    const theme = $<HTMLButtonElement>('[data-theme-toggle]')
    theme.innerHTML = dark ? ICONS.sun : ICONS.moon
    theme.setAttribute('aria-label', dark ? 'Light theme' : 'Dark theme')
    theme.title = dark ? 'Light theme' : 'Dark theme'

    const watching = settings.observe !== null
    const look = settings.look ?? null
    const mosaic = look === null && settings.style === 'mosaic'
    const on: Record<string, boolean> = { watch: watching, surface: settings.surface }
    for (const b of $$<HTMLButtonElement>('[data-switch]')) b.setAttribute('aria-checked', String(on[b.dataset.switch!]))
    $<HTMLDivElement>('#page-sea').hidden = watching
    $<HTMLDivElement>('#page-watch').hidden = !watching
    $<HTMLOutputElement>('[data-count]').textContent = String(settings.atOnce)
    $<HTMLButtonElement>('[data-less]').disabled = settings.atOnce <= 1
    $<HTMLButtonElement>('[data-more]').disabled = settings.atOnce >= 8
    for (const b of $$<HTMLButtonElement>('[data-kind]')) b.setAttribute('aria-pressed', String(settings.species.includes(b.dataset.kind as Name)))
    for (const b of $$<HTMLButtonElement>('[data-speed]')) b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === settings.speed))
    for (const b of $$<HTMLButtonElement>('[data-level]')) b.setAttribute('aria-pressed', String(Number(b.dataset.level) === settings.level))
    for (const b of $$<HTMLButtonElement>('[data-watch]')) b.setAttribute('aria-pressed', String(b.dataset.watch === settings.observe))
    if (settings.observe !== null) {
      $<HTMLElement>('[data-who]').textContent = LABELS[settings.observe][1]
      $<HTMLElement>('[data-who-size]').textContent = sizeOf(settings.observe)
    }
    range($<HTMLInputElement>('#zoomOut'), settings.zoomOut, `${settings.zoomOut.toFixed(1)}×`)
    // One is chosen: a shape, drawn over the smooth sea in cells of its own and in the colour chosen beside it, or
    // the sea without one, smooth or as a mosaic. Under them, what is that one's to set: a look's tuning and its
    // cell, the mosaic's tile, nothing of the smooth sea.
    for (const b of $$<HTMLButtonElement>('[data-shape]')) b.setAttribute('aria-pressed', String(b.dataset.shape === look?.shape))
    for (const b of $$<HTMLButtonElement>('[data-colour]')) b.setAttribute('aria-pressed', String(b.dataset.colour === look?.colour))
    $<HTMLDivElement>('[data-row="colour"]').hidden = look === null
    for (const b of $$<HTMLButtonElement>('[data-plain]')) b.setAttribute('aria-pressed', String(look === null && b.dataset.plain === settings.style))
    for (const row of $$<HTMLDivElement>('[data-row="tune"]')) row.hidden = look === null
    if (look !== null) for (const input of $$<HTMLInputElement>('[data-tune]')) range(input, look[input.dataset.tune as keyof Look] as number, percent(look[input.dataset.tune as keyof Look] as number))
    const cell = $<HTMLInputElement>('#cell')
    range(cell, settings.cell, String(settings.cell))
    ;(cell.previousElementSibling!.firstElementChild as HTMLLabelElement).textContent = mosaic ? 'Tile size' : 'Cell size'
    $<HTMLDivElement>('[data-row="cell"]').hidden = look === null && !mosaic
    status()
  }

  shadow.addEventListener('click', e => {
    const b = (e.target as Element).closest('button')
    if (b === null) return
    const d = b.dataset
    if (d.tab !== undefined) show(d.tab as Tab)
    else if (d.switch === 'watch') watch(settings.observe === null ? last : null)
    else if (d.switch === 'surface') set({ surface: !settings.surface })
    else if (d.kind !== undefined) {
      const kind = d.kind as Name
      set({ species: settings.species.includes(kind) ? settings.species.filter(n => n !== kind) : [...settings.species, kind] })
    } else if (d.watch !== undefined) watch(d.watch as Name)
    else if (d.step !== undefined) step(Number(d.step))
    else if (d.speed !== undefined) set({ speed: Number(d.speed) })
    else if (b.hasAttribute('data-theme-toggle')) set({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
    // A copy: tuning it leaves the list's own as it was.
    // A shape keeps the colour chosen, and a colour the shape: each is its own keys of the look. The first shape
    // after the sea without one comes in the first colour.
    else if (d.shape !== undefined) set({ look: { ...looks!.colours[0]!, ...settings.look, ...looks!.shapes.find(x => x.shape === d.shape)! } })
    else if (d.colour !== undefined && settings.look != null) set({ look: { ...settings.look, ...looks!.colours.find(x => x.colour === d.colour)! } })
    else if (d.plain !== undefined) set({ look: null, style: d.plain as Settings['style'] })
    else if (d.level !== undefined) set({ level: Number(d.level) as Settings['level'] })
    else if (b.hasAttribute('data-pause')) set({ paused: !settings.paused })
    else if (b.hasAttribute('data-less')) set({ atOnce: Math.max(1, settings.atOnce - 1) })
    else if (b.hasAttribute('data-more')) set({ atOnce: Math.min(8, settings.atOnce + 1) })
    else if (b.hasAttribute('data-all')) set({ species: KINDS.map(k => k.name) })
    else if (b.hasAttribute('data-none')) set({ species: [] })
    else if (b.hasAttribute('data-export') && exportFile !== undefined) {
      b.disabled = true
      const note = $<HTMLDivElement>('[data-export-note]')
      exportFile()
        .then(text => (note.textContent = text))
        .catch((err: unknown) => (note.textContent = `Could not export: ${String(err)}`))
        .finally(() => (b.disabled = false))
    } else if (b.hasAttribute('data-collapse')) fold(false)
    else if (b.hasAttribute('data-open')) fold(true)
  })
  shadow.addEventListener('input', e => {
    const input = e.target as HTMLInputElement
    // All follow the slider as it moves: none starts the sea over.
    if (input.dataset.set !== undefined) set({ [input.dataset.set]: Number(input.value) })
    else if (input.dataset.tune !== undefined && settings.look != null) set({ look: { ...settings.look, [input.dataset.tune]: Number(input.value) } })
  })

  // The sheet is a drawer: pulled down by its head, it follows the finger, and let go far enough down, it folds.
  const head = $<HTMLElement>('header')
  let pulled: number | undefined
  head.addEventListener('pointerdown', e => {
    if (wrap.clientWidth >= NARROW || (e.target as Element).closest('button') !== null) return
    pulled = e.clientY
    head.setPointerCapture(e.pointerId)
    panel.style.transition = 'none'
  })
  head.addEventListener('pointermove', e => {
    if (pulled !== undefined) panel.style.transform = `translateY(${Math.max(0, e.clientY - pulled)}px)`
  })
  const drop = (e: PointerEvent): void => {
    if (pulled === undefined) return
    const far = e.type === 'pointerup' && e.clientY - pulled > 80
    pulled = undefined
    panel.style.transition = ''
    panel.style.transform = ''
    if (far) fold(false)
  }
  head.addEventListener('pointerup', drop)
  head.addEventListener('pointercancel', drop)

  // Keys anywhere on the page, unless typing in a field or using a control that wants them.
  const keys = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const t = e.composedPath()[0] as HTMLElement | undefined
    const tag = t?.tagName ?? ''
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable === true) return
    const onButton = tag === 'BUTTON'
    if (e.key === ' ' && !onButton) set({ paused: !settings.paused })
    else if (e.key === 'h' || e.key === 'H') fold(wrap.classList.contains('closed'))
    else if (e.key === 'Escape' && settings.observe !== null) watch(null)
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && settings.observe !== null) step(e.key === 'ArrowRight' ? 1 : -1)
    else return
    e.preventDefault()
  }
  window.addEventListener('keydown', keys)
  // What is in view changes as animals come and go.
  const ticker = window.setInterval(status, 700)

  refresh()
  show(tab)
  // The host resized, or turned: the panel may now be the other of dock and sheet.
  const sized = new ResizeObserver(measure)
  sized.observe(wrap)
  measure()
  return {
    remove: () => {
      window.removeEventListener('keydown', keys)
      clearInterval(ticker)
      sized.disconnect()
      root.remove()
    },
    covered: () => left,
    under: () => below,
  }
}
