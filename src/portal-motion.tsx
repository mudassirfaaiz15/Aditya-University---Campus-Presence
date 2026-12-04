import { useLayoutEffect, type PropsWithChildren } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import {
  domAnimation,
  LazyMotion,
  MotionConfig,
  useReducedMotion,
} from 'motion/react'
import * as m from 'motion/react-m'

export const motionEase = [0.22, 1, 0.36, 1] as const

export function PortalMotion({ children }: PropsWithChildren) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  )
}

export function PageEntrance({ children }: PropsWithChildren) {
  const reduceMotion = useReducedMotion()
  const navigation = useNavigationType()
  const { hash } = useLocation()

  useLayoutEffect(() => {
    if (navigation !== 'POP' && !hash) {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [hash, navigation])
  return (
    <m.div
      data-page-entrance
      initial={reduceMotion ? false : { opacity: 0.86, y: 7 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.23, ease: motionEase }}
    >
      {children}
    </m.div>
  )
}
