"use client"
// The landing page's dot field, behind the sign-in card: dim dots that turn purple and lean away from the mouse.
import { useEffect, useRef } from "react"
import s from "./signup.module.css"

export function Dots() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, cx = cv.getContext("2d")!
    const root = document.documentElement
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches
    const dpr = Math.min(2, devicePixelRatio || 1)
    const ac = new AbortController()
    let W = 0, H = 0, mx = -999, my = -999, q = 0
    const colour = (v: string) => { const t = document.createElement("i"); t.style.color = `var(${v})`; root.appendChild(t); const c = getComputedStyle(t).color; t.remove(); return c }
    const draw = () => {
      q = 0
      const base = colour("--dot"), hot = colour("--primary-text")
      cx.clearRect(0, 0, W, H)
      for (let y = 12; y < H; y += 24) for (let x = 12; x < W; x += 24) {
        const d = Math.hypot(x - mx, y - my), k = Math.max(0, 1 - d / 150), push = still || !k ? 0 : k * 6 / d
        cx.globalAlpha = k ? 0.2 + k * 0.8 : 1; cx.fillStyle = k ? hot : base
        cx.beginPath(); cx.arc(x + (x - mx) * push, y + (y - my) * push, 1 + k * 1.1, 0, 7); cx.fill()
      }
      cx.globalAlpha = 1
    }
    const ask = () => { if (!q) q = requestAnimationFrame(draw) }
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); draw() }
    const { signal } = ac
    addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || still) return; mx = e.clientX; my = e.clientY; ask() }, { passive: true, signal })
    document.addEventListener("pointerleave", () => { mx = my = -999; ask() }, { signal })
    addEventListener("resize", size, { signal })
    const theme = new MutationObserver(ask); theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] })
    matchMedia("(prefers-color-scheme:dark)").addEventListener("change", ask, { signal })
    size()
    return () => { ac.abort(); theme.disconnect(); cancelAnimationFrame(q) }
  }, [])
  return <canvas ref={ref} className={s.dots} aria-hidden="true" />
}
