import { useState, useEffect, useRef, useCallback } from "react"
import {
  Users,
  Play,
  FolderTree,
  Link2,
  MessageSquare,
  MessageCircleCode,
  Download,
  ArrowRight,
  ChevronDown,
  Sparkles,
  Code2,
  Shield,
  Zap
} from "lucide-react"
import { BrandIcon, BrandFull } from "./BrandLogo"
import "./LandingPage.css"

function GithubIcon({ size = 18, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  )
}

/* ───────────────────────────────────────────
   Scroll-reveal hook (IntersectionObserver)
   ─────────────────────────────────────────── */
function useScrollReveal() {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // Reveal all children that have the lp-reveal class
          el.querySelectorAll(".lp-reveal").forEach((child) => {
            child.classList.add("lp-visible")
          })
          // Also reveal the container itself if it has the class
          if (el.classList.contains("lp-reveal")) {
            el.classList.add("lp-visible")
          }
          observer.unobserve(el)
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -60px 0px" }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return ref
}

/* ───────────────────────────────────────────
   Feature data
   ─────────────────────────────────────────── */
const FEATURES = [
  {
    icon: Users,
    iconColor: "",
    title: "Real-Time Collaboration",
    desc: "Edit code simultaneously with conflict-free sync powered by Yjs CRDTs. See live cursors, selections, and keystrokes from every connected peer — instantly."
  },
  {
    icon: Code2,
    iconColor: "lp-feature-icon-purple",
    title: "Monaco Editor Engine",
    desc: "The same engine behind VS Code. Full syntax highlighting, IntelliSense autocomplete, minimap, and all the keybindings you already know."
  },
  {
    icon: Shield,
    iconColor: "lp-feature-icon-cyan",
    title: "Secure Code Execution",
    desc: "Run JavaScript & TypeScript directly from the editor. Code executes inside a memory-limited, time-boxed isolated-vm sandbox — safe and instant."
  },
  {
    icon: FolderTree,
    iconColor: "lp-feature-icon-emerald",
    title: "In-Browser File Explorer",
    desc: "Create, rename, and delete files with automatic language detection from file extensions. A full project workspace — right in your browser."
  },
  {
    icon: Link2,
    iconColor: "lp-feature-icon-rose",
    title: "Room-Based Collaboration",
    desc: "Create named rooms with shareable invite links. Paste the link to your partner and you're pair-programming in seconds."
  },
  {
    icon: MessageSquare,
    iconColor: "lp-feature-icon-amber",
    title: "Built-In Chat",
    desc: "Discuss ideas without leaving the editor. Real-time messaging with unread badge tracking, synced via Yjs shared types."
  },
  {
    icon: MessageCircleCode,
    iconColor: "",
    title: "Line-by-Line Comments",
    desc: "Right-click any line to add contextual code comments with author attribution, color coding, and resolution tracking."
  },
  {
    icon: Download,
    iconColor: "lp-feature-icon-cyan",
    title: "One-Click ZIP Export",
    desc: "Bundle and download your entire workspace as a .zip archive directly from the browser. No server roundtrip required."
  }
]

const HOW_IT_WORKS = [
  {
    number: "01",
    title: "Create a Room",
    desc: "Generate a unique 5-character room code or enter an existing one. Pick a username and you're set."
  },
  {
    number: "02",
    title: "Share the Link",
    desc: "Send the auto-generated invite link to your partner. They click it, enter their name, and join instantly."
  },
  {
    number: "03",
    title: "Code Together",
    desc: "Write, edit, run, and discuss code in real time. Every keystroke syncs instantly across all peers."
  }
]

const TECH_STACK = [
  { icon: "⚛️", name: "React 19" },
  { icon: "⚡", name: "Vite" },
  { icon: "📝", name: "Monaco Editor" },
  { icon: "🔄", name: "Yjs CRDTs" },
  { icon: "🔌", name: "Socket.io" },
  { icon: "🟢", name: "Node.js" },
  { icon: "🛡️", name: "isolated-vm" },
  { icon: "🗄️", name: "SQLite" },
  { icon: "🐳", name: "Docker" },
  { icon: "☁️", name: "AWS ECS" }
]

/* ───────────────────────────────────────────
   LandingPage component
   ─────────────────────────────────────────── */
