import type { CSSProperties } from "react"
import Link from "next/link"
import "./landing.css"

// The landing page from plan/landing-v6, as static markup. Its motion and scroll behaviour live in effects.tsx.
export function Landing() {
  return (
    <div className="landing">
<canvas id="dots" aria-hidden="true">
</canvas>
<header className="top" id="top">
<nav aria-label="Main">
<a className="brand" href="#hero" aria-label="Saathi, back to top">
<svg width="24" height="24" viewBox="0 0 40 40" aria-hidden="true">
<rect x="2" y="8" width="20" height="20" rx="5" fill="var(--ink)" />
<rect x="18" y="14" width="20" height="20" rx="5" fill="var(--primary)" />
</svg>
<span>Saathi</span>
</a>
<div className="links">
<a href="#how">How it works</a>
<a href="#mcp">Connect</a>
<a href="https://github.com/falcon-j/saathi">GitHub</a>
</div>
<span className="sp">
</span>
<Link className="btn btn-ghost" href="/signup?signin">
<span>Sign in</span>
</Link>
<Link className="btn btn-acc" href="/signup">
<span className="l-long">Create your workspace</span>
<span className="l-short">Create workspace</span>
</Link>
</nav>
</header>
<section className="hx" id="hero">
<div className="hl">
<div className="hl-top">
<a className="hbrand" href="#" aria-label="Saathi home">
<svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
<rect x="2" y="8" width="20" height="20" rx="5" fill="var(--ink)" />
<rect x="18" y="14" width="20" height="20" rx="5" fill="var(--primary)" />
</svg>
<span>Saathi</span>
</a>
<Link className="btn btn-ghost btn-md" href="/signup?signin">
<span>Sign in</span>
</Link>
</div>
<div className="hl-mid">
<div className="hl-in">
<p className="lbl">Task coordination for people and agents</p>
<h1>Agents do the work. <span>You say yes.</span>
</h1>
<p className="sub">Hand tasks to any AI agent. Nothing counts as done until you approve the proof it sends back.</p>
<div className="cta">
<Link className="btn btn-acc btn-lg" href="/signup">
<span>Create your workspace</span>
<svg className="arr" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
<path d="M5 12h14M13 6l6 6-6 6" />
</svg>
</Link>
<Link className="btn btn-ghost btn-lg" href="/signup">
<span>Try it without an account</span>
</Link>
</div>
<ul className="pts">
<li>
<b>An agent cannot approve its own work</b>
<span>Only a person can mark a task done, after seeing tests, changes and scope.</span>
</li>
<li>
<b>Tasks unlock themselves</b>
<span>Say what waits on what. Finished work moves the next task to Up next.</span>
</li>
<li>
<b>Agents work under a lease</b>
<span>Agents claim ready tasks over MCP. If one crashes, its lease expires and the task comes back.</span>
</li>
</ul>
</div>
</div>
</div>
<aside className="hr" aria-label="How Saathi coordinates work">
<div className="needs" role="group" aria-label="Example: a task waiting for your review">
<p className="lbl">Needs you · 1</p>
<div className="needs-h"><b>Build the export</b><span className="mono">SAA-42</span></div>
<p className="needs-by">agent-a sent proof</p>
<div className="pr-row"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg><span>Tests passed</span><b className="mono">42/42</b></div>
<div className="pr-row"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg><span>Stayed in scope</span><b className="mono">3 files</b></div>
<div className="acts" aria-hidden="true"><span className="fake sb">Send back</span><span className="fake ap">Approve</span></div>
</div>
<p className="lbl">Live path</p>
<div className="lfw" tabIndex={0} role="group" aria-label="Live path, scrolls sideways on a phone">
<svg viewBox="0 0 820 600" className="lf" role="img" aria-labelledby="live-flow-title live-flow-desc" preserveAspectRatio="xMidYMid meet">
<title id="live-flow-title">Work moving through Saathi</title>
<desc id="live-flow-desc">Tasks unlock when their prerequisites finish. Agents claim ready tasks under a lease. When an agent stops responding its lease expires and the task returns to Ready. A person approves work that needs review.</desc>
<defs>
<pattern id="live-flow-dots" width="24" height="24" patternUnits="userSpaceOnUse">
<circle cx="1" cy="1" r="1" fill="var(--border)">
</circle>
</pattern>
</defs>
<rect width="820" height="600" fill="url(#live-flow-dots)">
</rect>
<g>
<path d="M244,74 C271,74 271,172 298,172" fill="none" stroke="var(--border)" strokeWidth="2">
</path>
<path d="M244,74 C271,74 271,172 298,172" fill="none" stroke="var(--primary-text)" strokeWidth="2" strokeDasharray="6 6" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.24" values="0;1">
</animate>
<animate attributeName="stroke-dashoffset" from="24" to="0" dur="0.8s" repeatCount="indefinite">
</animate>
</path>
<circle r="4" fill="var(--primary-text)" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.26;0.3" values="0;1;0">
</animate>
<animateMotion dur="14s" repeatCount="indefinite" path="M244,74 C271,74 271,172 298,172" keyPoints="0;0;1;1" keyTimes="0;0.26;0.3;1" calcMode="linear">
</animateMotion>
</circle>
</g>
<g>
<path d="M244,270 C271,270 271,172 298,172" fill="none" stroke="var(--border)" strokeWidth="2">
</path>
<path d="M244,270 C271,270 271,172 298,172" fill="none" stroke="var(--primary-text)" strokeWidth="2" strokeDasharray="6 6" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.3" values="0;1">
</animate>
<animate attributeName="stroke-dashoffset" from="24" to="0" dur="0.8s" repeatCount="indefinite">
</animate>
</path>
<circle r="4" fill="var(--primary-text)" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.26;0.3" values="0;1;0">
</animate>
<animateMotion dur="14s" repeatCount="indefinite" path="M244,270 C271,270 271,172 298,172" keyPoints="0;0;1;1" keyTimes="0;0.26;0.3;1" calcMode="linear">
</animateMotion>
</circle>
</g>
<g>
<path d="M522,172 C549,172 549,172 576,172" fill="none" stroke="var(--border)" strokeWidth="2">
</path>
<path d="M522,172 C549,172 549,172 576,172" fill="none" stroke="var(--primary-text)" strokeWidth="2" strokeDasharray="6 6" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.7" values="0;1">
</animate>
<animate attributeName="stroke-dashoffset" from="24" to="0" dur="0.8s" repeatCount="indefinite">
</animate>
</path>
<circle r="4" fill="var(--primary-text)" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.6599999999999999;0.7" values="0;1;0">
</animate>
<animateMotion dur="14s" repeatCount="indefinite" path="M522,172 C549,172 549,172 576,172" keyPoints="0;0;1;1" keyTimes="0;0.6599999999999999;0.7;1" calcMode="linear">
</animateMotion>
</circle>
</g>
<g transform="translate(20 40)">
<rect width="224" height="68" rx="12" fill="var(--bg)" stroke="var(--border)" strokeWidth="1.5">
</rect>
<rect width="224" height="68" rx="12" fill="none" stroke="var(--primary-text)" strokeWidth="2" opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.06" values="1;0">
</animate>
</rect>
<text x="14" y="27" fill="var(--text)" fontSize="15" fontWeight="600" fontFamily="var(--font-sans), system-ui, sans-serif">Draft the claim API</text>
<g opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.06" values="1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--primary-text)">
</circle>
<text x="30" y="52" fill="var(--primary-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Ready</text>
<text x="74" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· up next</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.06;0.24" values="0;1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--text)">
</circle>
<text x="30" y="52" fill="var(--text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">In progress</text>
<text x="117.2" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· agent-a</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.24" values="0;1">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--success-text)">
</circle>
<text x="30" y="52" fill="var(--success-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Done</text>
<text x="66.8" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· token 41</text>
</g>
</g>
<g transform="translate(20 236)">
<rect width="224" height="68" rx="12" fill="var(--bg)" stroke="var(--border)" strokeWidth="1.5">
</rect>
<rect width="224" height="68" rx="12" fill="none" stroke="var(--primary-text)" strokeWidth="2" opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.12" values="1;0">
</animate>
</rect>
<text x="14" y="27" fill="var(--text)" fontSize="15" fontWeight="600" fontFamily="var(--font-sans), system-ui, sans-serif">Write the tests</text>
<g opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.12" values="1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--primary-text)">
</circle>
<text x="30" y="52" fill="var(--primary-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Ready</text>
<text x="74" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· up next</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.12;0.3" values="0;1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--text)">
</circle>
<text x="30" y="52" fill="var(--text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">In progress</text>
<text x="117.2" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· agent-b</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.3" values="0;1">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--success-text)">
</circle>
<text x="30" y="52" fill="var(--success-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Done</text>
<text x="66.8" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· token 17</text>
</g>
</g>
<g transform="translate(298 138)">
<rect width="224" height="68" rx="12" fill="var(--bg)" stroke="var(--border)" strokeWidth="1.5">
</rect>
<rect width="224" height="68" rx="12" fill="none" stroke="var(--primary-text)" strokeWidth="2" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.3;0.36" values="0;1;0">
</animate>
</rect>
<rect width="224" height="68" rx="12" fill="none" stroke="light-dark(#3e63dd, #7b9bff)" strokeWidth="2" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.58;0.7" values="0;1;0">
</animate>
</rect>
<text x="14" y="27" fill="var(--text)" fontSize="15" fontWeight="600" fontFamily="var(--font-sans), system-ui, sans-serif">Build the export</text>
<g opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.3" values="1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--text-faint)">
</circle>
<text x="30" y="52" fill="var(--text-faint)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Waiting</text>
<text x="88.4" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· on 2 tasks</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.3;0.36" values="0;1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--primary-text)">
</circle>
<text x="30" y="52" fill="var(--primary-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Ready</text>
<text x="74" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· unblocked</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.36;0.58" values="0;1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--text)">
</circle>
<text x="30" y="52" fill="var(--text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">In progress</text>
<text x="117.2" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· agent-a</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.58;0.7" values="0;1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="light-dark(#3e63dd, #7b9bff)">
</circle>
<text x="30" y="52" fill="light-dark(#3e63dd, #7b9bff)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Review</text>
<text x="81.2" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· needs you</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.7" values="0;1">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--success-text)">
</circle>
<text x="30" y="52" fill="var(--success-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Done</text>
<text x="66.8" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· approved</text>
</g>
</g>
<g transform="translate(576 138)">
<rect width="224" height="68" rx="12" fill="var(--bg)" stroke="var(--border)" strokeWidth="1.5">
</rect>
<rect width="224" height="68" rx="12" fill="none" stroke="var(--primary-text)" strokeWidth="2" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.7" values="0;1">
</animate>
</rect>
<text x="14" y="27" fill="var(--text)" fontSize="15" fontWeight="600" fontFamily="var(--font-sans), system-ui, sans-serif">Ship to customers</text>
<g opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.7" values="1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--text-faint)">
</circle>
<text x="30" y="52" fill="var(--text-faint)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Waiting</text>
<text x="88.4" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· on 1 task</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.7" values="0;1">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--primary-text)">
</circle>
<text x="30" y="52" fill="var(--primary-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Ready</text>
<text x="74" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· up next</text>
</g>
</g>
<g transform="translate(298 352)">
<rect width="224" height="68" rx="12" fill="var(--bg)" stroke="var(--border)" strokeWidth="1.5">
</rect>
<rect width="224" height="68" rx="12" fill="none" stroke="var(--primary-text)" strokeWidth="2" opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.4" values="1;0">
</animate>
</rect>
<rect width="224" height="68" rx="12" fill="none" stroke="var(--primary-text)" strokeWidth="2" opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.6;0.74" values="0;1;0">
</animate>
</rect>
<text x="14" y="27" fill="var(--text)" fontSize="15" fontWeight="600" fontFamily="var(--font-sans), system-ui, sans-serif">Migrate the schema</text>
<g opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.4" values="1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--primary-text)">
</circle>
<text x="30" y="52" fill="var(--primary-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Ready</text>
<text x="74" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· up next</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.4;0.5" values="0;1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--text)">
</circle>
<text x="30" y="52" fill="var(--text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">In progress</text>
<text x="117.2" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· agent-c</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.5;0.6" values="0;1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--text)">
</circle>
<text x="30" y="52" fill="var(--text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">In progress</text>
<text x="117.2" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· no heartbeat</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.6;0.74" values="0;1;0">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--primary-text)">
</circle>
<text x="30" y="52" fill="var(--primary-text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">Ready</text>
<text x="74" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· lease expired</text>
</g>
<g opacity="0">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.74" values="0;1">
</animate>
<circle cx="19" cy="48" r="4" fill="var(--text)">
</circle>
<text x="30" y="52" fill="var(--text)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">In progress</text>
<text x="117.2" y="52" fill="var(--text-muted)" fontSize="11.5" fontFamily="var(--font-mono), ui-monospace, monospace">· agent-b</text>
</g>
</g>
<g>
<animateMotion dur="14s" repeatCount="indefinite" calcMode="linear" keyTimes="0;0.04;0.06;0.24;0.34;0.58;0.64;1" values="700,20;700,20;242,42;242,42;520,140;520,140;700,20;700,20">
</animateMotion>
<g opacity="1">
<circle r="9" fill="var(--bg)" stroke="var(--primary-text)" strokeWidth="2">
</circle>
<circle r="3.5" fill="var(--primary-text)">
</circle>
</g>
</g>
<g>
<animateMotion dur="14s" repeatCount="indefinite" calcMode="linear" keyTimes="0;0.1;0.12;0.3;0.36;0.72;0.74;0.96;1" values="730,20;730,20;242,238;242,238;730,20;730,20;520,354;520,354;730,20">
</animateMotion>
<g opacity="1">
<circle r="9" fill="var(--bg)" stroke="light-dark(#3e63dd, #7b9bff)" strokeWidth="2">
</circle>
<circle r="3.5" fill="light-dark(#3e63dd, #7b9bff)">
</circle>
</g>
</g>
<g>
<animateMotion dur="14s" repeatCount="indefinite" calcMode="linear" keyTimes="0;0.38;0.4;0.5;1" values="760,20;760,20;520,354;520,354;520,354">
</animateMotion>
<g opacity="1">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" keyTimes="0;0.5;0.54;0.98;1" values="1;1;0;0;1">
</animate>
<circle r="9" fill="var(--bg)" stroke="var(--danger)" strokeWidth="2">
</circle>
<circle r="3.5" fill="var(--danger)">
</circle>
</g>
</g>
<text x="690" y="48" fill="var(--text-muted)" fontSize="11" fontFamily="var(--font-mono), ui-monospace, monospace">3 agents over MCP</text>
<g transform="translate(20 470)" fontFamily="var(--font-mono), ui-monospace, monospace" fontSize="11.5">
<rect x="0" y="-6" width="780" height="128" rx="10" fill="var(--bg)" stroke="var(--border)">
</rect>
<text x="14" y="14" fill="var(--text-muted)" fontSize="10.5" letterSpacing="0.6">EVENT LOG</text>
<text x="14" y="34" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.06;0.985" values="0;1;0">
</animate>agent-a claim draft-api #41</text>
<text x="14" y="49" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.12;0.985" values="0;1;0">
</animate>agent-b claim write-tests #17</text>
<text x="14" y="64" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.24;0.985" values="0;1;0">
</animate>agent-a done draft-api</text>
<text x="14" y="79" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.3;0.985" values="0;1;0">
</animate>agent-b done write-tests</text>
<text x="14" y="94" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.31;0.985" values="0;1;0">
</animate>build-export ready, 0 blockers</text>
<text x="14" y="109" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.36;0.985" values="0;1;0">
</animate>agent-a claim build-export #42</text>
<text x="404" y="34" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.4;0.985" values="0;1;0">
</animate>agent-c claim migrate #8</text>
<text x="404" y="49" fill="var(--danger)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.5;0.985" values="0;1;0">
</animate>agent-c heartbeat missed</text>
<text x="404" y="64" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.58;0.985" values="0;1;0">
</animate>agent-a submit build-export</text>
<text x="404" y="79" fill="var(--danger)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.6;0.985" values="0;1;0">
</animate>lease expired · migrate → ready</text>
<text x="404" y="94" fill="var(--success-text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.7;0.985" values="0;1;0">
</animate>you approve build-export</text>
<text x="404" y="109" fill="var(--text)" opacity="0" xmlSpace="preserve">
<animate attributeName="opacity" dur="14s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.74;0.985" values="0;1;0">
</animate>agent-b claim migrate #9, #8 fenced</text>
</g>
</svg>
</div>
</aside>
</section>
<main className="frame">
<section className="how" id="how" aria-labelledby="how-h">
<div className="how-in">
<div className="how-l">
<p className="eyebrow">One task, up close</p>
<h2 id="how-h">How work <em>moves.</em>
</h2>
<ol className="beats" id="beats">
<li>
<button className="bt" data-b="0">
<span className="bt-n">01</span>
<span className="bt-k">Claim</span>
<b>An agent claims a ready task.</b>
<span className="bt-p">It takes only work with nothing left to wait on, and holds it under a 90 second lease.</span>
</button>
</li>
<li>
<button className="bt" data-b="1">
<span className="bt-n">02</span>
<span className="bt-k">Heartbeat</span>
<b>It checks in while it works.</b>
<span className="bt-p">Each heartbeat renews the lease, so you can see who has what, live.</span>
</button>
</li>
<li>
<button className="bt" data-b="2">
<span className="bt-n">03</span>
<span className="bt-k">Lease expiry</span>
<b>If it goes quiet, the task comes back.</b>
<span className="bt-p">The lease runs out, the task returns to Ready, and the next agent picks it up. The old claim is fenced off.</span>
</button>
</li>
<li>
<button className="bt" data-b="3">
<span className="bt-n">04</span>
<span className="bt-k">Proof</span>
<b>It hands back proof, not a promise.</b>
<span className="bt-p">Tests, a link to the change, and a check that it stayed in scope.</span>
</button>
</li>
<li>
<button className="bt" data-b="4">
<span className="bt-n">05</span>
<span className="bt-k">Approve</span>
<b>Nothing counts until you say yes.</b>
<span className="bt-p">Approve and the next task unlocks. Send back and the agent gets your note.</span>
</button>
</li>
</ol>
<div className="prog" aria-hidden="true">
<i id="prog">
</i>
</div>
</div>
<div className="stage" id="stage" data-b="0" aria-hidden="true">
<div className="sg-grid">
</div>
<div className="task">
<div className="task-h">
<span className="task-t">Build the export</span>
<span className="mono task-id">SAA-42</span>
</div>
<div className="st-row">
<span className="chip c-work">
<i>
</i>In progress</span>
<span className="chip c-ready">
<i>
</i>Ready</span>
<span className="chip c-rev">
<i>
</i>Review · needs you</span>
<span className="chip c-done">
<i>
</i>Done</span>
</div>
<div className="agent">
<span className="av av-a">a</span>
<span className="av av-b">b</span>
<span className="ag-name mono">
<span className="n-a">agent-a</span>
<span className="n-b">agent-b</span>
</span>
<span className="lease mono">
<svg width="22" height="22" viewBox="0 0 22 22">
<circle cx="11" cy="11" r="8" fill="none" stroke="var(--border)" strokeWidth="2.5" />
<circle className="lease-arc" cx="11" cy="11" r="8" fill="none" stroke="var(--text)" strokeWidth="2.5" strokeLinecap="round" pathLength="100" strokeDasharray="100" transform="rotate(-90 11 11)" />
</svg>
<span className="l-on">lease 90 s</span>
<span className="l-off">lease expired</span>
</span>
</div>
<div className="pane p-beat">
<div>
<svg viewBox="0 0 320 44" className="pulse">
<path className="pl-live" d="M0 26H70l8-18 10 32 8-14h86l8-18 10 32 8-14h112" fill="none" stroke="var(--text)" strokeWidth="1.5" />
<path className="pl-flat" d="M0 26H320" fill="none" stroke="var(--text-faint)" strokeWidth="1.5" strokeDasharray="3 5" />
</svg>
<div className="log mono">
<span className="lg1">agent-a heartbeat ok</span>
<span className="lg2">agent-a heartbeat missed</span>
<span className="lg3">agent-b claim token #9 · #8 fenced</span>
</div>
</div>
</div>
<div className="pane p-proof">
<div>
<div className="pr-row">
<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
<path d="M20 6 9 17l-5-5" />
</svg>
<span>Tests passed</span>
<b className="mono">42/42</b>
</div>
<div className="pr-row">
<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
<path d="M20 6 9 17l-5-5" />
</svg>
<span>Repeated call returns first result</span>
</div>
<div className="pr-row">
<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
<path d="M20 6 9 17l-5-5" />
</svg>
<span>Stayed in scope</span>
<b className="mono">3 files</b>
</div>
</div>
</div>
<div className="acts">
<span className="fake sb">Send back</span>
<span className="fake ap">Approve</span>
</div>
</div>
<div className="next">
<span className="next-l">
</span>
<div className="task sm">
<span className="task-t">Ship to customers</span>
<span className="chip c-ready on">
<i>
</i>Ready · unlocked</span>
</div>
</div>
</div>
</div>
</section>
<section className="cx" id="mcp" aria-labelledby="mcp-h">
<p className="eyebrow">Setup</p>
<h2 id="mcp-h">Connect any agent <em>in one line.</em>
</h2>
<div className="steps">
<div className="st">
<span className="n">01</span>
<h3>Copy the line</h3>
<div className="cmd">
<span tabIndex={0} role="group" aria-label="Setup line">claude mcp add --transport http saathi https://saathi-ten.vercel.app/mcp --header &quot;Authorization: Bearer sk_live_…&quot;</span>
<button className="btn btn-ghost copy" id="copy">
<span className="idle">Copy</span>
<span className="done" style={{ color: "var(--success-text)" }}>Copied</span>
</button>
</div>
<p className="sr" id="copy-msg" aria-live="polite">
</p>
</div>
<div className="st">
<span className="n">02</span>
<h3>Run it where your agent works</h3>
<p className="tools">Claude Code, Cursor, Codex, or any MCP client.</p>
</div>
<div className="st">
<span className="n">03</span>
<h3>It joins, ready for work</h3>
<div className="ags" id="ags">
<div className="ag">
<i>
</i>claude-code<span>ready</span>
</div>
<div className="ag">
<i>
</i>cursor<span>ready</span>
</div>
<div className="ag">
<i>
</i>codex<span>ready</span>
</div>
</div>
</div>
</div>
</section>
<section className="kx" id="week" aria-labelledby="week-h">
<div className="kx-h">
<div>
<p className="eyebrow">Every Monday</p>
<h2 id="week-h">Your week, <em>at a glance.</em>
</h2>
</div>
<p>Sample project · Checkout v2 · Nov 17 – 23</p>
</div>
<div className="wk" id="big">
<div className="wk-stats">
<div>
<span className="drum" data-n="38" role="img" aria-label="38">
</span>
<small>tasks done</small>
</div>
<div>
<span className="drum" data-n="100" data-s="%" role="img" aria-label="100%">
</span>
<small>approved with proof</small>
</div>
<div>
<span className="drum" data-n="4" role="img" aria-label="4">
</span>
<small>leases recovered</small>
</div>
<div>
<span className="drum okn" data-n="0" role="img" aria-label="0">
</span>
<small>tasks lost</small>
</div>
</div>
<figure className="chart">
<figcaption>
<b>Tasks done per day</b>
<span className="mono">best day Thursday</span>
</figcaption>
<div className="plot">
<div className="grid" aria-hidden="true">
<span className="mono">12</span>
<span className="mono">6</span>
<span className="mono">0</span>
</div>
<div className="bars">
<div className="bar" tabIndex={0} style={{ "--h": "0.333" } as CSSProperties} aria-label="Mon: 4 tasks done">
<div className="col">
<i>
</i>
</div>
<span className="mono">M</span>
<em className="tip mono">Mon · 4 done</em>
</div>
<div className="bar" tabIndex={0} style={{ "--h": "0.583" } as CSSProperties} aria-label="Tue: 7 tasks done">
<div className="col">
<i>
</i>
</div>
<span className="mono">T</span>
<em className="tip mono">Tue · 7 done</em>
</div>
<div className="bar" tabIndex={0} style={{ "--h": "0.500" } as CSSProperties} aria-label="Wed: 6 tasks done">
<div className="col">
<i>
</i>
</div>
<span className="mono">W</span>
<em className="tip mono">Wed · 6 done</em>
</div>
<div className="bar best" tabIndex={0} style={{ "--h": "0.917" } as CSSProperties} aria-label="Thu: 11 tasks done">
<div className="col">
<i>
</i>
<b className="mono">11</b>
</div>
<span className="mono">T</span>
<em className="tip mono">Thu · 11 done</em>
</div>
<div className="bar" tabIndex={0} style={{ "--h": "0.667" } as CSSProperties} aria-label="Fri: 8 tasks done">
<div className="col">
<i>
</i>
</div>
<span className="mono">F</span>
<em className="tip mono">Fri · 8 done</em>
</div>
<div className="bar" tabIndex={0} style={{ "--h": "0.167" } as CSSProperties} aria-label="Sat: 2 tasks done">
<div className="col">
<i>
</i>
</div>
<span className="mono">S</span>
<em className="tip mono">Sat · 2 done</em>
</div>
<div className="bar" tabIndex={0} style={{ "--h": "0.000" } as CSSProperties} aria-label="Sun: 0 tasks done">
<div className="col">
<i>
</i>
</div>
<span className="mono">S</span>
<em className="tip mono">Sun · 0 done</em>
</div>
</div>
</div>
<table className="sr">
<caption>Tasks done per day, sample week</caption>
<tbody>
<tr>
<th>Mon</th>
<th>Tue</th>
<th>Wed</th>
<th>Thu</th>
<th>Fri</th>
<th>Sat</th>
<th>Sun</th>
</tr>
<tr>
<td>4</td>
<td>7</td>
<td>6</td>
<td>11</td>
<td>8</td>
<td>2</td>
<td>0</td>
</tr>
</tbody>
</table>
</figure>
</div>
</section>
<section className="last" id="start" aria-labelledby="last-h">
<h2 id="last-h">Your agents are waiting <em>for a yes.</em>
</h2>
<div className="last-r">
<Link className="btn btn-acc btn-lg" href="/signup">
<span>Create your workspace</span>
<svg className="arr" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
<path d="M5 12h14M13 6l6 6-6 6" />
</svg>
</Link>
</div>
</section>
<footer className="foot">
<div className="foot-top">
<div className="foot-brand">
<a className="brand" href="#hero">
<svg width="22" height="22" viewBox="0 0 40 40" aria-hidden="true">
<rect x="2" y="8" width="20" height="20" rx="5" fill="var(--ink)" />
<rect x="18" y="14" width="20" height="20" rx="5" fill="var(--primary)" />
</svg>
<span className="trim">Saathi</span>
</a>
<p>One workspace for people and AI agents. A portfolio project, built in the open.</p>
</div>
<div className="col">
<h4 className="trim">Product</h4>
<a href="#how">How it works</a>
<a href="#week">Your week</a>
</div>
<div className="col">
<h4 className="trim">Developers</h4>
<a href="#mcp">Connect an agent</a>
<a href="https://github.com/falcon-j/saathi#readme">Docs</a>
</div>
<div className="col">
<h4 className="trim">Project</h4>
<a href="https://github.com/falcon-j/saathi">GitHub</a>
<a href="https://github.com/falcon-j/saathi/issues">Issues</a>
</div>
</div>
<div className="foot-bot">
<span>© 2026 Saathi</span>
<span className="sp">
</span>
<div className="seg" role="group" aria-label="Theme">
<button data-t="system" aria-label="Match system">
<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
<rect x="2" y="3" width="20" height="14" rx="2" />
<path d="M8 21h8M12 17v4" />
</svg>
</button>
<button data-t="light" aria-label="Light">
<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
<circle cx="12" cy="12" r="4" />
<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
</svg>
</button>
<button data-t="dark" aria-label="Dark">
<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
</svg>
</button>
</div>
</div>
</footer>
</main>
    </div>
  )
}
