import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// The photo fades into the cream background as it goes left (alpha mask)
const fade = 'linear-gradient(90deg, transparent 0%, rgba(0,0,0,.35) 24%, rgba(0,0,0,.9) 58%, #000 100%)'
// Soft navy tint (top/bottom) so the photo sits in the KaPOS palette
const shade =
  'linear-gradient(180deg, rgba(6,40,73,.28) 0%, rgba(6,40,73,0) 32%, rgba(6,40,73,0) 66%, rgba(6,40,73,.34) 100%)'
// Cream wash across the photo, strongest where it meets the form
const wash = 'linear-gradient(90deg, rgba(255,248,237,.55) 0%, rgba(255,248,237,.12) 38%, rgba(255,248,237,0) 70%)'

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#062849]'
const navLink = `rounded-full bg-white/70 px-4 py-2 text-sm font-bold text-[#062849] shadow-[0_1px_6px_rgba(6,40,73,0.12)] transition-all hover:bg-white hover:shadow-[0_2px_10px_rgba(6,40,73,0.18)] active:scale-[0.97] sm:text-base ${focusRing}`

const fieldBox =
  'group flex h-16 items-center gap-3 rounded-2xl bg-white px-4 shadow-[0_2px_10px_rgba(6,40,73,0.08)] transition-shadow hover:shadow-[0_2px_14px_rgba(6,40,73,0.14)] focus-within:shadow-[0_0_0_3px_#FFB52E,0_0_0_7px_rgba(255,181,46,0.28)]'
const fieldBoxError = 'shadow-[0_0_0_2px_rgba(180,35,24,0.6)] hover:shadow-[0_0_0_2px_rgba(180,35,24,0.6)]'
const fieldIcon = 'h-5 w-5 flex-none text-[#062849]/45 transition-colors group-focus-within:text-[#062849]'
const fieldLabel = 'block text-xs leading-none text-[#102C4A]/60 group-focus-within:text-[#062849]'
const fieldInput =
  'login-input mt-1 w-full bg-transparent text-[15px] font-semibold text-[#102C4A] outline-none placeholder:text-[#102C4A]/40 read-only:opacity-70'

// Entrance and idle motion. Both stop for people who prefer reduced motion.
const motionCss = `
@keyframes kl-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes kl-float { 0%, 100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-8px) rotate(-1deg); } }
.kl-rise { animation: kl-rise .6s cubic-bezier(.2,.7,.2,1) both; animation-delay: var(--d, 0ms); }
.kl-float { animation: kl-float 7s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .kl-rise, .kl-float { animation: none; } }
`

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

// Say what to do, not what the server said
function friendlyError(e: { message: string; status?: number }) {
  if (e.status === 429) return 'Too many attempts. Wait a minute, then try again.'
  if (/invalid login credentials/i.test(e.message)) return 'That email and password don’t match. Check them and try again.'
  if (/email not confirmed/i.test(e.message)) return 'This email isn’t confirmed yet. Ask your manager to check your account.'
  return e.message
}

// The sliding food photo. Four tiles (photo, mirrored, photo, mirrored) share edge pixels,
// so the loop has no visible seam; the track slides one period (50%) and restarts.
function PhotoTrack() {
  return (
    <>
      <div className="kapos-track flex h-full w-[400%] motion-reduce:animate-none">
        {[false, true, false, true].map((flipped, i) => (
          <img
            key={i}
            src="/login-food.jpg"
            alt=""
            className={`h-full w-1/4 flex-none object-cover object-center saturate-[0.95] ${flipped ? '-scale-x-100' : ''}`}
          />
        ))}
      </div>
      <div className="absolute inset-0" style={{ background: shade }} />
    </>
  )
}

function ReceiptRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? 'font-bold' : ''}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

type ReceiptData = {
  order: string
  kind: string
  items: [string, string][]
  total: string
  cash: string
  change: string
}

const RECEIPTS: ReceiptData[] = [
  {
    order: '#22',
    kind: 'Dine-in',
    items: [
      ['1 × Slice Pizza', '₱38.00'],
      ['1 × Cappuccino', '₱65.00'],
    ],
    total: '₱103.00',
    cash: '₱200.00',
    change: '₱97.00',
  },
  {
    order: '#23',
    kind: 'Takeout',
    items: [
      ['1 × French Fries', '₱45.00'],
      ['1 × Hotsilog', '₱85.00'],
    ],
    total: '₱130.00',
    cash: '₱150.00',
    change: '₱20.00',
  },
  {
    order: '#24',
    kind: 'Dine-in',
    items: [
      ['2 × Cappuccino', '₱130.00'],
      ['1 × Slice Pizza', '₱38.00'],
    ],
    total: '₱168.00',
    cash: '₱200.00',
    change: '₱32.00',
  },
]

