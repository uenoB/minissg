import { Suspense } from 'preact/compat'
import PageClass from '@minissg/page'
// eslint-disable-next-line import-x/no-self-import
import render from './page.jsx?renderer&doctype'
import Root from './Root'
import Nav from './Nav'

export class Page extends PageClass {
  prev
  next

  async render(module) {
    const a = props => {
      if (props.href == null) return <a {...props} />
      const href = props.href
      const path = typeof href === 'string' ? href : href.value
      return <a {...props} href={this.anchor(path).value} />
    }
    const html = () => (
      <Suspense fallback={null}>
        <Root title={module.frontmatter?.title}>
          <Nav page={this} />
          <module.default components={{ a }} />
        </Root>
      </Suspense>
    )
    return await render(html)
  }
}
