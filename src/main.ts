import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./style.css";

gsap.registerPlugin(ScrollTrigger);

// Reusable structure for future contact form categories
export const FORM_CATEGORIES = [
  "Projetos",
  "Obras",
  "Licenciamento",
  "Segurança",
  "ISO",
  "Reclamações",
  "Dúvidas"
] as const;

type Breakpoint = "desktop" | "mobile";

type Project = {
  id: string;
  slug: string;
  title: string;
  category: string;
  client?: string;
  summary: string;
  image: string;
  imageAlt: string;
  objectPosition: string;
  featured: boolean;
  order: number;
};

const PROJECTS: Project[] = [
  {
    id: "project-macae-residential",
    slug: "predio-residencial-macae",
    title: "Prédio Residencial em Macaé",
    category: "Construção residencial",
    summary:
      "Registro da execução de uma edificação residencial em Macaé, com acompanhamento das etapas estruturais e construtivas.",
    image: "/images/projetos/Residencial em Macaé.jpeg",
    imageAlt: "Registro de obra de edificação residencial em Macaé em etapa estrutural.",
    objectPosition: "center center",
    featured: true,
    order: 1,
  },
  {
    id: "project-saude-petrobras",
    slug: "saude-petrobras",
    title: "Projeto e Construção — Saúde Petrobras",
    category: "Projeto corporativo",
    client: "Saúde Petrobras",
    summary:
      "Desenvolvimento de solução para ambiente corporativo da Saúde Petrobras, integrando funcionalidade, organização espacial e necessidades técnicas.",
    image: "/images/projetos/Saúde Petrobras.jpeg",
    imageAlt: "Ambiente corporativo desenvolvido para a Saúde Petrobras.",
    objectPosition: "center center",
    featured: true,
    order: 2,
  },
  {
    id: "project-fulgro-brasil",
    slug: "fulgro-do-brasil",
    title: "Fulgro do Brasil",
    category: "Obra industrial",
    client: "Fulgro do Brasil",
    summary:
      "Execução de serviço em ambiente industrial, com atenção às condições técnicas, ao planejamento da operação e ao controle das etapas de obra.",
    image: "/images/projetos/Fulgro_do_brasil.jpg",
    imageAlt: "Registro de serviço em ambiente industrial para a Fulgro do Brasil.",
    objectPosition: "center center",
    featured: true,
    order: 3,
  },
  {
    id: "project-condominio-viverde",
    slug: "condominio-viverde",
    title: "Condomínio Viverde",
    category: "Residencial",
    summary:
      "Projeto residencial contemporâneo desenvolvido para integrar identidade arquitetônica, funcionalidade e valorização do imóvel.",
    image: "/images/projetos/Condomínio Viverde.jpeg",
    imageAlt: "Residência contemporânea do Condomínio Viverde.",
    objectPosition: "center center",
    featured: true,
    order: 4,
  },
].sort((a, b) => a.order - b.order);

// The masters have no static hold at either end — camera moves continuously
// from frame 0 to the last frame — so the full clip is usable.
const START_TIME = 0;
const END_TIME = 9.9;
const USABLE_DURATION = END_TIME - START_TIME;

// Per-breakpoint scroll distance and interpolation smoothing — the two knobs
// meant to be re-tuned by eye. SMOOTHING is a plain per-frame lerp factor
// (currentTime += delta * SMOOTHING each rAF tick), not a time-normalized
// rate, so values stay directly comparable to what was tested visually.
const SCROLL_VH: Record<Breakpoint, number> = {
  desktop: 380,
  mobile: 300,
};
const SMOOTHING: Record<Breakpoint, number> = {
  desktop: 0.075,
  mobile: 0.09,
};

// Skip seeks smaller than this to avoid redundant decoder work / jitter.
const MIN_SEEK_DELTA = 0.003;

// Overlay + logo: fade begins immediately (soft) and completes by 15%.
const OVERLAY_FADE_END = 0.15;

// Beyond this fraction of scroll, the mapping below blends from linear into
// a decelerating tail so the last stretch reads as "holding" the hall instead
// of continuing to race through footage.
const DECEL_BLEND_START = 0.75;


