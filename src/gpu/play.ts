// The player's script on its own (scripts/build-gpu.mjs builds it apart from the site): `OpenWater.play` for the
// site, and, in a file the site exported, the sea itself, at once, into its `#sea` element, with the settings
// written into it (`OPEN_WATER`, before this script). Those are fixed but for light or dark: that follows the
// browser's preference, or the address's `#light` or `#dark`, as either changes.

import type { Settings } from '../panel.ts'
import { MONO_DAY, MONO_NIGHT } from '../mosaic.ts'
import { play } from './player.ts'

const g = globalThis as { OpenWater?: { play: typeof play }; OPEN_WATER?: Settings }
g.OpenWater = { play }
const settings = g.OPEN_WATER
if (settings !== undefined) {
  const dark = matchMedia('(prefers-color-scheme: dark)')
  // `#light` or `#dark` at the end of the file's address is the theme of the site showing it, and wins.
  const theme = (): 'dark' | 'light' => (location.hash === '#light' ? 'light' : location.hash === '#dark' || dark.matches ? 'dark' : 'light')
  // The page behind the sea too, for the moment before it is drawn and where there is no WebGPU.
  let app: Awaited<ReturnType<typeof play>>
  const follow = (): void => {
    settings.theme = theme()
    document.body.style.background = settings.theme === 'dark' ? MONO_NIGHT : MONO_DAY
    app?.apply({ theme: settings.theme })
  }
  follow()
  dark.addEventListener('change', follow)
  addEventListener('hashchange', follow)
  // Again once the sea is up: the theme may have changed while it was being made.
  void play(document.getElementById('sea') ?? document.body, settings, { live: true, timed: false, quiet: true }).then(made => {
    app = made
    follow()
  })
}
