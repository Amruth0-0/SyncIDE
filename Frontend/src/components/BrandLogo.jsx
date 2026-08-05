/**
 * SyncIDE Brand Components
 *
 * BrandMark    – Laptop + Lock icon composed from lucide-react icons
 *                (lock centered inside the laptop screen)
 * BrandText    – "SyncIDE" rendered in Helvetica Neue, #c084fc
 * BrandLogo    – BrandMark + BrandText combined (the standard header logo)
 * BrandBadge   – BrandMark inside a gradient badge (for icon-only spots)
 * BrandIcon    – Small composed icon (same as BrandMark, for favicon-style spots)
 * BrandFull    – BrandMark + BrandText, accepts a height prop for easy sizing
 */
import { Laptop, Lock } from "lucide-react"

/* ─── Composed Laptop + Lock icon mark ─── */
/* Lock is centered inside the laptop screen area to match the brand favicon */
export function BrandMark({ size = 24, color = "#c084fc", className = "" }) {
  const lockSize = size * 0.42
  return (
    <span
      className={`brand-mark inline-flex items-center justify-center shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        position: "relative",
      }}
    >
      <Laptop size={size} color={color} strokeWidth={1.8} />
      <Lock
        size={lockSize}
        color={color}
        strokeWidth={2.2}
        style={{
          position: "absolute",
          /* center the lock in the laptop screen area */
          left: "50%",
          top: "38%",
          transform: "translate(-50%, -50%)",
        }}
      />
    </span>
  )
}

/* ─── "SyncIDE" text in Helvetica Neue, purple #c084fc ─── */
export function BrandText({ fontSize = "1.25rem", className = "" }) {
  return (
    <span
      className={`brand-text ${className}`}
      style={{
        fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
        fontWeight: 700,
        fontSize: fontSize,
        color: "#c084fc",
        letterSpacing: "-0.02em",
        lineHeight: 1,
        whiteSpace: "nowrap",
      }}
    >
      SyncIDE
    </span>
  )
}

/* ─── Full brand logo: icon + text ─── */
export function BrandLogo({ iconSize = 24, fontSize = "1.25rem", gap = "0.5rem", className = "" }) {
  return (
    <span
      className={`inline-flex items-center ${className}`}
      style={{ gap }}
    >
      <BrandMark size={iconSize} />
      <BrandText fontSize={fontSize} />
    </span>
  )
}

/* ─── Icon inside a gradient badge ─── */
export function BrandBadge({ iconSize = 20, className = "" }) {
  return (
    <span className={`p-2 bg-indigo-600 rounded-xl shadow-md shadow-indigo-600/30 flex items-center justify-center ${className}`}>
      <BrandMark size={iconSize} color="#fff" />
    </span>
  )
}

/* ─── Small composed icon (for favicon-style spots) ─── */
export function BrandIcon({ size = 20, color = "#c084fc", className = "" }) {
  return <BrandMark size={size} color={color} className={className} />
}

/* ─── Full composed logo: icon + text, sized by height ─── */
/* Replaces the old <img> of syncide-logo-trimmed.png */
export function BrandFull({ height = 32, color = "#c084fc", className = "" }) {
  /* Derive icon size and font size proportionally from the height */
  const iconSize = height * 0.85
  const fontSize = `${height * 0.48}px`
  const gap = `${height * 0.18}px`

  return (
    <span
      className={`brand-full inline-flex items-center ${className}`}
      style={{ height, gap }}
    >
      <BrandMark size={iconSize} color={color} />
      <BrandText fontSize={fontSize} />
    </span>
  )
}

export default BrandLogo


