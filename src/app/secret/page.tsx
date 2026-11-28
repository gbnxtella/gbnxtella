'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Flower2 } from 'lucide-react'
import { Navigation } from '@/components/shared/Navigation'

export default function SecretPage() {
  const [opened, setOpened] = useState(false)
  return (
    <main className="garden-page min-h-screen px-5 pb-16 pt-28 text-ivory-50">
      <Navigation />
      <section className="mx-auto grid min-h-[75vh] max-w-6xl items-center">
        <motion.article initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="grid items-center gap-10 md:grid-cols-[.8fr_1fr] md:gap-16">
          <div className="relative mx-auto grid aspect-square w-full max-w-sm place-items-center rounded-full border border-gold-400/20 bg-emerald-800/25">
            <div className="absolute inset-[12%] rounded-full border border-emerald-700/60" />
            <Flower2 className="relative h-28 w-28 text-gold-400" strokeWidth={0.8} />
          </div>
          <div className="py-8 text-center md:text-left">
          {!opened ? (
            <>
              <h1 className="font-serif text-5xl leading-[1.05] md:text-6xl">You found the hidden flower.</h1>
              <p className="mt-5 max-w-lg text-lg leading-8 text-lavender-300">This one was left here for the part of you that is still curious.</p>
              <button type="button" onClick={() => setOpened(true)} className="mt-8 rounded-full border border-gold-400/70 px-7 py-3.5 font-semibold text-gold-400 transition hover:bg-gold-400 hover:text-purple-800">Open the secret note</button>
            </>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <h1 className="font-serif text-5xl leading-[1.05] md:text-6xl">You are my favorite surprise.</h1>
              <p className="mt-7 max-w-xl font-serif text-xl leading-9 text-pink-100">Thank you for being curious enough to find this. I hope you always remember that you are special, deeply valued, and worth the most careful kind of love.</p>
            </motion.div>
          )}
          </div>
        </motion.article>
      </section>
    </main>
  )
}
