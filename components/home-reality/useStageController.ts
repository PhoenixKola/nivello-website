'use client'

import { useEffect, type RefObject } from 'react'
import { INTRO_KEY, SCREEN_W } from './constants'


/**
 * One controller for the whole studio journey. It reads scroll position against the chapter
 * panels and writes `--t` (continuous) and `data-chapter` (discrete) straight onto the stage, so
 * React re-renders only when the chapter changes, never per frame.
 */
export function useStageController(
  rootRef: RefObject<HTMLElement | null>,
  stageRef: RefObject<HTMLElement | null>,
  onChapter: (chapter: number) => void
) {
  useEffect(() => {
    const root = rootRef.current
    const stage = stageRef.current
    if (!root || !stage) return

    const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-panel]'))
    const band = stage.querySelector<HTMLElement>('[data-stage-frame]')
    const screens = Array.from(stage.querySelectorAll<HTMLElement>('[data-screen-fit]'))
    const desktop = window.matchMedia('(min-width: 1024px)')
    let frame = 0
    let lastChapter = -1
    let onScreen = true

    const update = () => {
      frame = 0
      if (!onScreen) return
      const vh = window.innerHeight
      const bandBottom = desktop.matches || !band ? 0 : band.getBoundingClientRect().bottom
      const line = desktop.matches ? vh * 0.5 : bandBottom + (vh - bandBottom) * 0.3
      let t = 0
      for (let i = 0; i < panels.length; i++) {
        const rect = panels[i].getBoundingClientRect()
        if (rect.top <= line) t = i + Math.min(1, (line - rect.top) / Math.max(rect.height, 1))
      }
      stage.style.setProperty('--t', t.toFixed(3))
      root.style.setProperty('--t', t.toFixed(3))
      const chapter = Math.min(panels.length - 1, Math.floor(t))
      if (chapter !== lastChapter) {
        lastChapter = chapter
        stage.dataset.chapter = String(chapter)
        root.dataset.chapter = String(chapter)
        onChapter(chapter)
      }
    }

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    const fit = () => {
      for (const screen of screens) {
        const width = screen.clientWidth
        const virtualWidth = Number(screen.dataset.screenFit) || SCREEN_W
        if (width) screen.style.setProperty('--screen-scale', (width / virtualWidth).toFixed(5))
      }
      const header = document.querySelector<HTMLElement>('[data-site-header]')
      root.style.setProperty('--hdr', `${header?.offsetHeight ?? 60}px`)
      schedule()
    }

    const resizeObserver = new ResizeObserver(fit)
    screens.forEach(screen => resizeObserver.observe(screen))
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      stage.dataset.offscreen = onScreen ? 'false' : 'true'
      if (onScreen) schedule()
    })
    visibility.observe(root)

    fit()
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', fit)
    desktop.addEventListener('change', fit)

    // First visit in a session plays the drawing intro (pure CSS); afterwards it is skipped.
    const introTimer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(INTRO_KEY, '1')
      } catch {
        // Without storage the intro simply plays again; it never blocks anything.
      }
    }, 1600)

    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(introTimer)
      resizeObserver.disconnect()
      visibility.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', fit)
      desktop.removeEventListener('change', fit)
    }
  }, [rootRef, stageRef, onChapter])
}
