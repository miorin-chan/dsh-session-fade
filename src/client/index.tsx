import { useLayoutEffect, useRef, useState, type PropsWithChildren } from 'react'
import { flushSync } from 'react-dom'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { pictureOf } from './picture.js'

export const inject = ['slots'] satisfies (keyof Context)[]
type PluginContext = Pick<Context, (typeof inject)[number] | 'effect'>

const slot = 'conversation.hero.frame'
type FrameProps = PropsWithChildren<PropsRuntime<typeof slot>>
type Phase = 'pending' | 'enter' | 'idle'
const message = '[data-chat-node-key]:not([data-chat-empty], [data-turn-process-hidden], [hidden], [hidden] *)'

/** Give DSH a paint opportunity for the new header and selected row before mounting the scrollport. */
function afterPaint(view: Window & typeof globalThis, show: () => void) {
  const doc = view.document
  const initialFocus = doc.activeElement
  let timer: number | undefined
  function cancel() {
    view.cancelAnimationFrame(frame)
    view.clearTimeout(timer)
    view.clearTimeout(fallback)
    view.removeEventListener('keydown', release, true)
  }
  function release() {
    cancel()
    // The composer lives inside this slot. Let its native focus effect run before the browser types.
    const selected = doc.activeElement
    flushSync(show)
    // Honor a control the user focused during the gap if the delayed composer took focus from it.
    if (selected !== initialFocus && selected !== doc.body && selected instanceof view.HTMLElement
      && selected.isConnected && doc.activeElement?.matches('[data-composer-input]')) {
      selected.focus({ preventScroll: true })
    }
  }
  const fallback = view.setTimeout(release, 100)
  const frame = view.requestAnimationFrame(() => { timer = view.setTimeout(release, 0) })
  view.addEventListener('keydown', release, { capture: true, passive: true })
  return cancel
}

/** The native view can mount empty while DSH reads history. Start once the first message is present. */
function fadeContent(frame: HTMLElement, finish: () => void) {
  const view = frame.ownerDocument.defaultView
  const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)')
  if (!view || !reduced || reduced.matches || typeof frame.animate !== 'function') {
    finish()
    return
  }
  let animation: Animation | undefined
  const observer = new view.MutationObserver(start)
  function start() {
    const active = frame.querySelector('[data-slot="conversation.view"] > [data-slot-item]')
    if (!active) return
    const flow = active.querySelector<HTMLElement>('[data-chat-flow]')
    // Another view (e.g. the trajectory) may be selected. Switching tabs later must not replay this fade.
    if (!flow || flow.closest('[data-session-fade]') !== frame) {
      finish()
      return
    }
    if (!flow.querySelector(message)) return
    observer.disconnect()
    // Start from the blank the wait left behind, so the first message frame is not a jump.
    animation = flow.animate([{ opacity: 0 }, { opacity: 1 }], {
      id: 'dsh-session-fade-in', duration: 160, easing: 'ease-out',
    })
    animation.onfinish = finish
    animation.oncancel = finish
  }
  reduced.addEventListener('change', finish)
  // Bound observation if a view is unavailable or never receives content.
  const limit = view.setTimeout(finish, 3000)
  observer.observe(frame, {
    subtree: true, childList: true, attributeFilter: ['hidden', 'data-chat-empty', 'data-turn-process-hidden'],
  })
  start()
  return () => {
    view.clearTimeout(limit)
    observer.disconnect()
    reduced.removeEventListener('change', finish)
    if (animation) {
      animation.onfinish = animation.oncancel = null
      animation.cancel()
    }
  }
}

/** DSH remounts the frame per session. Remember only the last main selection in each document. */
function createFrame() {
  const previous = new WeakMap<Document, string>()
  let left: HTMLElement | undefined
  return function SessionFrame({ children, hero }: FrameProps) {
    const frame = useRef<HTMLDivElement>(null)
    const [phase, setPhase] = useState<Phase>(hero ? 'idle' : 'pending')
    const switching = useRef<boolean | undefined>(undefined)
    useLayoutEffect(() => {
      const node = frame.current
      if (hero || node?.closest<HTMLElement>('[data-conversation-variant]')?.dataset.conversationVariant !== 'main') return
      return () => {
        // React runs this before it detaches the old conversation, then mounts the next one in the same task.
        left = pictureOf(node)
        queueMicrotask(() => { left = undefined })
      }
    }, [hero])
    useLayoutEffect(() => {
      const body = frame.current?.closest<HTMLElement>('[data-conversation-variant]')
      if (body?.dataset.conversationVariant !== 'main') {
        setPhase('idle')
        return
      }
      const doc = body.ownerDocument
      const id = body.dataset.conversationSession ?? ''
      // Preserve the same decision if React reconnects layout effects on this mount.
      switching.current ??= !hero && id !== '' && previous.has(doc) && previous.get(doc) !== id
      previous.set(doc, id)
      if (!switching.current || !doc.defaultView || doc.hidden) {
        setPhase('idle')
        return
      }
      const picture = left?.ownerDocument === doc ? left : undefined
      if (picture) frame.current?.append(picture)
      const cancel = afterPaint(doc.defaultView, () => {
        picture?.remove()
        setPhase('enter')
      })
      return () => {
        cancel()
        picture?.remove()
      }
    }, [])
    useLayoutEffect(() => {
      if (phase === 'enter' && frame.current) return fadeContent(frame.current, () => setPhase('idle'))
    }, [phase])
    return <div ref={frame} style={{ display: 'contents' }} data-session-fade={phase}>
      {phase !== 'pending' && children}
    </div>
  }
}

export function apply(ctx: PluginContext): void {
  ctx.effect(() => ctx.slots.inject(slot, () =>
    ctx.slots.register({ name: slot, id: 'dsh-session-fade' }, createFrame()),
  ))
}
