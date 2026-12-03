# vite-plugin-static-export

Vite plugin that exports components of a [`vite-plugin-styleguide`](https://www.npmjs.com/package/vite-plugin-styleguide) component library as static HTML files during `vite build`, e.g. to publish page prototypes on any static web server.

## How it relates to vite-plugin-styleguide

This plugin is an extension of [`vite-plugin-styleguide`](https://www.npmjs.com/package/vite-plugin-styleguide) and builds entirely on it. Please read the [vite-plugin-styleguide README](https://github.com/webcoast-dk/vite-plugin-styleguide/tree/main/packages/styleguide#readme) first: everything described there about components, configuration files, front matter, handles, the `render` tag and layouts applies to the exported files as well, because they are rendered by the same code.

The division of work between the two plugins:

- **vite-plugin-styleguide** renders components on demand in the Vite dev server (`vite`), for browsing and developing them.
- **vite-plugin-static-export** renders a selected group of components once at the end of the production build (`vite build`) and writes them as HTML files into the build output, next to the built scripts and styles.

Each exported file looks exactly like the component's preview in the styleguide: the component wrapped in its layout. In practice, the exported components are complete pages (e.g. a `pages` group) whose layout provides the HTML document.

The plugin uses the component collector and renderer of `vite-plugin-styleguide` directly, which is installed as a dependency. Adding `vite-plugin-styleguide` to your Vite configuration is not required for the export, but you will usually use both: the styleguide during development and the export for the build.

## Installation

```bash
npm install --save-dev vite-plugin-styleguide vite-plugin-static-export
```

Requires Vite 7 or 8.

## Usage

Use the same `componentsBasePath` and the same `nunjucks` options for both plugins, otherwise filters, globals or extensions used in your templates are missing in the export:

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import styleguidePlugin from 'vite-plugin-styleguide'
import staticExportPlugin from 'vite-plugin-static-export'

const componentsBasePath = './src/components'
const nunjucks = {
    filters: {
        // custom filters used in the templates
    },
}

export default defineConfig({
    build: {
        rollupOptions: {
            // The scripts referenced by the layouts, see "Scripts and styles"
            input: 'src/main.ts',
        },
    },
    plugins: [
        styleguidePlugin({ componentsBasePath, nunjucks }),
        staticExportPlugin({
            componentsBasePath,
            nunjucks,
            exportRootComponent: 'pages',
            sitemap: {
                path: './dist/sitemap.xml',
                urlPrefix: 'https://prototype.example.com',
            },
        }),
    ],
})
```

### Options

- `componentsBasePath`: the components folder, as passed to `vite-plugin-styleguide`.
- `exportRootComponent`: the group of components to export, as a path of group identifiers. Identifiers are folder names without numeric prefixes, e.g. `pages` for `src/components/04-pages`, or `pages/blog` for `src/components/04-pages/02-blog`. All components in this group are exported, including those in nested groups. The build fails if the group does not exist.
- `nunjucks` (optional): the Nunjucks filters, globals and extensions, as passed to `vite-plugin-styleguide`.
- `sitemap` (optional): writes an XML sitemap of all exported files.
    - `path`: the file to write, relative to the current working directory (usually the project root), e.g. `./dist/sitemap.xml`.
    - `urlPrefix`: the URL the exported files will be published under, without a trailing slash.

## Output

The files are written into the build output directory (`build.outDir`, `dist` by default):

- Each component in the export group becomes one file. Its name is the component's custom `handle` if one is configured, otherwise the last part of its identifier: `04-pages/home.njk` becomes `home.html`, and with `"handle": "start"` it becomes `start.html`.
- Nested groups below the export group become folders, again without numeric prefixes: `04-pages/02-blog/article.njk` becomes `blog/article.html`.
- Only the default rendering of each component is exported; variants are not.

### Scripts and styles

The layouts reference your scripts the way the dev server serves them, e.g. `<script src="/src/main.ts" type="module">`. These references only work in the dev server, so the plugin rewrites them in the exported files:

- Script tags whose `src` matches an entry module of the build are pointed to the built file, e.g. `/assets/main-BYh_Az6U.js`.
- The stylesheets imported by the entry modules are added as `<link>` tags before `</head>`.

For this to work, the scripts referenced by the layouts must be entry points of the build (`build.rollupOptions.input`), with the same path as in the layout, relative to the Vite root. A project without an `index.html` has no other entry points anyway.

The built files are referenced with Vite's `base` prepended. Keep the default `/` (or use an absolute URL) if the export contains nested groups: with a relative base like `./`, files in subfolders reference e.g. `./assets/main.js`, which resolves to the subfolder instead of the output root.

### Sitemap

The sitemap contains one URL per exported file (`urlPrefix` + path of the file). The `lastmod` date of a page is taken from `meta.lastModified` in the component's context, which can be set in its configuration file or front matter. Without it, the build date is used.

```njk
---
context:
    meta:
        lastModified: '2026-11-30'
---
{% render '@hero' %}
```

## License

MIT
