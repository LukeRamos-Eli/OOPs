import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// The photo fades into the cream background as it goes left (alpha mask, same technique as before)
const fade = 'linear-gradient(90deg, transparent 0%, rgba(0,0,0,.35) 24%, rgba(0,0,0,.9) 58%, #000 100%)'
// Soft navy tint (top/bottom) so the photo sits in the KaPOS palette
const shade =
  'linear-gradient(180deg, rgba(6,40,73,.28) 0%, rgba(6,40,73,0) 32%, rgba(6,40,73,0) 66%, rgba(6,40,73,.34) 100%)'
// Cream wash across the photo, strongest where it meets the form
const wash = 'linear-gradient(90deg, rgba(255,248,237,.55) 0%, rgba(255,248,237,.12) 38%, rgba(255,248,237,0) 70%)'

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#062849]'
const navLink = `font-semibold text-[#062849]/70 transition-colors hover:text-[#062849] ${focusRing}`

const fieldBox =
  'group relative flex h-15 flex-col justify-center rounded-2xl border-2 border-transparent bg-white px-5 pr-14 shadow-[0_2px_10px_rgba(6,40,73,0.08)] transition-shadow hover:shadow-[0_2px_14px_rgba(6,40,73,0.14)] focus-within:border-[#FFB52E] focus-within:shadow-[0_0_0_4px_rgba(255,181,46,0.28)]'
const fieldBoxError = 'border-[#b42318]/60'
const fieldLabel = 'text-xs leading-none text-[#102C4A]/60 group-focus-within:text-[#062849]'
const fieldInput =
  'login-input mt-1 w-full bg-transparent text-[15px] font-semibold text-[#102C4A] outline-none placeholder:text-[#102C4A]/40 read-only:opacity-70'

// Say what to do, not what the server said
function friendlyError(e: { message: string; status?: number }) {
  if (e.status === 429) return 'Too many attempts. Wait a minute, then try again.'
  if (/invalid login credentials/i.test(e.message)) return 'That email and password don’t match. Check them and try again.'
  if (/email not confirmed/i.test(e.message)) return 'This email isn’t confirmed yet. Ask your manager to check your account.'
  return e.message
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
    <div className="login-light min-h-dvh bg-[#FFF8ED]">
      <div className="relative flex min-h-dvh w-full flex-col overflow-hidden bg-[#FFF8ED] text-[#102C4A]">
        {/* Photo, right side only. The mask lives on this static wrapper; only the inner track moves. */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 hidden w-[63%] overflow-hidden lg:block"
          style={{ WebkitMaskImage: fade, maskImage: fade }}
        >
          {/*
            Four tiles: photo, mirrored photo, photo, mirrored photo. Mirrored neighbours
            share the same edge pixels, so there is no visible seam. The track slides one
            full period (two tiles = 50%) left to right, then restarts on an identical frame.
          */}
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
          <div className="absolute inset-0" style={{ background: wash }} />
        </div>

        {/* Top bar */}
        <header className="relative z-10 flex items-center gap-11 px-6 pt-8 sm:px-12 sm:pt-11 lg:px-16">
          <Link to="/" aria-label="KaPOS home" className={`flex items-center ${focusRing}`}>
            <img src="/kapos-logo.png" alt="KaPOS" className="h-auto w-32 select-none sm:w-36 lg:w-44 xl:w-52 2xl:w-56" />
          </Link>
          <Link to="/how-it-works" className={`hidden sm:inline ${navLink}`}>
            How it works
          </Link>
          <button
            type="button"
            onClick={() => setHelpOpen((o) => !o)}
            aria-expanded={helpOpen}
            aria-controls="login-help"
            className={`hidden sm:inline ${navLink}`}
          >
            Help
          </button>
        </header>

        {/* Form */}
        <main className="relative z-10 flex flex-1 items-center px-6 pb-28 pt-10 sm:px-12 lg:pl-28">
          <form onSubmit={handleSubmit} className="w-full max-w-[30rem]">
            <p className="text-sm font-bold text-[#062849]/60">Welcome back</p>
            <h1 className="mb-3.5 mt-2 text-5xl font-extrabold leading-[1.1] text-[#062849] sm:text-6xl">
              Log in<span className="text-[#FFB52E]">.</span>
            </h1>
            <p className="text-[15px] text-[#102C4A]/75">
              Need an account? <span className="font-bold text-[#062849]">Ask your manager.</span>
            </p>

            {helpOpen && (
              <p
                id="login-help"
                className="mt-5 rounded-2xl bg-white px-5 py-4 text-[15px] leading-relaxed text-[#102C4A]/85 shadow-[0_2px_10px_rgba(6,40,73,0.08)]"
              >
                Accounts are created by your manager, so they’re the person to ask if you can’t log in or have
                forgotten your password.
              </p>
            )}

            <div className="mt-9 flex flex-col gap-4">
              <div className={`${fieldBox} ${error ? fieldBoxError : ''}`}>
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

              <div className={`${fieldBox} ${error ? fieldBoxError : ''}`}>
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
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className={`absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl transition-all hover:bg-[#E6EFF7] active:scale-95 active:bg-[#d3e2f0] ${focusRing}`}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#062849"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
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
              className={`relative mt-6 flex h-14 w-full items-center justify-center overflow-hidden rounded-full bg-[#FFB52E] text-base font-extrabold text-[#062849] shadow-[0_10px_30px_rgba(255,165,43,0.4)] transition-all hover:bg-[#FFA52B] active:brightness-95 active:scale-[0.97] disabled:cursor-default ${focusRing} ${
                phase === 'loading' ? 'opacity-80' : ''
              }`}
            >
              {phase === 'idle' && <span className="login-button-label">Log in</span>}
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
      </div>
    </div>
  )
}import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// The photo fades into the cream background as it goes left (alpha mask, same technique as before)
const fade = 'linear-gradient(90deg, transparent 0%, rgba(0,0,0,.35) 24%, rgba(0,0,0,.9) 58%, #000 100%)'
// Soft navy tint (top/bottom) so the photo sits in the KaPOS palette
const shade =
  'linear-gradient(180deg, rgba(6,40,73,.28) 0%, rgba(6,40,73,0) 32%, rgba(6,40,73,0) 66%, rgba(6,40,73,.34) 100%)'
