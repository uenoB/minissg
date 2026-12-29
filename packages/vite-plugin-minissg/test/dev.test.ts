import { test, expect } from 'vitest'
import { dev, fetchGraph } from './dev'
import type { Renderer } from '../src/renderer'
import { js } from '../src/util'

// Framework-free renderer, same shape as hydrate.test.ts: components
// are plain functions returning HTML strings.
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

test('dev serves a rendered page', async () => {
  await dev(
    {
      'index.html.js': `
        export default \`<!DOCTYPE html>
        <html>
          <head><title>My first Minissg site</title></head>
          <body><h1>Hello, Vite + Minissg!</h1></body>
        </html>\`;`
    },
    async get => {
      const res = await get('/')
      expect(res.status).toBe(200)
      expect(res.body).toContain('<h1>Hello, Vite + Minissg!</h1>')
      const scripts = await fetchGraph(get, res.body)
      for (const script of scripts) expect(script.status, script.src).toBe(200)
    }
  )
})

test('dev serves a hydrate component with css', async () => {
  await dev(
    {
      'index.html.js': `
        import Counter from './Counter.js?hydrate'
        export default () => '<html><head></head><body>' + Counter({}) + '</body></html>'`,
      'Counter.js': `
        import './Counter.css'
        export default () => '<button class="counter">count is 0</button>'`,
      'Counter.css': '.counter { color: red }'
    },
    async get => {
      const res = await get('/')
      expect(res.status).toBe(200)
      expect(res.body).toContain('data-hydrate="DfzOEDvn"')
      expect(res.body).toContain('count is 0')
      const scripts = await fetchGraph(get, res.body)
      for (const script of scripts) expect(script.status, script.src).toBe(200)
      expect(scripts.some(s => s.body.includes('count is 0'))).toBe(true)
      expect(scripts.some(s => s.body.includes('.counter'))).toBe(true)
    },
    dir => ({
      input: [dir('./index.html.js?render&doctype')],
      render: { '**/*.js': renderer }
    })
  )
})

test('dev serves a client module with css', async () => {
  await dev(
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
    async get => {
      const res = await get('/browser.html')
      expect(res.status).toBe(200)
      expect(res.body).toContain('<div id="counter"></div>')
      const scripts = await fetchGraph(get, res.body)
      for (const script of scripts) expect(script.status, script.src).toBe(200)
      expect(scripts.some(s => s.body.includes('client mounted'))).toBe(true)
      expect(scripts.some(s => s.body.includes('.client'))).toBe(true)
    },
    dir => ({ input: [dir('./index.html.js'), dir('./browser.html.js')] })
  )
})
