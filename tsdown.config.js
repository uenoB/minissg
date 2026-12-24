import path from 'node:path'
import { defineConfig } from 'tsdown'
import { packageList } from './release/package-list.js'

export default defineConfig(
  packageList.map(pkg => ({
    root: path.join(pkg.dir, 'src'),
    entry: [path.join(pkg.dir, 'src/index.ts')],
    outDir: path.join(pkg.dir, 'dist'),
    deps: { neverBundle: true },
    minify: {
      mangle: false,
      codegen: { removeWhitespace: false }
    },
    sourcemap: true,
    outputOptions: { sourcemapExcludeSources: true },
    fixedExtension: false,
    dts: true,
    copy: [{ from: 'LICENSE', to: pkg.dir }]
  }))
)
