import { mountDeck } from './deck'

export function mount(main: HTMLElement) {
  const lawn = new URLSearchParams(location.search).get('game') === 'lawn-guard'
  if (lawn) {
    void import('./lawn').then(({ mountLawn }) => mountLawn(main))
  } else {
    keyboardCheck(main)
  }
  const link = document.createElement('a')
  link.href = lawn ? '/' : '?game=lawn-guard'
  link.textContent = lawn ? 'Keyboard check' : 'Play Lawn Guard'
  document.querySelector('footer')!.prepend(link, ' · ')
}

function keyboardCheck(main: HTMLElement) {
  const title = document.createElement('h1')
  title.className = 'wordmark'
  title.textContent = 'Strong Type'
  const text = 'strong type'
  let cursor = 0, streak = 0, hits = 0, attempts = 0
  const deck = mountDeck(main, {
    name: 'Keyboard check',
    howTo: 'Follow the coloured fingertip. Type on your keyboard or click the keys above.',
    content: title,
    onKey(character) {
      const correct = character === text[cursor]
      deck.feedback(character, correct)
      attempts++
      if (correct) {
        cursor = (cursor + 1) % text.length
        streak++
        hits++
      } else {
        streak = 0
      }
      deck.show(text, cursor, streak, hits, attempts)
    },
  })
  deck.show(text, cursor, streak, hits, attempts)
}
