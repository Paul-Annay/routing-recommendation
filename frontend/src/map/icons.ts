import { color, light } from '../../design/tokens/tokens'

const SCALE = 3

/**
 * A truck seen from above, nose up, lit from the northwest like the weather blocks: a lit top
 * face, a darker east side and rear, a soft shadow to the southeast, glass and wheels.
 */
export function truckIcon(body: string): ImageData {
  const top = mix(body, color.panel, 0.12)
  const side = mix(body, color.ink, 0.45)
  const shine = mix(body, color.panel, 0.5)
  const glass = mix(color.night, color.panel, 0.45)
  return draw(26, 48, (ctx) => {
    // Shadow, falling away from the light.
    ctx.save()
    ctx.shadowColor = 'rgba(27, 35, 32, 0.35)'
    ctx.shadowBlur = 3
    ctx.shadowOffsetX = 2 * SCALE
    ctx.shadowOffsetY = 2 * SCALE
    ctx.fillStyle = side
    ctx.beginPath()
    ctx.roundRect(7, 4, 13, 11, 2.5)
    ctx.rect(6, 17, 15, 28)
    ctx.fill()
    ctx.restore()

    // Wheels showing past the body: steer axle, then the trailer's tandem axles.
    ctx.fillStyle = color.ink
    for (const y of [10, 36, 40]) {
      ctx.fillRect(4.2, y - 1.6, 2.4, 3.6)
      ctx.fillRect(20.4, y - 1.6, 2.4, 3.6)
    }

    // Trailer: the side and rear show to the east and south, the top is lit.
    box(ctx, 6, 17, 15, 28, side)
    ctx.fillStyle = top
    ctx.fillRect(6, 17, 13, 26.5)
    ctx.fillStyle = shine
    ctx.fillRect(6, 17, 1.2, 26.5)
    ctx.strokeStyle = 'rgba(27, 35, 32, 0.22)'
    ctx.lineWidth = 0.5
    for (let y = 21; y < 43; y += 3.5) line(ctx, 7.2, y, 19, y)
    outline(ctx, 6, 17, 15, 28, 0)

    // Coupling between cab and trailer.
    ctx.fillStyle = color.ink
    ctx.fillRect(12, 15, 3, 2)

    // Cab: hood, windshield, roof.
    ctx.fillStyle = side
    ctx.beginPath()
    ctx.roundRect(7, 4, 13, 11, 2.5)
    ctx.fill()
    ctx.fillStyle = top
    ctx.beginPath()
    ctx.roundRect(7, 4, 11.5, 10, [2.5, 2, 1, 1])
    ctx.fill()
    ctx.fillStyle = glass
    ctx.fillRect(8, 7, 10, 2.6)
    ctx.fillStyle = shine
    ctx.fillRect(8, 10.2, 1.2, 3.4)
    ctx.strokeStyle = color.ink
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.roundRect(7, 4, 13, 11, 2.5)
    ctx.stroke()

    // Mirrors and headlamps.
    ctx.fillStyle = color.ink
    ctx.fillRect(4.6, 7.4, 2.4, 1)
    ctx.fillRect(20, 7.4, 2.4, 1)
    ctx.fillStyle = light.color
    ctx.fillRect(8.3, 4.4, 2.4, 1.1)
    ctx.fillRect(16.3, 4.4, 2.4, 1.1)
  })
}

/** Two beams ahead of the truck's nose, in the warm light of the block tops. */
export function headlightsIcon(): ImageData {
  return draw(24, 22, (ctx) => {
    ctx.fillStyle = light.color
    ctx.strokeStyle = color.ink
    ctx.lineWidth = 0.6
    for (const x of [9, 15]) {
      ctx.beginPath()
      ctx.moveTo(x, 22)
      ctx.lineTo(x - 6, 1)
      ctx.lineTo(x + 6, 1)
      ctx.closePath()
      ctx.globalAlpha = 0.85
      ctx.fill()
      ctx.globalAlpha = 0.5
      ctx.stroke()
    }
  })
}

/** An ink map pin with a finish flag in its head, standing on a ground shadow. Anchor: bottom. */
export function destinationIcon(): ImageData {
  return draw(30, 42, (ctx) => {
    ctx.fillStyle = 'rgba(27, 35, 32, 0.28)'
    ctx.beginPath()
    ctx.ellipse(15, 39, 7, 2.6, 0, 0, Math.PI * 2)
    ctx.fill()

    // Body: a round head narrowing to the point on the ground.
    ctx.beginPath()
    ctx.arc(15, 14, 12, Math.PI * 0.82, Math.PI * 0.18)
    ctx.lineTo(15, 39)
    ctx.closePath()
    ctx.fillStyle = color.ink
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = color.panel
    ctx.stroke()

    // Lit edge to the northwest.
    ctx.beginPath()
    ctx.arc(15, 14, 9.6, Math.PI * 1.05, Math.PI * 1.45)
    ctx.lineWidth = 1.6
    ctx.lineCap = 'round'
    ctx.strokeStyle = color.ink3
    ctx.stroke()

    // Face with a small chequered flag.
    ctx.fillStyle = color.panel
    ctx.beginPath()
    ctx.arc(15, 14, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = color.ink
    ctx.fillRect(11.6, 9.4, 1, 9.4)
    const cell = 1.7
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? color.ink : color.panel
        ctx.fillRect(12.6 + col * cell, 9.4 + row * cell, cell, cell)
      }
    }
    ctx.strokeStyle = color.ink
    ctx.lineWidth = 0.5
    ctx.strokeRect(12.6, 9.4, 4 * cell, 3 * cell)
  })
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string): void {
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
}

function outline(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
  ctx.strokeStyle = color.ink
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.stroke()
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

/** `a` moved toward `b` by `t` (0 to 1), both `#rrggbb`. */
function mix(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  const out = [0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t))
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

function draw(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void): ImageData {
  const canvas = document.createElement('canvas')
  canvas.width = width * SCALE
  canvas.height = height * SCALE
  const ctx = canvas.getContext('2d')!
  ctx.scale(SCALE, SCALE)
  paint(ctx)
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

export const ICON_PIXEL_RATIO = SCALE