export default function LandingPage({ onGetStarted }) {
  const [navScrolled, setNavScrolled] = useState(false)

  // Navbar scroll effect
  useEffect(() => {
    const handleScroll = () => setNavScrolled(window.scrollY > 40)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  // Scroll to section
  const scrollTo = useCallback((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
  }, [])

  // Section refs for scroll-reveal
  const heroRef = useScrollReveal()
  const featuresRef = useScrollReveal()
  const hiwRef = useScrollReveal()
  const techRef = useScrollReveal()
  const ctaRef = useScrollReveal()

  return (
    <div className="lp-page">
      {/* Background effects */}
      <div className="lp-bg-grid" />
      <div className="lp-bg-glow-top" />

      {/* ─── Navbar ─── */}
      <nav className={`lp-navbar ${navScrolled ? "lp-navbar-scrolled" : ""}`}>
        <div className="lp-navbar-inner">
          <a href="#" className="lp-logo" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }) }}>
            <BrandFull height={28} />
          </a>

          <ul className="lp-nav-links">
            <li><a href="#features" onClick={(e) => { e.preventDefault(); scrollTo("features") }}>Features</a></li>
            <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo("how-it-works") }}>How it Works</a></li>
            <li><a href="#tech-stack" onClick={(e) => { e.preventDefault(); scrollTo("tech-stack") }}>Tech Stack</a></li>
            <li>
              <a
                href="https://github.com/Amruth0-0/SyncIDE"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
              >
                <GithubIcon size={16} /> GitHub
              </a>
            </li>
            <li>
              <button className="lp-nav-cta" onClick={onGetStarted}>
                Get Started <ArrowRight size={15} />
              </button>
            </li>
          </ul>
        </div>
      </nav>

      {/* ─── Hero Section ─── */}
      <section className="lp-hero" ref={heroRef}>
        <div className="lp-bg-glow-purple" />

        <div className="lp-reveal lp-hero-badge flex items-center gap-2">
          <BrandIcon size={14} color="currentColor" />
          Open-Source Collaborative IDE
        </div>

        <h1 className="lp-reveal lp-reveal-delay-1 lp-hero-title">
          Pair Program<br />
          <span className="lp-hero-title-gradient">Anywhere, Instantly</span>
        </h1>

        <p className="lp-reveal lp-reveal-delay-2 lp-hero-subtitle">
          A real-time collaborative code editor in your browser. Write, execute, and discuss JavaScript & TypeScript together — powered by CRDTs, Monaco Editor, and secure sandboxed execution.
        </p>

        <div className="lp-reveal lp-reveal-delay-3 lp-hero-actions">
          <button className="lp-btn-primary" onClick={onGetStarted}>
            <Zap size={18} /> Start Coding
          </button>
          <a
            href="https://github.com/Amruth0-0/SyncIDE"
            target="_blank"
            rel="noopener noreferrer"
            className="lp-btn-secondary"
          >
            <GithubIcon size={18} /> Star on GitHub
          </a>
        </div>

        {/* Code Mockup */}
        <div className="lp-reveal lp-reveal-delay-4 lp-code-mockup">
          <div className="lp-code-titlebar">
            <span className="lp-code-dot lp-code-dot-red" />
            <span className="lp-code-dot lp-code-dot-yellow" />
            <span className="lp-code-dot lp-code-dot-green" />
            <span className="lp-code-titlebar-text">main.js — SyncIDE</span>
          </div>
          <div className="lp-code-body">
            <div><span className="lp-cc">{"// 🚀 Welcome to SyncIDE — Collaborative Pair Programming"}</span></div>
            <div>&nbsp;</div>
            <div>
              <span className="lp-ck">{"const "}</span>
              <span className="lp-cp">{"room "}</span>
              <span className="lp-ck">{"= "}</span>
              <span className="lp-cf">{"createRoom"}</span>
              <span className="lp-cp">{"("}</span>
              <span className="lp-cs">{'"pair-session"'}</span>
              <span className="lp-cp">{");"}</span>
            </div>
            <div>
              <span className="lp-ck">{"const "}</span>
              <span className="lp-cp">{"editor "}</span>
              <span className="lp-ck">{"= "}</span>
              <span className="lp-ck">{"await "}</span>
              <span className="lp-cp">{"room."}</span>
              <span className="lp-cf">{"connect"}</span>
              <span className="lp-cp">{"();"}</span>
            </div>
            <div>&nbsp;</div>
            <div>
              <span className="lp-cp">{"editor."}</span>
              <span className="lp-cf">{"onCollaborator"}</span>
              <span className="lp-cp">{"("}</span>
              <span className="lp-cp">{"("}</span>
              <span className="lp-cn">{"user"}</span>
              <span className="lp-cp">{")"}</span>
              <span className="lp-ck">{" => "}</span>
              <span className="lp-cp">{"{"}</span>
            </div>
            <div>
              <span className="lp-cp">{"  console."}</span>
              <span className="lp-cf">{"log"}</span>
              <span className="lp-cp">{"("}</span>
              <span className="lp-cs">{"`${user.name} joined!`"}</span>
              <span className="lp-cp">{");"}</span>
              <span className="lp-collab-cursor lp-collab-cursor-1" data-user="Alice"> </span>
            </div>
            <div>
              <span className="lp-cp">{"});"}</span>
            </div>
            <div>&nbsp;</div>
            <div>
              <span className="lp-cp">{"editor."}</span>
              <span className="lp-cf">{"run"}</span>
              <span className="lp-cp">{"();"}</span>
              <span className="lp-collab-cursor lp-collab-cursor-2" data-user="Bob"> </span>
              <span className="lp-code-cursor" />
            </div>
          </div>
        </div>

        {/* Scroll down indicator */}
        <div className="lp-scroll-indicator" onClick={() => scrollTo("features")}>
          <span>Scroll to explore</span>
          <ChevronDown size={16} />
        </div>
      </section>

      <div className="lp-divider" />

      {/* ─── Features Section ─── */}
      <section className="lp-section" id="features" ref={featuresRef}>
        <div className="lp-reveal lp-section-label">
          <span className="lp-section-label-line" />
          Features
        </div>
        <h2 className="lp-reveal lp-reveal-delay-1 lp-section-title">
          Everything you need to<br />pair program effectively
        </h2>
        <p className="lp-reveal lp-reveal-delay-2 lp-section-subtitle">
          A complete collaborative IDE experience — from real-time editing to code execution — all running in your browser with zero setup.
        </p>

        <div className="lp-features-grid">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={`lp-reveal lp-reveal-delay-${Math.min(i + 1, 7)} lp-feature-card`}
            >
              <div className={`lp-feature-icon ${f.iconColor}`}>
                <f.icon size={22} />
              </div>
              <h3 className="lp-feature-title">{f.title}</h3>
              <p className="lp-feature-desc">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="lp-divider" />

      {/* ─── How It Works ─── */}
      <section className="lp-section" id="how-it-works" ref={hiwRef}>
        <div style={{ textAlign: "center" }}>
          <div className="lp-reveal lp-section-label" style={{ justifyContent: "center" }}>
            <span className="lp-section-label-line" />
            How It Works
          </div>
          <h2 className="lp-reveal lp-reveal-delay-1 lp-section-title">
            Three steps. Zero friction.
          </h2>
          <p className="lp-reveal lp-reveal-delay-2 lp-section-subtitle" style={{ margin: "0 auto" }}>
            Get from zero to pair-programming in under 30 seconds. No downloads, no installs, no accounts.
          </p>
        </div>

        <div className="lp-hiw-container">
          {HOW_IT_WORKS.map((step, i) => (
            <div key={step.number} className={`lp-reveal lp-reveal-delay-${i + 2} lp-hiw-step`}>
              <div className="lp-hiw-number">{step.number}</div>
              <h3 className="lp-hiw-title">{step.title}</h3>
              <p className="lp-hiw-desc">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="lp-divider" />

      {/* ─── Tech Stack ─── */}
      <section className="lp-section" id="tech-stack" ref={techRef}>
        <div style={{ textAlign: "center" }}>
          <div className="lp-reveal lp-section-label" style={{ justifyContent: "center" }}>
            <span className="lp-section-label-line" />
            Tech Stack
          </div>
          <h2 className="lp-reveal lp-reveal-delay-1 lp-section-title">
            Built on a modern foundation
          </h2>
          <p className="lp-reveal lp-reveal-delay-2 lp-section-subtitle" style={{ margin: "0 auto" }}>
            Cutting-edge technologies working in harmony for a rock-solid collaborative experience.
          </p>
        </div>

        <div className="lp-tech-grid">
          {TECH_STACK.map((t, i) => (
            <div key={t.name} className={`lp-reveal lp-reveal-delay-${Math.min(i + 1, 7)} lp-tech-badge`}>
              <span className="lp-tech-badge-icon">{t.icon}</span>
              {t.name}
            </div>
          ))}
        </div>
      </section>

      <div className="lp-divider" />

      {/* ─── CTA Section ─── */}
      <section className="lp-cta-section" ref={ctaRef}>
        <div className="lp-cta-glow" />
        <div className="lp-reveal">
          <div className="lp-section-label" style={{ justifyContent: "center" }}>
            <Sparkles size={14} />
            Ready to start?
          </div>
        </div>
        <h2 className="lp-reveal lp-reveal-delay-1 lp-section-title" style={{ maxWidth: 700, margin: "0 auto 1rem" }}>
          Start pair programming<br />
          <span className="lp-hero-title-gradient">in seconds</span>
        </h2>
        <p className="lp-reveal lp-reveal-delay-2 lp-section-subtitle" style={{ margin: "0 auto 2.5rem" }}>
          No accounts. No downloads. Just open a room, share the link, and start coding together.
        </p>
        <div className="lp-reveal lp-reveal-delay-3 lp-hero-actions">
          <button className="lp-btn-primary" onClick={onGetStarted}>
            <Zap size={18} /> Launch Editor
          </button>
          <a
            href="https://github.com/Amruth0-0/SyncIDE"
            target="_blank"
            rel="noopener noreferrer"
            className="lp-btn-secondary"
          >
            <GithubIcon size={18} /> View Source
          </a>
        </div>
      </section>

      {/* ─── Footer ─── */}
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <span className="lp-footer-text flex items-center gap-2">
            <BrandIcon size={16} color="currentColor" />
            © {new Date().getFullYear()} SyncIDE — Open Source Collaborative IDE
          </span>
          <div className="lp-footer-links">
            <a href="https://github.com/Amruth0-0/SyncIDE" target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href="https://github.com/Amruth0-0/SyncIDE/issues" target="_blank" rel="noopener noreferrer">Issues</a>
            <a href="https://github.com/Amruth0-0/SyncIDE#readme" target="_blank" rel="noopener noreferrer">Docs</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
