'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useReducedMotion } from 'framer-motion'
import { GiftBox, type GiftBoxPhase } from '@/components/entrance/GiftBox'
import { hasSeenEntrance, markEntranceSeen } from '@/components/entrance/entrance-session'

export default function EntrancePage() {
  const [phase, setPhase] = useState<GiftBoxPhase>('idle')
  const [ready, setReady] = useState(false)
  const router = useRouter()
  const reduceMotion = useReducedMotion() ?? false
  const openingRef = useRef(false)
  const finishedRef = useRef(false)
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
  }, [])

  const finish = useCallback(() => {
    if (finishedRef.current) return

    finishedRef.current = true
    openingRef.current = true
    clearTimers()
    markEntranceSeen()
    router.replace('/')
  }, [clearTimers, router])

  useEffect(() => {
    const replayRequested = new URLSearchParams(window.location.search).get('replay') === '1'
    if (hasSeenEntrance() && !replayRequested) {
      router.replace('/')
      return
    }

    setReady(true)
  }, [router])

  useEffect(() => clearTimers, [clearTimers])

  const open = useCallback(() => {
    if (openingRef.current || finishedRef.current) return

    openingRef.current = true
    setPhase('anticipation')

    if (reduceMotion) {
      setPhase('burst')
      timersRef.current = [setTimeout(finish, 180)]
      return
    }

    timersRef.current = [
      setTimeout(() => setPhase('burst'), 1450),
      setTimeout(finish, 2900),
    ]
  }, [finish, reduceMotion])

  if (!ready) return null

  return (
    <main className="garden-page relative flex min-h-screen items-center justify-center overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[linear-gradient(180deg,rgba(118,83,154,.2),transparent)]" aria-hidden="true" />
      <GiftBox phase={phase} onOpen={open} onSkip={finish} />
    </main>
  )
}
