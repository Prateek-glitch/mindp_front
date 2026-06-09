'use client'

import { motion } from 'framer-motion'
import { ReactNode } from 'react'
import { usePathname } from 'next/navigation'

// iOS / macOS-style page transition — smooth crossfade with subtle depth shift
const pageVariants = {
  initial: {
    opacity: 0,
    y: 8,
    scale: 0.995,
    filter: 'blur(4px)',
  },
  enter: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
  },
  exit: {
    opacity: 0,
    y: -4,
    scale: 0.998,
    filter: 'blur(2px)',
  },
}

// Apple-style spring: fast attack, gentle settle
const pageTransition = {
  type: 'tween' as const,
  ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number],
  duration: 0.35,
}

export default function Template({ children }: { children: ReactNode }) {
  const pathname = usePathname()

  return (
    <motion.div
      key={pathname}
      initial="initial"
      animate="enter"
      exit="exit"
      variants={pageVariants}
      transition={pageTransition}
      className="w-full h-full min-h-screen"
      style={{ 
        willChange: 'opacity, transform, filter',
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
      }}
    >
      {children}
    </motion.div>
  )
}
