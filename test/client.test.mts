import assert from 'node:assert/strict'
import { after, test, type TestContext } from 'node:test'
import { StrictMode } from 'react'
import { createTestContext, installDomEnvironment, loadClientBundle } from '@miorin/dsh-plugin-test-kit'

const dom = installDomEnvironment({ fromUrl: import.meta.url })
after(() => dom.restore())
const bundle = loadClientBundle(new URL('../client.js', import.meta.url), {
  expectedId: '@miorin/dsh-session-fade',
})
const { createElement: h } = bundle.react
const slot = 'conversation.hero.frame'

test('one removable layer follows the host slot, including late declaration', () => {
  const ctx = createTestContext({ declaredSlots: [] })
  bundle.plugin.apply(ctx)
  assert.equal(ctx.slots.size, 0)
  ctx.slots.declareSlot(slot)
  assert.equal(ctx.slots.size, 1)
  assert.equal(ctx.slots.require(slot).options.id, 'dsh-session-fade')
  ctx.slots.undeclareSlot(slot)
  assert.equal(ctx.slots.size, 0)
  ctx.slots.declareSlot(slot)
  ctx.disposeSync()
  ctx.assertClean()
})

interface Occurrence {
  variant?: string
  hero?: boolean
  view?: 'chat' | 'loading' | 'trajectory'
  key?: string
}

function setup(t: TestContext) {
  const roots = bundle.createRootManager()
  const ctx = createTestContext()
  bundle.plugin.apply(ctx)
  const Frame = ctx.slots.require(slot).component
  const media = Object.assign(new window.EventTarget(), { matches: false })
  t.mock.method(window, 'matchMedia', (query: string) => {
    assert.equal(query, '(prefers-reduced-motion: reduce)')
    return media
  })
  // jsdom supplies the real DOM, frames and mutation queue. Only the browser animation handle is absent.
  const animations: { target: HTMLElement, cancel: () => void, onfinish?: () => void, cancelled: boolean }[] = []
  Object.defineProperty(window.HTMLElement.prototype, 'animate', {
    configurable: true,
    value(this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
      assert.deepEqual(frames, [{ opacity: 0.72 }, { opacity: 1 }])
      assert.equal(options.duration, 100)
      assert.equal(options.easing, 'ease-out')
      const animation = { target: this, cancelled: false, cancel() { this.cancelled = true } }
      animations.push(animation)
      return animation
    },
  })
  const root = roots.mount(null)
  t.after(() => {
    roots.unmountAll()
    ctx.disposeSync()
    ctx.assertClean()
    Reflect.deleteProperty(window.HTMLElement.prototype, 'animate')
  })

  const show = (id: string, { variant = 'main', hero = false, view = 'chat', key = id }: Occurrence = {}) => {
    const contents = view === 'trajectory' ? h('div', null, 'trace') : h('div', { 'data-chat-flow': '' },
      view === 'chat' ? h('div', { 'data-chat-node-key': id }, id) : null,
    )
    root.rerender(h(StrictMode, null,
      h('section', { key, 'data-conversation-variant': variant, 'data-conversation-session': id },
        h('header', null, id),
        h(Frame, { hero },
          h('div', { 'data-slot': 'conversation.view' }, h('div', { 'data-slot-item': '' }, contents)),
          h('input', { 'data-composer-input': '', autoFocus: true }),
        ),
      ),
    ))
  }
  const query = (selector: string) => root.container.querySelector<HTMLElement>(selector)
  const composer = () => query('[data-composer-input]')
  const type = () => roots.act(() => {
    const event = new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'x' })
    document.activeElement?.dispatchEvent(event)
    assert.equal(event.defaultPrevented, false)
  })
  const paint = () => roots.act(async () => {
    await new Promise<void>(resolve => window.requestAnimationFrame(() => window.setTimeout(resolve, 0)))
  })
  return { animations, composer, media, paint, query, roots, show, type }
}

test('home, embedded, unknown, initial and same-session mounts bypass the delay', t => {
  const { show, composer, animations } = setup(t)
  show('a')
  assert.ok(composer())
  show('b', { variant: 'embedded' })
  assert.ok(composer())
  show('c', { variant: 'other' })
  assert.ok(composer())
  show('a', { key: 'remount' })
  assert.ok(composer())
  show('new', { hero: true })
  const input = composer()
  assert.ok(input)
  show('new')
  assert.ok(composer() === input)
  assert.equal(animations.length, 0)
})

test('only the last selected conversation mounts after a paint, and a later switch cancels its fade', async t => {
  const { show, query, composer, paint, animations } = setup(t)
  show('a')
  show('b')
  assert.equal(query('header')?.textContent, 'b')
  assert.ok(!composer())
  show('c')
  assert.ok(!composer())
  await paint()
  assert.equal(animations.length, 1)
  assert.equal(animations[0].target.textContent, 'c')
  assert.ok(animations[0].target === query('[data-chat-flow]'))
  assert.ok(composer())
  show('d')
  assert.equal(animations[0].cancelled, true)
})

test('first key mounts the destination composer synchronously without replay or a second timer', async t => {
  const { show, composer, type, paint, animations } = setup(t)
  show('a')
  show('b')
  type()
  assert.ok(composer() && document.activeElement === composer())
  await paint()
  assert.equal(animations.length, 1)
})

test('a field focused after the switch keeps the next keystroke', t => {
  const { show, type, composer } = setup(t)
  const field = document.createElement('input')
  document.body.append(field)
  t.after(() => field.remove())
  show('a')
  show('b')
  field.focus()
  type()
  assert.ok(composer())
  assert.ok(document.activeElement === field)
})

test('empty or folded rows wait for content, and ordinary updates never restart a completed fade', async t => {
  const { show, query, type, roots, animations } = setup(t)
  show('a')
  show('b', { view: 'loading' })
  type()
  const flow = query('[data-chat-flow]')
  assert.ok(flow)
  const folded = document.createElement('div')
  folded.hidden = true
  folded.innerHTML = '<div data-chat-node-key="tool"></div>'
  const row = document.createElement('div')
  row.dataset.chatNodeKey = 'message'
  row.dataset.chatEmpty = 'true'
  await roots.act(async () => { flow.append(folded, row) })
  assert.equal(animations.length, 0)
  await roots.act(async () => { delete row.dataset.chatEmpty })
  assert.equal(animations.length, 1)
  roots.act(() => animations[0].onfinish?.())
  await roots.act(async () => { row.append('streaming reply') })
  assert.equal(animations.length, 1)
})

test('a different view does not animate on switch or when returning to chat', async t => {
  const { show, type, paint, animations } = setup(t)
  show('a')
  show('b', { view: 'trajectory' })
  type()
  show('b')
  await paint()
  assert.equal(animations.length, 0)
})

test('reduced motion cancels a running fade and skips subsequent fades', t => {
  const { show, type, roots, media, animations, composer } = setup(t)
  show('a')
  show('b')
  type()
  media.matches = true
  roots.act(() => media.dispatchEvent(new window.Event('change')))
  assert.equal(animations[0].cancelled, true)
  show('c')
  type()
  assert.ok(composer())
  assert.equal(animations.length, 1)
})
