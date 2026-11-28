'use client'

import { motion, useReducedMotion } from 'framer-motion'

const petals = [
  { left: 8, top: 16, size: 12, duration: 18, delay: 0 },
  { left: 19, top: 72, size: 9, duration: 22, delay: 3 },
  { left: 31, top: 28, size: 14, duration: 20, delay: 6 },
  { left: 44, top: 84, size: 10, duration: 17, delay: 2 },
  { left: 58, top: 12, size: 8, duration: 24, delay: 5 },
  { left: 67, top: 66, size: 13, duration: 21, delay: 1 },
  { left: 79, top: 36, size: 9, duration: 19, delay: 7 },
  { left: 91, top: 80, size: 11, duration: 23, delay: 4 },
]

export function FlowerAnimation() {
  const reduceMotion = useReducedMotion()

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {petals.map((petal, index) => (
        <motion.span
          key={index}
          className="absolute rounded-[80%_10%_80%_20%] border border-pink-100/20 bg-pink-100/15"
          style={{ left: `${petal.left}%`, top: `${petal.top}%`, width: petal.size, height: petal.size * 1.65 }}
          animate={reduceMotion ? undefined : { y: [0, -40, 20], x: [0, index % 2 ? 18 : -16, 0], rotate: [0, 100, 220], opacity: [0.2, 0.6, 0.2] }}
          transition={{ duration: petal.duration, delay: petal.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  )
}