const SOURCES: Record<Breakpoint, { src: string; poster: string }> = {
  desktop: {
    src: "/videos/chapter-01-desktop.mp4",
    poster: "/videos/chapter-01-desktop-poster.jpg",
  },
  mobile: {
    src: "/videos/chapter-01-mobile.mp4",
    poster: "/videos/chapter-01-mobile-poster.jpg",
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Maps raw scroll progress (0..1) to "cinematic" progress used for the video
// timeline: linear through the main advance (so 15%-90% reads as a steady,
// continuous approach), blending smoothly into a decelerating tail so the
// last quarter settles into the hall instead of arriving abruptly.
function mapToCinematicProgress(raw: number): number {
  const linear = raw;
  const decelerated = 1 - (1 - raw) ** 3;
  const tailWeight = smoothstep(DECEL_BLEND_START, 1, raw);
  return linear * (1 - tailWeight) + decelerated * tailWeight;
}

// Text/logo fade: gentle at first, then resolves quickly — fully gone by
// OVERLAY_FADE_END (15%).
function overlayOpacityForProgress(raw: number): number {
  const t = clamp(raw / OVERLAY_FADE_END, 0, 1);
  return 1 - t * t;
}

const video = document.getElementById("hero-video") as HTMLVideoElement;
const heroScroll = document.getElementById("hero-scroll") as HTMLDivElement;
const heroPin = document.getElementById("hero-pin") as HTMLElement;
const heroVeil = document.getElementById("hero-veil") as HTMLElement;
const heroLogo = document.getElementById("hero-logo") as HTMLElement;
const overlay = document.getElementById("hero-overlay") as HTMLElement;
const scrollHint = document.getElementById("hero-scroll-hint") as HTMLElement;
const debugPanel = document.getElementById("hero-debug") as HTMLElement | null;
const debugBreakpointEl = document.getElementById("debug-breakpoint") as HTMLElement | null;
const debugProgressEl = document.getElementById("debug-progress") as HTMLElement | null;
const debugTargetEl = document.getElementById("debug-target") as HTMLElement | null;
const debugCurrentEl = document.getElementById("debug-current") as HTMLElement | null;
const debugDurationEl = document.getElementById("debug-duration") as HTMLElement | null;
const chapter2Bg = document.getElementById("chapter-2-fixed-bg") as HTMLElement;
const chapter2BgImg = document.querySelector(".chapter-2-bg-img") as HTMLElement;
const chapter3Bg = document.getElementById("chapter-3-fixed-bg") as HTMLElement;
const chapter3BgImg = document.querySelector(".chapter-3-bg-img") as HTMLElement;
const chapter4Bg = document.getElementById("chapter-4-fixed-bg") as HTMLElement;
const chapter4BgImg = document.querySelector(".chapter-4-bg-img") as HTMLElement;
const chapter5Bg = document.getElementById("chapter-5-fixed-bg") as HTMLElement;
const chapter5BgImg = document.querySelector(".chapter-5-bg-img") as HTMLElement;
const chapter6Bg = document.getElementById("chapter-6-fixed-bg") as HTMLElement;
const chapter6BgImg = document.querySelector(".chapter-6-bg-img") as HTMLElement;

const desktopQuery = window.matchMedia("(min-width: 768px)");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const DEBUG_PANEL_ENABLED =
  import.meta.env.DEV && new URLSearchParams(window.location.search).has("debugHero");

let currentBreakpoint: Breakpoint | null = null;
let scrollTrigger: ScrollTrigger | null = null;
let rafId: number | null = null;
let targetTime = START_TIME;
let progress = 0;
let metadataReady = false;

function getBreakpoint(): Breakpoint {
  return desktopQuery.matches ? "desktop" : "mobile";
}

function updateDebug() {
  if (!DEBUG_PANEL_ENABLED || !debugPanel) return;
  if (debugBreakpointEl) debugBreakpointEl.textContent = currentBreakpoint ?? "-";
  if (debugProgressEl) debugProgressEl.textContent = progress.toFixed(3);
  if (debugTargetEl) debugTargetEl.textContent = targetTime.toFixed(2);
  if (debugCurrentEl) debugCurrentEl.textContent = video.currentTime.toFixed(2);
  if (debugDurationEl) debugDurationEl.textContent = USABLE_DURATION.toFixed(2);
}

function tick() {
  if (metadataReady && currentBreakpoint) {
    const delta = targetTime - video.currentTime;
    if (Math.abs(delta) > MIN_SEEK_DELTA) {
      const next = video.currentTime + delta * SMOOTHING[currentBreakpoint];
      video.currentTime = clamp(next, START_TIME, END_TIME);
    }
  }

  updateDebug();
  rafId = requestAnimationFrame(tick);
}

function startRaf() {
  if (rafId !== null) return;
  rafId = requestAnimationFrame(tick);
}

function stopRaf() {
  if (rafId === null) return;
  cancelAnimationFrame(rafId);
  rafId = null;
}

function applyRawProgress(raw: number) {
  progress = raw;

  // Let the video play until progress reaches 0.85
  const videoEndProgress = 0.85;
  const videoRaw = clamp(raw / videoEndProgress, 0, 1);
  const cinematic = mapToCinematicProgress(videoRaw);
  targetTime = clamp(START_TIME + cinematic * USABLE_DURATION, START_TIME, END_TIME);

  const textOpacity = overlayOpacityForProgress(raw);
  overlay.style.opacity = String(textOpacity);
  overlay.style.pointerEvents = textOpacity < 0.05 ? "none" : "auto";
  scrollHint.style.opacity = String(textOpacity);
  heroLogo.style.opacity = String(textOpacity);

  // Crossfade the single Chapter 2 room container between 0.82 and 0.98.
  const fadeStart = 0.82;
  const fadeEnd = 0.98;
  const transitionOpacity = clamp((raw - fadeStart) / (fadeEnd - fadeStart), 0, 1);

  if (chapter2Bg) {
    chapter2Bg.style.opacity = String(transitionOpacity);
  }

  if (chapter2BgImg) {
    const scaleVal = 1.01 + transitionOpacity * 0.02;
    chapter2BgImg.style.transform = `scale(${scaleVal})`;
  }

  // Fade out video opacity to match
  if (video) {
    if (video.classList.contains("is-ready")) {
      video.style.opacity = String(1 - transitionOpacity);
    } else {
      video.style.opacity = "";
    }
  }

  // Keep the black veil hidden since we transition directly to the room image
  heroVeil.style.opacity = "0";
}

function teardownScrollTrigger() {
  if (!scrollTrigger) return;
  scrollTrigger.kill();
  scrollTrigger = null;
}

function setupScrollTrigger(breakpoint: Breakpoint) {
  teardownScrollTrigger();
  heroScroll.style.height = `${SCROLL_VH[breakpoint]}vh`;

  scrollTrigger = ScrollTrigger.create({
    trigger: heroScroll,
    start: "top top",
    end: "bottom bottom",
    pin: heroPin,
    scrub: true,
    onUpdate(self) {
      applyRawProgress(self.progress);
    },
  });
}

function loadVideo(breakpoint: Breakpoint) {
  metadataReady = false;
  video.classList.remove("is-ready");

  const config = SOURCES[breakpoint];
  video.poster = config.poster;

  video.onloadedmetadata = () => {
    video.currentTime = START_TIME;
  };

  video.onseeked = () => {
    metadataReady = true;
    video.classList.add("is-ready");
  };

  video.onplay = () => video.pause();

  video.src = config.src;
  video.load();

  // Never let the page stay hidden indefinitely if preload/seek stalls.
  window.setTimeout(() => {
    if (!metadataReady) {
      metadataReady = true;
      video.classList.add("is-ready");
    }
  }, 2500);
}

function applyBreakpoint(breakpoint: Breakpoint) {
  if (breakpoint === currentBreakpoint) return;
  currentBreakpoint = breakpoint;
  heroScroll.dataset.breakpoint = breakpoint;
  loadVideo(breakpoint);
  setupScrollTrigger(breakpoint);
}

function enterReducedMotion() {
  teardownScrollTrigger();
  stopRaf();
  currentBreakpoint = null;
  document.body.classList.add("reduced-motion");
  heroScroll.classList.add("reduced-motion");
  heroScroll.style.height = "100svh";
  const breakpoint = getBreakpoint();
  video.poster = SOURCES[breakpoint].poster;
  overlay.style.opacity = "1";
  overlay.style.pointerEvents = "auto";
  scrollHint.style.display = "none";
  heroLogo.style.opacity = "1";
  heroVeil.style.opacity = "0";
  if (chapter2Bg) {
    chapter2Bg.style.opacity = "0";
  }
  if (chapter2BgImg) chapter2BgImg.style.transform = "none";
  if (video) {
    video.style.opacity = "";
  }
}

function exitReducedMotion() {
  document.body.classList.remove("reduced-motion");
  heroScroll.classList.remove("reduced-motion");
  scrollHint.style.display = "";
  applyBreakpoint(getBreakpoint());
  startRaf();
}

let chapter2Timeline: gsap.core.Timeline | null = null;
let chapter2ScrollTrigger: ScrollTrigger | null = null;
let chapter3Timeline: gsap.core.Timeline | null = null;
let chapter3ScrollTrigger: ScrollTrigger | null = null;
let chapter3ExitTrigger: ScrollTrigger | null = null;
let chapter4Timeline: gsap.core.Timeline | null = null;
let chapter4ScrollTrigger: ScrollTrigger | null = null;
let chapter4ExitTrigger: ScrollTrigger | null = null;
let chapter5Timeline: gsap.core.Timeline | null = null;
let chapter5ScrollTrigger: ScrollTrigger | null = null;
let chapter5ExitTrigger: ScrollTrigger | null = null;
let chapter6PreloadTrigger: ScrollTrigger | null = null;
let chapter6Timeline: gsap.core.Timeline | null = null;
let chapter6ScrollTrigger: ScrollTrigger | null = null;
let chapter6ExitTrigger: ScrollTrigger | null = null;
let chapter6ImagePreloaded = false;

function setupChapter2Timeline() {
  if (chapter2Timeline) {
    chapter2Timeline.kill();
    chapter2Timeline = null;
  }
  if (chapter2ScrollTrigger) {
    chapter2ScrollTrigger.kill();
    chapter2ScrollTrigger = null;
  }

  if (reducedMotionQuery.matches) {
    // In reduced motion, make sure all elements are visible statically
    gsap.set(
      ".chapter-2-fixed-bg, .chapter-2-overlay, .chapter-2-line, .chapter-2-signature, .chapter-2-intro, .chapter-2-eyebrow, .chapter-2-title, .chapter-2-desc-main, .chapter-2-desc-sub, .diferencial-item, .chapter-2-cta",
      {
        opacity: 1,
        y: 0,
        scaleX: 1,
      }
    );
    gsap.set(".chapter-2-bg-img", { clearProps: "transform" });
    return;
  }

  gsap.set(".chapter-2-overlay, .chapter-2-line, .chapter-2-eyebrow, .chapter-2-title, .chapter-2-desc-main, .chapter-2-desc-sub, .diferencial-item, .chapter-2-cta", {
    opacity: 0,
    y: 24,
  });
  gsap.set(".chapter-2-intro", { opacity: 1, y: 0 });
  gsap.set(".chapter-2-line", {
    scaleX: 0,
    transformOrigin: "left center",
    y: 0,
  });
  gsap.set(".chapter-2-signature", {
    opacity: 0,
    y: 12,
  });

  chapter2Timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });

  chapter2Timeline
    .to(".chapter-2-signature", { opacity: 1, y: 0, duration: 0.35 }, 0.1)
    .to(".chapter-2-bg-img", { scale: 1.045, duration: 3.3, ease: "none" }, 0)
    .to(".chapter-2-overlay", { opacity: 1, y: 0, duration: 0.45 }, 1.5)
    .to(".chapter-2-line", { opacity: 1, scaleX: 1, duration: 0.35 }, 1.62)
    .to(".chapter-2-eyebrow", { opacity: 1, y: 0, duration: 0.35 }, 1.72)
    .to(".chapter-2-title", { opacity: 1, y: 0, duration: 0.42 }, 1.86)
    .to(".chapter-2-desc-main", { opacity: 1, y: 0, duration: 0.42 }, 2.02)
    .to(".chapter-2-desc-sub", { opacity: 1, y: 0, duration: 0.42 }, 2.18)
    .to(".diferencial-item", { opacity: 1, y: 0, duration: 0.55, stagger: 0.08 }, 2.42)
    .to(".chapter-2-cta", { opacity: 1, y: 0, duration: 0.45 }, 2.88);

  chapter2ScrollTrigger = ScrollTrigger.create({
    trigger: "#chapter-2",
    start: "top bottom",
    end: "bottom top",
    onEnter: () => {
      if (chapter2Bg) chapter2Bg.style.opacity = "1";
      chapter2Timeline?.play(0);
    },
    onEnterBack: () => {
      if (chapter2Bg) chapter2Bg.style.opacity = "1";
      chapter2Timeline?.play();
    },
    onLeaveBack: () => {
      chapter2Timeline?.reverse();
    },
  });
}

