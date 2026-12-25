# Open Sea

- The sea is in two versions: the canvas one (`src/`, `open-sea.js`, the Claude theme) and the WebGPU one
  (`src/gpu/`, built into `dist/index.html`), a port that does not follow `src/` by itself.
- Any change to `src/sim.ts`, `src/school.ts` or `src/draw/` (a new animal, a new look, a new behaviour) is carried
  into the WebGPU port in the same task, as `src/gpu/README.md` says: copy into `src/gpu/reference/`, port, pass
  `bun run test`, then `bun run build:gpu` with no `!!` lines. A change to how `src/index.ts` paints is ported
  by hand into `src/gpu/player.ts`.
- The looks (`src/gpu/look.ts`, `look.wgsl`, `looks.ts`) exist only in the WebGPU version, but for Dots in
  Current, which the Claude theme draws too (`src/dots.ts`, by hand from `look.wgsl`); their colours, values and
  names are this project's own, not taken from another tool. "Looks" in `src/gpu/README.md` says how to add one.
- Code in `src/gpu/` that runs each frame allocates nothing: the rules are in `src/gpu/README.md`.
- The WebGPU page is live at https://opensea.rafaelcesar.com (a Cloudflare Worker, `wrangler.jsonc`). Publishing
  is `bun run deploy:gpu`, by hand, only when asked: see "Publishing" in `src/gpu/README.md`.
