import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { CHAPTERS } from './timeline'

type V3 = [number, number, number]
type Pose = { p: V3; l: V3; shift: number }

const GOLD = 0xffb52e
const BG = 0x0b1623

// Screen texture: same shape as the screenshots in /public/landing (1440 x 821)
const SW = 1440
const SH = 821
const SCREEN_W = 4.1 // was 3.7: a bigger screen is the easiest way to be noticed
const SCREEN_H = (SCREEN_W * SH) / SW
const BEZEL = 0.14
const TILT = -0.2
const TABLET_Y = 1.55

const IMAGES = ['pos-empty', 'pos-hover', 'pos-cart', 'pay', 'receipt', 'reports'].map(
  (n) => `/landing/${n}.jpg`
)

// ---------------------------------------------------------------------------
// TIMELINE. Everything is in story time t (see timeline.ts):
// 0 hero · 1 order · 2 pick · 3 charge · 4 report · 5 finale, one unit per chapter.
// To retime a moment, move its [start, end] window. Nothing else needs to change.
// ---------------------------------------------------------------------------

// Screenshots fade in on top of the first one (the first is always the base)
const FADES: [number, number][] = [
  [0, 0], // pos-empty
  [2.48, 2.62], // pos-hover
  [2.8, 2.94], // pos-cart
  [3.25, 3.33], // pay (holds until 3.6)
  [3.7, 3.78], // receipt (holds until 4.2)
  [4.2, 4.4], // reports
]

// Report numbers count up during this window
const STATS_COUNT: [number, number] = [4.4, 4.9]

// Report numbers that count up (x = left edge in screen pixels)
const STATS = [
  { x: 261, value: 3449, money: true },
  { x: 558, value: 14, money: false },
  { x: 855, value: 246.36, money: true },
  { x: 1153, value: 37, money: false },
]

// Taps on the screen: u, v are positions (0..1), from/to is the window
const U_PIZZA = 0.257
const U_CUP = 0.637
const TAPS = [
  { u: U_PIZZA, v: 0.33, from: 2.35, to: 2.65 }, // pizza
  { u: U_CUP, v: 0.33, from: 2.68, to: 2.98 }, // cappuccino
  { u: 0.862, v: 0.91, from: 3.15, to: 3.33 }, // charge
  { u: 0.563, v: 0.674, from: 3.6, to: 3.78 }, // confirm
]

// Moments where the screen changes: the frame around it flashes gold so the eye goes there
const PULSES = [2.55, 2.87, 3.29, 3.74, 4.3]

// Camera pose per chapter. The camera glides in during the first part of each chapter,
// then holds still while the screen does its work.
// shift = how far the scene is pushed sideways on wide screens (fraction of width, + is right).
const POSES: Pose[] = [
  { p: [-4.6, 2.6, 7.4], l: [0, 1.4, 0], shift: 0.14 }, // hero: tablet sits right of the headline
  { p: [-2.2, 1.9, 4.8], l: [0.1, 1.5, 0], shift: 0 }, // order: close, slight left angle
  { p: [-1.6, 2.3, 5.8], l: [0, 2.0, 0], shift: 0 }, // pick: room above the tablet for the dishes
  { p: [2.8, 1.9, 5.4], l: [1.0, 1.1, 0.4], shift: 0 }, // charge: printer and cash on the right
  { p: [0, 1.75, 5.0], l: [0, 1.5, 0], shift: 0 }, // report: face on
  { p: [1.5, 3.4, 9.2], l: [0, 1.0, 0], shift: 0 }, // finale
]
const poseAt = (n: number) => POSES[Math.min(Math.max(n, 0), POSES.length - 1)] as Pose

// The camera never gets closer than needed to fit this much world width (keeps the tablet whole on phones)
const FIT_W = 5.4

const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

const smoother = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...extra })

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, pos: V3 = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material)
  m.position.set(...pos)
  if (material instanceof THREE.MeshStandardMaterial) {
    m.castShadow = true
    m.receiveShadow = true
  }
  return m
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

function radialTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

// ---------- Screen: crossfades the screenshots and counts up the report numbers ----------
function drawStats(ctx: CanvasRenderingContext2D, t: number) {
  const e = 1 - Math.pow(1 - smooth(STATS_COUNT[0], STATS_COUNT[1], t), 3)
  ctx.font = '800 33px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  for (const s of STATS) {
    ctx.fillStyle = '#101f34' // card colour: hides the number in the screenshot
    ctx.fillRect(s.x - 8, 232, 250, 52)
    ctx.fillStyle = '#ffffff'
    const v = s.value * e
    const text = s.money
      ? `₱${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : String(Math.round(v))
    ctx.fillText(text, s.x, 269)
  }
}

function drawScreen(ctx: CanvasRenderingContext2D, imgs: HTMLImageElement[], t: number) {
  ctx.globalAlpha = 1
  ctx.fillStyle = '#0b1623'
  ctx.fillRect(0, 0, SW, SH)
  FADES.forEach(([a, b], i) => {
    const img = imgs[i]
    if (!img || !img.complete || img.naturalWidth === 0) return
    const alpha = i === 0 ? 1 : smooth(a, b, t)
    if (alpha <= 0) return
    ctx.globalAlpha = alpha
    ctx.drawImage(img, 0, 0, SW, SH)
    if (i === 5) drawStats(ctx, t)
  })
  ctx.globalAlpha = 1
}

function makeReceiptTexture() {
  const c = document.createElement('canvas')
  c.width = 320
  c.height = 744
  const g = c.getContext('2d')!
  const oy = 370 // text sits at the bottom of the strip, next to the printer slot
  g.fillStyle = '#fbfaf6'
  g.fillRect(0, 0, 320, 744)
  g.fillStyle = '#14141f'
  g.textAlign = 'center'
  g.font = '800 30px "Plus Jakarta Sans", sans-serif'
  g.fillText('KaPOS', 160, 64 + oy)
  g.font = '15px Consolas, Menlo, monospace'
  g.fillText('Official Receipt', 160, 92 + oy)
  g.fillText('Order #22 · DINE-IN', 160, 114 + oy)
  const dash = (y: number) => {
    g.setLineDash([5, 4])
    g.strokeStyle = '#14141f'
    g.beginPath()
    g.moveTo(24, y)
    g.lineTo(296, y)
    g.stroke()
  }
  const row = (l: string, r: string, y: number, bold = false) => {
    g.font = `${bold ? '700 ' : ''}16px Consolas, Menlo, monospace`
    g.textAlign = 'left'
    g.fillText(l, 24, y)
    g.textAlign = 'right'
    g.fillText(r, 296, y)
  }
  dash(138 + oy)
  row('1 × 1 Slice Pizza', '₱38.00', 168 + oy)
  row('1 × Cappuccino', '₱65.00', 194 + oy)
  dash(214 + oy)
  row('Total', '₱103.00', 244 + oy, true)
  row('Cash', '₱200.00', 270 + oy)
  row('Change', '₱97.00', 296 + oy)
  g.textAlign = 'center'
  g.font = '15px Consolas, Menlo, monospace'
  g.fillText('Thank you!', 160, 344 + oy)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ---------- Props ----------
function makePizza() {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(0, -0.62)
  s.lineTo(0.42, 0.34)
  s.quadraticCurveTo(0, 0.5, -0.42, 0.34)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 16,
  })
  geo.center()
  g.add(mesh(geo, mat(0xf3c34f, { roughness: 0.5 })))
  const crust = mesh(new THREE.CapsuleGeometry(0.06, 0.74, 6, 12), mat(0xd9892b), [0, 0.46, 0])
  crust.rotation.z = Math.PI / 2
  g.add(crust)
  for (const [x, y] of [[0, 0.16], [-0.15, -0.14], [0.16, -0.12]] as [number, number][]) {
    const pep = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 18), mat(0xb23a2a), [x, y, 0.065])
    pep.rotation.x = Math.PI / 2
    g.add(pep)
  }
  return g
}

function makeCup() {
  const g = new THREE.Group()
  const china = mat(0xf4f1ec, { roughness: 0.3 })
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.03, 32), china, [0, 0.015, 0]))
  g.add(mesh(new THREE.CylinderGeometry(0.27, 0.19, 0.26, 32), china, [0, 0.16, 0]))
  const coffee = mesh(new THREE.CircleGeometry(0.245, 32), mat(0x5b3a29, { roughness: 0.4 }), [0, 0.288, 0])
  coffee.rotation.x = -Math.PI / 2
  const foam = mesh(new THREE.CircleGeometry(0.2, 32), mat(0xe9d3b0, { roughness: 0.6 }), [0, 0.292, 0])
  foam.rotation.x = -Math.PI / 2
  const handle = mesh(new THREE.TorusGeometry(0.09, 0.025, 10, 20, Math.PI), china, [0.29, 0.17, 0])
  handle.rotation.z = -Math.PI / 2
  g.add(coffee, foam, handle)
  return g
}

function makePlant(scale = 1) {
  const g = new THREE.Group()
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.5, 10), mat(0xb4552d, { flatShading: true }), [0, 0.25, 0]))
  const leaf = mat(0x2f9e5b, { flatShading: true })
  for (let n = 0; n < 8; n++) {
    const a = n * 2.4
    g.add(
      mesh(new THREE.IcosahedronGeometry(0.2 + (n % 3) * 0.05, 0), leaf, [
        Math.cos(a) * 0.2,
        0.75 + n * 0.11,
        Math.sin(a) * 0.2,
      ])
    )
  }
  g.scale.setScalar(scale)
  return g
}

// timeRef holds story time t (0..CHAPTERS), written by the page on every scroll
export default function TabletScene({ timeRef }: { timeRef: MutableRefObject<number> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true)
      return
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const k = reduce ? 0 : 1 // multiplies every idle animation
    const small = window.innerWidth < 768

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(BG)
    scene.fog = new THREE.Fog(BG, 14, 38)
    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100)

    const pmrem = new THREE.PMREMGenerator(renderer)
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    scene.environment = envTex
    scene.environmentIntensity = 0.35

    // ---------- Lighting: soft key, warm and cool rims ----------
    scene.add(new THREE.HemisphereLight(0x9fb8e0, 0x0a0f18, 0.5))
    const key = new THREE.SpotLight(0xfff1dc, 230, 24, 0.6, 0.8, 2)
    key.position.set(-2, 7, 7)
    key.target.position.set(0, 1.2, 0)
    key.castShadow = true
    key.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024)
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.02
    scene.add(key, key.target)
    const goldRim = new THREE.DirectionalLight(GOLD, 1.7)
    goldRim.position.set(-6, 4, -6)
    scene.add(goldRim)
    const blueRim = new THREE.DirectionalLight(0x6f9bff, 1.4)
    blueRim.position.set(6, 5, -5)
    scene.add(blueRim)
    const screenGlow = new THREE.PointLight(0x9fc0ff, 7, 7)
    screenGlow.position.set(0, 1.6, 1.4)
    scene.add(screenGlow)

    const tickers: ((time: number, t: number) => void)[] = []

    // ---------- Floor with soft pools of light ----------
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(60, 64),
      new THREE.MeshStandardMaterial({ color: 0x0f1826, roughness: 0.5, metalness: 0.25 })
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    const pool = (color: number, size: number, opacity: number, x: number, z: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({
          map: radialTexture(),
          color,
          transparent: true,
          opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        })
      )
      m.rotation.x = -Math.PI / 2
      m.position.set(x, 0.004, z)
      scene.add(m)
    }
    pool(GOLD, 11, 0.3, 0, 0.3)
    pool(0x5b8cff, 9, 0.22, -1.8, -1.6)

    // Soft blue aura right behind the tablet so the screen stands out from the dark room
    const haloMat = new THREE.MeshBasicMaterial({
      map: radialTexture(),
      color: 0x5b8cff,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    })
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.5), haloMat)
    halo.position.set(0, TABLET_Y + 0.2, -1.0)
    scene.add(halo)

    // ---------- The tablet ----------
    const screenCanvas = document.createElement('canvas')
    screenCanvas.width = SW
    screenCanvas.height = SH
    const sctx = screenCanvas.getContext('2d')!
    sctx.imageSmoothingQuality = 'high'
    const screenTex = new THREE.CanvasTexture(screenCanvas)
    screenTex.colorSpace = THREE.SRGBColorSpace
    screenTex.anisotropy = renderer.capabilities.getMaxAnisotropy()

    let dirty = true
    let lastKey = -1
    const imgs = IMAGES.map((src) => {
      const im = new Image()
      im.decoding = 'async'
      im.onload = () => {
        dirty = true
      }
      im.src = src
      return im
    })
    void document.fonts.load('800 33px "Plus Jakarta Sans"').then(() => {
      dirty = true
    })

    const bodyW = SCREEN_W + BEZEL * 2
    const bodyH = SCREEN_H + BEZEL * 2
    const bevel = 0.03
    const depth = 0.09
    const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(bodyW - bevel * 2, bodyH - bevel * 2, 0.16), {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 5,
      curveSegments: 28,
    })
    bodyGeo.center()
    const front = depth / 2 + bevel

    const tablet = new THREE.Group()
    tablet.position.set(0, TABLET_Y, 0)
    tablet.rotation.x = TILT
    scene.add(tablet)

    const metal = mat(0x23262f, { metalness: 0.9, roughness: 0.28 })
    tablet.add(mesh(bodyGeo, metal))

    const bezel = new THREE.Mesh(
      new THREE.ShapeGeometry(roundedRect(SCREEN_W + 0.1, SCREEN_H + 0.1, 0.08)),
      new THREE.MeshBasicMaterial({ color: 0x05070b })
    )
    bezel.position.z = front + 0.0005
    tablet.add(bezel)

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
      new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })
    )
    screen.position.z = front + 0.001
    tablet.add(screen)

    // Gold frame around the glass: faint all the time, flashes whenever the screen changes
    const frameShape = roundedRect(SCREEN_W + 0.16, SCREEN_H + 0.16, 0.12)
    frameShape.holes.push(roundedRect(SCREEN_W + 0.02, SCREEN_H + 0.02, 0.06))
    const frameMat = new THREE.MeshBasicMaterial({
      color: GOLD,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
    const frameGlow = new THREE.Mesh(new THREE.ShapeGeometry(frameShape), frameMat)
    frameGlow.position.z = front + 0.0015
    tablet.add(frameGlow)

    // Moving reflection across the glass
    const glareCanvas = document.createElement('canvas')
    glareCanvas.width = 1024
    glareCanvas.height = 512
    const gg = glareCanvas.getContext('2d')!
    const gGrad = gg.createLinearGradient(380, 0, 640, 512)
    gGrad.addColorStop(0, 'rgba(255,255,255,0)')
    gGrad.addColorStop(0.5, 'rgba(255,255,255,0.14)')
    gGrad.addColorStop(1, 'rgba(255,255,255,0)')
    gg.fillStyle = gGrad
    gg.fillRect(0, 0, 1024, 512)
    const glareTex = new THREE.CanvasTexture(glareCanvas)
    glareTex.wrapS = THREE.RepeatWrapping
    const glare = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
      new THREE.MeshBasicMaterial({
        map: glareTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    )
    glare.position.z = front + 0.002
    tablet.add(glare)

    const camDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.03, 20),
      new THREE.MeshBasicMaterial({ color: 0x0e1320 })
    )
    camDot.position.set(0, SCREEN_H / 2 + BEZEL * 0.55, front + 0.0015)
    tablet.add(camDot)

    // Tap ripples on the screen: a soft disc, an expanding ring and a bright dot
    const taps = TAPS.map((tap) => {
      const g = new THREE.Group()
      g.position.set((tap.u - 0.5) * SCREEN_W, (0.5 - tap.v) * SCREEN_H, front + 0.004)
      const base = { color: GOLD, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }
      const ringMat = new THREE.MeshBasicMaterial(base)
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), ringMat)
      const discMat = new THREE.MeshBasicMaterial(base)
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), discMat)
      const dotMat = new THREE.MeshBasicMaterial({ ...base, color: 0xffffff })
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), dotMat)
      g.add(disc, ring, dot)
      tablet.add(g)
      return { ...tap, ring, ringMat, disc, discMat, dotMat }
    })

    tablet.updateMatrixWorld(true)

    // Stand: base plate, front lip and a rear strut
    const stand = mat(0x2c303b, { metalness: 0.8, roughness: 0.35 })
    const base = new THREE.ExtrudeGeometry(roundedRect(3.0, 1.8, 0.22), {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 3,
    })
    base.rotateX(-Math.PI / 2)
    scene.add(mesh(base, stand, [0, 0.0, -0.4]))
    scene.add(mesh(new THREE.BoxGeometry(3.8, 0.16, 0.16), stand, [0, 0.2, 0.28]))
    const strutTop = tablet.localToWorld(new THREE.Vector3(0, -0.45, -0.1))
    const strutBottom = new THREE.Vector3(0, 0.08, -1.1)
    const strut = mesh(new THREE.BoxGeometry(0.34, 0.07, strutTop.distanceTo(strutBottom)), stand)
    strut.position.copy(strutTop).add(strutBottom).multiplyScalar(0.5)
    strut.lookAt(strutBottom)
    scene.add(strut)

    tickers.push((_, t) => {
      glareTex.offset.x = (t / CHAPTERS - 0.5) * 0.7

      // Frame, aura and glow flash around every screen change
      let glow = 0
      for (const c of PULSES) glow = Math.max(glow, 1 - smooth(0, 0.2, Math.abs(t - c)))
      frameMat.opacity = 0.25 + 0.75 * glow
      haloMat.opacity = 0.3 + 0.3 * glow
      screenGlow.intensity = 7 + 9 * glow

      taps.forEach((tp) => {
        const x = (t - tp.from) / (tp.to - tp.from)
        if (x <= 0 || x >= 1) {
          tp.ringMat.opacity = 0
          tp.discMat.opacity = 0
          tp.dotMat.opacity = 0
          return
        }
        tp.ring.scale.setScalar(0.1 + x * 0.55)
        tp.ringMat.opacity = (1 - x) * 0.95
        tp.disc.scale.setScalar(0.1 + x * 0.3)
        tp.discMat.opacity = (1 - x) * 0.4
        tp.dotMat.opacity = Math.min(1, x * 6) * (1 - x)
      })
    })

    // ---------- Dishes that pop out of the screen, above the item that was tapped ----------
    const pizza = makePizza()
    pizza.position.set((U_PIZZA - 0.5) * SCREEN_W, 3.4, 0.25)
    scene.add(pizza)
    const latte = makeCup()
    latte.position.set((U_CUP - 0.5) * SCREEN_W, 3.3, 0.25)
    scene.add(latte)
    tickers.push((time, t) => {
      const out = 1 - smooth(3.1, 3.22, t)
      pizza.scale.setScalar(Math.max(smooth(2.4, 2.55, t) * out, 0.0001))
      pizza.rotation.set(-0.5, time * 0.8 * k, 0.15)
      pizza.position.y = 3.4 + Math.sin(time * 1.4) * 0.06 * k
      latte.scale.setScalar(Math.max(smooth(2.7, 2.85, t) * out * 1.2, 0.0001))
      latte.rotation.set(0.35, time * 0.6 * k, 0)
      latte.position.y = 3.3 + Math.sin(time * 1.2 + 1) * 0.05 * k
    })

    // A coffee cup resting on the desk, with steam
    const deskCup = makeCup()
    deskCup.position.set(-2.4, 0, 2.0)
    deskCup.scale.setScalar(0.8)
    scene.add(deskCup)
    const steam = [0, 1, 2].map((n) => {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false })
      )
      scene.add(s)
      return { s, o: n / 3 }
    })
    tickers.push((time) => {
      steam.forEach(({ s, o }) => {
        const f = (time * 0.4 * k + o) % 1
        s.position.set(-2.4 + Math.sin(time + o * 6) * 0.05 * k, 0.4 + f * 0.9, 2.0)
        ;(s.material as THREE.MeshBasicMaterial).opacity = 0.3 * (1 - f)
      })
    })

    // ---------- Charge: printer, receipt, cash, coins, check mark ----------
    const printer = new THREE.Group()
    printer.position.set(3.2, 0, 0.9)
    printer.rotation.y = -0.55
    scene.add(printer)
    printer.add(mesh(new THREE.BoxGeometry(1.05, 0.5, 0.8), mat(0x1b1f29, { metalness: 0.5, roughness: 0.45 }), [0, 0.25, 0]))
    printer.add(mesh(new THREE.BoxGeometry(1.0, 0.06, 0.78), mat(GOLD, { metalness: 0.6, roughness: 0.35 }), [0, 0.53, 0]))
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.012, 0.05), new THREE.MeshBasicMaterial({ color: 0x05070b }))
    slot.position.set(0, 0.563, 0.05)
    printer.add(slot)
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }))
    led.position.set(0.4, 0.45, 0.401)
    printer.add(led)

    const receiptTex = makeReceiptTexture()
    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.645, 1.5).translate(0, 0.75, 0),
      new THREE.MeshStandardMaterial({
        map: receiptTex,
        roughness: 0.9,
        side: THREE.DoubleSide,
        emissive: 0xffffff,
        emissiveMap: receiptTex,
        emissiveIntensity: 0.12,
      })
    )
    paper.rotation.x = -0.08
    printer.add(paper)

    const cash = new THREE.Group()
    cash.position.set(1.7, 0, 2.2)
    cash.rotation.y = 0.3
    scene.add(cash)
    const billGeo = new THREE.BoxGeometry(0.62, 0.012, 0.28)
    const billMat = mat(0x4ac36f, { roughness: 0.8 })
    for (let i = 0; i < 5; i++) {
      const b = mesh(billGeo, billMat, [0.01 * i, 0.007 + i * 0.0125, 0.01 * (i % 2)])
      b.rotation.y = (i - 2) * 0.06
      cash.add(b)
    }
    const flying = mesh(billGeo, billMat)
    scene.add(flying)

    const coins = new THREE.Group()
    coins.position.set(2.5, 0, 2.15)
    scene.add(coins)
    const coinGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.018, 20)
    const coinMat = mat(GOLD, { metalness: 0.8, roughness: 0.3 })
    for (let i = 0; i < 6; i++) coins.add(mesh(coinGeo, coinMat, [0, 0.009 + i * 0.019, 0]))
    for (let i = 0; i < 3; i++) coins.add(mesh(coinGeo, coinMat, [0.18, 0.009 + i * 0.019, 0.06]))

    const badge = new THREE.Group()
    badge.add(new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ color: 0x22c55e })))
    const wMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.01), wMat)
    c1.position.set(-0.09, -0.04, 0.01)
    c1.rotation.z = -Math.PI / 4
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.01), wMat)
    c2.position.set(0.05, 0.02, 0.01)
    c2.rotation.z = Math.PI / 4
    badge.add(c1, c2)
    badge.position.set(3.2, 2.9, 1.0)
    scene.add(badge)

    const stackTop = new THREE.Vector3(1.7, 0.07, 2.2)
    tickers.push((time, t) => {
      // Receipt feeds out of the slot (the lower part stays hidden inside the printer)
      const g = smooth(3.74, 3.98, t)
      paper.position.set(0, 0.565 - 1.5 + 1.5 * g, 0.05)
      led.scale.setScalar(1 + Math.sin(time * 6) * 0.3 * k)
      // A bill slides onto the stack
      const slide = smooth(3.4, 3.6, t)
      flying.scale.setScalar(Math.max(smooth(3.3, 3.4, t), 0.0001))
      flying.position.set(
        stackTop.x + (1 - slide) * 0.9,
        stackTop.y + (1 - slide) * 1.3,
        stackTop.z + (1 - slide) * 0.4
      )
      flying.rotation.set(0, 0.3 + (1 - slide) * 0.5, (1 - slide) * 0.5)
      coins.scale.setScalar(Math.max(smooth(3.8, 3.88, t), 0.0001))
      badge.scale.setScalar(Math.max(smooth(3.78, 3.86, t) * (1 - smooth(4.2, 4.35, t)), 0.0001))
      badge.position.y = 2.9 + Math.sin(time * 2) * 0.05 * k
      badge.lookAt(camera.position)
    })

    // ---------- Report: a skyline of bars rises behind the tablet ----------
    // Behind the tablet (not beside it) so the page text never covers it, on either side.
    const bars = new THREE.Group()
    bars.position.set(0, 0, -2.6)
    scene.add(bars)
    const barData = [1.5, 2.4, 2.0, 3.4, 3.0, 4.4, 5.6].map((h, i) => {
      const geo = new THREE.BoxGeometry(0.6, 1, 0.6)
      geo.translate(0, 0.5, 0)
      const b = mesh(
        geo,
        mat(GOLD, { roughness: 0.35, metalness: 0.3, emissive: GOLD, emissiveIntensity: 0.18 }),
        [(i - 3) * 0.95, 0, 0]
      )
      b.scale.y = 0.001
      bars.add(b)
      return { b, h }
    })
    tickers.push((_, t) => {
      barData.forEach(({ b, h }, i) => {
        b.scale.y = Math.max(smooth(4.4 + i * 0.05, 4.75 + i * 0.05, t) * h, 0.001)
      })
    })

    const plantA = makePlant(1.6)
    plantA.position.set(4.3, 0, -1.8)
    scene.add(plantA)
    const plantB = makePlant(1.2)
    plantB.position.set(5.6, 0, -0.4)
    scene.add(plantB)

    // ---------- Floating dust ----------
    const dustN = small ? 200 : 420
    const dpos = new Float32Array(dustN * 3)
    for (let i = 0; i < dustN; i++) {
      dpos.set([(Math.random() - 0.5) * 16, Math.random() * 6, (Math.random() - 0.5) * 12], i * 3)
    }
    const dustGeo = new THREE.BufferGeometry()
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3))
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: 0xffd9b0, size: 0.04, transparent: true, opacity: 0.45, depthWrite: false })
    )
    scene.add(dust)
    tickers.push((time) => {
      dust.rotation.y = Math.sin(time * 0.05) * 0.05 * k
      dust.position.y = Math.sin(time * 0.3) * 0.12 * k
    })

    // ---------- Camera ----------
    const camPos = new THREE.Vector3()
    const camLook = new THREE.Vector3()
    const tmp = new THREE.Vector3()
    const dir = new THREE.Vector3()
    const view = { w: 1, h: 1 }

    const resize = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      view.w = w
      view.h = h
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.fov = w / h < 0.8 ? 70 : w / h < 1.2 ? 56 : 46
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    // Critically damped spring: no sudden speed changes, so wheel notches glide instead of jerking
    let current = 0
    let vel = 0
    const SETTLE = 0.45 // seconds to catch up with the scroll; higher = softer
    const follow = (target: number, dt: number) => {
      const omega = 2 / SETTLE
      const x = omega * dt
      const damp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
      const change = current - target
      const temp = (vel + omega * change) * dt
      vel = (vel - omega * temp) * damp
      return target + (change + temp) * damp
    }

    // If frames run slow, lower the render resolution a step at a time (never below 1x)
    let pixelRatio = renderer.getPixelRatio()
    let frameCount = 0
    let measured = 0
    let spent = 0

    let last = performance.now()
    let raf = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const raw = (now - last) / 1000
      const dt = Math.min(raw, 0.05)
      last = now
      const target = THREE.MathUtils.clamp(timeRef.current, 0, CHAPTERS)
      if (reduce) {
        current = target
      } else {
        current = follow(target, dt)
      }

      // Each chapter glides from the previous pose during its first part, then holds still
      const i = Math.min(Math.floor(current), CHAPTERS - 1)
      const e = i === 0 ? 1 : smoother(0, 0.7, current - i)
      const from = poseAt(i - 1)
      const to = poseAt(i)
      camPos.set(...from.p).lerp(tmp.set(...to.p), e)
      camLook.set(...from.l).lerp(tmp.set(...to.l), e)
      camPos.y += Math.sin(e * Math.PI) * 0.3 // small arc while travelling
      // Slow sway so the shot is never frozen, even while a chapter holds
      camPos.x += Math.sin((now / 1000) * 0.35) * 0.1 * k
      camPos.y += Math.cos((now / 1000) * 0.27) * 0.05 * k

      // On narrow screens pull back just enough to keep the whole tablet in frame
      dir.copy(camPos).sub(camLook)
      const dist = dir.length()
      const need = FIT_W / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect)
      if (need > dist) camPos.copy(camLook).addScaledVector(dir, need / dist)

      camera.position.copy(camPos)
      camera.lookAt(camLook)

      // Frame the scene away from the text: sideways in the hero on wide screens,
      // and a little upward everywhere to leave room for the caption at the bottom.
      const sx = camera.aspect >= 1.2 ? THREE.MathUtils.lerp(from.shift, to.shift, e) : 0
      const lift = camera.aspect < 0.8 ? 0.15 : camera.aspect < 1.2 ? 0.1 : 0.05
      camera.setViewOffset(view.w, view.h, -sx * view.w, lift * view.h, view.w, view.h)

      // Only repaint the screen texture when a fade or the counters actually changed
      let stepKey = 0
      FADES.forEach(([a, b], n) => {
        if (n > 0) stepKey = stepKey * 61 + Math.round(smooth(a, b, current) * 60)
      })
      stepKey = stepKey * 61 + Math.round(smooth(STATS_COUNT[0], STATS_COUNT[1], current) * 60)
      if (dirty || stepKey !== lastKey) {
        drawScreen(sctx, imgs, current)
        screenTex.needsUpdate = true
        lastKey = stepKey
        dirty = false
      }

      tickers.forEach((fn) => fn(now / 1000, current))
      renderer.render(scene, camera)

      frameCount++
      if (frameCount > 90 && !reduce) {
        spent += raw
        measured++
        if (measured === 45) {
          if (spent / measured > 0.026 && pixelRatio > 1) {
            pixelRatio = Math.max(1, pixelRatio - 0.25)
            renderer.setPixelRatio(pixelRatio)
            renderer.setSize(view.w, view.h, false)
          }
          spent = 0
          measured = 0
        }
      }
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose()
          const ms = Array.isArray(o.material) ? o.material : [o.material]
          ms.forEach((m) => {
            ;(m as THREE.MeshBasicMaterial).map?.dispose()
            m.dispose()
          })
        }
        if (o instanceof THREE.SpotLight) o.shadow.map?.dispose()
      })
      screenTex.dispose()
      glareTex.dispose()
      receiptTex.dispose()
      envTex.dispose()
      renderer.dispose()
    }
  }, [timeRef])

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 bg-[radial-gradient(circle_at_50%_35%,#16294a,#0b1623_70%)]" />
      {!failed && <canvas ref={canvasRef} aria-hidden="true" className="fixed inset-0 h-full w-full" />}
    </>
  )
}
