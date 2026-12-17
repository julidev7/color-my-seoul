export interface CanvasBounds {
  left: number
  top: number
  width: number
  height: number
}

export interface CanvasPoint {
  x: number
  y: number
}

/** Maps viewport coordinates to intrinsic canvas pixels without relying on CSS size. */
export function getCanvasPoint(
  clientX: number,
  clientY: number,
  bounds: CanvasBounds,
  canvasWidth: number,
  canvasHeight: number,
): CanvasPoint | null {
  if (canvasWidth <= 0 || canvasHeight <= 0 || bounds.width <= 0 || bounds.height <= 0) {
    return null
  }

  const right = bounds.left + bounds.width
  const bottom = bounds.top + bounds.height
  if (clientX < bounds.left || clientX > right || clientY < bounds.top || clientY > bottom) {
    return null
  }

  return {
    x: Math.min(canvasWidth - 1, Math.max(0, Math.floor(((clientX - bounds.left) / bounds.width) * canvasWidth))),
    y: Math.min(canvasHeight - 1, Math.max(0, Math.floor(((clientY - bounds.top) / bounds.height) * canvasHeight))),
  }
}
