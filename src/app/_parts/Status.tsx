/* eslint-disable @next/next/no-img-element */
'use client'

import { Actions } from 'app/_parts/Actions'
import { Avatar } from 'app/_parts/Avatar'
import { Card } from 'app/_parts/Card'
import { EditedAt } from 'app/_parts/EditedAt'
import { EmojiReactions } from 'app/_parts/EmojiReactions'
import { MediaAttachments } from 'app/_parts/MediaAttachments'
import { Poll } from 'app/_parts/Poll'
import { TruncatedDisplayName } from 'app/_parts/TruncatedDisplayName'
import { UserInfo } from 'app/_parts/UserInfo'
import { ElementType } from 'domelementtype'
import { attributesToProps, type DOMNode, domToReact } from 'html-react-parser'
import type { Entity } from 'megalodon'
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { RiRepeatFill, RiVideoLine } from 'react-icons/ri'
import type { PollAddAppIndex, StatusAddAppIndex } from 'types/types'
import { replaceEmojis } from 'util/emojiReplacer'
import { formatDisplayNameHtml } from 'util/formatDisplayName'
import { GetClient } from 'util/GetClient'
import {
  type LocalInteraction,
  publishLocalInteraction,
} from 'util/hooks/timelineList/localInteraction'
import { canPlay } from 'util/PlayerUtils'
import {
  parseFediverseHtml,
  withoutDocumentBaseTags,
} from 'util/parseFediverseHtml'
import { AppsContext } from 'util/provider/AppsProvider'
import { SetDetailContext } from 'util/provider/DetailProvider'
import { SetPlayerContext } from 'util/provider/PlayerProvider'

function QuotePreview({
  parent,
  appIndex,
  scrolling,
}: Readonly<{
  parent: Entity.Status
  appIndex: number
  scrolling: boolean
}>) {
  const app = useContext(AppsContext)[appIndex]
  const quote = parent.quote
  const embedded =
    quote && 'quoted_status' in quote ? quote.quoted_status : null
  const targetId =
    quote && 'quoted_status_id' in quote ? quote.quoted_status_id : null
  const [loaded, setLoaded] = useState<Entity.Status | null>()
  useEffect(() => {
    setLoaded(undefined)
    if (!app || quote?.state !== 'accepted' || embedded) return
    let active = true
    const client = GetClient(app)
    async function loadQuote() {
      if (targetId) return (await client.getStatus(targetId)).data
      const { data } = await client.getStatus(parent.id)
      const current = data.quote
      if (data.uri !== parent.uri || current?.state !== 'accepted') return null
      if ('quoted_status' in current) return current.quoted_status
      return active && current.quoted_status_id
        ? (await client.getStatus(current.quoted_status_id)).data
        : null
    }
    void loadQuote().then(
      (result) => {
        if (active) setLoaded(result)
      },
      () => {
        if (active) setLoaded(null)
      },
    )
    return () => {
      active = false
    }
  }, [app, embedded, parent.id, parent.uri, quote?.state, targetId])

  const quoted = quote?.state === 'accepted' ? (embedded ?? loaded) : null
  let quoteBody: ReactNode
  if (quoted) {
    quoteBody = (
      <Status
        scrolling={scrolling}
        showQuote={false}
        status={{ ...quoted, appIndex }}
      />
    )
  } else if (app && quote?.state === 'accepted' && loaded === undefined) {
    quoteBody = '引用投稿を読み込み中…'
  } else {
    quoteBody = '引用投稿を表示できません'
  }
  return (
    <blockquote aria-label="引用投稿" className="my-2 rounded-md border p-2">
      {quoteBody}
    </blockquote>
  )
}