// Where each receipt sits over the photo (desktop). Later ones overlap earlier ones.
const receiptSpots = ['right-[7%] top-[10%] rotate-3', 'right-[26%] top-[35%] -rotate-2', 'right-[10%] bottom-[9%] rotate-1']

function Receipt({ data }: { data: ReceiptData }) {
  return (
    <div className="w-56 rounded-2xl bg-[#FBFAF6] p-4 text-[#14141f] shadow-[0_24px_60px_rgba(6,40,73,0.35)]">
      <div className="flex items-center justify-between">
        <span className="text-sm font-extrabold">KaPOS</span>
        <span className="rounded-full bg-[#22c55e]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#15803d]">Paid</span>
      </div>
      <p className="mt-1 font-mono text-[11px] text-[#14141f]/60">
        Order {data.order} · {data.kind}
      </p>
      <div className="my-2.5 border-t border-dashed border-[#14141f]/30" />
      <dl className="space-y-1 font-mono text-[11px]">
        {data.items.map(([label, value]) => (
          <ReceiptRow key={label} label={label} value={value} />
        ))}
      </dl>
      <div className="my-2.5 border-t border-dashed border-[#14141f]/30" />
      <dl className="space-y-1 font-mono text-[11px]">
        <ReceiptRow label="Total" value={data.total} strong />
        <ReceiptRow label="Cash" value={data.cash} />
        <ReceiptRow label="Change" value={data.change} />
      </dl>
    </div>
  )
}

type LoginProps = {
  onRequestStart: () => void
  onRequestFailed: () => void
  onSuccessAnimationComplete: () => void
}

