import { describe, expect, it } from 'vitest'
import { getCanvasPoint } from './canvasCoordinates'

describe('getCanvasPoint', () => {
  const bounds = { left: 20, top: 40, width: 360, height: 234 }

  it('maps a responsive CSS coordinate to the intrinsic canvas size', () => {
    expect(getCanvasPoint(200, 157, bounds, 1200, 780)).toEqual({ x: 600, y: 390 })
  })

  it('maps the rendered edge to the last valid pixel', () => {
    expect(getCanvasPoint(380, 274, bounds, 1200, 780)).toEqual({ x: 1199, y: 779 })
  })

  it('returns null for invalid dimensions or coordinates outside the canvas', () => {
    expect(getCanvasPoint(19, 100, bounds, 1200, 780)).toBeNull()
    expect(getCanvasPoint(100, 100, { ...bounds, width: 0 }, 1200, 780)).toBeNull()
  })
})
