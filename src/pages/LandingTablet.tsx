import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import TabletScene from '../components/landing/TabletScene'
import { CHAPTERS, TOTAL_WEIGHT, VIEW, progressAt, timeAt } from '../components/landing/timeline'

// How much scrolling each chapter gets, in viewport heights. Higher = slower story.
const SCROLL_PER_CHAPTER = 200

const STEPS = [
  {
    label: 'Order',
    time: VIEW.order,
    title: 'Every dish on one screen',
    body: 'Categories, search and photos share one order page, so the cashier finds any dish in a tap.',
  },
  {
    label: 'Pick',
    time: VIEW.pick,
    title: 'Tap a dish to add it',
    body: 'It lands in the cart right away, and dishes that run out are marked automatically.',
  },
  {
    label: 'Charge',
    time: VIEW.charge,
    title: 'Cash in, change out, receipt printed',
    body: 'KaPOS works out the change, shows the receipt and takes the ingredients out of stock.',
  },
  {
    label: 'Report',
    time: VIEW.report,
    title: 'Watch the sales add up',
    body: 'Daily sales, transactions, average order and items sold, ready to export as a CSV.',
  },
]

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
const primary = `inline-flex h-13 items-center justify-center rounded-full bg-brand px-8 text-base font-extrabold text-navy shadow-[0_10px_30px_rgba(255,181,46,0.35)] transition-all hover:brightness-95 active:scale-[0.97] ${focusRing}`
const secondary = `inline-flex h-13 items-center justify-center rounded-full border border-white/30 px-8 text-base font-semibold text-white transition-all hover:bg-white/10 active:scale-[0.97] ${focusRing}`

// 0 until the finale starts (t = 5), then 1 about 0.45 of a chapter later
const FINALE_IN = 'clamp(0, calc((var(--t, 0) - 5) * 2.2), 1)'

const goTo = (t: number) => {
  const max = document.documentElement.scrollHeight - window.innerHeight
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: progressAt(t) * max, behavior: calm ? 'auto' : 'smooth' })
}

// A short caption pinned to the bottom of the screen, so it never sits on top of the tablet.
// Swaps by crossfade as the story moves on.
function Panel({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <div
      className={`absolute inset-x-0 bottom-0 flex px-3 pb-3 transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none md:px-12 md:pb-10 ${
        on ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
      }`}
    >
      <article
        className={`relative w-full max-w-lg overflow-hidden rounded-2xl bg-navy/90 py-4 pl-6 pr-5 text-white ring-1 ring-white/10 md:py-6 md:pl-8 md:pr-8 ${
          on ? 'pointer-events-auto' : ''
        }`}
      >
        {children}
      </article>
    </div>
  )
}

// Fills as you scroll through the chapter, so you can see how much of the step is left
function Rule() {
  return (
    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-white/10">
      <span className="block h-full origin-top bg-brand" style={{ transform: 'scaleY(var(--f, 0))' }} />
    </span>
  )
}

