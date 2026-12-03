/**
 * Template context of a component or variant. Any keys are passed to the template;
 * `meta` is reserved for information about the component itself (e.g. used by the static export).
 */
export interface ComponentContext {
    meta?: {
        // Last modification date (ISO 8601) used for the sitemap of the static export
        lastModified?: string
    }
    [key: string]: unknown
}

export interface ComponentTree {
    identifier: string
    children: Record<string, ComponentTree | ComponentConfig>
}

export interface VariantConfig {
    identifier: string
    label: string
    url: string
    context?: ComponentContext
}

export interface ComponentConfig {
    identifier: string
    handle?: string
    path: string
    url: string
    label: string
    layout?: string
    context?: ComponentContext
    variants: VariantConfig[]
}
