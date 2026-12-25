// The theme against the engine itself: `claude plugin test theme`.

import { expect, mock, test } from 'claude-code/testing'

const BACKDROP = {
  plugin: 'open-sea',
  component: 'Backdrop',
  props: { scene: 'open-sea', plugin: 'open-sea', glass: { blur: 0, opacity: 0 } },
} as const

test('the sea is handed over once: the same shader and seed however long', async ($, on) => {
  const clock = mock.clock(on, { now: 1_800_000_000_123 })
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })
  const [before] = await ui.findAll({ type: 'Shader' })
  const { seed } = before!.props.values as { seed: number }
  expect(seed >= 0 && seed < 1024).toBe(true)
  await clock.advance(60_000)
  await ui.redraw()
  const after = await ui.findAll({ type: 'Shader' })
  expect(after).toHaveLength(1)
  expect(after[0]!.props).toEqual(before!.props)
  const [still] = await ui.findAll({ type: 'Svg' })
  expect(String(still!.props.source).startsWith('<svg')).toBe(true)
  await ui.unmount()
})