function setupChapter3Timeline() {
  if (chapter3Timeline) {
    chapter3Timeline.kill();
    chapter3Timeline = null;
  }
  if (chapter3ScrollTrigger) {
    chapter3ScrollTrigger.kill();
    chapter3ScrollTrigger = null;
  }
  if (chapter3ExitTrigger) {
    chapter3ExitTrigger.kill();
    chapter3ExitTrigger = null;
  }

  if (reducedMotionQuery.matches) {
    gsap.set(
      ".chapter-3-fixed-bg, .chapter-3-overlay, .chapter-3-line, .chapter-3-signature, .chapter-3-intro, .chapter-3-eyebrow, .chapter-3-title, .chapter-3-desc-main, .chapter-3-desc-sub, .process-step, .chapter-3-cta",
      {
        opacity: 1,
        y: 0,
        scaleX: 1,
      }
    );
    gsap.set(".chapter-3-bg-img", { clearProps: "transform" });
    return;
  }

  gsap.set(".chapter-3-fixed-bg", { opacity: 0 });
  gsap.set(".chapter-3-overlay, .chapter-3-line, .chapter-3-eyebrow, .chapter-3-title, .chapter-3-desc-main, .chapter-3-desc-sub, .process-step, .chapter-3-cta", {
    opacity: 0,
    y: 24,
  });
  gsap.set(".chapter-3-intro", { opacity: 1, y: 0 });
  gsap.set(".chapter-3-line", {
    scaleX: 0,
    transformOrigin: "right center",
    y: 0,
  });
  gsap.set(".chapter-3-signature", {
    opacity: 0,
    y: 12,
  });

  chapter3Timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });

  chapter3Timeline
    .to(".chapter-3-signature", { opacity: 1, y: 0, duration: 0.35 }, 0.12)
    .to(".chapter-3-bg-img", { scale: 1.045, xPercent: -1.2, duration: 3.45, ease: "none" }, 0)
    .to(".chapter-3-overlay", { opacity: 1, y: 0, duration: 0.46 }, 1.5)
    .to(".chapter-3-line", { opacity: 1, scaleX: 1, duration: 0.34 }, 1.62)
    .to(".chapter-3-eyebrow", { opacity: 1, y: 0, duration: 0.34 }, 1.72)
    .to(".chapter-3-title", { opacity: 1, y: 0, duration: 0.42 }, 1.86)
    .to(".chapter-3-desc-main", { opacity: 1, y: 0, duration: 0.42 }, 2.04)
    .to(".chapter-3-desc-sub", { opacity: 1, y: 0, duration: 0.42 }, 2.2)
    .to(".process-step", { opacity: 1, y: 0, duration: 0.54, stagger: 0.08 }, 2.42)
    .to(".chapter-3-cta", { opacity: 1, y: 0, duration: 0.45 }, 2.94);

  chapter3ScrollTrigger = ScrollTrigger.create({
    trigger: "#capitulo-3",
    start: "top bottom",
    end: "top top",
    scrub: true,
    onUpdate(self) {
      const eased = self.progress * self.progress * (3 - 2 * self.progress);
      if (chapter3Bg) chapter3Bg.style.opacity = String(eased);
      if (chapter3BgImg) {
        const scaleVal = 1.01 + eased * 0.018;
        chapter3BgImg.style.transform = `scale(${scaleVal}) translateX(${eased * -0.5}%)`;
      }
    },
    onLeave: () => {
      if (chapter3Bg) chapter3Bg.style.opacity = "1";
      chapter3Timeline?.play(0);
    },
    onEnterBack: () => {
      if (chapter3Bg) chapter3Bg.style.opacity = "1";
    },
    onLeaveBack: () => {
      if (chapter3Bg) chapter3Bg.style.opacity = "0";
      chapter3Timeline?.reverse();
    },
  });

  chapter3ExitTrigger = ScrollTrigger.create({
    trigger: "#capitulo-3",
    start: "bottom 118%",
    end: "bottom 82%",
    scrub: true,
    onUpdate(self) {
      const fade = 1 - self.progress;
      gsap.set(".chapter-3-intro, .chapter-3-process, .chapter-3-cta", { opacity: fade });
      gsap.set(".chapter-3-overlay, .chapter-3-line", { opacity: fade });
    },
  });
}

