'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowUpRight, MailOpen } from 'lucide-react'
import { Navigation } from '@/components/shared/Navigation'
import type { Letter } from '@/types'

const envelopeThemes: Record<Letter['theme'], string> = {
  garden: 'border-gold-400/25 bg-emerald-900/20',
  rose: 'border-pink-200/30 bg-pink-950/25',
  emerald: 'border-emerald-400/30 bg-emerald-950/35',
  ivory: 'border-gold-200/35 bg-ivory-50/10',
}

export function LettersExperience({ letters }: { letters: Letter[] }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const active = letters.find((letter) => letter.id === openId)

  useEffect(() => {
    if (!active) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenId(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [active])

  return (
    <main className="garden-page min-h-screen pb-20 text-ivory-50">
      <Navigation />
      <section className="mx-auto max-w-7xl px-5 pb-12 pt-32 md:px-8">
        <div className="mb-12 grid items-end gap-6 border-b border-gold-400/25 pb-8 md:grid-cols-[1fr_.7fr]">
          <div>
            <h1 className="font-serif text-5xl leading-[1.05] text-ivory-50 md:text-7xl">Letters for Ella</h1>
            <p className="mt-4 max-w-xl text-lg leading-8 text-lavender-300">A small archive of things I wanted you to know.</p>
          </div>
          <p className="max-w-sm text-sm leading-6 text-lavender-300/80 md:justify-self-end">
            Take your time. Each note is folded up here until you feel like opening it.
          </p>
        </div>

        {letters.length === 0 ? (
          <p className="rounded-xl border border-gold-400/20 px-5 py-8 text-lavender-300">
            There are no published letters just yet.
          </p>
        ) : (
          <div className="grid gap-14 lg:grid-cols-[.72fr_1.28fr] lg:gap-20">
            <div className="relative hidden min-h-[460px] lg:block" aria-hidden="true">
              <div className="absolute left-[12%] top-[15%] h-72 w-72 rounded-full border border-gold-400/20" />
              <div className="absolute left-[23%] top-[27%] grid h-48 w-48 place-items-center rounded-full border border-emerald-700/60 bg-emerald-800/25">
                <MailOpen className="h-16 w-16 text-gold-400/80" strokeWidth={0.8} />
              </div>
              <p className="absolute bottom-12 left-[12%] max-w-xs font-handwritten text-5xl leading-tight text-gold-400">
                a few words, saved for you
              </p>
            </div>

            <div className="space-y-5">
              {letters.map((letter, index) => (
                <motion.button
                  key={letter.id}
                  type="button"
                  onClick={() => setOpenId(letter.id)}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.06, duration: 0.45 }}
                  className={`envelope-face group relative flex min-h-44 w-full items-center justify-between gap-5 overflow-hidden rounded-xl border px-6 py-7 text-left shadow-[0_18px_38px_rgba(13,7,18,.2)] transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-[0_25px_48px_rgba(13,7,18,.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-400 md:px-9 ${envelopeThemes[letter.theme]}`}
                  aria-label={`Open ${letter.title}`}
                >
                  <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(145deg,rgba(255,247,237,.12),transparent_42%)]" aria-hidden="true" />
                  {letter.cover_image && (
                    <img
                      src={letter.cover_image}
                      alt=""
                      className="relative h-20 w-20 shrink-0 rounded-lg object-cover md:h-24 md:w-24"
                    />
                  )}
                  <span className="relative min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      {letter.display_date && <span className="font-handwritten text-2xl text-gold-400">{letter.display_date}</span>}
                      {letter.is_pinned && <span className="rounded-full border border-gold-400/45 px-2 py-0.5 text-[10px] uppercase tracking-[.14em] text-gold-300">Pinned</span>}
                      {letter.is_featured && <span className="rounded-full border border-emerald-300/35 px-2 py-0.5 text-[10px] uppercase tracking-[.14em] text-emerald-200">Featured</span>}
                    </span>
                    <span className="mt-1 block font-serif text-2xl leading-tight text-ivory-50 md:text-3xl">{letter.title}</span>
                    {letter.subtitle && <span className="mt-2 block text-sm leading-6 text-lavender-200">{letter.subtitle}</span>}
                    <span className="mt-3 block max-w-lg text-sm leading-6 text-ivory-50/80">{letter.preview}</span>
                  </span>
                  <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold-400/50 text-gold-400 transition-colors group-hover:bg-gold-400 group-hover:text-plum-900">
                    <ArrowUpRight className="h-5 w-5" />
                  </span>
                </motion.button>
              ))}
            </div>
          </div>
        )}
      </section>

      <AnimatePresence>
        {active && (
          <motion.div
            className="fixed inset-0 z-[60] flex items-end justify-center bg-plum-900/80 p-0 backdrop-blur-sm md:items-center md:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpenId(null)
            }}
          >
            <motion.article
              role="dialog"
              aria-modal="true"
              aria-labelledby="letter-title"
              aria-describedby="letter-content"
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="letter-paper max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[1.5rem] p-8 shadow-[0_32px_90px_rgba(13,7,18,.45)] md:rounded-[1.5rem] md:p-14"
            >
              <button
                type="button"
                onClick={() => setOpenId(null)}
                className="mb-12 inline-flex items-center gap-2 text-sm font-semibold text-purple-800/70 underline decoration-gold-400/60 underline-offset-4 hover:text-purple-800"
              >
                <ArrowLeft className="h-4 w-4" /> Back to the letters
              </button>
              {active.cover_image && (
                <img src={active.cover_image} alt="" className="mb-8 max-h-80 w-full rounded-xl object-cover" />
              )}
              {active.display_date && <p className="font-handwritten text-3xl text-emerald-700">{active.display_date}</p>}
              <h2 id="letter-title" className="mt-2 font-serif text-4xl leading-tight text-purple-800 md:text-5xl">{active.title}</h2>
              {active.subtitle && <p className="mt-4 font-serif text-lg leading-7 text-purple-800/70">{active.subtitle}</p>}
              <p id="letter-content" className="mt-8 whitespace-pre-line font-serif text-xl leading-[1.9] text-purple-800/85">{active.content}</p>
              <p className="mt-10 text-right font-handwritten text-4xl text-emerald-700">With all my affection</p>
            </motion.article>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
