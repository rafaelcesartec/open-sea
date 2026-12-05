// The 3D player's script on its own, as src/gpu/play.ts is the flat one's: `OpenWater.play` for the site (the same
// site script runs either player), and, in a file the site exported, the sea itself, at once, into its `#sea`
// element, with the settings written into it (`OPEN_WATER`, before this script). Light or dark follows the browser.

import type { Settings } from '../panel.ts'
import { PRESETS } from './ascii.ts'
import { play } from './player.ts'

const g = globalThis as { OpenWater?: { play: typeof play; presets: [string, string][] }; OPEN_WATER?: Settings }
g.OpenWater = { play, presets: Object.entries(PRESETS).map(([id, p]) => [id, p.label]) }
const settings = g.OPEN_WATER
if (settings !== undefined) {
  const dark = matchMedia('(prefers-color-scheme: dark)')
  settings.theme = dark.matches ? 'dark' : 'light'
  void play(document.getElementById('sea') ?? document.body, settings, { live: true, timed: false, quiet: true }).then(app => {
    dark.addEventListener('change', () => {
      settings.theme = dark.matches ? 'dark' : 'light'
      app?.apply({ theme: settings.theme })
    })
  })
}