function setupChapter4Timeline() {
  if (chapter4Timeline) {
    chapter4Timeline.kill();
    chapter4Timeline = null;
  }
  if (chapter4ScrollTrigger) {
    chapter4ScrollTrigger.kill();
    chapter4ScrollTrigger = null;
  }
  if (chapter4ExitTrigger) {
    chapter4ExitTrigger.kill();
    chapter4ExitTrigger = null;
  }

  if (reducedMotionQuery.matches) {
    gsap.set(
      ".chapter-4-fixed-bg, .chapter-4-overlay, .chapter-4-line, .chapter-4-signature, .chapter-4-intro, .chapter-4-eyebrow, .chapter-4-title, .chapter-4-desc-main, .chapter-4-desc-sub, .technical-pillar, .chapter-4-cta",
      {
        opacity: 1,
        y: 0,
        scaleX: 1,
      }
    );
    gsap.set(".chapter-4-bg-img", { clearProps: "transform" });
    return;
  }

  gsap.set(".chapter-4-fixed-bg", { opacity: 0 });
  gsap.set(".chapter-4-overlay, .chapter-4-line, .chapter-4-eyebrow, .chapter-4-title, .chapter-4-desc-main, .chapter-4-desc-sub, .technical-pillar, .chapter-4-cta", {
    opacity: 0,
    y: 24,
  });
  gsap.set(".chapter-4-intro", { opacity: 1, y: 0 });
  gsap.set(".chapter-4-line", {
    scaleX: 0,
    transformOrigin: "left center",
    y: 0,
  });
  gsap.set(".chapter-4-signature", {
    opacity: 0,
    y: 12,
  });

  chapter4Timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });

  chapter4Timeline
    .to(".chapter-4-signature", { opacity: 1, y: 0, duration: 0.35 }, 0.12)
    .to(".chapter-4-bg-img", { scale: 1.045, xPercent: 1.1, duration: 3.45, ease: "none" }, 0)
    .to(".chapter-4-overlay", { opacity: 1, y: 0, duration: 0.46 }, 1.5)
    .to(".chapter-4-line", { opacity: 1, scaleX: 1, duration: 0.34 }, 1.62)
    .to(".chapter-4-eyebrow", { opacity: 1, y: 0, duration: 0.34 }, 1.72)
    .to(".chapter-4-title", { opacity: 1, y: 0, duration: 0.42 }, 1.86)
    .to(".chapter-4-desc-main", { opacity: 1, y: 0, duration: 0.42 }, 2.04)
    .to(".chapter-4-desc-sub", { opacity: 1, y: 0, duration: 0.42 }, 2.2)
    .to(".technical-pillar", { opacity: 1, y: 0, duration: 0.54, stagger: 0.08 }, 2.42)
    .to(".chapter-4-cta", { opacity: 1, y: 0, duration: 0.45 }, 2.94);

  chapter4ScrollTrigger = ScrollTrigger.create({
    trigger: "#capitulo-4",
    start: "top bottom",
    end: "top top",
    scrub: true,
    onUpdate(self) {
      const eased = self.progress * self.progress * (3 - 2 * self.progress);
      if (chapter4Bg) chapter4Bg.style.opacity = String(eased);
      if (chapter4BgImg) {
        const scaleVal = 1.01 + eased * 0.018;
        chapter4BgImg.style.transform = `scale(${scaleVal}) translateX(${eased * 0.45}%)`;
      }
    },
    onLeave: () => {
      if (chapter4Bg) chapter4Bg.style.opacity = "1";
      chapter4Timeline?.play(0);
    },
    onEnterBack: () => {
      if (chapter4Bg) chapter4Bg.style.opacity = "1";
    },
    onLeaveBack: () => {
      if (chapter4Bg) chapter4Bg.style.opacity = "0";
      chapter4Timeline?.reverse();
    },
  });

  chapter4ExitTrigger = ScrollTrigger.create({
    trigger: "#capitulo-4",
    start: "bottom 118%",
    end: "bottom 82%",
    scrub: true,
    onUpdate(self) {
      const fade = 1 - self.progress;
      gsap.set(".chapter-4-intro, .chapter-4-pillars, .chapter-4-cta", { opacity: fade });
      gsap.set(".chapter-4-overlay, .chapter-4-line", { opacity: fade });
    },
  });
}

