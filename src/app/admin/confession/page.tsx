import { AdminSectionsNav } from '@/components/admin/AdminSectionsNav'
import { ConfessionManagementSection } from '@/components/admin/ConfessionManagementSection'
import { requireAdmin } from '@/lib/require-admin'

export default async function AdminConfessionPage() {
  await requireAdmin()

  return (
    <main className="garden-page min-h-screen px-5 pb-16 pt-12 text-ivory-50 md:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Site administration</p>
        <h1 className="mt-3 font-serif text-4xl">Confession</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-lavender-300">
          Edit the published confession or prepare a draft before publishing.
        </p>
        <AdminSectionsNav />
        <ConfessionManagementSection />
      </div>
    </main>
  )
}
