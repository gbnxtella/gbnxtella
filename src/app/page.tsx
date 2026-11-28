'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowDown, ArrowUpRight, Camera, Gift, Heart, Mail } from 'lucide-react'
import { Navigation } from '@/components/shared/Navigation'
import { FlowerAnimation } from '@/components/home/FlowerAnimation'
import { TulipStems } from '@/components/home/TulipStems'
import { hasSeenEntrance } from '@/components/entrance/entrance-session'

const destinations = [
  { href: '/letters', label: 'The letters', detail: 'Words I wanted you to keep', icon: Mail },
  { href: '/confession', label: 'My confession', detail: 'One thing I need you to know', icon: Heart },
  { href: '/photobooth', label: 'The photo booth', detail: 'Make a little memory', icon: Camera },
]

export default function HomePage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!hasSeenEntrance()) {
      router.replace('/entrance')
      return
    }
    setReady(true)
  }, [router])

  if (!ready) return null

  return (
    <main className="garden-page relative min-h-screen overflow-hidden text-ivory-50">
      <FlowerAnimation />
      <Navigation />

      <section className="relative z-10 mx-auto grid min-h-[calc(100svh-72px)] max-w-7xl items-center gap-2 px-5 pb-10 pt-28 md:px-8 lg:grid-cols-[1.15fr_.85fr]">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
          className="order-2 relative z-10 py-8 lg:order-1 lg:py-0"
        >
          <p className="mb-5 font-handwritten text-4xl text-gold-400 md:text-5xl">For Ella, with all my heart</p>
          <h1 className="max-w-3xl font-serif text-[clamp(2.25rem,6.3vw,6rem)] leading-[.98] tracking-[-.025em] text-ivory-50">
            My favorite place is wherever you are.
          </h1>
          <p className="mt-7 max-w-[42rem] text-lg leading-8 text-lavender-300 md:text-xl">
            I gathered a few thoughts, a little music, and a place for our memories. This world begins with you.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href="/letters" className="group inline-flex items-center gap-3 rounded-full bg-gold-400 px-7 py-3.5 font-bold text-plum-900 shadow-[0_12px_30px_rgba(214,181,109,.2)] transition hover:-translate-y-0.5 hover:bg-[#e8d4a2]">
              Open the letters <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
            <Link href="/confession" className="rounded-full border border-lavender-300/40 px-6 py-3 text-sm font-semibold text-ivory-50 transition hover:border-gold-400 hover:text-gold-400">
              Read the confession
            </Link>
            <button
              type="button"
              onClick={() => router.push('/entrance?replay=1')}
              className="inline-flex items-center gap-2 rounded-full border border-gold-400/35 px-5 py-3 text-sm font-semibold text-gold-400 transition hover:border-gold-400 hover:bg-gold-400/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-400"
            >
              <Gift className="h-4 w-4" aria-hidden="true" />
              Replay the surprise
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 1, delay: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          className="order-1 relative mx-auto flex h-[min(36svh,280px)] w-full max-w-[560px] items-center justify-center lg:order-2 lg:h-[min(74vh,660px)]"
          aria-label="Three tulips rising from an emerald garden"
        >
          <div className="absolute bottom-4 left-1/2 h-24 w-[82%] -translate-x-1/2 rounded-[50%] bg-emerald-700/25 blur-2xl" aria-hidden="true" />
          <div className="tulip-stem relative z-10 h-full w-full max-w-[500px]">
            <TulipStems />
          </div>
          <span className="absolute right-[8%] top-[24%] h-2 w-2 rounded-full bg-gold-400 shadow-[0_0_16px_rgba(214,181,109,.65)]" aria-hidden="true" />
          <span className="absolute left-[13%] top-[45%] h-1.5 w-1.5 rounded-full bg-lavender-300 shadow-[0_0_13px_rgba(201,182,228,.6)]" aria-hidden="true" />
          <span className="absolute bottom-[25%] right-[21%] h-1.5 w-1.5 rounded-full bg-gold-400 shadow-[0_0_13px_rgba(214,181,109,.6)]" aria-hidden="true" />
          <p className="absolute bottom-2 right-5 font-handwritten text-4xl text-gold-400/90">you make life bloom</p>
          <button
            type="button"
            onClick={() => router.push('/secret')}
            className="group absolute right-[17%] top-[32%] z-20 grid h-11 w-11 place-items-center rounded-full text-gold-400 opacity-0 transition hover:bg-plum-900/70 hover:opacity-100 focus:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
            aria-label="Open a hidden surprise"
            title="A hidden surprise"
          >
            <Heart className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </motion.div>
      </section>

      <section className="relative z-10 mx-auto max-w-7xl px-5 pb-14 md:px-8">
        <div className="section-rule mb-6" />
        <div className="grid gap-1 md:grid-cols-3 md:gap-8">
          {destinations.map(({ href, label, detail, icon: Icon }) => (
            <Link key={href} href={href} className="group flex items-center gap-4 py-4 text-ivory-50 transition-colors hover:text-gold-400">
              <Icon className="h-5 w-5 shrink-0 text-emerald-700 transition-colors group-hover:text-gold-400" strokeWidth={1.6} />
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-xl">{label}</span>
                <span className="mt-0.5 block text-sm text-lavender-300/75">{detail}</span>
              </span>
              <ArrowDown className="h-4 w-4 -rotate-45 text-gold-400/70 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </Link>
          ))}
        </div>
      </section>
    </main>
  )
}
