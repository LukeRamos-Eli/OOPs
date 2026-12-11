import { useEffect, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  ReceiptText,
  Store,
  Sun,
  User,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { useTheme } from '../lib/theme'

const nav: { label: string; to: string; icon: LucideIcon; adminOnly?: boolean }[] = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, adminOnly: true },
  { label: 'Reports', to: '/admin/reports', icon: ChartNoAxesCombined, adminOnly: true },
  { label: 'Users', to: '/admin/users', icon: Users, adminOnly: true },
  { label: 'Inventory', to: '/admin/inventory', icon: Package, adminOnly: true },
  { label: 'POS', to: '/pos', icon: Store },
  { label: 'Transactions', to: '/transactions', icon: ReceiptText },
  { label: 'Menu', to: '/admin/menu', icon: Utensils, adminOnly: true },
]

const base =
  'flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left text-[15px] font-semibold transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
const on = 'bg-brand text-navy shadow-[0_6px_16px_rgba(255,181,46,0.25)] hover:brightness-105 active:brightness-95'
const off = 'text-white hover:bg-white/10 active:bg-white/15'

const iconProps = { size: 22, strokeWidth: 2, 'aria-hidden': true, className: 'shrink-0' } as const

/* Decorative curves + leaf, drawn in SVG (no image assets needed) */
function SidebarDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* golden arc under the logo */}
     <svg viewBox="0 0 232 110" preserveAspectRatio="none" className="absolute left-0 top-7 h-28 w-full">
        <path d="M-2 52 C60 96 170 96 234 10" fill="none" stroke="#FFB52E" strokeWidth="2" strokeLinecap="round" />
      </svg>

      {/* leaf illustration, lower right */}
      <svg viewBox="0 0 160 230" className="absolute -right-6 bottom-28 h-60 w-44">
        <defs>
          <path id="kapos-leaf" d="M0 0C15 -22 50 -22 72 0C50 22 15 22 0 0Z" />
        </defs>
        <g fill="#9fc0e8" fillOpacity="0.12" stroke="#9fc0e8" strokeOpacity="0.1">
          <path d="M112 228 C102 170 110 100 96 24" fill="none" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.16" />
          <use href="#kapos-leaf" transform="translate(96 30) rotate(-98) scale(1.1)" />
          <use href="#kapos-leaf" transform="translate(101 88) rotate(-152) scale(0.95)" />
          <use href="#kapos-leaf" transform="translate(104 112) rotate(-32) scale(1.05)" />
          <use href="#kapos-leaf" transform="translate(107 152) rotate(-172) scale(1.2)" />
          <use href="#kapos-leaf" transform="translate(109 180) rotate(-14)" />
        </g>
      </svg>

      {/* soft light-blue arc behind the profile area */}
      <svg viewBox="0 0 232 150" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-36 w-full">
        <path d="M0 70 C40 20 130 10 232 38 L232 150 L0 150 Z" fill="#ffffff" fillOpacity="0.035" />
        <path d="M0 70 C40 20 130 10 232 38" fill="none" stroke="#3a6aa8" strokeOpacity="0.7" strokeWidth="2" />
      </svg>
    </div>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const { session, role } = useAuth()
  const { theme, toggle } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const links = nav.filter((n) => !n.adminOnly || role === 'admin')

  useEffect(() => {
    if (!confirmLogout) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !signingOut) setConfirmLogout(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [confirmLogout, signingOut])

  async function handleLogout() {
    setSigningOut(true)
    try {
      await supabase.auth.signOut()
    } finally {
      setSigningOut(false)
      setConfirmLogout(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-page lg:h-screen lg:flex-row">
      <header className="sticky top-0 z-30 flex items-center justify-between bg-navy px-4 py-3 text-white shadow-md lg:hidden">
       <div className="flex items-center">
  <img src="/kapos-logo-light.png" alt="KaPOS" className="block h-10 w-auto select-none sm:h-11" />
</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggle}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 text-white transition-all hover:bg-white/10 active:bg-white/15 active:scale-95"
          >
            {theme === 'dark' ? <Sun size={18} strokeWidth={2.2} aria-hidden="true" /> : <Moon size={18} strokeWidth={2.2} aria-hidden="true" />}
          </button>
          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 text-white transition-all hover:bg-white/10 active:bg-white/15 active:scale-95"
          >
            {menuOpen ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-navy/60 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col gap-2 overflow-y-auto bg-[linear-gradient(180deg,#0a3259_0%,#062849_45%,#05223f_100%)] p-4 text-white transition-transform duration-200 lg:relative lg:z-auto lg:w-58 lg:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarDecor />

       <div className="relative z-10 mx-2 mb-8 flex">
  <img src="/kapos-logo-light.png" alt="KaPOS" className="block h-auto w-36 select-none lg:w-32 xl:w-36" />
</div>
        {links.map(({ label, to, icon: Icon }) =>
          to ? (
            <NavLink
              key={label}
              to={to}
              end
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => `relative z-10 ${base} ${isActive ? on : off}`}
            >
              <Icon {...iconProps} />
              {label}
            </NavLink>
          ) : (
            <button key={label} type="button" className={`relative z-10 ${base} ${off}`}>
              <Icon {...iconProps} />
              {label}
            </button>
          )
        )}

        <div className="relative z-10 mt-auto flex flex-col gap-4 px-1 pt-6">
          <p className="px-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#E6EFF7]/60">
            Account
          </p>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-[#9aa8b8]">
              <User size={28} strokeWidth={2} fill="currentColor" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 text-xs">
              <p className="text-xs font-bold leading-tight text-white [overflow-wrap:anywhere]">
                {session?.user.email}
              </p>
              <p className="capitalize text-[#E6EFF7]/70">{role}</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggle}
            className="flex h-11 items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-3.5 text-sm font-semibold text-white transition-all hover:bg-white/10 active:bg-white/15 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span className="flex items-center gap-2.5">
              {theme === 'dark' ? (
                <Moon size={17} strokeWidth={2} aria-hidden="true" className="text-brand" />
              ) : (
                <Sun size={17} strokeWidth={2} aria-hidden="true" className="text-brand" />
              )}
              {theme === 'dark' ? 'Dark mode' : 'Light mode'}
            </span>
            <span
              aria-hidden="true"
              className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${
                theme === 'dark' ? 'bg-brand' : 'bg-white/25'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full shadow-sm transition-transform ${
                  theme === 'dark' ? 'translate-x-4 bg-[#062849]' : 'translate-x-0 bg-[#ffffff]'
                }`}
              />
            </span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="flex h-12 items-center justify-center gap-2.5 rounded-2xl border-2 border-[#2f5f9e] text-sm font-semibold text-white transition-all hover:bg-white/10 active:bg-white/15 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <LogOut size={18} strokeWidth={2} aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 lg:overflow-y-auto">{children}</main>

      {confirmLogout && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          onClick={() => !signingOut && setConfirmLogout(false)}
          className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-panel flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-peach text-[#b23b06]">
                <LogOut size={20} strokeWidth={2.2} aria-hidden="true" />
              </span>
              <div>
                <h2 id="logout-confirm-title" className="text-lg font-extrabold text-navy">
                  Log out of KaPOS?
                </h2>
                <p className="text-sm text-muted">
                  You will need to sign in again to continue.
                </p>
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                disabled={signingOut}
                className="h-12 flex-1 rounded-xl border border-[#d9dee7] font-semibold text-navy transition-all hover:bg-[#f0f2f5] active:bg-[#e3e7ee] active:scale-[0.97] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="h-12 flex-1 rounded-xl bg-brand text-sm font-extrabold uppercase tracking-wider text-navy transition-all hover:brightness-110 active:brightness-90 active:scale-[0.97] disabled:opacity-60"
              >
                {signingOut ? 'Logging out…' : 'Log out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}