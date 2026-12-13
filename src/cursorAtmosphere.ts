type Point = { x: number; y: number }
type Ripple = Point & { born: number; duration: number; radius: number; strength: number; rings: number }
type Mote = Point & { vx: number; vy: number; born: number; duration: number; radius: number }

const MAX_RIPPLES = 18
const MAX_MOTES = 24
const LERP = 0.12
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const random = (min: number, max: number) => min + Math.random() * (max - min)

/** Add a low-cost cursor light and canvas ripple layer without changing page input or scroll behavior. */
export function initCursorAtmosphere(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (document.documentElement.dataset.cursorAtmosphere === 'ready') return
  document.documentElement.dataset.cursorAtmosphere = 'ready'

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const glow = document.createElement('div')
  glow.className = 'cursor-atmosphere-glow'
  glow.setAttribute('aria-hidden', 'true')

  const canvas = document.createElement('canvas')
  canvas.className = 'cursor-atmosphere-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('2d', { alpha: true })

  const ring = finePointer ? document.createElement('div') : null
  if (ring) {
    ring.className = 'cursor-atmosphere-ring'
    ring.setAttribute('aria-hidden', 'true')
  }
  document.body.append(glow, canvas)
  if (ring) document.body.append(ring)

  let width = window.innerWidth
  let height = window.innerHeight
  let dpr = Math.min(window.devicePixelRatio || 1, 2)
  let frame = 0
  let inWindow = false
  let lastMove: Point | null = null
  let glowPosition: Point = { x: -600, y: -600 }
  let ringPosition: Point = { x: -600, y: -600 }
  let ringScale = 1
  let ringScaleTarget = 1
  let hovered = false
  let pressed = false
  let pressTimer = 0
  const pointerTarget: Point = { x: -600, y: -600 }
  const ripples: Ripple[] = []
  const motes: Mote[] = []

  const resizeCanvas = () => {
    width = window.innerWidth
    height = window.innerHeight
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context?.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  const enqueueRipple = (x: number, y: number, isTap: boolean) => {
    if (ripples.length >= MAX_RIPPLES) ripples.shift()
    ripples.push({
      x, y, born: performance.now(),
      duration: isTap ? 650 : 520,
      radius: isTap ? 65 : 25,
      strength: isTap ? 0.22 : 0.11,
      rings: isTap ? 3 : 1,
    })
  }

  const enqueueMotes = (x: number, y: number) => {
    const count = Math.random() > 0.68 ? 2 : 1
    for (let i = 0; i < count; i += 1) {
      if (motes.length >= MAX_MOTES) motes.shift()
      motes.push({
        x: x + random(-5, 5), y: y + random(-5, 5),
        vx: random(-0.15, 0.15), vy: random(-0.34, -0.08),
        born: performance.now(), duration: random(600, 980), radius: random(1, 2.2),
      })
    }
  }

  const requestFrame = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(drawFrame)
  }

  function drawFrame(now: number): void {
    frame = 0
    let easing = false
    if (finePointer && inWindow) {
      const dx = pointerTarget.x - glowPosition.x
      const dy = pointerTarget.y - glowPosition.y
      if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
        glowPosition.x += dx * LERP
        glowPosition.y += dy * LERP
        glow.style.transform = `translate3d(${glowPosition.x}px,${glowPosition.y}px,0) translate(-50%,-50%)`
        easing = true
      }
      if (ring) {
        ringPosition.x += (pointerTarget.x - ringPosition.x) * 0.2
        ringPosition.y += (pointerTarget.y - ringPosition.y) * 0.2
        ringScale += (ringScaleTarget - ringScale) * 0.22
        ring.style.transform = `translate3d(${ringPosition.x}px,${ringPosition.y}px,0) translate(-50%,-50%) scale(${ringScale})`
        if (Math.abs(pointerTarget.x - ringPosition.x) > 0.2 || Math.abs(pointerTarget.y - ringPosition.y) > 0.2 || Math.abs(ringScaleTarget - ringScale) > 0.01) easing = true
      }
    }

    if (context) {
      context.clearRect(0, 0, width, height)
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const ripple = ripples[i]!
        const progress = clamp((now - ripple.born) / ripple.duration, 0, 1)
        const eased = 1 - (1 - progress) ** 2
        for (let ringIndex = 0; ringIndex < ripple.rings; ringIndex += 1) {
          const delay = ringIndex * 0.12
          const local = clamp((eased - delay) / (1 - delay), 0, 1)
          const alpha = ripple.strength * (1 - local) * (1 - ringIndex * 0.2)
          if (alpha <= 0.002) continue
          context.beginPath()
          context.arc(ripple.x, ripple.y, ripple.radius * local, 0, Math.PI * 2)
          context.strokeStyle = `rgba(218,138,78,${alpha})`
          context.lineWidth = ringIndex === 0 ? 1 : 0.7
          context.stroke()
        }
        if (progress >= 1) ripples.splice(i, 1)
      }
      for (let i = motes.length - 1; i >= 0; i -= 1) {
        const mote = motes[i]!
        const progress = clamp((now - mote.born) / mote.duration, 0, 1)
        if (progress >= 1) { motes.splice(i, 1); continue }
        mote.x += mote.vx
        mote.y += mote.vy
        const alpha = (1 - progress) * 0.18
        const gradient = context.createRadialGradient(mote.x, mote.y, 0, mote.x, mote.y, mote.radius * 3)
        gradient.addColorStop(0, `rgba(228,166,112,${alpha})`)
        gradient.addColorStop(1, 'rgba(228,166,112,0)')
        context.fillStyle = gradient
        context.beginPath()
        context.arc(mote.x, mote.y, mote.radius * 3, 0, Math.PI * 2)
        context.fill()
      }
    }

    if (easing || ripples.length > 0 || motes.length > 0) requestFrame()
  }

  const onPointerMove = (event: PointerEvent) => {
    const point = { x: event.clientX, y: event.clientY }
    if (event.pointerType !== 'touch' && finePointer) {
      pointerTarget.x = point.x
      pointerTarget.y = point.y
      if (!inWindow) {
        inWindow = true
        glow.classList.add('is-active')
        ring?.classList.add('is-visible')
        glowPosition.x = point.x
        glowPosition.y = point.y
        ringPosition.x = point.x
        ringPosition.y = point.y
      }
    }
    const threshold = event.pointerType === 'touch' ? 58 : 46
    if (lastMove) {
      const distance = Math.hypot(point.x - lastMove.x, point.y - lastMove.y)
      if (distance >= threshold) {
        enqueueRipple(point.x, point.y, false)
        enqueueMotes(point.x, point.y)
        lastMove = point
      }
    } else lastMove = point
    requestFrame()
  }

  const onPointerDown = (event: PointerEvent) => {
    enqueueRipple(event.clientX, event.clientY, true)
    if (event.pointerType !== 'touch' && finePointer) {
      pressed = true
      ringScaleTarget = 0.88
      ring?.classList.add('is-pressed')
      window.clearTimeout(pressTimer)
      pressTimer = window.setTimeout(() => {
        pressed = false
        ring?.classList.remove('is-pressed')
        ringScaleTarget = 1
        requestFrame()
      }, 140)
    }
    requestFrame()
  }

  const onPointerUp = () => {
    if (!pressed) return
    pressed = false
    ring?.classList.remove('is-pressed')
    ringScaleTarget = 1
    requestFrame()
  }

  const onPointerExit = () => {
    inWindow = false
    lastMove = null
    glow.classList.remove('is-active')
    ring?.classList.remove('is-visible', 'is-pressed', 'is-hovered')
    hovered = false
    ringScaleTarget = 1
  }

  const interactiveSelector = 'a,button,input,textarea,select,[role="slider"],.work-card'
  const onPointerOver = (event: PointerEvent) => {
    if (!finePointer || event.pointerType === 'touch' || !ring) return
    const target = event.target instanceof Element ? event.target.closest(interactiveSelector) : null
    if (!target) return
    hovered = true
    ring.classList.add('is-hovered')
    ringScaleTarget = 1
    requestFrame()
  }
  const onPointerOut = (event: PointerEvent) => {
    if (!event.relatedTarget) { onPointerExit(); return }
    if (!finePointer || !ring) return
    const from = event.target instanceof Element ? event.target.closest(interactiveSelector) : null
    const to = event.relatedTarget instanceof Element ? event.relatedTarget.closest(interactiveSelector) : null
    if (!from || from === to) return
    hovered = Boolean(to)
    ring.classList.toggle('is-hovered', hovered)
    ringScaleTarget = 1
    requestFrame()
  }

  resizeCanvas()
  window.addEventListener('resize', () => { resizeCanvas(); requestFrame() }, { passive: true })
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerdown', onPointerDown, { passive: true })
  window.addEventListener('pointerup', onPointerUp, { passive: true })
  window.addEventListener('pointercancel', onPointerUp, { passive: true })
  window.addEventListener('blur', onPointerExit, { passive: true })
  document.addEventListener('pointerover', onPointerOver, { passive: true })
  document.addEventListener('pointerout', onPointerOut, { passive: true })
  document.addEventListener('mouseleave', onPointerExit, { passive: true })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0 }
    else if (!document.hidden && (ripples.length || motes.length || inWindow)) requestFrame()
  }, { passive: true })
}



