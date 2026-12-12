import { keyboard } from './keyboard'
import './deck.css'

type Scene = {
  name: string
  reference?: string
  howTo: string
  tint?: string
  content: HTMLElement
  onKey: (character: string) => void
  onFocus?: (active: boolean) => void
}

export function mountDeck(main: HTMLElement, scene: Scene) {
  main.innerHTML = `
    <section class="deck" aria-label="Typing keyboard">
      <div class="screen" tabindex="0" role="application" aria-describedby="how-to">
        <span class="focus-hint"></span>
      </div>
      <div class="lane">
        <span class="name"></span>
        <div class="prompt"><i></i><b></b><span></span></div>
        <span class="stats"></span>
      </div>
      <svg class="keyboard" viewBox="0 0 750 312" role="img" aria-label="US keyboard with guide hands"></svg>
    </section>
    <p id="how-to"></p>`
  const deck = main.querySelector<HTMLElement>('.deck')!
  const screen = deck.querySelector<HTMLElement>('.screen')!
  const hint = deck.querySelector('.focus-hint')!
  const stats = deck.querySelector('.stats')!
  const prompt = deck.querySelector<HTMLElement>('.prompt')!
  const current = prompt.querySelector('b')!
  const keys = keyboard(deck.querySelector('svg')!, character => {
    screen.focus({ preventScroll: true })
    scene.onKey(character)
  })
  deck.style.backgroundColor = scene.tint ?? '#1d1b3f'
  screen.prepend(scene.content)
  screen.setAttribute('aria-label', scene.name)
  deck.querySelector('.name')!.textContent = [scene.name, scene.reference].filter(Boolean).join(' · ')
  main.querySelector('#how-to')!.textContent = scene.howTo
  let started = false
  function focus(active: boolean) {
    hint.textContent = active ? 'Type the lit key to start' : started ? 'Paused. Click here to keep typing' : 'Click here, then type'
    hint.toggleAttribute('hidden', active && started)
    scene.onFocus?.(active)
  }
  focus(false)
  screen.onfocus = () => focus(true)
  screen.onblur = () => focus(false)
  screen.onkeydown = event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.key.length !== 1) return
    event.preventDefault()
    if (!event.repeat) scene.onKey(event.key.toLowerCase())
  }
  // Keep the screen focused through pointer input so a key click never pauses the scene.
  deck.querySelector('svg')!.onmousedown = event => event.preventDefault()
  return {
    show(text: string, cursor: number, streak: number, hits: number, attempts: number) {
      const next = text[cursor] ?? ''
      prompt.querySelector('i')!.textContent = text.slice(0, cursor)
      current.textContent = next === ' ' ? '␣' : next
      current.style.textDecorationColor = keys.guide(next.toLowerCase())
      prompt.querySelector('span')!.textContent = text.slice(cursor + 1)
      prompt.scrollLeft = current.offsetLeft - prompt.clientWidth / 2
      stats.textContent = `Streak ${streak}` + (attempts ? ` · ${Math.round(hits / attempts * 100)}% right` : '')
    },
    feedback(character: string, correct: boolean) {
      started = true
      hint.toggleAttribute('hidden', true)
      keys.tap(character, correct)
    },
  }
}
