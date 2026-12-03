import { ComponentCollector } from '../component/componentCollector.js'
import nunjucks from 'nunjucks'
import { ComponentRenderer } from '../component/componentRenderer'


class RenderExtension {
    private componentCollector: ComponentCollector

    constructor(componentRootPath: string) {
        this.componentCollector = new ComponentCollector(componentRootPath)
    }

    tags = ['render']

    parse(parser: any, nodes: any) {
        const token = parser.nextToken()
        const tagArguments = parser.parseSignature(null, true)
        parser.advanceAfterBlockEnd(token.value)

        return new nodes.CallExtensionAsync(this, 'run', tagArguments)
    }

    run(context: any, componentHandle: string, ...args: any[]) {
        const callback = args[args.length - 1]
        args = args.slice(0, -1)
        const contextOverride = args[0] || {}
        // Only an explicitly passed `false` disables merging with the default context
        const mergeWithDefaultContext = args[1] !== false
        let variantIdentifier: string = ''
        if (componentHandle.includes('--')) {
            [componentHandle, variantIdentifier] = componentHandle.split('--')
        }

        const componentIdentifier = this.componentCollector.getIdentifierByHandle(componentHandle.replace(/^@/, ''))
        if (!componentIdentifier) {
            // Report the error through the callback, otherwise the asynchronous tag never resolves
            callback(new Error(`No component found with handle '${componentHandle}'`))
            return
        }
        const renderer = context.env.globals.componentRenderer as ComponentRenderer
        renderer.render(componentIdentifier, variantIdentifier, contextOverride, mergeWithDefaultContext)
            .then(renderedComponent => callback(null, new nunjucks.runtime.SafeString(renderedComponent)))
            .catch(error => callback(error))
    }
}

export { RenderExtension }
