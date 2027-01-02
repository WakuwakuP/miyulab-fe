import { ElementType } from 'domelementtype'
import parse, {
  type DOMNode,
  type HTMLReactParserOptions,
} from 'html-react-parser'
import { createElement, Fragment } from 'react'

export type FediverseHtmlReplace = NonNullable<
  HTMLReactParserOptions['replace']
>

export function isDocumentBaseTag(node: DOMNode): boolean {
  return node.type === ElementType.Tag && node.name === 'base'
}

/**
 * Drop HTML `<base>` nodes so attacker-controlled Fediverse markup cannot
 * change `document.baseURI` (relative fetch / Server Action URLs).
 *
 * html-react-parser only skips a node when `replace` returns a valid React
 * element, so this returns an empty fragment rather than `null`.
 */
export function withoutDocumentBaseTags(
  replace?: FediverseHtmlReplace,
): FediverseHtmlReplace {
  return (node, index) => {
    if (isDocumentBaseTag(node)) {
      return createElement(Fragment)
    }
    return replace?.(node, index)
  }
}

export function parseFediverseHtml(
  html: string,
  options?: HTMLReactParserOptions,
): ReturnType<typeof parse> {
  return parse(html, {
    ...options,
    replace: withoutDocumentBaseTags(options?.replace),
  })
}