function preloadChapter6Image() {
  if (chapter6ImagePreloaded) return;
  chapter6ImagePreloaded = true;
  const image = new Image();
  image.decoding = "async";
  image.src = "/images/07-archdioli-vista-aerea-casa-luxo.png.png";
}

function setupChapter5Timeline() {
  if (chapter5Timeline) {
    chapter5Timeline.kill();
    chapter5Timeline = null;
  }
  if (chapter5ScrollTrigger) {
    chapter5ScrollTrigger.kill();
    chapter5ScrollTrigger = null;
  }
  if (chapter5ExitTrigger) {
    chapter5ExitTrigger.kill();
    chapter5ExitTrigger = null;
  }
  if (chapter6PreloadTrigger) {
    chapter6PreloadTrigger.kill();
    chapter6PreloadTrigger = null;
  }

  if (reducedMotionQuery.matches) {
    gsap.set(
      ".chapter-5-fixed-bg, .chapter-5-overlay, .chapter-5-light, .chapter-5-line, .chapter-5-signature, .chapter-5-intro, .chapter-5-eyebrow, .chapter-5-title, .chapter-5-desc-main, .chapter-5-desc-sub, .experience-value, .chapter-5-cta",
      {
        opacity: 1,
        y: 0,
        scaleX: 1,
      }
    );
    gsap.set(".chapter-5-bg-img", { clearProps: "transform" });
    return;
  }

  gsap.set(".chapter-5-fixed-bg", { opacity: 0 });
  gsap.set(".chapter-5-overlay, .chapter-5-light, .chapter-5-line, .chapter-5-eyebrow, .chapter-5-title, .chapter-5-desc-main, .chapter-5-desc-sub, .experience-value, .chapter-5-cta", {
    opacity: 0,
    y: 24,
  });
  gsap.set(".chapter-5-intro", { opacity: 1, y: 0 });
  gsap.set(".chapter-5-line", {
    scaleX: 0,
    transformOrigin: "left center",
    y: 0,
  });
  gsap.set(".chapter-5-signature", {
    opacity: 0,
    y: 12,
  });
  gsap.set(".chapter-5-light", {
    y: 0,
    xPercent: -12,
  });

  chapter5Timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });

  chapter5Timeline
    .to(".chapter-5-signature", { opacity: 1, y: 0, duration: 0.36 }, 0.12)
    .to(".chapter-5-bg-img", { scale: 1.052, xPercent: -0.8, yPercent: -0.8, duration: 4.25, ease: "none" }, 0)
    .to(".chapter-5-light", { opacity: 0.38, xPercent: 0, duration: 0.62 }, 1.75)
    .to(".chapter-5-line", { opacity: 1, scaleX: 1, duration: 0.38 }, 1.82)
    .to(".chapter-5-overlay", { opacity: 1, y: 0, duration: 0.5 }, 1.92)
    .to(".chapter-5-eyebrow", { opacity: 1, y: 0, duration: 0.36 }, 2.04)
    .to(".chapter-5-title", { opacity: 1, y: 0, duration: 0.52 }, 2.2)
    .to(".chapter-5-desc-main", { opacity: 1, y: 0, duration: 0.5 }, 2.42)
    .to(".chapter-5-desc-sub", { opacity: 1, y: 0, duration: 0.5 }, 2.62)
    .to(".experience-value", { opacity: 1, y: 0, duration: 0.66, stagger: 0.12 }, 2.9)
    .to(".chapter-5-cta", { opacity: 1, y: 0, duration: 0.46 }, 3.56);

  chapter5ScrollTrigger = ScrollTrigger.create({
    trigger: "#capitulo-5",
    start: "top bottom",
    end: "top top",
    scrub: true,
    onUpdate(self) {
      const eased = self.progress * self.progress * (3 - 2 * self.progress);
      if (chapter5Bg) chapter5Bg.style.opacity = String(eased);
      if (chapter5BgImg) {
        const scaleVal = 1.012 + eased * 0.02;
        chapter5BgImg.style.transform = `scale(${scaleVal}) translate(${eased * -0.45}%, ${eased * -0.35}%)`;
      }
    },
    onLeave: () => {
      if (chapter5Bg) chapter5Bg.style.opacity = "1";
      chapter5Timeline?.play(0);
    },
    onEnterBack: () => {
      if (chapter5Bg) chapter5Bg.style.opacity = "1";
    },
    onLeaveBack: () => {
      if (chapter5Bg) chapter5Bg.style.opacity = "0";
      chapter5Timeline?.reverse();
    },
  });

  chapter5ExitTrigger = ScrollTrigger.create({
    trigger: "#capitulo-5",
    start: "bottom 118%",
    end: "bottom 82%",
    scrub: true,
    onUpdate(self) {
      const fade = 1 - self.progress;
      gsap.set(".chapter-5-intro, .chapter-5-values, .chapter-5-cta", { opacity: fade });
      gsap.set(".chapter-5-overlay, .chapter-5-line, .chapter-5-light", { opacity: fade * 0.75 });
    },
  });

  chapter6PreloadTrigger = ScrollTrigger.create({
    trigger: "#capitulo-5",
    start: "bottom 140%",
    once: true,
    onEnter: preloadChapter6Image,
  });
}

