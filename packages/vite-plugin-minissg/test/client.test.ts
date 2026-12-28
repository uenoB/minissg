import { test, expect } from 'vitest'
import { build } from './build'

test('client script', async () => {
  await expect(
    build({
      'index.html.js': `
        import './foo.js?client'
        export default '<html><head></head><body></body></html>'`,
      'foo.js': `
        document.body.appendChild(document.createTextNode('Hi!'))`
    })
  ).resolves.toStrictEqual({
    'index.html':
      '<html><head><script type="module" crossorigin src="/assets/index-BWilbkHg.js"></script>\n</head><body></body></html>',
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    'assets/index-BWilbkHg.js': expect.stringContaining(
      'document.body.appendChild(document.createTextNode(`Hi!`))'
    )
  })
})

test('client script with server-side data generation', async () => {
  await expect(
    build({
      'index.html.js': `
        import data from './foo.js?client'
        data["bar"] = "baz"
        export default '<html><head></head><body></body></html>'`,
      'foo.js': `
        import data from './foo.js?client'
        document.body.appendChild(document.createTextNode(data['bar']))`
    })
  ).resolves.toStrictEqual({
    'index.html':
      '<html><head><script type="module" crossorigin src="/assets/index-qfVzVBoF.js"></script>\n</head><body></body></html>',
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    'assets/index-qfVzVBoF.js': expect.stringContaining(
      'document.body.appendChild(document.createTextNode(`baz`))'
    )
  })
})
