'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, MailOpen } from 'lucide-react'
import { Navigation } from '@/components/shared/Navigation'
import type { Confession } from '@/types'

const themeStyles: Record<Confession['theme'], string> = {
  garden: 'border-gold-400/35 bg-emerald-800/35',
  rose: 'border-pink-200/35 bg-pink-950/35',
  emerald: 'border-emerald-300/35 bg-emerald-950/40',
  ivory: 'border-gold-200/40 bg-ivory-50/10',
}

export function ConfessionExperience({ confession }: { confession: Confession }) {
  const [opened, setOpened] = useState(false)
  const [revealed, setRevealed] = useState(false)

  return (
    <main className="garden-page min-h-screen px-5 pb-16 pt-28 text-ivory-50">
      <Navigation />
      <section className="mx-auto grid min-h-[75vh] max-w-6xl items-center">
        {!opened ? (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="grid items-center gap-12 md:grid-cols-[1fr_.8fr] md:gap-20">
            <div>
              <h1 className="max-w-xl font-serif text-5xl leading-[1.05] md:text-7xl">{confession.title}</h1>
              {confession.subtitle && <p className="mt-6 max-w-lg text-lg leading-8 text-lavender-300">{confession.subtitle}</p>}
              <button type="button" onClick={() => setOpened(true)} className="mt-8 rounded-full bg-gold-400 px-7 py-3.5 font-semibold text-purple-800 shadow-[0_12px_30px_rgba(13,7,18,.25)] transition hover:-translate-y-0.5 hover:bg-[#e8d4a2]">
                Open the sealed letter
              </button>
            </div>
            <button type="button" onClick={() => setOpened(true)} aria-label="Open the sealed letter" className={`group relative mx-auto grid aspect-[.9] w-full max-w-sm place-items-center rounded-[1.2rem] border shadow-[0_25px_60px_rgba(13,7,18,.26)] transition hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-gold-400 ${themeStyles[confession.theme]}`}>
              <span className="absolute inset-5 border border-gold-400/20" aria-hidden="true" />
              <MailOpen className="h-24 w-24 text-gold-400 transition-transform group-hover:scale-105" strokeWidth={0.8} />
              <span className="absolute bottom-10 font-handwritten text-4xl text-ivory-50">{confession.recipient_name}</span>
            </button>
          </motion.div>
        ) : (
          <motion.article initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="letter-paper mx-auto w-full max-w-3xl px-7 py-10 text-purple-800 shadow-[0_35px_100px_rgba(0,0,0,.35)] md:px-14 md:py-12">
            <p className="font-handwritten text-3xl text-emerald-700">For {confession.recipient_name}</p>
            {confession.display_date && <p className="mt-2 text-sm text-purple-800/65">{confession.display_date}</p>}
            <h1 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">{confession.title}</h1>
            {confession.subtitle && <p className="mt-4 font-serif text-lg leading-7 text-purple-800/70">{confession.subtitle}</p>}
            {revealed ? (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 whitespace-pre-line font-serif text-xl leading-[1.9]">{confession.content}</motion.p>
            ) : (
              <div className="mt-8">
                <motion.p className="whitespace-pre-line font-serif text-xl leading-[1.9] text-purple-800/90" initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 4.5, ease: 'easeOut' }} onAnimationComplete={() => setRevealed(true)}>
                  {confession.content}
                </motion.p>
              </div>
            )}
            {revealed && confession.signature && <p className="mt-8 text-right font-serif text-2xl text-emerald-700">{confession.signature}</p>}
            {revealed && confession.closing_message && <p className="mt-3 text-right font-handwritten text-3xl text-emerald-700">{confession.closing_message}</p>}
            {!revealed && <button type="button" onClick={() => setRevealed(true)} className="mt-6 flex items-center gap-2 text-sm font-semibold text-emerald-700">Skip the reveal <ArrowRight className="h-4 w-4" /></button>}
          </motion.article>
        )}
      </section>
    </main>
  )
}
