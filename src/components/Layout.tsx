import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  ChartNoAxesCombined,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Package,
  ReceiptText,
  Store,
  User,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

const nav: { label: string; to: string; icon: LucideIcon; adminOnly?: boolean }[] = [
  { label: 'POS', to: '/pos', icon: Store },
  { label: 'Transactions', to: '/transactions', icon: ReceiptText },
  { label: 'Menu', to: '/admin/menu', icon: Utensils, adminOnly: true },
  { label: 'Inventory', to: '/admin/inventory', icon: Package, adminOnly: true },
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, adminOnly: true },
  { label: 'Reports', to: '/admin/reports', icon: ChartNoAxesCombined, adminOnly: true },
  { label: 'Users', to: '/admin/users', icon: Users, adminOnly: true },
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
      <svg viewBox="0 0 232 110" preserveAspectRatio="none" className="absolute left-0 top-0 h-28 w-full">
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
  const [menuOpen, setMenuOpen] = useState(false)
  const links = nav.filter((n) => !n.adminOnly || role === 'admin')

  return (
    <div className="flex min-h-screen flex-col bg-page lg:h-screen lg:flex-row">
      <header className="sticky top-0 z-30 flex items-center justify-between bg-navy px-4 py-3 text-white shadow-md lg:hidden">
        <div className="flex items-center gap-3 text-lg font-extrabold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-navy">
            K
          </span>
          KaPOS
        </div>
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

        <div className="relative z-10 mx-2 mb-8 mt-2 flex items-center gap-3 text-2xl font-extrabold">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-xl text-navy">
            K
          </span>
          KaPOS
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
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-[#9aa8b8]">
              <User size={28} strokeWidth={2} fill="currentColor" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 text-xs">
              <p className="truncate text-sm font-bold text-white">{session?.user.email}</p>
              <p className="capitalize text-[#E6EFF7]/70">{role}</p>
            </div>
            <ChevronDown size={18} strokeWidth={2.25} aria-hidden="true" className="shrink-0 text-white" />
          </div>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="flex h-12 items-center justify-center gap-2.5 rounded-2xl border-2 border-[#2f5f9e] text-sm font-semibold text-white transition-all hover:bg-white/10 active:bg-white/15 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <LogOut size={18} strokeWidth={2} aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 lg:overflow-y-auto">{children}</main>
    </div>
  )
}