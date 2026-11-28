'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { Gift, Sparkles } from 'lucide-react'
import styles from './GiftBox.module.css'

export type GiftBoxPhase = 'idle' | 'anticipation' | 'burst'

export interface GiftBoxProps {
  phase: GiftBoxPhase
  onOpen: () => void
  onSkip: () => void
}

const particles = Array.from({ length: 18 }, (_, index) => ({
  left: `${8 + ((index * 47) % 84)}%`,
  top: `${10 + ((index * 31) % 76)}%`,
  x: `${index % 2 === 0 ? '' : '-'}${34 + (index % 5) * 13}px`,
  y: `${index % 3 === 0 ? '-' : ''}${42 + (index % 4) * 18}px`,
  delay: (index % 6) * 0.035,
  rotation: `${(index % 2 === 0 ? 1 : -1) * (90 + (index % 5) * 42)}deg`,
}))

const ribbons = [
  { x: '-150px', y: '-64px', rotate: -115 },
  { x: '148px', y: '-96px', rotate: 120 },
  { x: '-116px', y: '102px', rotate: 74 },
  { x: '138px', y: '94px', rotate: -95 },
]

export function GiftBox({ phase, onOpen, onSkip }: GiftBoxProps) {
  const reduceMotion = useReducedMotion()
  const isOpening = phase !== 'idle'
  const isBursting = phase === 'burst'

  return (
    <div className={styles.experience}>
      <div className={styles.ambient} aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => (
          <motion.span
            key={index}
            className={styles.ambientSparkle}
            style={{ left: `${8 + ((index * 39) % 84)}%`, top: `${12 + ((index * 27) % 76)}%` }}
            animate={reduceMotion ? undefined : { y: [0, -8, 0], opacity: [0.2, 0.65, 0.2] }}
            transition={{ duration: 3 + (index % 3), repeat: Infinity, delay: index * 0.2 }}
          />
        ))}
      </div>

      <motion.div
        className={styles.content}
        animate={isBursting ? { opacity: 0, scale: reduceMotion ? 1 : 0.96, y: reduceMotion ? 0 : -8 } : { opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0.12 : 0.35, ease: 'easeOut' }}
      >
        <motion.button
          type="button"
          onClick={onOpen}
          disabled={isOpening}
          className={styles.giftButton}
          aria-label="Open your little surprise"
          aria-describedby="gift-box-instructions"
          whileHover={!reduceMotion && !isOpening ? { y: -5, scale: 1.025 } : undefined}
          whileTap={!reduceMotion && !isOpening ? { scale: 0.97 } : undefined}
        >
          <motion.span
            className={styles.boxGlow}
            animate={isOpening ? { opacity: isBursting ? 1 : 0.75, scale: isBursting ? 2.8 : 1.45 } : { opacity: 0.24, scale: 1 }}
            transition={{ duration: isBursting ? (reduceMotion ? 0.16 : 0.62) : 0.8, ease: 'easeOut' }}
          />
          <motion.span
            className={styles.giftBox}
            animate={
              isBursting
                ? { opacity: 0, scale: reduceMotion ? 0.92 : 0.6, y: reduceMotion ? 0 : 44, rotate: reduceMotion ? 0 : -12 }
                : phase === 'anticipation'
                  ? { x: reduceMotion ? 0 : [0, -5, 5, -4, 4, 0], y: 0, rotate: 0 }
                  : { x: 0, y: reduceMotion ? 0 : [0, -7, 0], rotate: 0, opacity: 1, scale: 1 }
            }
            transition={
              phase === 'anticipation'
                ? { duration: reduceMotion ? 0.1 : 0.75, repeat: reduceMotion ? 0 : Infinity, ease: 'easeInOut' }
                : phase === 'idle' && !reduceMotion
                  ? { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: reduceMotion ? 0.18 : 0.72, ease: [0.22, 0.8, 0.2, 1] }
            }
          >
            <span className={styles.boxBody}>
              <span className={styles.boxVerticalRibbon} />
              <span className={styles.boxHorizontalRibbon} />
              <Gift className={styles.giftIcon} strokeWidth={1.4} aria-hidden="true" />
            </span>
            <motion.span
              className={styles.boxLid}
              animate={
                isBursting
                  ? { y: reduceMotion ? -4 : -180, x: reduceMotion ? 0 : 54, rotate: reduceMotion ? 0 : 31, opacity: 0 }
                  : phase === 'anticipation'
                    ? { y: reduceMotion ? -1 : -12, rotate: reduceMotion ? 0 : [-1, 2, -1] }
                    : { y: 0, x: 0, rotate: 0, opacity: 1 }
              }
              transition={{
                duration: reduceMotion ? 0.12 : isBursting ? 0.7 : 0.75,
                repeat: phase === 'anticipation' && !reduceMotion ? Infinity : 0,
                ease: 'easeOut',
              }}
            >
              <span className={styles.lidRibbon} />
              <span className={styles.bow} aria-hidden="true" />
            </motion.span>
          </motion.span>
          <span className={styles.buttonSparkle} aria-hidden="true"><Sparkles size={18} /></span>
        </motion.button>

        <h1 className="mx-auto max-w-2xl font-serif text-4xl leading-tight text-white md:text-6xl">
          I have something special for you.
        </h1>
        <p id="gift-box-instructions" className="mx-auto mt-5 max-w-md text-base leading-7 text-lavender-300">
          A small world made with all my affection.
        </p>
        <button
          type="button"
          onClick={onOpen}
          disabled={isOpening}
          className="mt-8 rounded-full bg-gold-400 px-7 py-3.5 font-semibold text-purple-800 shadow-[0_12px_30px_rgba(13,7,18,.25)] transition hover:bg-[#e8d4a2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait"
        >
          {isOpening ? 'A little magic is on its way…' : 'Open your little surprise'}
        </button>
        <p className="sr-only" aria-live="polite">
          {phase === 'anticipation' ? 'Your surprise is opening.' : phase === 'burst' ? 'Your garden is being revealed.' : ''}
        </p>
      </motion.div>

      <motion.div
        className={styles.burstLight}
        aria-hidden="true"
        animate={isBursting ? { opacity: [0, 0.95, 0], scale: [0.15, 1.5, 2.5] } : { opacity: 0, scale: 0.15 }}
        transition={{ duration: reduceMotion ? 0.2 : 1.05, times: [0, 0.25, 1], ease: 'easeOut' }}
      />
      {particles.map((particle, index) => (
        <motion.span
          key={index}
          className={index % 3 === 0 ? styles.burstPetal : styles.burstSparkle}
          style={{ left: particle.left, top: particle.top }}
          aria-hidden="true"
          initial={false}
          animate={
            isBursting
              ? { x: reduceMotion ? 0 : particle.x, y: reduceMotion ? 0 : particle.y, opacity: [0, 1, 0], scale: [0.3, 1, 0.1], rotate: reduceMotion ? 0 : particle.rotation }
              : { x: 0, y: 0, opacity: 0, scale: 0.3, rotate: 0 }
          }
          transition={{ duration: reduceMotion ? 0.2 : 1.15, delay: reduceMotion ? 0 : particle.delay, ease: 'easeOut' }}
        />
      ))}
      {ribbons.map((ribbon, index) => (
        <motion.span
          key={`ribbon-${index}`}
          className={styles.flyingRibbon}
          style={{ top: '50%', left: '50%' }}
          aria-hidden="true"
          initial={false}
          animate={
            isBursting
              ? { x: reduceMotion ? 0 : ribbon.x, y: reduceMotion ? 0 : ribbon.y, rotate: reduceMotion ? 0 : ribbon.rotate, opacity: [0, 1, 0] }
              : { x: 0, y: 0, rotate: 0, opacity: 0 }
          }
          transition={{ duration: reduceMotion ? 0.18 : 0.9, delay: reduceMotion ? 0 : 0.08 + index * 0.04, ease: 'easeOut' }}
        />
      ))}

      <button
        type="button"
        onClick={onSkip}
        className={styles.skipButton}
        aria-label="Skip the gift opening and go to the garden"
      >
        Skip intro
      </button>
    </div>
  )
}
