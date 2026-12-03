import { ComponentCollector, ComponentGroup, ComponentRecord, ComponentRenderer } from 'vite-plugin-styleguide'
import type { NunjucksOptions } from 'vite-plugin-styleguide'
import type { Plugin, ResolvedConfig } from 'vite'
import * as path from 'node:path'
import * as fs from 'node:fs'

export interface StaticExportOptions {
    componentsBasePath: string
    exportRootComponent: string
    sitemap?: { path: string, urlPrefix: string }
    nunjucks?: NunjucksOptions
}

export default function staticExportPlugin(options: StaticExportOptions): Plugin {
    const componentsBasePath = options.componentsBasePath
    const nunjucksOptions = options.nunjucks
    const exportRootComponent = options.exportRootComponent
    const sitemapOptions = options.sitemap || null
    let resolvedConfig: ResolvedConfig

    return {
        name: 'vite-plugin-static-export',
        configResolved(config: ResolvedConfig) {
            resolvedConfig = config
        },
        async writeBundle(outputOptions, bundle) {
            // Generate static HTML export
            const componentCollector = new ComponentCollector(componentsBasePath)
            const componentRenderer = new ComponentRenderer(componentsBasePath, nunjucksOptions)

            let components = componentCollector.getComponentsTree()
            let exportRootComponentPath = exportRootComponent.split('/')

            while (exportRootComponentPath.length > 0) {
                let componentFound = false
                for (const group of components.groups) {
                    if (group.getIdentifier() === exportRootComponentPath[0]) {
                        components = group
                        exportRootComponentPath.shift()
                        componentFound = true
                        break
                    }
                }

                if (!componentFound) {
                    throw new Error(`Unable to find component "${exportRootComponentPath[0]}"`)
                }
            }

            // Build stack from component tree
            const groupStack: ComponentGroup[] = components.getGroups()
            const componentStack: ComponentRecord[] = components.getComponents()
            while (groupStack.length > 0) {
                const group = groupStack.pop()!
                for (const subGroup of group.getGroups()) {
                    groupStack.push(subGroup)
                }

                for (const component of group.getComponents()) {
                    componentStack.push(component)
                }
            }

            const chunksToReplace: { original: string, jsFile: string, cssFiles: string[] }[] = []
            for (const entry in bundle) {
                if (bundle[entry].type === 'chunk') {
                    const chunk: { original: string, jsFile: string, cssFiles: string[] } = {
                        original: bundle[entry].facadeModuleId?.replace(new RegExp(`^${resolvedConfig.root}`), '') || '',
                        jsFile: bundle[entry].fileName,
                        cssFiles: []
                    }
                    for (const cssFile of Array.from(bundle[entry].viteMetadata?.importedCss ?? [])) {
                        chunk.cssFiles.push(cssFile)
                    }

                    chunksToReplace.push(chunk)
                }
            }

            const renders: Promise<void>[] = []
            const sitemap: { url: string; lastModified: string }[] = []

            while (componentStack.length > 0) {
                const component = componentStack.pop()!
                const componentFileName = component.getCustomHandle() || component.getDefaultHandle().split('/').pop()!
                const componentDirName = component.getIdentifier().replace(new RegExp('^' + exportRootComponent), '').replace(new RegExp(component.getIdentifier().split('/').pop() + '$'), '').trim().replace(/^\/|\/$/g, '')

                renders.push(componentRenderer.renderPreview(component.getIdentifier()).then(renderedHtml => {
                        if (renderedHtml) {
                            // Find all original chunks and replace them with the compiled ones
                            for (const chunk of chunksToReplace) {
                                renderedHtml = renderedHtml.replace(new RegExp('(<script.* src=")' + chunk.original), '$1' + resolvedConfig.base + chunk.jsFile)
                                // Find indentation for CSS files
                                const indentation = new RegExp('^(\\s*)<script', 'm').exec(renderedHtml) || ['', '']
                                for (const cssFile of chunk.cssFiles) {
                                    // Insert the stylesheet before the closing head tag and keep the tag itself
                                    renderedHtml = renderedHtml.replace(new RegExp('^(\\s*)</head>', 'm'), `${indentation[1]}<link rel="stylesheet" type="text/css" href="${resolvedConfig.base}${cssFile}" />\n$1</head>`)
                                }
                            }
                            const absoluteComponentOutPath = path.join(outputOptions.dir || path.join(resolvedConfig.root, 'dist'), componentDirName)
                            fs.mkdirSync(absoluteComponentOutPath, { recursive: true })
                            fs.writeFileSync(path.join(absoluteComponentOutPath, componentFileName + '.html'), renderedHtml, { encoding: 'utf-8' })
                            console.log(`Rendered ${path.join(absoluteComponentOutPath.replace(new RegExp('^' + resolvedConfig.root + '/'), ''), `${componentFileName}.html`)}`)
                        }
                    })
                )

                if (sitemapOptions && sitemapOptions.path !== undefined && sitemapOptions.urlPrefix !== undefined) {
                    sitemap.push({
                        url: `${sitemapOptions.urlPrefix}${componentDirName ? `/${componentDirName}` : ''}/${componentFileName}.html`,
                        lastModified: new Date(component.getContext()?.meta?.lastModified ?? Date.now()).toISOString()
                    })
                }
            }

            const xmlSitemap: string = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    ${sitemap.map(entry => `
    <url>
        <loc>${entry.url}</loc>
        <lastmod>${entry.lastModified}</lastmod>
    </url>
    `).join("\n")}
</urlset>`

            if (sitemapOptions && sitemapOptions.path !== undefined) {
                fs.writeFileSync(sitemapOptions.path, xmlSitemap, { encoding: 'utf-8' })
                console.log(`Sitemap written to ${sitemapOptions.path}`)
            }

            await Promise.all(renders)
        }
    }
}
