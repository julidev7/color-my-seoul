export interface RgbaColor {
  red: number
  green: number
  blue: number
  alpha: number
}

export interface FloodFillOptions {
  /** Maximum per-channel difference from the starting pixel. */
  tolerance?: number
  /** Dark pixels at or below this luminance remain untouched as line art. */
  boundaryThreshold?: number
}

export interface FloodFillResult {
  changed: boolean
  pixelsFilled: number
}

const DEFAULT_TOLERANCE = 24
const DEFAULT_BOUNDARY_THRESHOLD = 96

function colorDistanceWithinTolerance(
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

function isBoundaryPixel(data: Uint8ClampedArray, offset: number, threshold: number): boolean {
  return data[offset + 3] === 0 ||
    (data[offset] <= threshold && data[offset + 1] <= threshold && data[offset + 2] <= threshold)
}

/**
 * Fills one contiguous region in-place using an iterative scanline flood fill.
 * The image data is mutated directly to avoid a second full-size pixel buffer.
 */
export function floodFill(
  imageData: ImageData,
  startX: number,
  startY: number,
  fillColor: RgbaColor,
  options: FloodFillOptions = {},
): FloodFillResult {
  const { data, width, height } = imageData
  const tolerance = Math.max(0, options.tolerance ?? DEFAULT_TOLERANCE)
  const boundaryThreshold = Math.max(0, options.boundaryThreshold ?? DEFAULT_BOUNDARY_THRESHOLD)

  if (startX < 0 || startX >= width || startY < 0 || startY >= height) {
    return { changed: false, pixelsFilled: 0 }
  }

  const startOffset = (startY * width + startX) * 4
  const target: RgbaColor = {
    red: data[startOffset],
    green: data[startOffset + 1],
    blue: data[startOffset + 2],
    alpha: data[startOffset + 3],
  }

  if (isBoundaryPixel(data, startOffset, boundaryThreshold)) {
    return { changed: false, pixelsFilled: 0 }
  }

  const sameColor =
    Math.abs(target.red - fillColor.red) <= tolerance &&
    Math.abs(target.green - fillColor.green) <= tolerance &&
    Math.abs(target.blue - fillColor.blue) <= tolerance &&
    Math.abs(target.alpha - fillColor.alpha) <= tolerance

  if (sameColor) {
    return { changed: false, pixelsFilled: 0 }
  }

  const stack: Array<[number, number]> = [[startX, startY]]
  let pixelsFilled = 0

  while (stack.length > 0) {
    const [seedX, seedY] = stack.pop()!
    let left = seedX
    let offset = (seedY * width + left) * 4

    while (
      left >= 0 &&
      !isBoundaryPixel(data, offset, boundaryThreshold) &&
      colorDistanceWithinTolerance(data, offset, target, tolerance)
    ) {
      left -= 1
      offset -= 4
    }

    left += 1
    let spanAbove = false
    let spanBelow = false

    for (let x = left; x < width; x += 1) {
      offset = (seedY * width + x) * 4
      if (isBoundaryPixel(data, offset, boundaryThreshold) || !colorDistanceWithinTolerance(data, offset, target, tolerance)) {
        break
      }

      data[offset] = fillColor.red
      data[offset + 1] = fillColor.green
      data[offset + 2] = fillColor.blue
      data[offset + 3] = fillColor.alpha
      pixelsFilled += 1

      if (seedY > 0) {
        const aboveOffset = offset - width * 4
        const aboveMatches = !isBoundaryPixel(data, aboveOffset, boundaryThreshold) &&
          colorDistanceWithinTolerance(data, aboveOffset, target, tolerance)
        if (aboveMatches && !spanAbove) {
          stack.push([x, seedY - 1])
          spanAbove = true
        } else if (!aboveMatches) {
          spanAbove = false
        }
      }

      if (seedY < height - 1) {
        const belowOffset = offset + width * 4
        const belowMatches = !isBoundaryPixel(data, belowOffset, boundaryThreshold) &&
          colorDistanceWithinTolerance(data, belowOffset, target, tolerance)
        if (belowMatches && !spanBelow) {
          stack.push([x, seedY + 1])
          spanBelow = true
        } else if (!belowMatches) {
          spanBelow = false
        }
      }
    }
  }

  return { changed: pixelsFilled > 0, pixelsFilled }
}
