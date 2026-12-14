import { describe, expect, it } from 'vitest'
import { normalizeAvatarSrc } from './Avatar'

describe('normalizeAvatarSrc', () => {
  it('treats null, undefined, and blank strings as unset', () => {
    expect(normalizeAvatarSrc(null)).toBeUndefined()
    expect(normalizeAvatarSrc(undefined)).toBeUndefined()
    expect(normalizeAvatarSrc('')).toBeUndefined()
    expect(normalizeAvatarSrc('   ')).toBeUndefined()
  })

  it('keeps absolute and relative avatar URLs', () => {
    expect(normalizeAvatarSrc('https://example.social/a.png')).toBe(
      'https://example.social/a.png',
    )
    expect(normalizeAvatarSrc(' /storybook-assets/avatar.svg ')).toBe(
      '/storybook-assets/avatar.svg',
    )
  })
})
