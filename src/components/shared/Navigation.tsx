'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Flower2, Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface NavigationProps {
  className?: string
  visible?: boolean
}

const links = [
  { href: '/', label: 'The garden' },
  { href: '/letters', label: 'Letters' },
  { href: '/confession', label: 'Secret' },
  { href: '/photobooth', label: 'Photo booth' },
]

export function Navigation({ className, visible = true }: NavigationProps) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <nav id="site-navigation" aria-hidden={!visible} className={cn(
      'fixed inset-x-0 top-0 z-50 border-b border-gold-400/15 bg-plum-900/95 text-ivory-50 shadow-[0_8px_32px_rgba(13,7,18,.18)] backdrop-blur-md transition-[transform,opacity] duration-300 motion-reduce:transition-none',
      visible ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-full opacity-0',
      className,
    )}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-3.5 md:px-8">
        <Link href="/" className="group flex shrink-0 items-center gap-3" aria-label="For Ella, home">
          <span className="grid h-10 w-10 place-items-center text-gold-400 transition-transform group-hover:rotate-12">
            <Flower2 className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <span className="font-handwritten text-3xl leading-none text-ivory-50">Ella Nutella</span>
        </Link>
        <div className="hidden items-center gap-2 md:flex">
          {links.map(({ href, label }) => {
            const active = pathname === href
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                tabIndex={visible ? undefined : -1}
                className={cn(
                  'relative px-4 py-2 text-sm font-medium transition-colors after:absolute after:inset-x-4 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-gold-400 after:transition-transform',
                  active ? 'text-gold-400 after:scale-x-100' : 'text-lavender-300 hover:text-ivory-50 hover:after:scale-x-100'
                )}
              >
                {label}
              </Link>
            )
          })}
        </div>
        <button
          type="button"
          tabIndex={visible ? undefined : -1}
          className="grid h-11 w-11 place-items-center rounded-full border border-gold-400/30 text-gold-400 md:hidden"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {menuOpen && (
        <div className="border-t border-gold-400/15 bg-plum-900 px-5 py-3 shadow-[0_18px_28px_rgba(13,7,18,.25)] md:hidden">
          <div className="mx-auto grid max-w-7xl gap-1">
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? 'page' : undefined}
                tabIndex={visible ? undefined : -1}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  'border-b border-white/5 px-4 py-3 text-sm font-medium transition-colors last:border-b-0',
                  pathname === href ? 'text-gold-400' : 'text-lavender-300 hover:text-ivory-50'
                )}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  )
}
