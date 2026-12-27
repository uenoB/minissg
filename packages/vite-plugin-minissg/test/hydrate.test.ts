import { test, expect } from 'vitest'
import { build } from './build'
import type { Renderer } from '../src/renderer'
import { js } from '../src/util'

// Framework-free renderer: components are plain functions returning
// HTML strings. hydrate.server wraps the component in a
// data-hydrate element; hydrate.client re-renders into it.
const renderer: Renderer = {
  render: {
    server: () => js`
      export default Component => Component()`
  },
  hydrate: {
    server: ({ id, moduleId }) => js`
      import Component from ${moduleId}
      export default props => '<div data-hydrate=${id} data-hydrate-args="' + JSON.stringify(props) + '">' + Component(props) + '</div>'`,
    client: ({ id, moduleId }) => js`
      import Component from ${moduleId}
      Array.from(document.querySelectorAll('div[data-hydrate=${id}]'), elem => {
        elem.textContent = Component(JSON.parse(elem.dataset.hydrateArgs))
      })`
  }
}

// Regression tests: the client build loads erasure modules before
// emitting the Head chunks. Resolving them without an importer
// (undefined) flips their ?renderer/?hydrate/?client queries to the
// client side, which fails for server-only renderers.

test('hydrate component with css', async () => {
  const dist = await build(
    {
      'index.html.js': `
        import Counter from './Counter.js?hydrate'
        export default () => '<html><head></head><body>' + Counter({}) + '</body></html>'`,
      'Counter.js': `
        import './Counter.css'
        export default () => '<button class="counter">count is 0</button>'`,
      'Counter.css': '.counter { color: red }'
    },
    dir => ({
      input: [dir('./index.html.js?render&doctype')],
      render: { '**/*.js': renderer }
    })
  )
  expect(Object.keys(dist).sort()).toStrictEqual([
    'assets/index-BRgdPisA.css',
    'assets/index-CkUmurQy.js',
    'index.html'
  ])
  expect(dist['assets/index-BRgdPisA.css']).toBe('.counter{color:red}\n')
  expect(dist['index.html']).toBe(
    '<!DOCTYPE html><html><head><script type="module" crossorigin src="/assets/index-CkUmurQy.js"></script>\n' +
      '<link rel="stylesheet" crossorigin href="/assets/index-BRgdPisA.css">\n' +
      '</head><body><div data-hydrate="DfzOEDvn" data-hydrate-args="{}"><button class="counter">count is 0</button></div></body></html>'
  )
  expect(dist['assets/index-CkUmurQy.js']).toContain(
    'div[data-hydrate="DfzOEDvn"]'
  )
  expect(dist['assets/index-CkUmurQy.js']).toContain('count is 0')
})

test('server-only renderer with Node builtin helper', async () => {
  await expect(
    build(
      {
        'index.html.js': `
          import { helper } from './helper.js'
          export default () => '<html><head></head><body>' + helper() + '</body></html>'`,
        'helper.js': `
          import { format } from 'node:util'
          export const helper = () => format('hi %s', 'there')`
      },
      dir => ({
        input: [dir('./index.html.js?render&doctype')],
        render: { '**/*.js': renderer }
      })
    )
  ).resolves.toStrictEqual({
    'index.html':
      '<!DOCTYPE html><html><head></head><body>hi there</body></html>'
  })
})

test('client module with css', async () => {
  const dist = await build(
    {
      'index.html.js': `
        export default '<html><head></head><body>index</body></html>'`,
      'browser.html.js': `
        import './browser.js?client'
        export default '<html><head></head><body><div id="counter"></div></body></html>'`,
      'browser.js': `
        import './browser.css'
        document.getElementById('counter').textContent = 'client mounted'`,
      'browser.css': '.client { color: blue }'
    },
    dir => ({ input: [dir('./index.html.js'), dir('./browser.html.js')] })
  )
  expect(Object.keys(dist).sort()).toStrictEqual([
    'assets/browser-By9f1JpU.js',
    'assets/browser-CV5XNr14.css',
    'browser.html',
    'index.html'
  ])
  expect(dist['assets/browser-CV5XNr14.css']).toBe('.client{color:#00f}\n')
  expect(dist['browser.html']).toBe(
    '<html><head><script type="module" crossorigin src="/assets/browser-By9f1JpU.js"></script>\n' +
      '<link rel="stylesheet" crossorigin href="/assets/browser-CV5XNr14.css">\n' +
      '</head><body><div id="counter"></div></body></html>'
  )
  expect(dist['index.html']).toBe(
    '<html><head></head><body>index</body></html>'
  )
  expect(dist['assets/browser-By9f1JpU.js']).toContain('client mounted')
})

// A module imported from both a server page and a ?client module
// must be recorded on both sides: the server copy is erased in the
// client build, the client copy keeps the real code. The loader
// achieves this by COPY-wrapping the second resolution
// (`?MINISSG-COPY`) so the two sides do not share one module.
test('module shared between server and client sides', async () => {
  const dist = await build(
    {
      'index.html.js': `
        import shared from './shared.js'
        import './browser.js?client'
        export default () => '<html><head></head><body><div id="shared"></div><p>' + shared() + '</p></body></html>'`,
      'shared.js': `
        import './inner.js'
        export default () => 'shared-value'`,
      'inner.js': `
        import './inner.css'
        export const inner = 1`,
      'inner.css': '.shared { color: red }',
      'browser.js': `
        import shared from './shared.js'
        document.getElementById('shared').textContent = 'client:' + shared()`
    },
    dir => ({
      input: [dir('./index.html.js?render&doctype')],
      render: { '**/*.js': renderer }
    })
  )
  expect(Object.keys(dist).sort()).toStrictEqual([
    'assets/index-Dk4fVLPu.js',
    'assets/index-a9zuq20O.css',
    'index.html'
  ])
  expect(dist['assets/index-a9zuq20O.css']).toBe('.shared{color:red}\n')
  expect(dist['index.html']).toBe(
    '<!DOCTYPE html><html><head><script type="module" crossorigin src="/assets/index-Dk4fVLPu.js"></script>\n' +
      '<link rel="stylesheet" crossorigin href="/assets/index-a9zuq20O.css">\n' +
      '</head><body><div id="shared"></div><p>shared-value</p></body></html>'
  )
  // The client copy of shared.js must keep the real implementation,
  // not the erased server stub.
  expect(dist['assets/index-Dk4fVLPu.js']).toContain('client:shared-value')
  expect(dist['assets/index-Dk4fVLPu.js']).not.toContain('__MINISSG_ERASED__')
})

test('static css through helper', async () => {
  await expect(
    build({
      'index.html.js': `
        import { page } from './page.js'
        export default page()`,
      'page.js': `
        import './page.css'
        export const page = () => '<html><head></head><body><h1>styled</h1></body></html>'`,
      'page.css': 'h1 { color: green }'
    })
  ).resolves.toStrictEqual({
    'assets/index-WFAI7_D1.css': 'h1{color:green}\n',
    'index.html':
      '<html><head><link rel="stylesheet" crossorigin href="/assets/index-WFAI7_D1.css">\n' +
      '</head><body><h1>styled</h1></body></html>'
  })
})
