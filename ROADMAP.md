# Roadmap

Known issues and planned improvements.

## vite-plugin-static-export

### Relative `base` breaks asset paths in subfolders

Built scripts and stylesheets are referenced as `base` + file name of the built asset (`resolvedConfig.base + chunk.jsFile` / `cssFile` in `writeBundle`). With a relative base like `./`, this only works for files in the root of the output directory. Pages from nested groups are written to subfolders, e.g. `blog/article.html`, but still reference `./assets/main.js`, which resolves to `blog/assets/main.js`.

Currently documented as a limitation in the README (use `/` or an absolute URL).

Possible fix: if `base` is relative, compute the asset paths relative to the folder of each exported file, e.g. `../assets/main.js` for `blog/article.html` (`path.relative(componentDirName, assetFile)`).

### Stylesheets of all entries are added to every page

`writeBundle` loops over all entry chunks and, per chunk, rewrites the matching script tag and then inserts the chunk's stylesheets before `</head>`. The stylesheets are inserted unconditionally, also when the page's layout does not reference that entry. With several build entries (e.g. one script per page type), every exported page therefore gets the `<link>` tags of all entries.

No effect with a single entry such as `src/main.ts`, so not documented in the README.

Possible fix: only insert a chunk's stylesheets if its script tag was found and replaced in the page.
