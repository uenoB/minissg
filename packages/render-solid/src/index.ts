import type { Renderer } from '../../vite-plugin-minissg/src/renderer'
import { js } from '../../vite-plugin-minissg/src/util'

const renderer: Renderer = {
  render: {
    server: () => js`
      import { createComponent } from 'solid-js'
      import { renderToStream, NoHydration } from '@solidjs/web'
      export default async function render(Component) {
        return await renderToStream(() => {
          return createComponent(NoHydration, {
            get children() {
              return createComponent(Component, {})
            }
          })
        })
      }`
  },
  hydrate: {
    server: ({ id, moduleId, parameter }) => {
      const params = parameter.split(',').filter(i => i !== '')
      const withoutScript = params.findIndex(i => i === 'without-script')
      if (withoutScript >= 0) params.splice(withoutScript, 1)
      return js`
        import { Dynamic, Hydration, HydrationScript } from '@solidjs/web'
        import Component from ${moduleId}
        export * from ${moduleId}
        export default props => (
          <Dynamic
            component={${params[0] ?? 'div'}}
            data-hydrate={${id}}
            data-hydrate-args={JSON.stringify(props)}
          >
            <Hydration id={${id}}>
              <Component {...props} />
            </Hydration>
            {${withoutScript < 0} && <HydrationScript />}
          </Dynamic>
        )`
    },
    client: ({ id, moduleId, parameter }) => {
      const params = parameter.split(',').filter(i => i !== '')
      const div = params[0] ?? 'div'
      const selector = `${div}[data-hydrate=${JSON.stringify(id)}]`
      return js`
        import { createComponent, hydrate } from '@solidjs/web'
        import Component from ${moduleId}
        Array.from(document.querySelectorAll(${selector}), elem => {
          const props = JSON.parse(elem.dataset.hydrateArgs)
          const options = { renderId: elem.dataset.hydrate }
          hydrate(() => createComponent(Component, props), elem, options)
        })`
    }
  }
}

export default (): Renderer => renderer
