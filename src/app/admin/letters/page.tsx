import { AdminSectionsNav } from '@/components/admin/AdminSectionsNav'
import { LetterManagementSection } from '@/components/admin/LetterManagementSection'
import { requireAdmin } from '@/lib/require-admin'

export default async function AdminLettersPage() {
  await requireAdmin()

  return (
    <main className="garden-page min-h-screen px-5 pb-16 pt-12 text-ivory-50 md:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Site administration</p>
        <h1 className="mt-3 font-serif text-4xl">Letters</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-lavender-300">
          Manage the letters that are available on the site.
        </p>
        <AdminSectionsNav />
        <LetterManagementSection />
      </div>
    </main>
  )
}