export const Status = ({
  status,
  className = '',
  small = false,
  scrolling = false,
  showQuote = true,
  onStatusChange,
}: {
  status: StatusAddAppIndex
  className?: string
  small?: boolean
  showQuote?: boolean
  scrolling?: boolean
  onStatusChange?: (updates: Partial<Entity.Status>) => void
}) => {
  const setDetail = useContext(SetDetailContext)
  const setPlayer = useContext(SetPlayerContext)
  const apps = useContext(AppsContext)

  const [localReactions, setLocalReactions] = useState<Entity.Reaction[]>(
    (status.reblog?.emoji_reactions ?? status.emoji_reactions) || [],
  )

  useEffect(() => {
    const reactions =
      (status.reblog?.emoji_reactions ?? status.emoji_reactions) || []
    setLocalReactions(reactions)
  }, [status.emoji_reactions, status.reblog?.emoji_reactions])

  const backendUrl = apps[status.appIndex]?.backendUrl
  const interactionStatusId = status.reblog?.id ?? status.id
  const onInteractionChange = useCallback(
    (updates: LocalInteraction['updates']) => {
      if (backendUrl)
        publishLocalInteraction({
          appIndex: status.appIndex,
          backendUrl,
          statusId: interactionStatusId,
          updates,
        })
      onStatusChange?.(updates)
    },
    [backendUrl, interactionStatusId, onStatusChange, status.appIndex],
  )

  const onReactionsChange = useCallback(
    (reactions: Entity.Reaction[]) => {
      setLocalReactions(reactions)
      onInteractionChange({ emoji_reactions: reactions })
    },
    [onInteractionChange],
  )

  const displayName = useMemo(
    () => formatDisplayNameHtml(status.account),
    [status.account],
  )

  const getSpoilerText = useCallback(
    (status: Entity.Status) =>
      replaceEmojis(status.spoiler_text, status.emojis),
    [],
  )

  const spoilerText = useMemo(
    () => getSpoilerText(status.reblog ?? status),
    [status.reblog, status, getSpoilerText],
  )

  const getContentFormatted = useCallback(
    (status: Entity.Status) => replaceEmojis(status.content, status.emojis),
    [],
  )

  const contentFormatted = useMemo(
    () => getContentFormatted(status.reblog ?? status),
    [status, getContentFormatted],
  )

  const openStatusDetail = useCallback(() => {
    setDetail({
      content: status,
      type: 'Status',
    })
  }, [setDetail, status])

  const handleContentClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('a, button')) return
      const selection = globalThis.getSelection()
      if (selection != null && selection.toString().length > 0) return
      openStatusDetail()
    },
    [openStatusDetail],
  )

  const handleContentKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      if ((e.target as HTMLElement).closest('a, button')) return
      e.preventDefault()
      openStatusDetail()
    },
    [openStatusDetail],
  )

  const replace = withoutDocumentBaseTags((node) => {
    if (node.type === ElementType.Tag && node.name === 'a') {
      const classNames = (node.attribs.class ?? '').split(' ')
      if (
        classNames.includes('mention') &&
        (!node.attribs.rel || node.attribs.rel !== 'tag')
      ) {
        return (
          <button
            className={[
              'inline cursor-pointer border-0 bg-transparent p-0 text-left font-[inherit] text-blue-400',
              node.attribs.class,
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={(e) => {
              e.stopPropagation()
              e.preventDefault()
              const href = node.attribs.href ?? ''
              const mention = status.mentions.find((m) => m.url === href)
              // id が取得できた場合は getAccount で解決、なければ acct でフォールバック
              const mentionByPattern = status.mentions.find(
                (m) =>
                  href.includes(`/@${m.acct}`) ||
                  href.includes(`/users/${m.acct}`) ||
                  // リモートユーザー: acct が user@domain の場合、href に /@user が含まれるか
                  (m.acct.includes('@') &&
                    href.includes(`/@${m.acct.split('@')[0]}`)),
              )
              const content =
                mention?.id || mention?.acct || mentionByPattern?.acct || href
              setDetail({
                appIndex: status.appIndex,
                content,
                type: 'SearchUser',
              })
            }}
            title={node.attribs.href}
            type="button"
          >
            {domToReact(node.children as DOMNode[], { replace })}
          </button>
        )
      }
      if (
        node.attribs.rel === 'tag' ||
        (node.children[0]?.type === ElementType.Text &&
          node.children[0]?.data?.startsWith('#'))
      ) {
        return (
          <a
            {...attributesToProps(node.attribs)}
            href={node.attribs.href ?? '#'}
            onClick={(e) => {
              e.stopPropagation()
              e.preventDefault()
              setDetail({
                content: status.tags.find(
                  (tag) =>
                    (e.currentTarget.textContent ?? '').toLocaleLowerCase() ===
                    `#${tag.name.toLocaleLowerCase()}`,
                )?.name as string,
                type: 'Hashtag',
              })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.currentTarget.click()
              }
            }}
            rel={[node.attribs.rel, 'noopener noreferrer'].join(' ')}
            target="_blank"
            title={`#${node.attribs.href}`}
          >
            {domToReact(node.children as DOMNode[], { replace })}
          </a>
        )
      }

      if (canPlay(node.attribs.href)) {
        return (
          <a
            {...attributesToProps(node.attribs)}
            className="line-clamp-2 break-all"
            href={node.attribs.href ?? '#'}
            onClick={(e) => {
              e.stopPropagation()
              e.preventDefault()
              setPlayer({
                attachment: [
                  {
                    blurhash: null,
                    description: '',
                    id: '',
                    meta: null,
                    preview_url: null,
                    remote_url: null,
                    text_url: null,
                    type: 'video',
                    url: node.attribs.href,
                  },
                ],
                index: 0,
              })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.currentTarget.click()
              }
            }}
            rel={[node.attribs.rel, 'noopener noreferrer'].join(' ')}
            target="_blank"
          >
            <RiVideoLine className="mr-1 inline-block" />
            {domToReact(node.children as DOMNode[], { replace })}
          </a>
        )
      }

      return (
        <a
          {...attributesToProps(node.attribs)}
          className="line-clamp-1"
          rel={[node.attribs.rel, 'noopener noreferrer'].join(' ')}
          target="_blank"
          title={node.attribs.href}
        >
          {domToReact(node.children as DOMNode[], { replace })}
        </a>
      )
    }
  })

  const statusClasses = [
    'box-border',
    'w-full',
    'min-w-0',
    'max-w-full',
    'p-2',
    'leading-7',
    className,
    // 列は固定幅のため、はみ出しはここで止めて main の横スクロールを増やさない
    small ? 'max-h-24 overflow-clip' : 'overflow-x-clip',
    status.reblog == null ? '' : 'border-l-4 border-blue-400 pl-2 mb-2',
  ].join(' ')

  const parent = status.reblog ?? status
  const poll = status.reblog?.poll ?? status.poll
  const pollAddAppIndex =
    poll == null
      ? null
      : {
          ...poll,
          appIndex: status.appIndex,
        }

  return (
    <div className={statusClasses}>
      {status.reblog == null ? (
        <UserInfo
          account={{
            ...status.account,
            appIndex: status.appIndex,
          }}
          scrolling={scrolling}
          small={small}
          visibility={status.visibility}
        />
      ) : (
        <>
          <button
            className="mb-1 block w-full min-w-0 max-w-full border-0 bg-transparent p-0 text-left text-inherit"
            onClick={() => {
              setDetail({
                content: {
                  ...status.account,
                  appIndex: status.appIndex,
                },
                type: 'Account',
              })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.currentTarget.click()
              }
            }}
            type="button"
          >
            {/* button 自体の overflow はブラウザで効きにくいので内側で clip する */}
            <span className="flex w-full min-w-0 max-w-full items-center overflow-hidden">
              <RiRepeatFill
                className="mr-2 block shrink-0 text-blue-400"
                size={small ? 16 : 24}
              />
              <Avatar
                className={[
                  'block shrink-0 rounded-lg object-contain',
                  small ? 'h-3 w-3' : 'h-6 w-6',
                ].join(' ')}
                proxy={false}
                size={small ? 12 : 24}
                src={status.account.avatar}
              />
              <TruncatedDisplayName
                className="pl-2"
                html={displayName}
                title={status.account.display_name}
              />
            </span>
          </button>
          <UserInfo
            account={{
              ...status.reblog.account,
              appIndex: status.appIndex,
            }}
            scrolling={scrolling}
            small={small}
            visibility={status.reblog.visibility}
          />
        </>
      )}
      {(status.reblog?.spoiler_text ?? status.spoiler_text) !== '' && (
        <div className="border-b-2 border-b-gray-600 py-2 text-gray-400">
          {parseFediverseHtml(spoilerText, {
            replace,
          })}
        </div>
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: parsed status HTML may contain nested buttons */}
      <div
        className="content cursor-text"
        onClick={handleContentClick}
        onKeyDown={handleContentKeyDown}
        role="button"
        tabIndex={0}
      >
        <EditedAt editedAt={status.edited_at} />
        {parseFediverseHtml(contentFormatted, { replace })}
      </div>

      <Poll
        onChange={
          onStatusChange ? (poll) => onStatusChange({ poll }) : undefined
        }
        poll={
          pollAddAppIndex as
            | (PollAddAppIndex & {
                own_votes: number[] | undefined
              })
            | null
        }
      />

      {(status.reblog?.media_attachments ?? status.media_attachments).length ===
        0 && <Card card={status.reblog?.card ?? status.card} />}

      <MediaAttachments
        mediaAttachments={
          status.reblog?.media_attachments ?? status.media_attachments
        }
        scrolling={scrolling}
        sensitive={status.reblog?.sensitive ?? status.sensitive}
      />
      {showQuote && parent.quote && (
        <QuotePreview
          appIndex={status.appIndex}
          key={JSON.stringify([
            status.appIndex,
            parent.uri,
            parent.edited_at,
            parent.quote.state,
          ])}
          parent={parent}
          scrolling={scrolling}
        />
      )}
      <EmojiReactions
        onReactionsChange={onReactionsChange}
        reactions={localReactions}
        status={status}
      />
      <Actions
        onReactionsChange={onReactionsChange}
        onStatusChange={onInteractionChange}
        status={status}
      />
    </div>
  )
}
