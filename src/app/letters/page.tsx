import { LettersExperience } from '@/components/letters/LettersExperience'
import { getPublishedLetters } from '@/services/letters'

export const dynamic = 'force-dynamic'

export default async function LettersPage() {
  const letters = await getPublishedLetters()
  return <LettersExperience letters={letters} />
}
