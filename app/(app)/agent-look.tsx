"use client"
// An agent's icon and color: the list the picker offers, and the avatar every page draws from it.
// Pages that only carry an agent's name read its look from the app layout through this context.
import { createContext, useContext } from "react"
import {
  Activity, Anchor, Atom, Bell, Binoculars, Bookmark, BookOpen, Bot, Box, Brain, Briefcase, Bug, Calendar, Camera, Cat, ChartLine, Clock, Cloud, Code, Coffee, Cog,
  Compass, Cpu, Database, Dog, Eye, Flag, FlaskConical, Flame, Folder, Gift, Globe, GraduationCap, Hammer, Heart, House, Key, Landmark, Leaf, Library, Lightbulb,
  Lock, Mail, MapPin, Megaphone, Mic, Monitor, Moon, Music, Package, Palette, Puzzle, Radio, Rocket, Scale, Search, Send, Server, Shapes, Shield, Ship, Smile,
  Sparkles, Star, Sun, Target, Terminal, Timer, Trophy, Tv, WandSparkles, Workflow, Wrench, Zap, type LucideIcon,
} from "lucide-react"
import s from "./app.module.css"

export type Look = { icon: string | null; color: string | null }
export const ICONS: Record<string, LucideIcon> = {
  bot: Bot, zap: Zap, folder: Folder, code: Code, database: Database, workflow: Workflow, "flask-conical": FlaskConical, wrench: Wrench, "chart-line": ChartLine, star: Star,
  flag: Flag, house: House, sun: Sun, clock: Clock, calendar: Calendar, moon: Moon, "book-open": BookOpen, box: Box, lightbulb: Lightbulb, palette: Palette,
  rocket: Rocket, shield: Shield, globe: Globe, cloud: Cloud, hammer: Hammer, camera: Camera, mic: Mic, coffee: Coffee, gift: Gift, smile: Smile,
  "graduation-cap": GraduationCap, library: Library, tv: Tv, bookmark: Bookmark, landmark: Landmark, "map-pin": MapPin, heart: Heart, target: Target, scale: Scale, eye: Eye,
  binoculars: Binoculars, megaphone: Megaphone, send: Send, activity: Activity, timer: Timer, monitor: Monitor, cpu: Cpu, terminal: Terminal, mail: Mail, key: Key,
  lock: Lock, search: Search, sparkles: Sparkles, brain: Brain, bug: Bug, cog: Cog, compass: Compass, flame: Flame, leaf: Leaf, music: Music,
  package: Package, puzzle: Puzzle, radio: Radio, server: Server, shapes: Shapes, ship: Ship, trophy: Trophy, "wand-sparkles": WandSparkles, anchor: Anchor, atom: Atom,
  bell: Bell, briefcase: Briefcase, cat: Cat, dog: Dog,
}
export const COLORS = ["gray", "red", "orange", "amber", "green", "teal", "blue", "indigo", "purple", "pink"] as const
export const label = (icon: string) => icon.replace(/-/g, " ")

const Looks = createContext<Record<string, Look>>({})
export const LooksProvider = Looks.Provider

// The agent's tile: its icon (or initial) in its color. An unknown icon or color falls back to the default look.
export function Tile({ name, look, className = "" }: { name: string; look?: Partial<Look> | null; className?: string }) {
  const Icon = look?.icon ? ICONS[look.icon] : undefined
  const color = COLORS.find(c => c === look?.color)
  return (
    <span className={`${s.av} ${className}`} title={name} aria-hidden="true" data-color={color}
          style={color ? { "--c": `var(--agent-${color})` } as React.CSSProperties : undefined}>
      {Icon ? <Icon size="62%" strokeWidth={1.75} /> : name[0]}
    </span>
  )
}

// A tile for an agent known only by name.
export function NamedTile({ name }: { name: string }) {
  return <Tile name={name} look={useContext(Looks)[name]} />
}