// Cream wash across the photo, strongest where it meets the form
const wash = 'linear-gradient(90deg, rgba(255,248,237,.55) 0%, rgba(255,248,237,.12) 38%, rgba(255,248,237,0) 70%)'

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#062849]'
const navLink = `font-semibold text-[#062849]/70 transition-colors hover:text-[#062849] ${focusRing}`

const fieldBox =
  'group relative flex h-15 flex-col justify-center rounded-2xl border-2 border-transparent bg-white px-5 pr-14 shadow-[0_2px_10px_rgba(6,40,73,0.08)] transition-shadow hover:shadow-[0_2px_14px_rgba(6,40,73,0.14)] focus-within:border-[#FFB52E] focus-within:shadow-[0_0_0_4px_rgba(255,181,46,0.28)]'
const fieldBoxError = 'border-[#b42318]/60'
const fieldLabel = 'text-xs leading-none text-[#102C4A]/60 group-focus-within:text-[#062849]'
const fieldInput =
  'login-input mt-1 w-full bg-transparent text-[15px] font-semibold text-[#102C4A] outline-none placeholder:text-[#102C4A]/40 read-only:opacity-70'

// Say what to do, not what the server said
function friendlyError(e: { message: string; status?: number }) {
  if (e.status === 429) return 'Too many attempts. Wait a minute, then try again.'
  if (/invalid login credentials/i.test(e.message)) return 'That email and password don’t match. Check them and try again.'
  if (/email not confirmed/i.test(e.message)) return 'This email isn’t confirmed yet. Ask your manager to check your account.'
  return e.message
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
    <div className="login-light min-h-dvh bg-[#FFF8ED]">
      <div className="relative flex min-h-dvh w-full flex-col overflow-hidden bg-[#FFF8ED] text-[#102C4A]">
        {/* Photo, right side only. The mask lives on this static wrapper; only the inner track moves. */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 hidden w-[63%] overflow-hidden lg:block"
          style={{ WebkitMaskImage: fade, maskImage: fade }}
        >
          {/*
            Four tiles: photo, mirrored photo, photo, mirrored photo. Mirrored neighbours
            share the same edge pixels, so there is no visible seam. The track slides one
            full period (two tiles = 50%) left to right, then restarts on an identical frame.
          */}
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
          <div className="absolute inset-0" style={{ background: wash }} />
        </div>

        {/* Top bar */}
        <header className="relative z-10 flex items-center gap-11 px-6 pt-8 sm:px-12 sm:pt-11 lg:px-16">
          <Link to="/" aria-label="KaPOS home" className={`flex items-center ${focusRing}`}>
            <img src="/kapos-logo.png" alt="KaPOS" className="h-auto w-32 select-none sm:w-36 lg:w-44 xl:w-52 2xl:w-56" />
          </Link>
          <Link to="/how-it-works" className={`hidden sm:inline ${navLink}`}>
            How it works
          </Link>
          <button
            type="button"
            onClick={() => setHelpOpen((o) => !o)}
            aria-expanded={helpOpen}
            aria-controls="login-help"
            className={`hidden sm:inline ${navLink}`}
          >
            Help
          </button>
        </header>

        {/* Form */}
        <main className="relative z-10 flex flex-1 items-center px-6 pb-28 pt-10 sm:px-12 lg:pl-28">
          <form onSubmit={handleSubmit} className="w-full max-w-[30rem]">
            <p className="text-sm font-bold text-[#062849]/60">Welcome back</p>
            <h1 className="mb-3.5 mt-2 text-5xl font-extrabold leading-[1.1] text-[#062849] sm:text-6xl">
              Log in<span className="text-[#FFB52E]">.</span>
            </h1>
            <p className="text-[15px] text-[#102C4A]/75">
              Need an account? <span className="font-bold text-[#062849]">Ask your manager.</span>
            </p>

            {helpOpen && (
              <p
                id="login-help"
                className="mt-5 rounded-2xl bg-white px-5 py-4 text-[15px] leading-relaxed text-[#102C4A]/85 shadow-[0_2px_10px_rgba(6,40,73,0.08)]"
              >
                Accounts are created by your manager, so they’re the person to ask if you can’t log in or have
                forgotten your password.
              </p>
            )}

            <div className="mt-9 flex flex-col gap-4">
              <div className={`${fieldBox} ${error ? fieldBoxError : ''}`}>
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

              <div className={`${fieldBox} ${error ? fieldBoxError : ''}`}>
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
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className={`absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl transition-all hover:bg-[#E6EFF7] active:scale-95 active:bg-[#d3e2f0] ${focusRing}`}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#062849"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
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
              className={`relative mt-6 flex h-14 w-full items-center justify-center overflow-hidden rounded-full bg-[#FFB52E] text-base font-extrabold text-[#062849] shadow-[0_10px_30px_rgba(255,165,43,0.4)] transition-all hover:bg-[#FFA52B] active:brightness-95 active:scale-[0.97] disabled:cursor-default ${focusRing} ${
                phase === 'loading' ? 'opacity-80' : ''
              }`}
            >
              {phase === 'idle' && <span className="login-button-label">Log in</span>}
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
      </div>
    </div>
  )
}