export default function LandingTablet() {
  const timeRef = useRef(0) // story time for the 3D scene, 0..CHAPTERS
  const rootRef = useRef<HTMLDivElement>(null)
  const [chapter, setChapter] = useState(0)

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const t = max > 0 ? timeAt(window.scrollY / max) : 0
      timeRef.current = t
      const i = Math.min(Math.floor(t), CHAPTERS - 1)
      const root = rootRef.current
      if (root) {
        root.style.setProperty('--t', t.toFixed(3)) // story time
        root.style.setProperty('--f', (t - i).toFixed(3)) // progress inside this chapter
        root.style.setProperty('--total', (t / CHAPTERS).toFixed(3)) // progress through the page
      }
      setChapter(i)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const hero = chapter === 0
  const finale = chapter === CHAPTERS - 1

  return (
    <div ref={rootRef} className="bg-navy">
      <TabletScene timeRef={timeRef} />
      {/* Soft vignette only: the tablet itself stays at full brightness */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_50%_40%,transparent_45%,rgba(11,22,35,0.6)_100%)]"
      />

      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-30 h-[3px] bg-white/10">
        <div className="h-full origin-left bg-brand" style={{ transform: 'scaleX(var(--total, 0))' }} />
      </div>

      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 text-white md:px-12">
        <div className="flex items-center gap-3 text-xl font-extrabold">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-navy">K</span>
          KaPOS
        </div>
        <nav aria-label="Story steps" className="hidden items-center gap-1 md:flex">
          {STEPS.map((s, i) => {
            const current = chapter === i + 1
            return (
              <button
                key={s.label}
                type="button"
                onClick={() => goTo(s.time)}
                aria-current={current ? 'step' : undefined}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${focusRing} ${
                  current ? 'bg-white/15 text-white' : 'text-[#c9ccd6] hover:text-white'
                }`}
              >
                <span className={current ? 'text-brand' : 'text-white/40'}>{i + 1}</span>
                {s.label}
              </button>
            )
          })}
        </nav>
        <Link
          to="/login"
          className={`rounded-full bg-brand px-5 py-2.5 text-sm font-extrabold text-navy transition-all hover:brightness-95 active:scale-[0.97] ${focusRing}`}
        >
          Log in
        </Link>
      </header>

      {/* Scroll distance. The text lives in the fixed layer below, not in these sections. */}
      <div aria-hidden="true" style={{ height: `${TOTAL_WEIGHT * SCROLL_PER_CHAPTER + 100}svh` }} />

      <main className="pointer-events-none fixed inset-0 z-10">
        <div
          className={`absolute inset-0 flex items-end px-4 pb-4 transition-opacity duration-500 motion-reduce:transition-none md:items-center md:px-16 md:pb-0 ${
            hero ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            className={`max-w-xl rounded-3xl bg-navy/85 p-5 text-white md:bg-transparent md:p-0 ${
              hero ? 'pointer-events-auto' : ''
            }`}
          >
            <p className="text-sm font-bold text-brand">Point of sale for cafés and restaurants</p>
            <h1 className="mt-2 text-4xl font-extrabold leading-[1.05] md:text-7xl">
              The whole order, on one tablet<span className="text-brand">.</span>
            </h1>
            <p className="mt-4 text-base text-[#d4d7e2] md:mt-5 md:text-lg">
              Take the order, collect the cash, and watch the sales add up, all in KaPOS.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 md:mt-8">
              <Link to="/login" tabIndex={hero ? 0 : -1} className={primary}>
                Log in
              </Link>
              <button type="button" tabIndex={hero ? 0 : -1} onClick={() => goTo(VIEW.order)} className={secondary}>
                See how it works
              </button>
            </div>
          </div>
        </div>

        {/* Scroll cue, hero only */}
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-6 hidden flex-col items-center gap-1 text-sm font-semibold text-white/70 transition-opacity duration-500 md:flex ${
            hero ? 'opacity-100' : 'opacity-0'
          }`}
        >
          Scroll to follow an order
          <svg viewBox="0 0 24 24" className="h-5 w-5 motion-safe:animate-bounce" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {STEPS.map((s, i) => (
          <Panel key={s.label} on={chapter === i + 1}>
            <Rule />
            <p className="text-sm font-bold text-brand">
              Step {i + 1} of {STEPS.length}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold leading-tight md:text-3xl">{s.title}</h2>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-[#d4d7e2] md:text-base">{s.body}</p>
          </Panel>
        ))}

        {/* Closing card: tied directly to scroll, so it rises and fades in as the camera pulls back */}
        <div
          className="absolute inset-x-0 bottom-0 flex justify-center px-3 pb-3 md:px-12 md:pb-10"
          style={{ opacity: FINALE_IN, transform: `translateY(calc((1 - ${FINALE_IN}) * 28px))` }}
        >
          <article
            className={`w-full max-w-xl rounded-3xl border border-white/10 bg-navy/80 p-6 text-white md:p-8 ${
              finale ? 'pointer-events-auto' : ''
            }`}
          >
            <h2 className="text-3xl font-extrabold leading-tight md:text-4xl">Ready to run your shop with KaPOS?</h2>
            <p className="mt-3 text-base text-[#d4d7e2]">Accounts are created by your manager.</p>
            <div className="mt-6">
              <Link to="/login" tabIndex={finale ? 0 : -1} className={primary}>
                Log in
              </Link>
            </div>
          </article>
        </div>
      </main>
    </div>
  )
}