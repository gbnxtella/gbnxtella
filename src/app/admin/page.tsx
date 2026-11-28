import Link from 'next/link'
import { AdminSectionsNav } from '@/components/admin/AdminSectionsNav'
import { requireAdmin } from '@/lib/require-admin'

const cards = [
  {
    href: '/admin/letters',
    title: 'Letters',
    description: 'Review and manage the letters shown on the site.',
  },
  {
    href: '/admin/confession',
    title: 'Confession',
    description: 'Edit the published confession or prepare a draft.',
  },
  {
    href: '/admin/music',
    title: 'Spotify & music',
    description: 'Manage the owner connection, playlist, and homepage player.',
  },
]

export default async function AdminDashboardPage() {
  await requireAdmin()

  return (
    <main className="garden-page min-h-screen px-5 pb-16 pt-12 text-ivory-50 md:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Site administration</p>
        <h1 className="mt-3 font-serif text-4xl">Dashboard</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-lavender-300">
          Choose a section to manage the content and music shared across the site.
        </p>
        <AdminSectionsNav />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {cards.map(({ href, title, description }) => (
            <Link
              key={href}
              href={href}
              className="rounded-2xl border border-gold-400/20 bg-plum-900/60 p-6 transition-colors hover:border-gold-400/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
            >
              <h2 className="font-serif text-xl">{title}</h2>
              <p className="mt-3 text-sm leading-6 text-lavender-300">{description}</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  )
}
