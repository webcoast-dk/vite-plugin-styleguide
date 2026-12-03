# vite-plugin-styleguide

Vite plugin that turns a folder of [Nunjucks](https://mozilla.github.io/nunjucks/) component templates into a living styleguide, served by the Vite dev server.

## Installation

```bash
npm install --save-dev vite-plugin-styleguide
```

Requires Vite 7 or 8.

## Usage

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import styleguidePlugin from 'vite-plugin-styleguide'

export default defineConfig({
    plugins: [
        styleguidePlugin({
            componentsBasePath: './src/components',
            nunjucks: {
                filters: {},    // custom Nunjucks filters
                globals: {},    // custom Nunjucks globals
                extensions: {}, // custom Nunjucks extensions (instances or constructors)
            },
        }),
    ],
})
```

Run `vite` and open the dev server URL to browse the components. The plugin only hooks into the dev server; it does not change the production build.

To publish components as static HTML files during `vite build` (e.g. page prototypes), use [`vite-plugin-static-export`](https://github.com/webcoast-dk/vite-plugin-styleguide/tree/main/packages/static-export#readme) in addition, which renders them with the same templates, configuration and layouts.

## Components

- A component is a `<name>.njk` file, optionally inside a folder with the same name (`button/button.njk`). Other folders become groups in the navigation.
- Numeric prefixes (`01-base`, `02-atoms`) only control the sorting and are not part of identifiers or handles.
- Files starting with `_` are private (e.g. layouts) and not listed as components.
- Variants are `<name>--<variant>.njk` files or entries in the `variants` configuration.

### Configuration

Each component can have a `<name>.config.json` next to its template. Folder-level configuration files named after the folder (`<folder>.config.json`, e.g. `components.config.json` in the components root) are merged in, so settings like the layout can be defined once for a whole group.

```json
{
    "handle": "button",
    "label": "Button",
    "layout": "preview",
    "context": {
        "text": "Default button"
    },
    "variants": [
        {
            "identifier": "primary",
            "label": "Primary button",
            "context": {
                "modifiers": ["primary"]
            }
        }
    ]
}
```

Small adjustments can also be made with YAML front matter at the top of a template, which is merged over the configuration files and stripped before rendering:

```njk
---
label: Home
context:
    header:
        activePage: Home
---
{% render '@hero' %}
```

The `meta` key of the context is reserved for information about the component itself, e.g. `meta.lastModified` for the sitemap of `vite-plugin-static-export`.

### Rendering other components

```njk
{% render '@button' %}
{% render '@button--primary' %}
{% render '@button', { text: 'Send' } %}
{% render '@button', { text: 'Send' }, false %}
```

The optional second argument overrides the context, the third argument controls whether it is merged with the component's default context (`true` by default).

### Layouts

Without a layout, the preview shows the bare HTML of the component. Usually you want the component to be shown inside a complete HTML document that loads your styles and scripts, or inside some surrounding markup (e.g. a page header around a logo). That is what layouts are for.

A layout is a Nunjucks template whose file name starts with `_`, so it is not listed as a component itself. Which layout is used is configured with the `layout` option, in the component's `<name>.config.json`, in a folder-level configuration file or in the template's front matter. Like every other option, the value closest to the component wins: front matter over the component's configuration file over folder-level configuration files, and nearer folders over higher ones. A common setup is a single `"layout": "preview"` in the configuration file of the components root folder, so it applies to all components. All variants of a component use the component's layout.

The leading `_` and the `.njk` extension can be omitted in the `layout` value; they are added automatically if missing. So `preview`, `_preview` and `_preview.njk` all refer to the file `_preview.njk`. How the file is located depends on the form of the value:

| `layout` value | Resolved | Example for `02-atoms/03-button/button.njk` |
|---|---|---|
| A name without `/`, e.g. `preview` | Searched in the component's folder first, then in each parent folder up to the components root. The first match wins. | `02-atoms/03-button/_preview.njk`, then `02-atoms/_preview.njk`, then `_preview.njk` |
| A path starting with `/`, e.g. `/04-pages/page` | Relative to the components root. | `04-pages/_page.njk` |
| Any other path, e.g. `./box` or `../frame` | Relative to the folder containing the component's template file. | `./box` → `02-atoms/03-button/_box.njk`, `../frame` → `02-atoms/_frame.njk` |

Because of the upward search, a name gives you overridable defaults: define `_preview.njk` in the components root and add another `_preview.njk` in a folder whose components need a different wrapper, e.g. the pages folder. Paths, in contrast, always point to exactly one file. Note that paths are real file system paths, so they must contain numeric prefixes like `02-atoms`, unlike handles and identifiers.

If the resolved file does not exist, a warning is logged and the component is shown without a layout.

A layout is rendered with these variables:

- `_content`: the rendered HTML of the component (output it with `{{ _content | safe }}`)
- `_config`: the component, e.g. `{{ _config.getLabel() }}` for the page title
- `_target.context`: the context the component was rendered with (default context, merged with the variant's context), e.g. to pass data on to other components in the layout

Layouts are regular Nunjucks templates, so they can use `{% render %}`, `{% include %}` and `{% extends %}`. Template paths in `include` and `extends` are relative to the components root. This allows a hierarchy of layouts that share one HTML document:

```njk
{# _preview.njk (components root): the HTML document for all components #}
<!DOCTYPE html>
<html>
<head>
    <title>{{ _config.getLabel() }}</title>
    <script src="/src/main.ts" type="module"></script>
</head>
<body>
{% block body %}
    <main>{{ _content | safe }}</main>
{% endblock %}
</body>
</html>
```

```njk
{# 04-pages/_preview.njk: pages get the page header and footer #}
{% extends '_preview.njk' %}

{% block body %}
    {% render '@header', _target.context.header %}
    <main>{{ _content | safe }}</main>
    {% render '@footer' %}
{% endblock %}
```

```njk
{# _plain.njk (components root): without the <main> wrapper, used via "layout": "plain" #}
{% extends '_preview.njk' %}

{% block body %}{{ _content | safe }}{% endblock %}
```

The script in the layout is served by the Vite dev server, so the previews use the same styles and scripts as your application.

## License

MIT
