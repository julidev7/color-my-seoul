import { describe, expect, it } from 'vitest'
import { createBoundaryMask, floodFill, type RgbaColor } from './floodFill'

const WHITE: RgbaColor = { red: 250, green: 250, blue: 250, alpha: 255 }
const RED: RgbaColor = { red: 232, green: 93, blue: 117, alpha: 255 }
const BLUE: RgbaColor = { red: 78, green: 145, blue: 201, alpha: 255 }
const BLACK: RgbaColor = { red: 35, green: 35, blue: 33, alpha: 255 }

function createImage(width: number, height: number, color: RgbaColor = WHITE): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let offset = 0; offset < data.length; offset += 4) {
    data[offset] = color.red
    data[offset + 1] = color.green
    data[offset + 2] = color.blue
    data[offset + 3] = color.alpha
  }
  return { data, width, height } as ImageData
}

function setPixel(imageData: ImageData, x: number, y: number, color: RgbaColor): void {
  const offset = (y * imageData.width + x) * 4
  imageData.data[offset] = color.red
  imageData.data[offset + 1] = color.green
  imageData.data[offset + 2] = color.blue
  imageData.data[offset + 3] = color.alpha
}

function getPixel(imageData: ImageData, x: number, y: number): number[] {
  const offset = (y * imageData.width + x) * 4
  return Array.from(imageData.data.slice(offset, offset + 4))
}

function createEnclosedImage(): ImageData {
  const image = createImage(7, 7)
  for (let x = 0; x < 7; x += 1) {
    setPixel(image, x, 0, BLACK)
    setPixel(image, x, 6, BLACK)
  }
  for (let y = 0; y < 7; y += 1) {
    setPixel(image, 0, y, BLACK)
    setPixel(image, 6, y, BLACK)
  }
  return image
}

describe('floodFill', () => {
  it('fills an enclosed region without touching its boundary', () => {
    const image = createEnclosedImage()
    const result = floodFill(image, 3, 3, RED)

    expect(result).toEqual({ changed: true, pixelsFilled: 25 })
    expect(getPixel(image, 3, 3)).toEqual([RED.red, RED.green, RED.blue, RED.alpha])
    expect(getPixel(image, 0, 3)).toEqual([BLACK.red, BLACK.green, BLACK.blue, BLACK.alpha])
  })

  it('preserves anti-aliased boundary pixels with a boundary mask', () => {
    const image = createEnclosedImage()
    setPixel(image, 1, 1, { red: 180, green: 180, blue: 180, alpha: 255 })
    const mask = createBoundaryMask(image, 220)
    const result = floodFill(image, 3, 3, RED, { tolerance: 100, boundaryMask: mask })

    expect(result.changed).toBe(true)
    expect(getPixel(image, 1, 1)).toEqual([180, 180, 180, 255])
  })

  it('recolors a previously colored region when the original boundary mask is supplied', () => {
    const image = createEnclosedImage()
    const mask = createBoundaryMask(image)
    floodFill(image, 3, 3, BLACK, { boundaryMask: mask })

    const result = floodFill(image, 3, 3, BLUE, { boundaryMask: mask })

    expect(result.changed).toBe(true)
    expect(result.pixelsFilled).toBe(25)
    expect(getPixel(image, 3, 3)).toEqual([BLUE.red, BLUE.green, BLUE.blue, BLUE.alpha])
    expect(getPixel(image, 0, 3)).toEqual([BLACK.red, BLACK.green, BLACK.blue, BLACK.alpha])
  })

  it('skips work when the selected color already matches the target', () => {
    const image = createEnclosedImage()
    floodFill(image, 3, 3, RED)
    const result = floodFill(image, 3, 3, RED)

    expect(result).toEqual({ changed: false, pixelsFilled: 0 })
  })

  it('uses tolerance to include nearby anti-aliased colors', () => {
    const image = createEnclosedImage()
    setPixel(image, 2, 2, { red: 240, green: 240, blue: 240, alpha: 255 })
    const lowTolerance = floodFill(image, 3, 3, RED, { tolerance: 5 })

    expect(lowTolerance.pixelsFilled).toBe(24)

    const tolerantImage = createEnclosedImage()
    setPixel(tolerantImage, 2, 2, { red: 240, green: 240, blue: 240, alpha: 255 })
    const highTolerance = floodFill(tolerantImage, 3, 3, RED, { tolerance: 15 })

    expect(highTolerance.pixelsFilled).toBe(25)
  })

  it('rejects a region connected to the canvas edge to limit open-boundary leakage', () => {
    const image = createImage(5, 5)
    const before = image.data.slice()
    const result = floodFill(image, 2, 2, RED)

    expect(result).toEqual({ changed: false, pixelsFilled: 0 })
    expect(image.data).toEqual(before)
  })

  it('handles canvas edges and invalid coordinates safely', () => {
    const image = createEnclosedImage()
    expect(floodFill(image, 0, 0, RED)).toEqual({ changed: false, pixelsFilled: 0 })
    expect(floodFill(image, -1, 2, RED)).toEqual({ changed: false, pixelsFilled: 0 })
    expect(floodFill(image, 7, 2, RED)).toEqual({ changed: false, pixelsFilled: 0 })
    expect(floodFill(image, 2, 7, RED)).toEqual({ changed: false, pixelsFilled: 0 })
  })
})
