import {button, readingSection} from './ui-components.js'
import {mountIdentity} from './identity-reading.js'
import {designElementRoute, mountElements} from './product-elements.js'

const sections = [
  ['identity', 'Brand identity'],
  ['elements', 'Product elements'],
  ['component', 'Components on screens'],
  ['screen', 'Screens and states'],
]

export function mountDesignBoard(root, options) {
  const abort = new AbortController()
  const {showElements=true} = options
  const shortcuts = sections.map(([id,label]) => button({
    label, variant:'link', attributes:{'data-design-jump':id,'aria-controls':'design-'+id},
  })).join('')
  const chapter = ([id,title],content) => readingSection({id:'design-'+id,title,content})
  const identitySection = chapter(sections[0],'<div data-product-identity></div>')
  const elementSections = sections.slice(1).map(section =>
    chapter(section,`<div data-board-group="${section[0]}"></div>`)
  ).join('')
  root.innerHTML = showElements
    ? `<nav class="design-board-nav" aria-label="Design board sections">${shortcuts}</nav>${identitySection}<div data-design-elements>${elementSections}</div>`
    : identitySection

  const identity = mountIdentity(root.querySelector('[data-product-identity]'), {...options, board:true})
  const elements = showElements ? mountElements(root.querySelector('[data-design-elements]'), {
    ...options, routeFor:designElementRoute, preview:true,
  }) : null
  const ready = Promise.all([identity.ready, elements?.ready])
  root.addEventListener('click', event => {
    const jump = event.target.closest('[data-design-jump]')
    if (!jump) return
    const target = root.querySelector('#design-'+jump.dataset.designJump)
    const heading = target.querySelector(':scope > h2')
    heading.tabIndex = -1
    heading.focus({preventScroll:true})
    target.scrollIntoView({block:'start'})
    // The identity above the target may arrive after the jump has already happened.
    ready.then(() => requestAnimationFrame(() => {
      if (!abort.signal.aborted && document.activeElement === heading) target.scrollIntoView({block:'start'})
    }), () => {})
  }, {signal:abort.signal})
  return {
    ready,
    destroy() {
      abort.abort()
      identity.destroy()
      elements?.destroy()
    },
  }
}