function setupChapter6Timeline() {
  if (chapter6Timeline) {
    chapter6Timeline.kill();
    chapter6Timeline = null;
  }
  if (chapter6ScrollTrigger) {
    chapter6ScrollTrigger.kill();
    chapter6ScrollTrigger = null;
  }
  if (chapter6ExitTrigger) {
    chapter6ExitTrigger.kill();
    chapter6ExitTrigger = null;
  }

  if (reducedMotionQuery.matches) {
    gsap.set(
      ".chapter-6-fixed-bg, .chapter-6-overlay, .chapter-6-line, .chapter-6-signature, .chapter-6-intro, .chapter-6-eyebrow, .chapter-6-title, .chapter-6-desc-main, .chapter-6-desc-sub, .commitment-item, .chapter-6-cta",
      {
        opacity: 1,
        y: 0,
        scaleX: 1,
      }
    );
    gsap.set(".chapter-6-bg-img", { clearProps: "transform" });
    return;
  }

  gsap.set(".chapter-6-fixed-bg", { opacity: 0 });
  gsap.set(".chapter-6-overlay, .chapter-6-line, .chapter-6-eyebrow, .chapter-6-title, .chapter-6-desc-main, .chapter-6-desc-sub, .commitment-item, .chapter-6-cta", {
    opacity: 0,
    y: 24,
  });
  gsap.set(".chapter-6-intro", { opacity: 1, y: 0 });
  gsap.set(".chapter-6-line", {
    scaleX: 0,
    transformOrigin: "left center",
    y: 0,
  });
  gsap.set(".chapter-6-signature", {
    opacity: 0,
    y: 12,
  });

  chapter6Timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });

  chapter6Timeline
    .to(".chapter-6-signature", { opacity: 1, y: 0, duration: 0.36 }, 0.12)
    .to(".chapter-6-bg-img", { scale: 1.015, yPercent: -0.7, duration: 4.55, ease: "none" }, 0)
    .to(".chapter-6-line", { opacity: 1, scaleX: 1, duration: 0.38 }, 1.9)
    .to(".chapter-6-overlay", { opacity: 1, y: 0, duration: 0.5 }, 2.0)
    .to(".chapter-6-eyebrow", { opacity: 1, y: 0, duration: 0.36 }, 2.12)
    .to(".chapter-6-title", { opacity: 1, y: 0, duration: 0.56 }, 2.28)
    .to(".chapter-6-desc-main", { opacity: 1, y: 0, duration: 0.5 }, 2.52)
    .to(".chapter-6-desc-sub", { opacity: 1, y: 0, duration: 0.5 }, 2.72)
    .to(".commitment-item", { opacity: 1, y: 0, duration: 0.68, stagger: 0.12 }, 3.0)
    .to(".chapter-6-cta", { opacity: 1, y: 0, duration: 0.48 }, 3.7);

  chapter6ScrollTrigger = ScrollTrigger.create({
    trigger: "#capitulo-6",
    start: "top bottom",
    end: "top top",
    scrub: true,
    onUpdate(self) {
      const eased = self.progress * self.progress * (3 - 2 * self.progress);
      if (chapter6Bg) chapter6Bg.style.opacity = String(eased);
      if (chapter6BgImg) {
        const scaleVal = 1.065 - eased * 0.045;
        chapter6BgImg.style.transform = `scale(${scaleVal}) translateY(${eased * -0.35}%)`;
      }
    },
    onLeave: () => {
      if (chapter6Bg) chapter6Bg.style.opacity = "1";
      chapter6Timeline?.play(0);
    },
    onEnterBack: () => {
      if (chapter6Bg) chapter6Bg.style.opacity = "1";
    },
    onLeaveBack: () => {
      if (chapter6Bg) chapter6Bg.style.opacity = "0";
      chapter6Timeline?.reverse();
    },
  });

  chapter6ExitTrigger = ScrollTrigger.create({
    trigger: "#capitulo-6",
    start: "bottom 118%",
    end: "bottom 82%",
    scrub: true,
    onUpdate(self) {
      const fade = 1 - self.progress;
      gsap.set(".chapter-6-intro, .chapter-6-commitments, .chapter-6-cta", { opacity: fade });
      gsap.set(".chapter-6-overlay, .chapter-6-line", { opacity: fade * 0.75 });
    },
  });
}

