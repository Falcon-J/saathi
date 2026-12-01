"use client"
// The landing page's behaviour from landing-v6: the theme control, the nav sliding in, Copy, the scroll-driven
// "How work moves" beats, the number counters and the dot field. It only touches the markup in landing.tsx.
import { useEffect } from "react"

const LINE = 'claude mcp add --transport http saathi https://saathi-ten.vercel.app/mcp --header "Authorization: Bearer sk_live_…"'

export function Effects() {
  useEffect(() => {
    const $ = (id: string) => document.getElementById(id)!
    const root = document.documentElement
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches
    const ac = new AbortController()
    const { signal } = ac
    const timers: number[] = []
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)) }
    const observers: { disconnect(): void }[] = []
    if (still) document.querySelector<SVGSVGElement>(".landing .lf")?.pauseAnimations()

    // theme: one control, in the footer
    const segs = [...document.querySelectorAll<HTMLButtonElement>(".landing .seg button")]
    const syncSeg = () => segs.forEach(b => b.setAttribute("aria-pressed", String((root.dataset.theme || "system") === b.dataset.t)))
    segs.forEach(b => b.addEventListener("click", () => { const t = b.dataset.t; if (t === "system") delete root.dataset.theme; else root.dataset.theme = t; syncSeg() }, { signal }))
    syncSeg()

    // the nav slides in once the hero is gone
    const nav = new IntersectionObserver(([e]) => $("top").classList.toggle("on", !e.isIntersecting), { rootMargin: "-64px 0px 0px 0px" })
    nav.observe($("hero")); observers.push(nav)

    // Copy says Copied only when it worked
    $("copy").addEventListener("click", async e => {
      const b = e.currentTarget as HTMLElement
      try { await navigator.clipboard.writeText(LINE); b.classList.add("copied"); $("copy-msg").textContent = "Copied"; later(() => b.classList.remove("copied"), 1600) }
      catch { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling!); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); $("copy-msg").textContent = "Selected, press Ctrl C to copy" }
    }, { signal })

    // how work moves: scroll picks the beat, and the list can be clicked too
    const how = $("how"), stage = $("stage"), bts = [...document.querySelectorAll<HTMLButtonElement>(".landing .bt")], N = bts.length
    let cur = -1, okT = 0
    const setBeat = (b: number) => {
      if (b === cur) return
      cur = b; stage.dataset.b = String(b)
      bts.forEach((x, i) => { x.classList.toggle("on", i === b); x.setAttribute("aria-current", i === b ? "step" : "false") })
      clearTimeout(okT); stage.classList.remove("ok")
      if (b === N - 1) okT = window.setTimeout(() => stage.classList.add("ok"), still ? 0 : 1100)
    }
    const onScroll = () => {
      const r = how.getBoundingClientRect(), span = how.offsetHeight - innerHeight + 64
      const p = Math.min(1, Math.max(0, -r.top / span))
      $("prog").style.transform = `scaleX(${p})`
      setBeat(Math.min(N - 1, Math.floor(p * N * 0.999)))
    }
    bts.forEach((x, i) => x.addEventListener("click", () => {
      const span = how.offsetHeight - innerHeight + 64
      scrollTo({ top: how.offsetTop + span * (i + 0.5) / N, behavior: still ? "auto" : "smooth" })
    }, { signal }))
    addEventListener("scroll", onScroll, { passive: true, signal }); addEventListener("resize", onScroll, { signal }); onScroll()

    // week numbers roll in, and agents join
    type Drum = HTMLElement & { __d?: [HTMLElement, number][] }
    const drums = [...document.querySelectorAll<Drum>(".landing .drum")]
    drums.forEach(el => {
      el.__d = []
      ;[...el.dataset.n!].forEach((ch, i) => {
        const d = document.createElement("span"); d.className = "d"; d.setAttribute("aria-hidden", "true")
        for (let k = 0; k <= 9; k++) { const t = document.createElement("span"); t.textContent = String(k); d.appendChild(t) }
        d.style.transitionDelay = i * 0.08 + "s"; el.appendChild(d); el.__d!.push([d, +ch])
      })
      if (el.dataset.s) { const t = document.createElement("span"); t.textContent = el.dataset.s; t.setAttribute("aria-hidden", "true"); el.appendChild(t) }
    })
    const roll = () => { $("big").classList.add("go"); drums.forEach(el => { const h = el.getBoundingClientRect().height; el.__d!.forEach(([d, v]) => { d.style.transform = `translateY(${-v * h}px)` }) }) }
    const pop = () => document.querySelectorAll(".landing #ags .ag").forEach((a, i) => later(() => a.classList.add("on"), still ? 0 : 250 + i * 420))
    const seen = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; seen.unobserve(e.target); if (e.target.id === "big") roll(); else pop() }), { threshold: 0.4 })
    seen.observe($("big")); seen.observe($("ags")); observers.push(seen)

    // a dot field in the gutters: dim dots that turn purple and lean away from the cursor
    const cv = $("dots") as HTMLCanvasElement, cx = cv.getContext("2d")!
    const dpr = Math.min(2, devicePixelRatio || 1)
    let W = 0, H = 0, mx = -999, my = -999, q = 0
    const colour = (v: string) => { const t = document.createElement("i"); t.style.color = `var(${v})`; root.appendChild(t); const c = getComputedStyle(t).color; t.remove(); return c }
    const draw = () => {
      q = 0
      const base = colour("--dot"), hot = colour("--primary-text")
      cx.clearRect(0, 0, W, H)
      const oy = -(scrollY % 24)
      for (let y = 12 + oy; y < H; y += 24) for (let x = 12; x < W; x += 24) {
        const d = Math.hypot(x - mx, y - my), k = Math.max(0, 1 - d / 150), push = still || !k ? 0 : k * 6 / d
        cx.globalAlpha = k ? 0.2 + k * 0.8 : 1; cx.fillStyle = k ? hot : base
        cx.beginPath(); cx.arc(x + (x - mx) * push, y + (y - my) * push, 1 + k * 1.1, 0, 7); cx.fill()
      }
      cx.globalAlpha = 1
    }
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); draw() }
    const ask = () => { if (!q) q = requestAnimationFrame(draw) }
    addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; mx = e.clientX; my = e.clientY; ask() }, { passive: true, signal })
    document.addEventListener("pointerleave", () => { mx = my = -999; ask() }, { signal })
    addEventListener("scroll", ask, { passive: true, signal }); addEventListener("resize", size, { signal })
    const theme = new MutationObserver(ask); theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] }); observers.push(theme)
    const dark = matchMedia("(prefers-color-scheme:dark)"); dark.addEventListener("change", ask, { signal })
    size()

    return () => { ac.abort(); observers.forEach(o => o.disconnect()); timers.forEach(clearTimeout); clearTimeout(okT); cancelAnimationFrame(q) }
  }, [])
  return null
}
