import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ElementType } from 'domelementtype'
import parse, { type DOMNode, domToReact } from 'html-react-parser'
import { createElement } from 'react'
import {
  isDocumentBaseTag,
  parseFediverseHtml,
  withoutDocumentBaseTags,
} from 'util/parseFediverseHtml'
import { describe, expect, it, vi } from 'vitest'

function collectHostTags(node: unknown): string[] {
  const tags: string[] = []
  const visit = (value: unknown) => {
    if (
      value == null ||
      typeof value === 'boolean' ||
      typeof value === 'number'
    )
      return
    if (typeof value === 'string') return
    if (Array.isArray(value)) {
      for (const child of value) visit(child)
      return
    }
    if (typeof value === 'object' && 'type' in value) {
      const el = value as { type: unknown; props?: { children?: unknown } }
      if (typeof el.type === 'string') tags.push(el.type)
      visit(el.props?.children)
    }
  }
  visit(node)
  return tags
}

const CALL_SITES = [
  'src/app/_parts/Status.tsx',
  'src/app/_parts/AccountDetail.tsx',
  'src/app/_components/MainPanel.tsx',
  'src/app/_parts/UserInfo.tsx',
  'src/app/_parts/TruncatedDisplayName.tsx',
] as const

describe('parseFediverseHtml', () => {
  it('drops base tags so mock Fediverse HTML cannot set a document base URL', () => {
    const tree = parseFediverseHtml(
      '<p>hello</p><base href="https://evil.example/"><p>world</p>',
    )
    expect(collectHostTags(tree)).toEqual(['p', 'p'])
  })

  it('drops uppercase BASE and nested base inside other tags', () => {
    const tree = parseFediverseHtml(
      '<div>before<BASE href="https://evil.example/" target="_blank">after</div>',
    )
    expect(collectHostTags(tree)).toEqual(['div'])
  })

  it('keeps safe markup and still runs a caller replace for anchors', () => {
    const replace = vi.fn((node: DOMNode) => {
      if (node.type === ElementType.Tag && node.name === 'a') {
        return createElement('a', { 'data-mention': '1' }, 'user')
      }
    })
    const tree = parseFediverseHtml(
      '<p>hi</p><base href="https://evil.example/" /><a href="https://example.com/@user">@user</a>',
      { replace },
    )
    const tags = collectHostTags(tree)
    expect(tags).toContain('a')
    expect(tags).not.toContain('base')
    expect(replace).toHaveBeenCalled()
  })

  it('strips base tags nested under a custom replace that reuses domToReact', () => {
    const replace = withoutDocumentBaseTags((node) => {
      if (node.type === ElementType.Tag && node.name === 'a') {
        return createElement(
          'a',
          { href: node.attribs.href },
          domToReact(node.children as DOMNode[], { replace }),
        )
      }
    })
    const tree = parseFediverseHtml(
      '<a href="https://example.com/@user"><base href="https://evil.example/">@user</a>',
      { replace },
    )
    expect(collectHostTags(tree)).toEqual(['a'])
  })
})

describe('withoutDocumentBaseTags', () => {
  it('does not convert base tags when callers use html-react-parser directly', () => {
    const tree = parse('<p>x</p><base href="https://evil.example/">', {
      replace: withoutDocumentBaseTags(),
    })
    expect(collectHostTags(tree)).toEqual(['p'])
  })

  it('identifies only HTML base elements', () => {
    const tree = parseFediverseHtml('<meta http-equiv="refresh" content="0">')
    expect(collectHostTags(tree)).toEqual(['meta'])
    const nodes = parse('<base href="https://evil.example/">', {
      replace: (node) => {
        expect(isDocumentBaseTag(node)).toBe(true)
        return createElement('span')
      },
    })
    expect(collectHostTags(nodes)).toEqual(['span'])
  })
})

describe('Fediverse HTML call sites', () => {
  it('render untrusted HTML through parseFediverseHtml instead of raw parse', async () => {
    const sources = await Promise.all(
      CALL_SITES.map((file) =>
        readFile(join(process.cwd(), file), 'utf8').then((source) => ({
          file,
          source,
        })),
      ),
    )
    for (const { file, source } of sources) {
      expect(source, file).toContain("from 'util/parseFediverseHtml'")
      expect(source, file).not.toMatch(/import parse from 'html-react-parser'/)
      expect(source, file).toContain('parseFediverseHtml(')
    }
  })
})
