/** The parts native switching leaves in place: the composer and the session panel beside the messages. */
const still = '[data-composer-seat], [data-chat-aside]'
/** What belongs to the conversation the user left: cards above the composer, open menus and attached files. */
const personal = '[data-slot="conversation.input.dock"], [data-slot="conversation.input.attachments"], [data-composer-overlay]'
/** The room DSH keeps free for a docked panel. The next conversation asks for it only once its own panel mounts. */
const endInset = '--dsh-chat-end-inset'

/** Copy the still parts whole and their ancestors as empty shells, so the cost does not grow with the messages. */
function copyStill<Node extends Element>(node: Node, parts: readonly Element[]): Node {
  const copy = node.cloneNode(parts.includes(node)) as Node
  if (parts.includes(node)) return copy
  copy.append(...[...node.children]
    .filter(child => parts.some(part => child.contains(part)))
    .map(child => copyStill(child, parts)))
  return copy
}

/**
 * Picture the conversation in `frame` without its messages, draft or requests.
 * Call it while the conversation is still attached. The copy keeps DSH's own classes and geometry and is inert.
 */
export function pictureOf(frame: HTMLElement): HTMLElement | undefined {
  const view = frame.ownerDocument.defaultView
  const port = frame.querySelector<HTMLElement>('[data-conversation-scroll]')
  // A nested frame owns the port of an embedded conversation.
  if (!view || !port || port.closest('[data-session-fade]') !== frame) return
  const parts = [...port.querySelectorAll(still)]
  if (parts.length === 0) return
  const picture = copyStill(port, parts)
  picture.style.setProperty(endInset, view.getComputedStyle(port).getPropertyValue(endInset))
  picture.setAttribute('inert', '')
  picture.setAttribute('aria-hidden', 'true')
  picture.dataset.sessionFadePicture = ''

  for (const node of picture.querySelectorAll(personal)) node.replaceChildren()
  // An approval or a question replaces the composer. It is not the next conversation's, so show the composer again.
  for (const composer of picture.querySelectorAll<HTMLElement>('[data-chain-overlay-fallback="conversation.composer"]')) {
    composer.parentElement?.replaceChildren(composer)
    composer.style.display = 'contents'
  }
  for (const editor of picture.querySelectorAll('[data-composer-input]')) {
    editor.replaceChildren()
    // Other plugins look for the editable composer.
    editor.setAttribute('contenteditable', 'false')
  }
  // A copied element would otherwise play its entrance again.
  for (const node of picture.querySelectorAll<HTMLElement | SVGElement>('*')) node.style.animation = 'none'
  return picture
}
