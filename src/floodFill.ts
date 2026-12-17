export interface RgbaColor {
  red: number
  green: number
  blue: number
  alpha: number
}

export interface FloodFillOptions {
  /** Maximum per-channel difference from the starting pixel. */
  tolerance?: number
  /** Dark pixels at or below this RGB threshold remain untouched as line art. */
  boundaryThreshold?: number
  /** Original-art boundary pixels. Prefer this for recoloring dark-filled regions. */
  boundaryMask?: Uint8Array
  /** Reject a region that reaches the canvas edge instead of filling an open boundary. */
  rejectEdgeConnected?: boolean
}

export interface FloodFillResult {
  changed: boolean
  pixelsFilled: number
}

const DEFAULT_TOLERANCE = 24
const DEFAULT_BOUNDARY_THRESHOLD = 96

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)))
}

function normalizeTolerance(value: number | undefined): number {
  return clampByte(Number.isFinite(value) ? value! : DEFAULT_TOLERANCE)
}

function isDarkPixel(data: Uint8ClampedArray, offset: number, threshold: number): boolean {
  return data[offset] <= threshold && data[offset + 1] <= threshold && data[offset + 2] <= threshold
}

function isBoundaryPixel(
  data: Uint8ClampedArray,
  pixelIndex: number,
  threshold: number,
  boundaryMask?: Uint8Array,
): boolean {
  const offset = pixelIndex * 4
  const sourceBoundary = boundaryMask ? Boolean(boundaryMask[pixelIndex]) : isDarkPixel(data, offset, threshold)
  return data[offset + 3] === 0 || sourceBoundary
}

function colorWithinTolerance(
  data: Uint8ClampedArray,
  offset: number,
  target: RgbaColor,
  tolerance: number,
): boolean {
  return (
    Math.abs(data[offset] - target.red) <= tolerance &&
    Math.abs(data[offset + 1] - target.green) <= tolerance &&
    Math.abs(data[offset + 2] - target.blue) <= tolerance &&
    Math.abs(data[offset + 3] - target.alpha) <= tolerance
  )
}

/**
 * Creates a stable boundary mask from the untouched illustration.
 * Keeping this mask separate lets users recolor a region that was previously filled
 * with a dark color without confusing that color for line art.
 */
export function createBoundaryMask(
  imageData: ImageData,
  boundaryThreshold = DEFAULT_BOUNDARY_THRESHOLD,
): Uint8Array {
  const { data, width, height } = imageData
  const mask = new Uint8Array(width * height)
  const threshold = clampByte(boundaryThreshold)

  for (let pixelIndex = 0; pixelIndex < mask.length; pixelIndex += 1) {
    const offset = pixelIndex * 4
    if (data[offset + 3] === 0 || isDarkPixel(data, offset, threshold)) {
      mask[pixelIndex] = 1
    }
  }

  return mask
}

/**
 * Fills one contiguous region in-place using an iterative scanline traversal.
 * The region is discovered before pixels are written, allowing edge-connected
 * open regions to be rejected without leaving a partially painted canvas.
 */
export function floodFill(
  imageData: ImageData,
  startX: number,
  startY: number,
  fillColor: RgbaColor,
  options: FloodFillOptions = {},
): FloodFillResult {
  const { data, width, height } = imageData
  const tolerance = normalizeTolerance(options.tolerance)
  const boundaryThreshold = clampByte(options.boundaryThreshold ?? DEFAULT_BOUNDARY_THRESHOLD)
  const boundaryMask = options.boundaryMask?.length === width * height ? options.boundaryMask : undefined
  const rejectEdgeConnected = options.rejectEdgeConnected ?? true

  if (!Number.isInteger(startX) || !Number.isInteger(startY) || startX < 0 || startX >= width || startY < 0 || startY >= height) {
    return { changed: false, pixelsFilled: 0 }
  }

  const startPixelIndex = startY * width + startX
  const startOffset = startPixelIndex * 4
  if (isBoundaryPixel(data, startPixelIndex, boundaryThreshold, boundaryMask)) {
    return { changed: false, pixelsFilled: 0 }
  }

  const target: RgbaColor = {
    red: data[startOffset],
    green: data[startOffset + 1],
    blue: data[startOffset + 2],
    alpha: data[startOffset + 3],
  }
  const sameColor =
    Math.abs(target.red - fillColor.red) <= tolerance &&
    Math.abs(target.green - fillColor.green) <= tolerance &&
    Math.abs(target.blue - fillColor.blue) <= tolerance &&
    Math.abs(target.alpha - fillColor.alpha) <= tolerance

  if (sameColor) {
    return { changed: false, pixelsFilled: 0 }
  }

  const matches = (pixelIndex: number): boolean => {
    const offset = pixelIndex * 4
    return !isBoundaryPixel(data, pixelIndex, boundaryThreshold, boundaryMask) &&
      colorWithinTolerance(data, offset, target, tolerance)
  }
  const visited = new Uint8Array(width * height)
  const regionPixels: number[] = []
  const stack = [startPixelIndex]

  while (stack.length > 0) {
    const seedPixelIndex = stack.pop()!
    if (visited[seedPixelIndex] || !matches(seedPixelIndex)) continue

    const seedY = Math.floor(seedPixelIndex / width)
    const seedX = seedPixelIndex - seedY * width
    let left = seedX
    while (left > 0 && matches(seedY * width + left - 1)) left -= 1

    let spanAbove = false
    let spanBelow = false
    for (let x = left; x < width; x += 1) {
      const pixelIndex = seedY * width + x
      if (!matches(pixelIndex)) break

      if (!visited[pixelIndex]) {
        visited[pixelIndex] = 1
        regionPixels.push(pixelIndex)

        if (rejectEdgeConnected && (x === 0 || x === width - 1 || seedY === 0 || seedY === height - 1)) {
          return { changed: false, pixelsFilled: 0 }
        }
      }

      if (seedY > 0) {
        const aboveIndex = pixelIndex - width
        const aboveMatches = !visited[aboveIndex] && matches(aboveIndex)
        if (aboveMatches && !spanAbove) {
          stack.push(aboveIndex)
          spanAbove = true
        } else if (!aboveMatches) {
          spanAbove = false
        }
      }

      if (seedY < height - 1) {
        const belowIndex = pixelIndex + width
        const belowMatches = !visited[belowIndex] && matches(belowIndex)
        if (belowMatches && !spanBelow) {
          stack.push(belowIndex)
          spanBelow = true
        } else if (!belowMatches) {
          spanBelow = false
        }
      }
    }
  }

  if (regionPixels.length === 0) return { changed: false, pixelsFilled: 0 }

  for (const pixelIndex of regionPixels) {
    const offset = pixelIndex * 4
    data[offset] = fillColor.red
    data[offset + 1] = fillColor.green
    data[offset + 2] = fillColor.blue
    data[offset + 3] = fillColor.alpha
  }

  return { changed: true, pixelsFilled: regionPixels.length }
}
