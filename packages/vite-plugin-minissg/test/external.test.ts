import { test, expect } from 'vitest'
import { build } from './build'

// Regression tests: Node builtins must be treated as external leaves.
// Loading them via this.load() in moduleParsed deadlocked (for the
// in-flight Root module) or flipped them from external to non-external.

test('page importing Node builtins directly', async () => {
  await expect(
    build({
      'index.html.js': `
        import { readFileSync } from 'node:fs'
        import { join } from 'node:path'
        import { helper } from './helper.js'
        void readFileSync
        void join
        void helper
        export default '<p>hi</p>'`,
      'helper.js': `
        export const helper = 1`
    })
  ).resolves.toStrictEqual({ 'index.html': '<p>hi</p>' })
})

test('Node builtin imported transitively through a helper', async () => {
  await expect(
    build({
      'index.html.js': `
        import { helper } from './helper.js'
        void helper
        export default '<p>hi</p>'`,
      'helper.js': `
        import { format } from 'node:util'
        import { tmpdir } from 'node:os'
        void format
        void tmpdir
        export const helper = 1`
    })
  ).resolves.toStrictEqual({ 'index.html': '<p>hi</p>' })
})