export default function Login({ onRequestStart, onRequestFailed, onSuccessAnimationComplete }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [error, setError] = useState('')
  const [phase, setPhase] = useState<'idle' | 'loading' | 'success'>('idle')
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(
    () => () => {
      if (successTimer.current) clearTimeout(successTimer.current)
    },
    []
  )

  useEffect(() => {
    if (!helpOpen) return
    const onKey = (e: { key: string }) => {
      if (e.key === 'Escape') setHelpOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [helpOpen])

  function fail(message: string) {
    setError(message)
    setPhase('idle')
    onRequestFailed()
    // Put the cursor back where the fix happens, with the old password selected for retyping
    requestAnimationFrame(() => passwordRef.current?.select())
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (phase !== 'idle') return
    setPhase('loading')
    setError('')
    onRequestStart()
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {
        fail(friendlyError(error))
        return
      }

      setPhase('success')
      const successDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 650
      successTimer.current = setTimeout(() => {
        successTimer.current = null
        onSuccessAnimationComplete()
      }, successDelay)
    } catch {
      fail('We could not connect. Check your connection and try again.')
    }
  }

  const busy = phase !== 'idle'
  const invalid = error ? true : undefined

  return (
    <div className="login-light min-h-dvh bg-[#FFF8ED] text-[#102C4A]">
      <style>{motionCss}</style>

      <div className="relative min-h-dvh overflow-hidden">
        {/* Photo, right side only (desktop). The mask lives on this static wrapper; only the inner track moves. */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 hidden w-[63%] overflow-hidden lg:block"
          style={{ WebkitMaskImage: fade, maskImage: fade }}
        >
          <PhotoTrack />
          <div className="absolute inset-0" style={{ background: wash }} />
        </div>

        {/* Header, form, footer */}
        <div className="relative z-10 flex min-h-dvh flex-col">
          <header className="flex flex-wrap items-center gap-x-8 gap-y-3 px-6 pt-6 sm:px-12 sm:pt-9 lg:px-16">
            <Link to="/" aria-label="KaPOS home" className={`flex items-center ${focusRing}`}>
              <img src="/kapos-logo.png" alt="KaPOS" className="h-auto w-32 select-none sm:w-44 lg:w-52 xl:w-56" />
            </Link>
            <nav aria-label="Login page" className="flex items-center gap-2 sm:gap-3">
              <Link to="/how-it-works" className={navLink}>
                How it works
              </Link>
              <button
                type="button"
                onClick={() => setHelpOpen((o) => !o)}
                aria-expanded={helpOpen}
                aria-controls="login-help"
                className={navLink}
              >
                Help
              </button>
            </nav>
          </header>

          {/* Small screens: a slice of the photo on top, since the full photo panel is desktop-only */}
          <div aria-hidden="true" className="relative mx-6 mt-6 h-36 overflow-hidden rounded-3xl sm:mx-12 sm:h-48 lg:hidden">
            <PhotoTrack />
          </div>

          <main className="flex flex-1 items-center px-6 pb-10 pt-8 sm:px-12 lg:px-16 xl:px-24">
            <form onSubmit={handleSubmit} className="w-full max-w-[28rem]">
              <div className="kl-rise" style={delay(0)}>
                <p className="text-sm font-bold text-[#062849]/60">Welcome back</p>
                <h1 className="mb-3 mt-2 text-5xl font-extrabold leading-[1.1] text-[#062849] sm:text-6xl">
                  Log in<span className="text-[#FFB52E]">.</span>
                </h1>
                <p className="text-[15px] text-[#102C4A]/75">Use the account your manager set up for you.</p>
              </div>

              {helpOpen && (
                <p
                  id="login-help"
                  className="mt-5 rounded-2xl bg-white px-5 py-4 text-[15px] leading-relaxed text-[#102C4A]/85 shadow-[0_2px_10px_rgba(6,40,73,0.08)]"
                >
                  Accounts are created by your manager, so they’re the person to ask if you can’t log in or have
                  forgotten your password.
                </p>
              )}

              <div className="mt-8 flex flex-col gap-4">
                <div className={`kl-rise ${fieldBox} ${error ? fieldBoxError : ''}`} style={delay(80)}>
                  <svg className={fieldIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="3" />
                    <path d="m4 8 8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <div className="min-w-0 flex-1">
                    <label htmlFor="email" className={fieldLabel}>
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="name@email.com"
                      value={email}
                      readOnly={busy}
                      aria-invalid={invalid}
                      aria-describedby={error ? 'login-error' : undefined}
                      onChange={(e) => setEmail(e.target.value)}
                      className={fieldInput}
                    />
                  </div>
                </div>

                <div className={`kl-rise ${fieldBox} ${error ? fieldBoxError : ''}`} style={delay(150)}>
                  <svg className={fieldIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="4" y="10" width="16" height="10" rx="3" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" strokeLinecap="round" />
                  </svg>
                  <div className="min-w-0 flex-1">
                    <label htmlFor="password" className={fieldLabel}>
                      Password
                    </label>
                    <input
                      ref={passwordRef}
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      placeholder="Password"
                      value={password}
                      readOnly={busy}
                      aria-invalid={invalid}
                      aria-describedby={error ? 'login-error' : undefined}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState('CapsLock'))}
                      onBlur={() => setCapsLock(false)}
                      className={fieldInput}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className={`-mr-1 flex h-11 w-11 flex-none items-center justify-center rounded-xl transition-all hover:bg-[#E6EFF7] active:scale-95 active:bg-[#d3e2f0] ${focusRing}`}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#062849" strokeWidth="2" aria-hidden="true">
                      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
                      <circle cx="12" cy="12" r="3" />
                      {showPassword && <path d="M3 3l18 18" />}
                    </svg>
                  </button>
                </div>
              </div>

              <div className="min-h-6" role="status">
                {capsLock && <p className="mt-3 text-sm font-medium text-[#102C4A]/75">Caps Lock is on.</p>}
              </div>

              {error && (
                <p id="login-error" role="alert" className="mt-2 text-sm font-medium text-[#b42318]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                aria-busy={phase === 'loading'}
                style={delay(220)}
                className={`kl-rise group relative mt-6 flex h-14 w-full items-center justify-center overflow-hidden rounded-full bg-[#FFB52E] text-base font-extrabold text-[#062849] shadow-[0_10px_30px_rgba(255,165,43,0.4)] transition-all hover:bg-[#FFA52B] active:brightness-95 active:scale-[0.97] disabled:cursor-default ${focusRing} ${
                  phase === 'loading' ? 'opacity-80' : ''
                }`}
              >
                {phase === 'idle' && (
                  <span className="login-button-label flex items-center gap-2">
                    Log in
                    <svg
                      className="h-5 w-5 transition-transform group-hover:translate-x-0.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      aria-hidden="true"
                    >
                      <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                )}
                {phase === 'loading' && (
                  <span aria-hidden="true" className="login-button-state">
                    <span className="login-spinner h-5 w-5 rounded-full border-[3px] border-[#062849]/20 border-t-[#062849]" />
                  </span>
                )}
                {phase === 'success' && (
                  <span aria-hidden="true" className="login-button-state">
                    <svg className="login-check h-6 w-6" viewBox="0 0 24 24" fill="none">
                      <path d="m5 12.5 4.5 4.5L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                )}
                <span className="sr-only">
                  {phase === 'loading' ? 'Signing in…' : phase === 'success' ? 'Signed in' : 'Log in'}
                </span>
              </button>
            </form>
          </main>

          <footer className="px-6 pb-6 text-sm text-[#102C4A]/55 sm:px-12 lg:px-16">
            © {new Date().getFullYear()} KaPOS
          </footer>
        </div>

        {/* Receipts floating over the photo (desktop) */}
        {RECEIPTS.map((data, i) => (
          <div
            key={data.order}
            aria-hidden="true"
            className={`pointer-events-none absolute z-[5] hidden lg:block ${receiptSpots[i] ?? ''}`}
          >
            <div className="kl-float" style={{ animationDelay: `${-i * 2.3}s` }}>
              <Receipt data={data} />
            </div>
          </div>
        ))}

      </div>
    </div>
  )
}