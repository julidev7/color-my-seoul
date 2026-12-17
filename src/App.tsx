import { useCallback, useEffect, useRef, useState } from 'react'
import { getCanvasPoint } from './canvasCoordinates'
import { createBoundaryMask, floodFill, type RgbaColor } from './floodFill'
import styles from './App.module.scss'

const ARTWORK_URL = '/assets/seoul-line-art.png'
const PALETTE = ['#e85d75', '#f5a623', '#f7d154', '#54a874', '#4e91c9', '#8d72b8', '#2d2d2d']
const DEFAULT_COLOR = PALETTE[0]
const HISTORY_LIMIT = 20
const BOUNDARY_THRESHOLD = 180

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
  const originalImageDataRef = useRef<ImageData | null>(null)
  const boundaryMaskRef = useRef<Uint8Array | null>(null)
  const undoHistoryRef = useRef<ImageData[]>([])
  const redoHistoryRef = useRef<ImageData[]>([])
  const [selectedColor, setSelectedColor] = useState(DEFAULT_COLOR)
  const [tolerance, setTolerance] = useState(24)
  const [isReady, setIsReady] = useState(false)
  const [pixelsFilled, setPixelsFilled] = useState(0)
  const [historyState, setHistoryState] = useState({ undo: 0, redo: 0 })

  const syncHistoryState = () => {
    setHistoryState({
      undo: Math.max(0, undoHistoryRef.current.length - 1),
      redo: redoHistoryRef.current.length,
    })
  }

  const initializeArtwork = useCallback(() => {
    const canvas = canvasRef.current
    const image = artworkRef.current
    if (!canvas || !image || !image.complete || image.naturalWidth === 0) return

    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return

    context.drawImage(image, 0, 0)
    const originalImageData = context.getImageData(0, 0, canvas.width, canvas.height)
    originalImageDataRef.current = originalImageData
    boundaryMaskRef.current = createBoundaryMask(originalImageData, BOUNDARY_THRESHOLD)
    undoHistoryRef.current = [originalImageData]
    redoHistoryRef.current = []
    setHistoryState({ undo: 0, redo: 0 })
    setPixelsFilled(0)
    setIsReady(true)
  }, [])

  useEffect(() => {
    const image = artworkRef.current
    if (image?.complete) initializeArtwork()
  }, [initializeArtwork])

  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || !isReady || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault()

    const bounds = canvas.getBoundingClientRect()
    const point = getCanvasPoint(event.clientX, event.clientY, bounds, canvas.width, canvas.height)
    if (!point) return

    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
    const result = floodFill(imageData, point.x, point.y, hexToRgba(selectedColor), {
      tolerance,
      boundaryThreshold: BOUNDARY_THRESHOLD,
      boundaryMask: boundaryMaskRef.current ?? undefined,
      rejectEdgeConnected: true,
    })

    if (!result.changed) {
      setPixelsFilled(0)
      return
    }

    context.putImageData(imageData, 0, 0)
    undoHistoryRef.current.push(imageData)
    if (undoHistoryRef.current.length > HISTORY_LIMIT + 1) undoHistoryRef.current.shift()
    redoHistoryRef.current = []
    syncHistoryState()
    setPixelsFilled(result.pixelsFilled)
  }

  const handleUndo = () => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { willReadFrequently: true })
    if (!context || undoHistoryRef.current.length <= 1) return

    const current = undoHistoryRef.current.pop()
    if (!current) return
    redoHistoryRef.current.push(current)
    context.putImageData(undoHistoryRef.current.at(-1)!, 0, 0)
    syncHistoryState()
    setPixelsFilled(0)
  }

  const handleRedo = () => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { willReadFrequently: true })
    const next = redoHistoryRef.current.pop()
    if (!context || !next) return

    undoHistoryRef.current.push(next)
    context.putImageData(next, 0, 0)
    syncHistoryState()
    setPixelsFilled(0)
  }

  const handleReset = () => {
    const originalImageData = originalImageDataRef.current
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { willReadFrequently: true })
    if (!context || !originalImageData || !window.confirm('Reset this illustration and clear your coloring history?')) return

    context.putImageData(originalImageData, 0, 0)
    undoHistoryRef.current = [originalImageData]
    redoHistoryRef.current = []
    syncHistoryState()
    setPixelsFilled(0)
  }

  const handleDownload = () => {
    const canvas = canvasRef.current
    if (!canvas || !isReady) return

    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'color-my-seoul-hanok-morning.png'
      link.click()
      URL.revokeObjectURL(url)
    }, 'image/png')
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
        <span className={styles.phaseBadge}>Phase 02 · Hanok Morning</span>
      </header>

      <section className={styles.intro}>
        <p className={styles.kicker}>Seoul, in your palette</p>
        <h2>Take a quiet walk through Bukchon.</h2>
        <p className={styles.description}>
          Choose a color, then tap any enclosed space. Your colors stay inside the inked lines, and every step can be undone.
        </p>
      </section>

      <section className={styles.workspace} aria-label="Coloring workspace">
        <div className={styles.canvasCard}>
          <div className={styles.canvasFrame}>
            <img
              ref={artworkRef}
              src={ARTWORK_URL}
              alt="Black and white line art of a Seoul hanok neighborhood"
              onLoad={initializeArtwork}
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
            <span>{historyState.undo} {historyState.undo === 1 ? 'action' : 'actions'} colored</span>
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

          <div className={styles.actionRow} aria-label="Canvas actions">
            <button type="button" className={styles.actionButton} onClick={handleUndo} disabled={historyState.undo === 0}>Undo</button>
            <button type="button" className={styles.actionButton} onClick={handleRedo} disabled={historyState.redo === 0}>Redo</button>
            <button type="button" className={`${styles.actionButton} ${styles.downloadButton}`} onClick={handleDownload} disabled={!isReady}>Download PNG</button>
          </div>

          <div className={styles.tip}>
            <span className={styles.tipIcon} aria-hidden="true">✦</span>
            <p><strong>Little tip</strong> Tap the pale spaces, not the dark ink. Try the roof tiles first.</p>
          </div>

          <button type="button" className={styles.resetButton} onClick={handleReset} disabled={!isReady}>Reset illustration</button>
          {pixelsFilled > 0 && <p className={styles.fillFeedback}>{pixelsFilled.toLocaleString()} pixels colored just now.</p>}
        </aside>
      </section>

      <footer className={styles.footer}>
        <span>Made for slow mornings in Seoul</span>
        <span aria-hidden="true">✿</span>
        <span>Canvas study · Phase 02</span>
      </footer>
    </main>
  )
}

export default App
