/* eslint-disable @next/next/no-img-element */
'use client'

import { ProxyImage } from 'app/_parts/ProxyImage'
import { cn } from 'components/lib/utils'
import { useState } from 'react'
import { RiUser3Fill } from 'react-icons/ri'
import { toSecureResourceUrl } from 'util/secureResourceUrl'

/** アイコン未設定 (null / 空文字 / 空白のみ) なら undefined を返す */
export const normalizeAvatarSrc = (
  src: string | null | undefined,
): string | undefined => {
  const trimmed = src?.trim()
  return trimmed ? trimmed : undefined
}

type AvatarPlaceholderProps = {
  className?: string
  /** 読み上げ用ラベル。省略時は装飾扱い (aria-hidden) */
  label?: string
}

/**
 * アイコン未設定ユーザー用のプレースホルダ。
 * サイズ・角丸は呼び出し側の className で指定する。
 */
export const AvatarPlaceholder = ({
  className,
  label,
}: AvatarPlaceholderProps) => (
  <span
    aria-hidden={label == null ? true : undefined}
    className={cn(
      'relative inline-block shrink-0 overflow-hidden bg-gray-600 text-gray-400',
      className,
    )}
    data-testid="avatar-placeholder"
  >
    <RiUser3Fill aria-hidden className="absolute inset-0 m-auto h-2/3 w-2/3" />
    {label != null && <span className="sr-only">{label}</span>}
  </span>
)

type AvatarProps = {
  /** アイコン画像 URL。未設定 (null / 空文字) ならプレースホルダを表示する */
  src: string | null | undefined
  alt?: string
  /** サイズ・角丸などの Tailwind クラス。画像とプレースホルダの両方に適用される */
  className?: string
  /** 画像の width / height 属性 (px) */
  size: number
  /** true のときコンテキストメニューを出さない */
  disableContextMenu?: boolean
  /** false のときアタッチメントプロキシを経由せず直接読み込む */
  proxy?: boolean
}

/**
 * ユーザーアイコン。
 * アイコン未設定、または画像の読み込みに失敗した場合はプレースホルダを表示する。
 */
export const Avatar = ({
  src,
  alt = 'avatar',
  className,
  size,
  disableContextMenu = false,
  proxy = true,
}: AvatarProps) => {
  const avatarSrc = normalizeAvatarSrc(src)
  // 失敗した URL を覚えておき、src が変わったら再度読み込みを試す
  const [failedSrc, setFailedSrc] = useState<string>()

  if (avatarSrc == null || failedSrc === avatarSrc) {
    return <AvatarPlaceholder className={className} label={alt} />
  }

  const handleError = () => setFailedSrc(avatarSrc)

  if (!proxy) {
    return (
      <img
        alt={alt}
        className={className}
        height={size}
        loading="lazy"
        onError={handleError}
        src={toSecureResourceUrl(avatarSrc)}
        width={size}
      />
    )
  }

  return (
    <ProxyImage
      alt={alt}
      className={className}
      disableContextMenu={disableContextMenu}
      height={size}
      onError={handleError}
      src={avatarSrc}
      width={size}
    />
  )
}
