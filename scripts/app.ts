// The sea as a program: the built page (dist/index.html) served from inside it, on this machine alone, and opened in
// the browser, which is what draws it (WebGPU). `bun run app` runs it; `bun run app:compile` makes build/open-sea,
// one file that needs neither Bun nor the project. `--no-open` only serves; PORT chooses the port.

import page from '../dist/index.html' with { type: 'text' }

const html = page as unknown as string
const serve = (port: number): ReturnType<typeof Bun.serve> =>
  Bun.serve({
    port,
    hostname: '127.0.0.1',
    fetch: req => (new URL(req.url).pathname === '/' ? new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('Not found', { status: 404 })),
  })

const asked = process.env.PORT
let server: ReturnType<typeof Bun.serve>
try {
  // The same port every time, so the browser keeps the panel's settings (they are kept by address).
  server = serve(Number(asked ?? 8791))
} catch (error) {
  // Taken: any free one, unless this one was asked for.
  if (asked !== undefined) throw error
  server = serve(0)
}
console.log(`Open Sea: ${server.url.href}  (Ctrl+C stops it)`)
if (!process.argv.includes('--no-open')) {
  const open = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open']
  try {
    Bun.spawn([...open, server.url.href], { stdout: 'ignore', stderr: 'ignore' })
  } catch {
    // No browser to open from here: the address is above.
  }
}
