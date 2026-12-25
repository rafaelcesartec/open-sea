// Open Sea as the Claude app's look: the sea behind the conversation, live, near black by night or pale by day as the
// app is. The app's own GPU plays it (sea.ts): this module hands it over once, with no timer and nothing sent again, so
// it costs a chat nothing. Where no shader plays (a phone, Reduce Motion, an app from before them), `still.ts` shows.

import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { STILL } from './still'

// The water at night, a little bluer in the panels, as the deep fades into it; by day the page's pale water, the
// cards lighter than it. The page's own accents, its night ones for the hue.
const { problems } = makeColors({
  label: 'Open Sea',
  roles: { accent: '#8fd3e8', danger: '#e07a6e', success: '#7ee0a1', warning: '#e0b86e', pro: '#b9a3e8' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e3eaed',
        'surface-1': '#edf2f4',
        'surface-2': '#f6f9fa',
        'text-primary': '#1a2024',
        'text-secondary': '#3d4a51',
        'text-muted': '#55626a',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#15191e',
        'surface-1': '#1a1f25',
        'surface-2': '#1f252c',
        'surface-3': '#242b33',
        'text-primary': '#eef1f2',
        'text-secondary': '#c3ccd1',
        'text-muted': '#95a1a8',
      },
    },
  },
})

const SCENE = 'open-sea'
// Only the sea is ours: the app's own colours stay as they are, in both modes. No veil on the panels, and no blur, which
// the app would redo at every frame of a sea that moves.
const LOOK: ThemeSetArgs = { backdrop: { scene: SCENE, glass: { blur: 0, opacity: 0 } } }

export const register: Register = on => {
  // One seed a session: another would be a change for the shader to make its way to.
  let seed: number | undefined

  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(unpainted)
    await $.theme.set(LOOK)
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== SCENE) return next(e)
    const { Shader, Svg } = $.ui.resolve(e)
    const still = <Svg source={STILL} alt="Sea animals seen from above, drawn in blue dots" />
    if (Shader === undefined) return still
    seed ??= Math.floor(await $.clock.now()) % 1024
    return <Shader module="./sea.ts" values={{ seed }}>{still}</Shader>
  })
}
