import { useCallback, useEffect, useRef, useState } from 'react'
import { floodFill, type RgbaColor } from './floodFill'
import styles from './App.module.scss'

const ARTWORK_URL = '/assets/seoul-line-art.png'
const PALETTE = ['#e85d75', '#f5a623', '#f7d154', '#54a874', '#4e91c9', '#8d72b8', '#2d2d2d']
const DEFAULT_COLOR = PALETTE[0]

function hexToRgba(hex: string): RgbaColor {
  const normalized = hex.replace('#', '')
  return {
    red: Number.parseInt(normalized.slice(0, 2), 16),
    green: Number.parseInt(normalized.slice(2, 4), 16),
    blue: Number.parseInt(normalized.slice(4, 6), 16),
    alpha: 255,
  }
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const artworkRef = useRef<HTMLImageElement>(null)
  const [selectedColor, setSelectedColor] = useState(DEFAULT_COLOR)
  const [tolerance, setTolerance] = useState(24)
  const [isReady, setIsReady] = useState(false)
  const [pixelsFilled, setPixelsFilled] = useState(0)
  const [fillCount, setFillCount] = useState(0)

  const drawArtwork = useCallback(() => {
    const canvas = canvasRef.current
    const image = artworkRef.current
    if (!canvas || !image || !image.complete || image.naturalWidth === 0) return

    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return
    context.drawImage(image, 0, 0)
    setIsReady(true)
  }, [])

  useEffect(() => {
    const image = artworkRef.current
    if (!image) return
    if (image.complete) {
      drawArtwork()
    }
  }, [drawArtwork])

  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || !isReady) return

    const bounds = canvas.getBoundingClientRect()
    const scaleX = canvas.width / bounds.width
    const scaleY = canvas.height / bounds.height
    const x = Math.floor((event.clientX - bounds.left) * scaleX)
    const y = Math.floor((event.clientY - bounds.top) * scaleY)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context || x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
    const result = floodFill(imageData, x, y, hexToRgba(selectedColor), {
      tolerance,
      boundaryThreshold: 96,
    })

    if (result.changed) {
      context.putImageData(imageData, 0, 0)
      setPixelsFilled(result.pixelsFilled)
      setFillCount((count) => count + 1)
    }
  }

  const resetArtwork = () => {
    drawArtwork()
    setPixelsFilled(0)
    setFillCount(0)
  }

  return (
    <main className={styles.appShell}>
      <header className={styles.header}>
        <div className={styles.brandLockup}>
          <span className={styles.brandMark} aria-hidden="true">색</span>
          <div>
            <p className={styles.eyebrow}>A little color in the city</p>
            <h1>Color My Seoul</h1>
          </div>
        </div>
        <span className={styles.phaseBadge}>Phase 01 · Hanok Morning</span>
      </header>

      <section className={styles.intro}>
        <p className={styles.kicker}>Seoul, in your palette</p>
        <h2>Take a quiet walk through Bukchon.</h2>
        <p className={styles.description}>
          Choose a color, then tap any enclosed space in the illustration. Your colors stay inside the inked lines.
        </p>
      </section>

      <section className={styles.workspace} aria-label="Coloring workspace">
        <div className={styles.canvasCard}>
          <div className={styles.canvasFrame}>
            <img
              ref={artworkRef}
              src={ARTWORK_URL}
              alt="Black and white line art of a Seoul hanok neighborhood"
              onLoad={drawArtwork}
              className={styles.hiddenImage}
            />
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              className={styles.canvas}
              aria-label="Coloring canvas"
            />
            {!isReady && <p className={styles.loadingState}>Preparing your page…</p>}
          </div>
          <div className={styles.canvasMeta}>
            <span>Illustration 01</span>
            <span>{fillCount} {fillCount === 1 ? 'area' : 'areas'} colored</span>
          </div>
        </div>

        <aside className={styles.controls} aria-label="Color controls">
          <div className={styles.controlGroup}>
            <div className={styles.controlHeading}>
              <p className={styles.controlLabel}>Color palette</p>
              <span className={styles.selectedSwatch} style={{ backgroundColor: selectedColor }} aria-label={`Selected color ${selectedColor}`} />
            </div>
            <div className={styles.palette}>
              {PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`${styles.colorButton} ${selectedColor === color ? styles.selected : ''}`}
                  style={{ backgroundColor: color }}
                  onClick={() => setSelectedColor(color)}
                  aria-label={`Choose ${color}`}
                  aria-pressed={selectedColor === color}
                />
              ))}
            </div>
            <label className={styles.customColor}>
              <span>Custom color</span>
              <input type="color" value={selectedColor} onChange={(event) => setSelectedColor(event.target.value)} />
            </label>
          </div>

          <div className={styles.controlGroup}>
            <div className={styles.controlHeading}>
              <label className={styles.controlLabel} htmlFor="tolerance">Ink sensitivity</label>
              <output htmlFor="tolerance">{tolerance}</output>
            </div>
            <input
              id="tolerance"
              className={styles.range}
              type="range"
              min="0"
              max="64"
              value={tolerance}
              onChange={(event) => setTolerance(Number(event.target.value))}
            />
            <p className={styles.helperText}>Higher values include softer anti-aliased edges.</p>
          </div>

          <div className={styles.tip}>
            <span className={styles.tipIcon} aria-hidden="true">✦</span>
            <p><strong>Little tip</strong> Tap the pale spaces, not the dark ink. Try the roof tiles first.</p>
          </div>

          <button type="button" className={styles.resetButton} onClick={resetArtwork}>Reset illustration</button>
          {pixelsFilled > 0 && <p className={styles.fillFeedback}>{pixelsFilled.toLocaleString()} pixels colored just now.</p>}
        </aside>
      </section>

      <footer className={styles.footer}>
        <span>Made for slow mornings in Seoul</span>
        <span aria-hidden="true">✿</span>
        <span>Canvas study · Phase 01</span>
      </footer>
    </main>
  )
}

export default App