function setupProjectSlider() {
  const image = document.getElementById("project-slide-image") as HTMLImageElement | null;
  const counter = document.getElementById("project-counter");
  const category = document.getElementById("project-category");
  const title = document.getElementById("project-title");
  const client = document.getElementById("project-client");
  const summary = document.getElementById("project-summary");
  const prev = document.getElementById("project-prev") as HTMLButtonElement | null;
  const next = document.getElementById("project-next") as HTMLButtonElement | null;
  const dots = document.getElementById("project-dots");
  const slider = document.querySelector(".project-slider") as HTMLElement | null;

  if (!image || !counter || !category || !title || !client || !summary || !prev || !next || !dots || !slider) return;
  if (slider.dataset.sliderInitialized === "true") return;
  slider.dataset.sliderInitialized = "true";

  const slideImage = image;
  const slideCounter = counter;
  const slideCategory = category;
  const slideTitle = title;
  const slideClient = client;
  const slideSummary = summary;
  const slideDots = dots;
  const slidePrev = prev;
  const slideNext = next;
  const sliderRoot = slider;
  let activeIndex = 0;
  let touchStartX = 0;
  let touchStartY = 0;

  const dotButtons = PROJECTS.map((project, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "project-dot";
    button.setAttribute("aria-label", `Mostrar projeto ${index + 1}: ${project.title}`);
    button.addEventListener("click", () => renderProject(index));
    slideDots.appendChild(button);
    return button;
  });

  function renderProject(index: number) {
    activeIndex = (index + PROJECTS.length) % PROJECTS.length;
    const project = PROJECTS[activeIndex];
    const count = String(activeIndex + 1).padStart(2, "0");
    const total = String(PROJECTS.length).padStart(2, "0");

    slideImage.src = project.image;
    slideImage.alt = project.imageAlt;
    slideImage.style.objectPosition = project.objectPosition;
    slideImage.loading = activeIndex === 0 ? "eager" : "lazy";
    slideCounter.textContent = `${count} / ${total}`;
    slideCategory.textContent = project.category;
    slideTitle.textContent = project.title;
    slideClient.textContent = project.client ? `Cliente: ${project.client}` : "";
    slideClient.hidden = !project.client;
    slideSummary.textContent = project.summary;

    dotButtons.forEach((button, dotIndex) => {
      const selected = dotIndex === activeIndex;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-current", selected ? "true" : "false");
    });
  }

  function move(delta: number) {
    renderProject(activeIndex + delta);
  }

  slidePrev.addEventListener("click", () => move(-1));
  slideNext.addEventListener("click", () => move(1));

  sliderRoot.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    }
  });

  sliderRoot.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.changedTouches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
    },
    { passive: true }
  );

  sliderRoot.addEventListener(
    "touchend",
    (event) => {
      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - touchStartX;
      const deltaY = touch.clientY - touchStartY;
      if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY)) return;
      move(deltaX > 0 ? -1 : 1);
    },
    { passive: true }
  );

  sliderRoot.tabIndex = 0;
  renderProject(0);
}

