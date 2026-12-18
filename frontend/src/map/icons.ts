import { color, light } from '../../design/tokens/tokens'

const SCALE = 2

/** A truck seen from above, nose up, as a signed-distance image so the map can colour it. */
export function truckIcon(): ImageData {
  return draw(18, 30, (ctx) => {
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.roundRect(4, 1, 10, 8, 2) // cab
    ctx.fill()
    ctx.fillRect(3, 10, 12, 19) // trailer
  })
}

/** Two beams ahead of the truck's nose, in the warm light of the block tops. */
export function headlightsIcon(): ImageData {
  return draw(30, 60, (ctx) => {
    ctx.fillStyle = light.color
    ctx.strokeStyle = color.ink
    ctx.lineWidth = 0.6
    for (const x of [11, 19]) {
      ctx.beginPath()
      ctx.moveTo(x, 30)
      ctx.lineTo(x - 7, 4)
      ctx.lineTo(x + 7, 4)
      ctx.closePath()
      ctx.globalAlpha = 0.85
      ctx.fill()
      ctx.globalAlpha = 0.5
      ctx.stroke()
    }
  })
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
