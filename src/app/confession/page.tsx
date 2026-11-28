import { notFound } from 'next/navigation'
import { ConfessionExperience } from '@/components/confession/ConfessionExperience'
import { getPublishedConfession } from '@/services/confessions'

export const dynamic = 'force-dynamic'

export default async function ConfessionPage() {
  const confession = await getPublishedConfession()
  if (!confession) notFound()
  return <ConfessionExperience confession={confession} />
}