function setupContactForm() {
  const form = document.getElementById("contact-form") as HTMLFormElement | null;
  if (!form) return;
  if (form.dataset.contactInitialized === "true") return;
  form.dataset.contactInitialized = "true";

  const fields = {
    name: form.elements.namedItem("name") as HTMLInputElement,
    email: form.elements.namedItem("email") as HTMLInputElement,
    phone: form.elements.namedItem("phone") as HTMLInputElement,
    location: form.elements.namedItem("location") as HTMLInputElement,
    subject: form.elements.namedItem("subject") as HTMLSelectElement,
    service: form.elements.namedItem("service") as HTMLSelectElement,
    message: form.elements.namedItem("message") as HTMLTextAreaElement,
    consent: form.elements.namedItem("consent") as HTMLInputElement,
  };
  type ContactFieldName = keyof typeof fields;

  const messages = {
    name: "Informe seu nome.",
    email: "Digite um e-mail válido.",
    phone: "Informe um telefone ou WhatsApp.",
    subject: "Selecione o assunto.",
    message: "Escreva uma breve mensagem.",
    consent: "Autorize o contato para continuar.",
  } as const;
  type RequiredContactFieldName = keyof typeof messages;

  (Object.entries(fields) as Array<[ContactFieldName, HTMLElement]>).forEach(([name, field]) => {
    const error = document.getElementById(`contact-${name}-error`);
    if (!error) return;
    error.setAttribute("role", "alert");
    field.setAttribute("aria-describedby", error.id);
    field.addEventListener("input", () => clearError(name));
    field.addEventListener("change", () => clearError(name));
  });

  function clearError(name: ContactFieldName) {
    const field = fields[name];
    const error = document.getElementById(`contact-${name}-error`);
    if (!field || !error) return;
    field.removeAttribute("aria-invalid");
    error.textContent = "";
  }

  function setError(name: RequiredContactFieldName) {
    const field = fields[name];
    const error = document.getElementById(`contact-${name}-error`);
    if (!field || !error) return;
    field.setAttribute("aria-invalid", "true");
    error.textContent = messages[name];
  }

  function validate() {
    let firstInvalid: HTMLElement | null = null;
    (Object.keys(fields) as ContactFieldName[]).forEach(clearError);

    if (!fields.name.value.trim()) {
      setError("name");
      firstInvalid ??= fields.name;
    }

    const email = fields.email.value.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("email");
      firstInvalid ??= fields.email;
    }

    const phoneDigits = fields.phone.value.replace(/\D/g, "");
    if (phoneDigits.length < 10) {
      setError("phone");
      firstInvalid ??= fields.phone;
    }

    if (!fields.subject.value) {
      setError("subject");
      firstInvalid ??= fields.subject;
    }

    if (!fields.message.value.trim()) {
      setError("message");
      firstInvalid ??= fields.message;
    }

    if (!fields.consent.checked) {
      setError("consent");
      firstInvalid ??= fields.consent;
    }

    return firstInvalid;
  }

  function buildWhatsAppMessage() {
    const lines = [
      "Olá, equipe ArchDioli. Gostaria de apresentar um projeto.",
      "",
      `Nome: ${fields.name.value.trim()}`,
      `E-mail: ${fields.email.value.trim()}`,
      `Telefone/WhatsApp: ${fields.phone.value.trim()}`,
      fields.location.value.trim() ? `Cidade/estado: ${fields.location.value.trim()}` : "",
      `Assunto: ${fields.subject.value}`,
      fields.service.value ? `Tipo de serviço: ${fields.service.value}` : "",
      "",
      `Mensagem: ${fields.message.value.trim()}`,
    ].filter(Boolean);

    return encodeURIComponent(lines.join("\n"));
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const firstInvalid = validate();
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    window.open(`https://wa.me/5522992079541?text=${buildWhatsAppMessage()}`, "_blank", "noopener,noreferrer");
  });
}

function handleMotionPreferenceChange() {
  if (reducedMotionQuery.matches) {
    enterReducedMotion();
  } else {
    exitReducedMotion();
  }
  setupChapter2Timeline();
  setupChapter3Timeline();
  setupChapter4Timeline();
  setupChapter5Timeline();
  setupChapter6Timeline();
  setupProjectSlider();
  setupContactForm();
}

function init() {
  if (DEBUG_PANEL_ENABLED && debugPanel) {
    debugPanel.hidden = false;
  }

  handleMotionPreferenceChange();

  reducedMotionQuery.addEventListener("change", handleMotionPreferenceChange);
  desktopQuery.addEventListener("change", () => {
    if (reducedMotionQuery.matches) return;
    applyBreakpoint(getBreakpoint());
    setupChapter2Timeline();
    setupChapter3Timeline();
    setupChapter4Timeline();
    setupChapter5Timeline();
    setupChapter6Timeline();
    ScrollTrigger.refresh();
  });

}

init();
