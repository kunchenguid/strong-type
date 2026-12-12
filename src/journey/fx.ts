// Celebration effects for the journey stage. Everything here is decoration: callers must
// render the same result without it, and nothing keeps drawing once particles settle.

const reduce = matchMedia('(prefers-reduced-motion: reduce)')
export const motion = () => !reduce.matches

export const spring = 'cubic-bezier(.2,1.5,.39,1)'
export const glide = 'cubic-bezier(.18,.82,.22,1)'

export function play(target: Element | null | undefined, frames: Keyframe[], duration: number, delay = 0, easing = glide) {
  if (!target || !motion()) return
  return target.animate(frames, { duration, delay, easing, fill: 'backwards' })
}

export type Shape = 'tape' | 'star' | 'streak' | 'ring' | 'block' | 'note' | 'leaf' | 'drop' | 'check'
type Particle = {
  shape: Shape; color: string; x: number; y: number; dx: number; dy: number; grav: number
  size: number; turn: number; spin: number; born: number; life: number
}

export function confetti(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  let particles: Particle[] = []
  let frame = 0, clock = 0, last = 0
  function fit() {
    const ratio = Math.min(2, devicePixelRatio || 1)
    const { width, height } = canvas.getBoundingClientRect()
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  function draw(item: Particle, t: number) {
    const width = canvas.width, height = canvas.height
    const ease = 1 - (1 - t) ** 2
    const x = (item.x + item.dx * ease) * width
    const y = (item.y + item.dy * ease + item.grav * t * t) * height
    const c = context!
    c.save()
    c.translate(x, y)
    const scale = width / 1000
    c.scale(scale, scale)
    c.globalAlpha = Math.min(1, (1 - t) * 3, t * 14)
    c.rotate(item.turn + t * item.spin)
    c.fillStyle = c.strokeStyle = item.color
    const s = item.size
    switch (item.shape) {
      case 'ring':
        c.lineWidth = (1 - t) * 6
        c.beginPath(); c.arc(0, 0, s * ease, 0, Math.PI * 2); c.stroke(); break
      case 'star':
        c.beginPath()
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? s * .45 : s, a = i * Math.PI / 5
          c.lineTo(Math.sin(a) * r, -Math.cos(a) * r)
        }
        c.fill(); break
      case 'streak': c.fillRect(-s * .2, -s * 1.6, s * .4, s * 3.2); break
      case 'block': c.fillRect(-s * .7, -s * .7, s * 1.4, s * 1.4); c.fillStyle = '#ffffff66'; c.fillRect(-s * .7, -s * .7, s * 1.4, s * .4); break
      case 'note':
        c.beginPath(); c.ellipse(0, s * .6, s * .55, s * .42, -.4, 0, Math.PI * 2); c.fill()
        c.fillRect(s * .38, -s * 1.1, s * .2, s * 1.7); c.fillRect(s * .38, -s * 1.1, s * .7, s * .25); break
      case 'leaf':
        c.beginPath(); c.ellipse(0, 0, s * .45, s, 0, 0, Math.PI * 2); c.fill(); break
      case 'drop':
        c.beginPath(); c.arc(0, s * .25, s * .6, 0, Math.PI * 2); c.fill(); break
      case 'check': {
        const odd = Math.round(item.turn * 10) % 2
        c.fillStyle = odd ? '#1d1b3f' : '#ffffff'; c.fillRect(-s * .7, -s * .7, s * 1.4, s * 1.4); break
      }
      default: c.fillRect(-s * .5, -s * .22, s, s * .44)
    }
    c.restore()
  }
  function tick(now: number) {
    clock += Math.min(60, Math.max(0, now - last))
    last = now
    context!.clearRect(0, 0, canvas.width, canvas.height)
    particles = particles.filter(item => {
      const t = (clock - item.born) / item.life
      if (t < 0) return true
      if (t >= 1) return false
      draw(item, t)
      return true
    })
    frame = particles.length ? requestAnimationFrame(tick) : 0
  }
  function start() {
    if (frame) return
    fit()
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  return {
    // A radial burst from a point in the stage, in fractions of its width and height.
    burst(x: number, y: number, colors: string[], shapes: Shape[], count = 24, delay = 0, big = true) {
      if (!motion() || !context) return
      particles.push({ shape: 'ring', color: '#ffffc7', x, y, dx: 0, dy: 0, grav: 0, size: big ? 170 : 60,
        turn: 0, spin: 0, born: clock + delay, life: big ? 540 : 320 })
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * 2 * i / count, speed = (.48 + Math.random() * .62) * (big ? .32 : .09)
        particles.push({ shape: shapes[i % shapes.length]!, color: colors[i % colors.length]!, x, y,
          dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed * 1.1 - (big ? .13 : .035), grav: big ? .3 : .06,
          size: (5 + Math.random() * 7) * (big ? 1.4 : .8), turn: angle + 1.57, spin: i % 2 ? 2 : 0,
          born: clock + delay + Math.random() * 40, life: (big ? 760 : 320) + Math.random() * 160 })
      }
      start()
    },
    // Two fans from the lower corners, as on the approved finish.
    fans(colors: string[], shapes: Shape[], delay = 0) {
      if (!motion() || !context) return
      for (const side of [0, 1]) {
        for (let i = 0; i < 40; i++) {
          const r = Math.random()
          particles.push({ shape: i % 5 === 0 ? 'star' : shapes[i % shapes.length]!, color: colors[i % colors.length]!,
            x: side ? 1.02 : -.02, y: .7 + Math.random() * .12, dx: (side ? -1 : 1) * (.1 + r * r * .44),
            dy: -.38 - Math.random() * .6, grav: .62 + Math.random() * .5, size: 6 + Math.random() * 8, turn: r * 7,
            spin: 3 + Math.random() * 9, born: clock + delay + side * 23 + Math.random() * 130, life: 1050 + r * 435 })
        }
      }
      start()
    },
    clear() {
      particles = []
      cancelAnimationFrame(frame)
      frame = 0
      context?.clearRect(0, 0, canvas.width, canvas.height)
    },
  }
}

// Step a number toward its final value; without motion it lands at once.
export function count(duration: number, delay: number, step: (t: number) => void) {
  if (!motion()) {
    step(1)
    return () => {}
  }
  let frame = 0
  const begin = performance.now() + delay
  const tick = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - begin) / duration))
    step(1 - (1 - t) ** 2)
    frame = t < 1 ? requestAnimationFrame(tick) : 0
  }
  frame = requestAnimationFrame(tick)
  return () => {
    cancelAnimationFrame(frame)
    step(1)
  }
}
