import { test, expect } from 'vitest'
import { build } from './build'

test('css dynamic import', async () => {
  await expect(
    build({
      'index.html.js': `
         const styles = {
           'foo': () => import('./foo.css'),
           'bar': () => import('./bar.css')
         }
         const page = async title => {
           await styles[title]();
           return {
             default: \`<html><head></head><body>\${title}</body></html>\`
           }
         }
         export const main = () => ({
           'foo.html': { main: () => page('foo') },
           'bar.html': { main: () => page('bar') }
         })`,
      'foo.css': 'body { color: #f44 }',
      'bar.css': 'body { color: #44f }'
    })
  ).resolves.toStrictEqual({
    'assets/foo-D4nL8NkJ.css': 'body{color:#f44}\n',
    'assets/bar-Dh22HUDl.css': 'body{color:#44f}\n',
    'foo.html':
      '<html><head><link rel="stylesheet" crossorigin href="/assets/foo-D4nL8NkJ.css">\n</head><body>foo</body></html>',
    'bar.html':
      '<html><head><link rel="stylesheet" crossorigin href="/assets/bar-Dh22HUDl.css">\n</head><body>bar</body></html>'
  })
})

test('css indirect dynamic import', async () => {
  await expect(
    build({
      'index.html.js': `
        const foo = () => import('./foo.js')
        const bar = () => import('./bar.js')
        export const main = () => ({
          'foo.html': { main: foo },
          'bar.html': { main: bar }
        })`,
      'foo.js': `
        import './foo.css'
        export default '<html><head></head><body>foo</body></html>'`,
      'bar.js': `
        import './bar.css'
        export default '<html><head></head><body>bar</body></html>'`,
      'foo.css': 'body { color: #f44 }',
      'bar.css': 'body { color: #44f }'
    })
  ).resolves.toStrictEqual({
    'assets/foo-D4nL8NkJ.css': 'body{color:#f44}\n',
    'assets/bar-Dh22HUDl.css': 'body{color:#44f}\n',
    'foo.html':
      '<html><head><link rel="stylesheet" crossorigin href="/assets/foo-D4nL8NkJ.css">\n</head><body>foo</body></html>',
    'bar.html':
      '<html><head><link rel="stylesheet" crossorigin href="/assets/bar-Dh22HUDl.css">\n</head><body>bar</body></html>'
  })
})

test('css static import', async () => {
  await expect(
    build({
      'index.html.js': `
        import * as foo from './foo.js'
        import * as bar from './bar.js'
        export const main = () => ({ 'foo.html': foo, 'bar.html': bar })`,
      'foo.js': `
        import './foo.css'
        export default '<html><head></head><body>foo</body></html>'`,
      'bar.js': `
        import './bar.css'
        export default '<html><head></head><body>bar</body></html>'`,
      'foo.css': 'body { color: #f44 }',
      'bar.css': 'body { color: #44f }'
    })
  ).resolves.toStrictEqual({
    'assets/bar-Dh22HUDl.css': 'body{color:#44f}\n',
    'bar.html':
      '<html><head><link rel="stylesheet" crossorigin href="/assets/bar-Dh22HUDl.css">\n</head><body>bar</body></html>',
    'foo.html':
      '<html><head><link rel="stylesheet" crossorigin href="/assets/bar-Dh22HUDl.css">\n</head><body>foo</body></html>'
  })
})
