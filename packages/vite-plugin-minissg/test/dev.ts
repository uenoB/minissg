import * as fs from 'node:fs'
import * as path from 'node:path'
import { tmpdir } from 'node:os'
import * as vite from 'vite'
import * as minissg from '../src/index'
import { indent } from './build'

type Files = Record<string, string>

export interface DevResponse {
  readonly status: number
  readonly body: string
}

export interface ScriptResponse extends DevResponse {
  readonly src: string
}

// Start a Vite dev server over temp-dir fixtures and run `request`
// against it. The server is always closed and the temp dir removed,
// even when `request` throws.
export const dev = async <R>(
  files: Files,
  request: (get: (requestPath: string) => Promise<DevResponse>) => Promise<R>,
  optionsFn?: (dir: (fileName: string) => string) => minissg.Options
): Promise<R> => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'minissg-'))
  try {
    let firstInput
    for (const [fileName, content] of Object.entries(files)) {
      if (firstInput == null) firstInput = fileName
      fs.writeFileSync(path.join(dir, fileName), indent(content))
    }
    if (firstInput == null) {
      throw Error('dev() requires at least one fixture file')
    }
    const input = firstInput
    optionsFn ??= dirFn => ({ input: dirFn(input) })
    const dirFn = (fileName: string): string => path.join(dir, fileName)
    const plugins = [minissg.default(optionsFn(dirFn))]
    const config: vite.InlineConfig = {
      root: dir,
      logLevel: 'silent',
      server: { port: 0 },
      plugins
    }
    const server = await vite.createServer(config)
    try {
      await server.listen()
      const address = server.httpServer?.address()
      if (typeof address !== 'object' || address == null) {
        throw Error('dev server did not bind a TCP port')
      }
      const base = `http://localhost:${address.port}`
      const get = async (requestPath: string): Promise<DevResponse> => {
        const res = await fetch(base + requestPath, {
          headers: { connection: 'close' }
        })
        return { status: res.status, body: await res.text() }
      }
      return await request(get)
    } finally {
      await server.close()
    }
  } finally {
    fs.rmSync(dir, { recursive: true })
  }
}

// Fetch every `src="..."` in a served page and, transitively, every
// module they import — the client-side module graph a browser would
// load. A transform error anywhere in the graph surfaces as a
// non-200 response here.
export const fetchGraph = async (
  get: (requestPath: string) => Promise<DevResponse>,
  html: string
): Promise<ScriptResponse[]> => {
  const queue = Array.from(html.matchAll(/src="([^"]+)"/g), m => m[1]).filter(
    (src): src is string => src != null
  )
  const seen = new Set<string>()
  const responses: ScriptResponse[] = []
  while (queue.length > 0) {
    const src = queue.shift()
    if (src == null || seen.has(src)) continue
    seen.add(src)
    const res = await get(src)
    responses.push({ src, ...res })
    const base = `http://localhost${src}`
    for (const spec of res.body.matchAll(
      /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g
    )) {
      const target = spec[1]
      if (
        target == null ||
        (!target.startsWith('.') && !target.startsWith('/'))
      ) {
        continue
      }
      const resolved = new URL(target, base)
      queue.push(resolved.pathname + resolved.search)
    }
  }
  return responses
}
