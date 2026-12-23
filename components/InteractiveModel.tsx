/* eslint-disable react-hooks/immutability */
"use client";

import { useRef, useMemo, useEffect, useState, useCallback, Suspense, Component } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  useGLTF,
  useTexture,
  Environment,
  Lightformer,
  PerformanceMonitor,
  useProgress,
} from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { BurnPlane } from "./BurnTransition";
import { ObsidianPlane } from "./PreLoader";
import { GlProbe } from "./MemProbe";
import { loaderControls } from "../lib/loaderControls";
import { resolveAdaptiveQuality } from "../lib/motionEnvironment";
import { visibleTimeout } from "../lib/visibleTimeout";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// Preload assets outside component render loop.
// Self-hosted (three's bundled decoder) — a gstatic outage/block must not
// take down the hero; the GLB would otherwise dead-end into the preloader's
// 9s failsafe.
const DRACO_DECODER_PATH = "/draco/";
const LAPTOP_URL = "/assets/hardware_laptop.glb";
const KEYBOARD_URL = "/assets/textures/Mac Keyboard.jpg";

/* Downloads that failed stay cached as failures, so a retry has to clear them.
   The decoder's lives on the loader drei keeps, out of reach of clear(). */
let decoderStale = false;
const resetStaleDecoder: NonNullable<Parameters<typeof useGLTF>[3]> = (loader) => {
  if (!decoderStale) return;
  decoderStale = false;
  const { dracoLoader } = loader as unknown as {
    dracoLoader: { decoderPending: unknown } | null;
  };
  if (dracoLoader) dracoLoader.decoderPending = null;
};
function clearLaptopAssets() {
  decoderStale = true;
  useGLTF.clear(LAPTOP_URL);
  useTexture.clear(KEYBOARD_URL);
}

useGLTF.preload(LAPTOP_URL, DRACO_DECODER_PATH, true, resetStaleDecoder);
useTexture.preload(KEYBOARD_URL);

/* ── Boot-screen canvas dimensions ── */
const BOOT_W = 2304;
const BOOT_H = 1480;

/* ── Phase thresholds (hero scroll progress, 0→1) ── */
const BOOT_P1 = 0.27;
const BOOT_P2 = 0.50;
// End of the header fade-in — completes before the camera zoom starts.
const BOOT_P3 = 0.62;

const COVER_OVERSHOOT = 0.90;

/* ── The laptop's lit screen face, lid open, measured from the GLB ──
   World space with the container at its settled rotation (x: 0.1577). */
const FACE_CY = 0.6879;
const FACE_FRONT_Z = -1.153;
const FACE_HALF_W = 1.4766;
const FACE_HALF_H = 0.9485;
// Texture coordinate = world coordinate × scale + offset
const FACE_U = { scale: 0.33587, offset: 0.50154 };
const FACE_V = { scale: -0.51731, offset: 0.85319 };

const HALF_FOV_TAN = Math.tan(THREE.MathUtils.degToRad(45 / 2));

/* Camera distance from the screen face at the end of the zoom. */
function coverDistance(width: number, height: number): number {
  const aspect = width / Math.max(1, height);
  return (
    Math.min(FACE_HALF_H / HALF_FOV_TAN, FACE_HALF_W / (aspect * HALF_FOV_TAN)) *
    COVER_OVERSHOOT
  );
}

// Length (in vh of scroll) of the velocity-matched, pixel-locked dissolve
function cappedDpr(): number {
  return resolveAdaptiveQuality().dpr;
}
// at the end of the hero trigger — see the timeline header comment below.
const MATCH_WINDOW_VH = 10;

/* ─────────────────────────────────────────────────────────────────────
   BOOT SCREEN

   The texture holds one finished picture, the Projects header, and is
   uploaded once per window size. What moves on the screen (the spinner and the header's
   fade-in) is composited in the material's shader from a few uniforms.
   Redrawing the canvas and re-uploading it for every frame of the spinner
   is what used to drop the hero to a quarter of the display's frame rate.
   ───────────────────────────────────────────────────────────────────── */
function clearBootHeader(ctx: CanvasRenderingContext2D): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#0D0B09";
  ctx.fillRect(0, 0, BOOT_W, BOOT_H);
}

/* Draws the real Projects header, from its measured position on the page,
   where the zoomed-in camera will show it at exactly that position and size.
   Measuring rather than using a fixed picture is what keeps the dissolve
   aligned: the header is laid out differently at every window size. */
function drawBootHeader(
  ctx: CanvasRenderingContext2D,
  section: HTMLElement,
  width: number,
  height: number,
): void {
  clearBootHeader(ctx);
  const header = section.querySelector<HTMLElement>(".sd-header .ed-header");
  if (!header || !section.offsetWidth) return;

  // Page px, relative to the section's top-left corner → texture px
  const worldPerPx = (2 * coverDistance(width, height) * HALF_FOV_TAN) / height;
  ctx.setTransform(
    worldPerPx * FACE_U.scale * BOOT_W,
    0,
    0,
    -worldPerPx * FACE_V.scale * BOOT_H,
    (FACE_U.offset - (width / 2) * worldPerPx * FACE_U.scale) * BOOT_W,
    (FACE_V.offset + (FACE_CY + (height / 2) * worldPerPx) * FACE_V.scale) * BOOT_H,
  );

  // The section is scaled while it sits behind the next one
  const origin = section.getBoundingClientRect();
  const scale = origin.width / section.offsetWidth;
  const place = (rect: DOMRect, shiftY: number) => ({
    x: (rect.left - origin.left) / scale,
    y: (rect.top - origin.top) / scale - shiftY,
    w: rect.width / scale,
    h: rect.height / scale,
  });
  // HeadlineReveal holds both lines a little low until they are scrolled to
  const shiftOf = (line: Element | null) =>
    line ? new DOMMatrixReadOnly(getComputedStyle(line).transform).m42 : 0;

  const row = header.querySelector<HTMLElement>(".ed-header-row");
  if (row) {
    const { borderBottomColor, borderBottomWidth } = getComputedStyle(row);
    const line = parseFloat(borderBottomWidth);
    const box = place(row.getBoundingClientRect(), shiftOf(row));
    ctx.fillStyle = borderBottomColor;
    ctx.fillRect(box.x, box.y + box.h - line, box.w, line);
  }

  // One glyph at a time, so letter-spacing and kerning come from the page
  const walker = document.createTreeWalker(header, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  ctx.textBaseline = "alphabetic";
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!node.parentElement) continue;
    const style = getComputedStyle(node.parentElement);
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.fillStyle = style.color;
    const upper = style.textTransform === "uppercase";
    const shiftY = shiftOf(node.parentElement.closest(".ed-header-row, .ed-heading"));
    for (let i = 0; i < node.data.length; i++) {
      if (!node.data[i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const glyph = place(range.getBoundingClientRect(), shiftY);
      const text = upper ? node.data[i].toUpperCase() : node.data[i];
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } =
        ctx.measureText(text);
      ctx.fillText(text, glyph.x, glyph.y + (glyph.h - up - down) / 2 + up);
    }
  }
}

interface BootUniforms {
  uBootHeader: { value: number };
  uBootDots: { value: number };
  uBootAngle: { value: number };
}

/* Blends in sRGB, as the 2D canvas did, so the fades keep the same curve. */
const BOOT_FRAGMENT = /* glsl */ `
  #include <emissivemap_fragment>
  {
    vec3 boot = vec3(13.0, 11.0, 9.0) / 255.0;
    vec3 header = sRGBTransferOETF(texture2D(emissiveMap, vEmissiveMapUv)).rgb;
    boot = mix(boot, header, uBootHeader);

    vec2 fromCentre = (vEmissiveMapUv - 0.5) * vec2(${BOOT_W}.0, ${BOOT_H}.0);
    float edge = fwidth(fromCentre.x) * 0.75;
    if (uBootDots > 0.0) {
      vec2 spoke = vec2(cos(uBootAngle), sin(uBootAngle));
      for (int i = 0; i < 8; i++) {
        float t = float(i) / 8.0;
        vec2 dotCentre = spoke * ${(BOOT_H * 0.065).toFixed(3)};
        float radius = ${(BOOT_H * 0.012).toFixed(3)};
        float cover = 1.0 - smoothstep(radius - edge, radius + edge, distance(fromCentre, dotCentre));
        boot = mix(boot, vec3(1.0), cover * uBootDots * (0.15 + 0.85 * pow(t, 1.5)));
        spoke = vec2(spoke.x - spoke.y, spoke.x + spoke.y) * 0.70710678;
      }
    }
    totalEmissiveRadiance = emissive * sRGBTransferEOTF(vec4(boot, 1.0)).rgb;
  }
`;

function installBootShader(material: THREE.Material, uniforms: BootUniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uBootHeader;\nuniform float uBootDots;\nuniform float uBootAngle;",
      )
      .replace("#include <emissivemap_fragment>", BOOT_FRAGMENT);
  };
  material.customProgramCacheKey = () => "boot-screen";
}

function updateBootUniforms(
  uniforms: BootUniforms,
  progress: number,
  clockTime: number,
  prefersReduced: boolean,
): void {
  // Phase 1: spinning dots (BOOT_P1 to BOOT_P2)
  const dp = (progress - BOOT_P1) / (BOOT_P2 - BOOT_P1);
  uniforms.uBootDots.value =
    prefersReduced || dp < 0 || dp >= 1
      ? 0
      : Math.min(1, dp / 0.15) * (1 - Math.max(0, (dp - 0.85) / 0.15));
  uniforms.uBootAngle.value = (clockTime * 2.5) % (Math.PI * 2);

  // Phase 2: header fade-in (BOOT_P2 to BOOT_P3)
  const t = Math.max(0, Math.min(1, (progress - BOOT_P2) / (BOOT_P3 - BOOT_P2)));
  uniforms.uBootHeader.value = t * t * (3 - 2 * t);
}

/* ─────────────────────────────────────────────────────────────────────
   LAPTOP SCENE
   ───────────────────────────────────────────────────────────────── */
function LaptopScene({
  canvasWrapperDOMRef,
  portfolioSectionRef,
  lowPerf = false,
  parallaxScale = 1,
  onReady,
}: {
  canvasWrapperDOMRef: React.RefObject<HTMLDivElement | null>;
  portfolioSectionRef?: React.RefObject<HTMLElement | null>;
  lowPerf?: boolean;
  parallaxScale?: number;
  onReady: () => void;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { nodes, materials } = useGLTF(LAPTOP_URL, DRACO_DECODER_PATH, true, resetStaleDecoder) as any;
  const keyboardTex = useTexture(KEYBOARD_URL);

  const globalContainerRef  = useRef<THREE.Group>(null);
  const lidHingeGroupRef    = useRef<THREE.Group>(null);
  const parallaxGroupRef    = useRef<THREE.Group>(null);
  // Persistent (unfaded) pointer-parallax accumulator. The applied group
  // rotation is this × fade, so fade can force it to exactly 0 at cover time.
  const parallaxCur         = useRef({ x: 0, y: 0 });
  // Manual pointer tracker (normalized -1..1, R3F convention: x right+, y up+).
  // The canvas is pointer-events:none (see InteractiveModel wrapper) so
  // state.pointer never updates from real input — this window listener
  // replaces it for the parallax below.
  const pointerRef          = useRef({ x: 0, y: 0 });
  const { camera, size, invalidate } = useThree();
  /* Live mirror for coverZ: ScrollTrigger's invalidateOnRefresh re-evaluates
     function-based values on every refresh (which resize triggers), so the
     scrub setup below must NOT depend on `size` — each PerformanceMonitor
     DPR flip changed its identity and re-ran the setup, stacking scrub
     ScrollTriggers (measured 45 on #hero) until the tab OOM'd. */
  const sizeRef = useRef(size);
  // eslint-disable-next-line react-hooks/refs -- Intentional: cross-root ScrollTrigger.refresh() can read coverZ before effects flush.
  sizeRef.current = size;

  const bootProgressRef     = useRef(0);
  // Timestamp of the last scroll event — kept only as a short jitter grace now;
  // the demand loop is really held open by the scrub tween's own activity below.
  const scrollSettleRef     = useRef(0);
  // The main scrub timeline's ScrollTrigger, captured so the boot useFrame can
  // keep rendering until its scrub tween has actually finished easing (a fixed
  // timeout under-shoots the ease tail → the lid-open stalls just short).
  const scrollTriggerRef    = useRef<ScrollTrigger | null>(null);

  const prefersReduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );

  /* ── Boot-screen canvas + CanvasTexture ── */
  const boot = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width  = BOOT_W;
    canvas.height = BOOT_H;
    const ctx = canvas.getContext("2d")!;
    clearBootHeader(ctx);

    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY       = false;
    tex.colorSpace  = THREE.SRGBColorSpace;
    // The header fades in while the screen is still small, so it needs mips.
    tex.anisotropy  = 4;
    const uniforms: BootUniforms = {
      uBootHeader: { value: 0 },
      uBootDots: { value: 0 },
      uBootAngle: { value: 0 },
    };
    return { ctx, tex, uniforms };
  }, []);

  useEffect(() => {
    return () => { boot.tex.dispose(); };
  }, [boot]);

  /* Redrawn when the window changes size, and once the web fonts are in. */
  useEffect(() => {
    const draw = () => {
      const section = portfolioSectionRef?.current;
      if (!section) return;
      drawBootHeader(boot.ctx, section, size.width, size.height);
      boot.tex.needsUpdate = true;
      invalidate();
    };
    draw();
    document.fonts.addEventListener("loadingdone", draw);
    return () => document.fonts.removeEventListener("loadingdone", draw);
  }, [boot, invalidate, portfolioSectionRef, size.height, size.width]);

  /* ── Texture mapping & material calibrations ── */
  useMemo(() => {
    if (keyboardTex) {
      keyboardTex.flipY      = false;
      keyboardTex.colorSpace = THREE.SRGBColorSpace;
    }

    if (materials.Image) {
      materials.Image.map              = null;
      materials.Image.color?.set?.("#000000");
      materials.Image.emissiveMap      = boot.tex;
      materials.Image.emissive         = new THREE.Color("#ffffff");
      materials.Image.emissiveIntensity = 1.0;
      materials.Image.toneMapped       = false;
      materials.Image.metalness        = 0;
      materials.Image.roughness        = 1;
      installBootShader(materials.Image, boot.uniforms);
      materials.Image.needsUpdate      = true;
    }
    if (materials.Screen) {
      materials.Screen.roughness = 0.35;
      materials.Screen.metalness = 0.1;
    }
    if (materials.Keys) {
      materials.Keys.map       = keyboardTex;
      materials.Keys.roughness = 0.5;
      materials.Keys.metalness = 0.1;
      materials.Keys.needsUpdate = true;
    }
    if (materials.Laptop) {
      materials.Laptop.roughness = 0.4;
      materials.Laptop.metalness = 0.1;
      materials.Laptop.color.set("#d1d5db");
    }
    if (materials.Keyboard) {
      materials.Keyboard.roughness = 0.5;
      materials.Keyboard.metalness = 0.1;
    }
  }, [keyboardTex, materials, boot]);

  useGSAP(() => {
    if (!globalContainerRef.current || !lidHingeGroupRef.current) return;

    lidHingeGroupRef.current.rotation.x = 1.7285;

    /* Hero scrub timeline, keyed to #hero scroll progress 0→1:
         0     – 0.267  entry — lid opens, laptop swings/slides into frame
         0.27  – 0.62   boot — spinner, then header bitmap fades in on the
                         virtual screen (see updateBootUniforms)
         0.62  – 0.9667 dolly — camera zooms/pans to the cover-framed screen
         0.9667– 1.0    matched window — camera drifts the remaining
                         MATCH_WINDOW_VH so the on-screen capture translates
                         up at exactly 1:1 with scroll, pixel-locked to the
                         real Projects header rising beneath it; the opacity
                         dissolve spans this same window, crossfading two
                         identical, identically-moving images. */
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: "#hero",
        start: "top top",
        end: "bottom top",
        // Lenis is the single smoothing layer; a numeric scrub double-smooths

        // only the pre-swap side and breaks the velocity match under fast
        // scroll during the matched window above.
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          bootProgressRef.current = self.progress;
          // Short grace so a frame is guaranteed right after the last update;
          // the real settle window is the scrub tween's isActive() (see useFrame).
          scrollSettleRef.current = performance.now();
          invalidate();
        },
      },
    });
    // Capture the ScrollTrigger so the boot useFrame can keep the demand loop
    // alive for the full duration of the scrub catch-up ease.
    scrollTriggerRef.current = tl.scrollTrigger ?? null;

    tl.fromTo(
      lidHingeGroupRef.current.rotation,
      { x: 1.7285 },
      { x: 0, duration: 0.267, ease: "power2.inOut" },
      0
    );
    tl.fromTo(
      globalContainerRef.current.position,
      { x: 1.7 },
      { x: 0, duration: 0.267, ease: "power2.inOut" },
      0
    );
    tl.fromTo(
      globalContainerRef.current.rotation,
      { x: 0.18, y: -0.35, z: 0.05 },
      { x: 0.1577, y: 0, z: 0, duration: 0.267, ease: "power2.inOut" },
      0
    );
    const coverZ = () =>
      FACE_FRONT_Z + coverDistance(sizeRef.current.width, sizeRef.current.height);
    /* World-units of ONE viewport-height at the screen plane when the camera
       sits at coverZ — converts scroll vh into camera-Y drift so the on-screen
       capture can translate up at exactly 1:1 with the page during the
       matched handoff window. Function-based (invalidateOnRefresh re-evaluates
       on resize), like coverZ. */
    const vhWorld = () =>
      2 * coverDistance(sizeRef.current.width, sizeRef.current.height) * HALF_FOV_TAN;
    /* z: the dolly — settles fully before the matched window (zero radial flow
       at the swap). */
    tl.fromTo(
      camera.position,
      { z: 6.5 },
      { z: coverZ, duration: 0.3467, ease: "power2.inOut" },
      0.62
    );
    /* y: rises on power1.in (t²) — zero velocity at onset, and its END velocity
       (2× average ≈ 0.016 world/vh at 16:9) lands within ~7% of the matched
       window's 1:1 rate (vhWorld/100 ≈ 0.015), instead of the old power2.inOut
       ending at ZERO and stepping instantly to 1:1 (the felt "catch"). The
       mid-zoom framing arc changes slightly — camera rides low longer, then
       sweeps up into the lock; intentional, reads as settling into frame.
       Revert path: merge y back into the z tween above. */
    tl.fromTo(
      camera.position,
      { y: 0 },
      { y: () => FACE_CY + (MATCH_WINDOW_VH / 100) * vhWorld(), duration: 0.3467, ease: "power1.in" },
      0.62
    );
    tl.fromTo(
      camera.rotation,
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0, duration: 0.3467, ease: "power2.inOut" },
      0.62
    );
    /* Matched segment: content translates up MATCH_WINDOW_VH over
       MATCH_WINDOW_VH of scroll, 1:1 with the page. Linear (ease: "none") so
       the camera's velocity — and thus the on-screen capture's velocity —
       exactly matches the page's scroll velocity for the whole window. */
    tl.to(
      camera.position,
      { y: FACE_CY, duration: 0.0333, ease: "none" },
      0.9667
    );

    const layerEl     = canvasWrapperDOMRef.current?.closest<HTMLElement>(".hero-3d-layer");
    const projectsEl  = portfolioSectionRef?.current;
    if (layerEl && projectsEl && canvasWrapperDOMRef.current) {
      /* Raise the fixed canvas above the incoming stack before any overlap
         (projects enters the viewport at progress ≈ 0.667). Scrub .set()s
         revert automatically when the playhead crosses back — this replaces
         fadeTl's four imperative onEnter/onLeave zIndex callbacks. */
      tl.set(layerEl, { zIndex: 30 }, 0.62);
      /* The real header must sit beneath the screen for the whole matched
         window (0.9667–1.0), not just the dissolve tail — it's what the
         screen capture is pixel-locked against as both translate up. */
      tl.set(projectsEl, { opacity: 1, pointerEvents: "auto" }, 0.9667);
      /* The dissolve: spans the matched window exactly, crossfading two
         identical, identically-moving images — the screen capture and the
         real projects header are pixel-aligned and co-moving throughout. */
      tl.to(layerEl, { opacity: 0, ease: "none", duration: 0.0333 }, 0.9667);
      /* Keep the shared Canvas mounted after the handoff. The laptop group is
         parked below, while the same renderer remains available for the
         About → Contact burn without allocating a second context. */
    }
    tl.set(globalContainerRef.current, { visible: false }, 1.0);

    onReady();

  }, {
    /* revertOnUpdate kills the previous timelines/ScrollTriggers before any
       re-run — @gsap/react's default (revert on unmount only) leaks them in
       this never-unmounting component. */
    dependencies: [camera, canvasWrapperDOMRef, portfolioSectionRef, invalidate, onReady],
    revertOnUpdate: true,
  });

  /* ── Boot-screen rendering ──────────────────────────────────────────
     With frameloop="demand" this only runs when a frame was requested.
     Self-perpetuates (via invalidate) in two cases where time drives the
     animation rather than scroll:
       1. inDots — spinner reads state.clock.elapsedTime every frame
       2. scrub tail — GSAP scrub:0.6 eases for ~600ms after last scroll
     Outside those windows it's a no-op and no new frame is scheduled.  ── */
  useFrame((state) => {
    const progress = bootProgressRef.current;
    const inDots   = !prefersReduced && progress >= BOOT_P1 && progress < BOOT_P2;

    updateBootUniforms(boot.uniforms, progress, state.clock.elapsedTime, prefersReduced);

    // Keep scheduling frames while a time- or scrub-driven animation is still
    // running. The scrub demand window is tied to the scrub tween's actual
    // activity (not a fixed timeout, which under-shoots the ease tail and stalls
    // the lid-open just short of complete); a small grace covers update jitter.
    const scrubTween = scrollTriggerRef.current?.getTween?.();
    const inScrubTail =
      (scrubTween ? scrubTween.isActive() : false) ||
      performance.now() - scrollSettleRef.current < 120;
    if (inDots || inScrubTail) {
      invalidate();
    }
  });

  /* ── Pointer parallax ──────────────────────────────────────────────
     Attaches a pointermove listener on the canvas wrapper DOM element and
     calls invalidate() so demand mode fires a frame on each move. The
     actual lerp still happens in useFrame (which runs because invalidate
     was just called). On lowPerf / reduced-motion the listener is never
     attached, saving per-event work entirely. ── */
  useFrame(() => {
    const g = parallaxGroupRef.current;
    if (!g || prefersReduced || lowPerf || parallaxScale <= 0) return;
    const fade = 1 - Math.max(0, Math.min(1, (bootProgressRef.current - 0.37) / 0.13));
    // Lerp the UNFADED pointer target in a persistent accumulator, then apply
    // fade to the resulting rotation. Fading the applied value (not the target)
    // forces the tilt to exactly 0 the instant fade hits 0 at bootProgress 0.37
    // — so the cover shot lands dead-center regardless of where the mouse was,
    // instead of a residual lerp still decaying into the framing.
    const targetX = pointerRef.current.y * 0.10 * parallaxScale;
    const targetY = pointerRef.current.x * 0.16 * parallaxScale;
    const c = parallaxCur.current;
    const dx = targetX - c.x;
    const dy = targetY - c.y;
    c.x += dx * 0.06;
    c.y += dy * 0.06;
    g.rotation.x = c.x * fade;
    g.rotation.y = c.y * fade;
    // Self-perpetuate the demand loop until the lerp has settled, so the
    // parallax finishes easing after the pointer stops instead of freezing
    // mid-glide (frameloop="demand" renders no frame unless we ask for one).
    if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4) invalidate();
  });

  useEffect(() => {
    if (prefersReduced || lowPerf || parallaxScale <= 0) return;
    // Canvas + wrapper are pointer-events:none (see InteractiveModel), so the
    // listener lives on window instead of the wrapper DOM element.
    // Invalidate on every move (no throttle): the parallax useFrame self-limits
    // its work and self-perpetuates its own settle. Throttling here starved the lerp
    // between ticks and left the tilt feeling choppy/stuck. Parallax is
    // gated off on the lowPerf/iGPU path anyway, so this only runs on dGPU.
    const onMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
      invalidate();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [prefersReduced, lowPerf, parallaxScale, invalidate]);

  return (
    <group ref={parallaxGroupRef}>
      <group
        ref={globalContainerRef}
        position={[1.7, 0, 0]}
        rotation={[0.18, -0.35, 0.05]}
      >
        <group scale={[10, 10, 10]} position={[0, -0.65, 0]}>
          <primitive object={nodes.Base_Chassis} />
          <group ref={lidHingeGroupRef} position={[0, 0.008614, -0.10311]}>
            <primitive object={nodes.Lid_Screen} position={[0, -0.008614, 0.10311]} />
          </group>
        </group>
      </group>
    </group>
  );
}

/* ─────────────────────────────────────────────────────────────────────
   WEBGL FALLBACK
   ───────────────────────────────────────────────────────────────── */
class WebGLBoundary extends Component<
  { children: ReactNode; onFail?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    // Boundary renders null on failure, which would otherwise strand the
    // GSAP reveal timeline that lives inside the Canvas subtree — nothing
    // left to ever flip #projects visible. Reveal it directly via DOM.
    this.props.onFail?.();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/* A dropped download should not cost the visitor the laptop. Retries the scene
   in place; once the retries are spent the error continues to WebGLBoundary. */
const SCENE_RETRIES = 2;
const SCENE_RETRY_DELAY_MS = 700;

class SceneRetry extends Component<
  { children: ReactNode },
  { error: Error | null; attempts: number }
> {
  state = { error: null as Error | null, attempts: 0 };
  timer = 0;
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch() {
    if (this.state.attempts >= SCENE_RETRIES) return;
    this.timer = window.setTimeout(() => {
      clearLaptopAssets();
      this.setState(({ attempts }) => ({ error: null, attempts: attempts + 1 }));
    }, SCENE_RETRY_DELAY_MS * (this.state.attempts + 1));
  }
  componentWillUnmount() {
    window.clearTimeout(this.timer);
  }
  render() {
    const { error, attempts } = this.state;
    if (!error) return this.props.children;
    if (attempts >= SCENE_RETRIES) throw error;
    return null;
  }
}

/* How long the stage may take before the poster replaces it. Visible time only. */
const STAGE_DEADLINE_MS = 10_000;
const STAGE_DEADLINE_LOADING_MS = 40_000;
const STAGE_RECHECK_MS = 2_000;

export interface InteractiveModelProps {
  portfolioSectionRef?: React.RefObject<HTMLElement | null>;
  renderLaptop?: boolean;
  onFail?: () => void;
}

export default function InteractiveModel({
  portfolioSectionRef,
  renderLaptop = true,
  onFail,
}: InteractiveModelProps) {
  const canvasWrapperDOMRef = useRef<HTMLDivElement>(null);
  const [quality] = useState(() => resolveAdaptiveQuality());
  const [dpr, setDpr] = useState(quality.dpr);
  const [degraded, setDegraded] = useState(
    () => quality.shaderDetailScale < 0.7,
  );
  const degradedRef = useRef(degraded);
  useEffect(() => {
    degradedRef.current = degraded;
  }, [degraded]);

  // GL context creation signal + fallback-reveal guards. The scrub timeline
  // that normally reveals #projects lives inside <Canvas>; if WebGL throws
  // (WebGLBoundary) or context creation just never resolves, that timeline
  // never exists and everything below the hero stays permanently hidden.
  const createdRef = useRef(false);
  const revealedRef = useRef(false);
  const contextCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const contextLostRef = useRef<((event: Event) => void) | null>(null);

  const sceneReadyRef = useRef(false);
  const revealFallback = useCallback(() => {
    if (revealedRef.current) return; // idempotent — boundary + timeout can both fire
    revealedRef.current = true;
    loaderControls.fail();
    const layerEl = canvasWrapperDOMRef.current?.closest(".hero-3d-layer") as HTMLElement | null;
    if (layerEl) layerEl.style.opacity = "0";
    const projectsEl = portfolioSectionRef?.current;
    if (projectsEl) {
      projectsEl.style.opacity = "1";
      projectsEl.style.pointerEvents = "auto";
    }
    onFail?.();
  }, [onFail, portfolioSectionRef]);

  const markSceneReady = useCallback(() => {
    sceneReadyRef.current = true;
  }, []);

  useEffect(() => {
    const isReady = () =>
      createdRef.current && (!renderLaptop || sceneReadyRef.current);

    // Cover the case where the context never fires onCreated at all (no
    // thrown error for WebGLBoundary to catch, just a silent stall). A slow
    // connection is not a stall: allow longer while files are still arriving.
    let waited = STAGE_DEADLINE_MS;
    const check = () => {
      if (isReady()) return;
      const stillLoading = createdRef.current && useProgress.getState().active;
      if (stillLoading && waited < STAGE_DEADLINE_LOADING_MS) {
        waited += STAGE_RECHECK_MS;
        cancelCheck = visibleTimeout(check, STAGE_RECHECK_MS);
        return;
      }
      revealFallback();
    };
    let cancelCheck = visibleTimeout(check, STAGE_DEADLINE_MS);

    // The preloader opens the page before that longer deadline. #projects is
    // revealed by the laptop's timeline, so anyone who scrolls on without it
    // has to get the fallback now rather than an empty section.
    const onScroll = () => {
      if (isReady()) window.removeEventListener("scroll", onScroll);
      else if (!loaderControls.getActive() && window.scrollY > window.innerHeight) {
        revealFallback();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelCheck();
      window.removeEventListener("scroll", onScroll);
    };
  }, [renderLaptop, revealFallback]);

  /* A decoder download that fails never settles the laptop's promise, so
     SceneRetry sees no error. Start the scene over once, then give up. */
  const [sceneKey, setSceneKey] = useState(0);
  useEffect(() => {
    let timer = 0;
    let failuresAtRetry = Infinity;
    const onProgress = ({ errors }: { errors: string[] }) => {
      const failures = errors.filter((url) => url.includes(DRACO_DECODER_PATH)).length;
      if (failures > failuresAtRetry) {
        revealFallback();
      } else if (failures > 0 && !timer) {
        timer = window.setTimeout(() => {
          failuresAtRetry = useProgress
            .getState()
            .errors.filter((url) => url.includes(DRACO_DECODER_PATH)).length;
          clearLaptopAssets();
          setSceneKey((key) => key + 1);
        }, SCENE_RETRY_DELAY_MS);
      }
    };
    onProgress(useProgress.getState());
    const unsubscribe = useProgress.subscribe(onProgress);
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
    };
  }, [revealFallback]);

  useEffect(() => () => {
    const canvas = contextCanvasRef.current;
    const handler = contextLostRef.current;
    if (canvas && handler) canvas.removeEventListener("webglcontextlost", handler);
    contextCanvasRef.current = null;
    contextLostRef.current = null;
  }, []);

  return (
    <div
      ref={canvasWrapperDOMRef}
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 0,
      }}
    >
      <WebGLBoundary onFail={revealFallback}>
      <Canvas
        camera={{ position: [0, 0, 6.5], fov: 45 }}
        frameloop="demand"
        dpr={dpr}
        gl={{
          antialias: quality.antialias,
          alpha: true,
          powerPreference: "high-performance",
        }}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          pointerEvents: "none",
        }}
        onCreated={({ gl }) => {
          createdRef.current = true;
          gl.setClearAlpha(0);
          if (!renderLaptop) sceneReadyRef.current = true;
          loaderControls.markStageReady();
          const previousCanvas = contextCanvasRef.current;
          const previousHandler = contextLostRef.current;
          if (previousCanvas && previousHandler) {
            previousCanvas.removeEventListener("webglcontextlost", previousHandler);
          }
          const canvas = gl.domElement;
          const handleContextLoss = (event: Event) => {
            event.preventDefault();
            revealFallback();
          };
          canvas.addEventListener("webglcontextlost", handleContextLoss, false);
          contextCanvasRef.current = canvas;
          contextLostRef.current = handleContextLoss;
        }}
      >
        {renderLaptop && (
          <PerformanceMonitor
            flipflops={3}
            onIncline={() => {
              if (!degradedRef.current) setDpr(cappedDpr());
            }}
            onDecline={() => {
              setDpr(Math.max(0.75, cappedDpr() * 0.78));
              setDegraded(true);
            }}
          />
        )}

        {/* temporary OOM-investigation probe — inert without ?memprobe */}
        <GlProbe name="visual-stage" />

        {/* FrameloopGate removed: frameloop="demand" already renders zero
            frames when nobody calls invalidate(). When hero is offscreen the
            ScrollTrigger stops firing onUpdate → no invalidate → no frames. */}

        {renderLaptop && (
          <>
            <ambientLight intensity={degraded ? 2.2 : 1.5} />
            <directionalLight position={[8, 12, 6]} intensity={2.2} />
            <directionalLight position={[-8, 6, -6]} intensity={0.6} />
            <pointLight position={[0, 4, 3]} intensity={1.0} />
          </>
        )}

        {renderLaptop && !degraded && (
          <Environment resolution={quality.environmentResolution} background={false}>
            <Lightformer intensity={0.8} position={[3, 3, 4]} scale={[6, 6, 1]} color="#eef2f4" />
            <Lightformer intensity={0.4} position={[-4, 2, -3]} scale={[5, 5, 1]} color="#9fb4d8" />
            <Lightformer form="ring" intensity={0.3} position={[0, 5, 2]} scale={[3, 3, 1]} color="#ffffff" />
          </Environment>
        )}

        {renderLaptop && (
          <SceneRetry key={sceneKey}>
            <Suspense fallback={null}>
              <LaptopScene
                canvasWrapperDOMRef={canvasWrapperDOMRef}
                portfolioSectionRef={portfolioSectionRef}
                lowPerf={degraded}
                parallaxScale={degraded ? 0 : quality.parallaxScale}
                onReady={markSceneReady}
              />
            </Suspense>
          </SceneRetry>
        )}
        <ObsidianPlane />
        <BurnPlane />
      </Canvas>
      </WebGLBoundary>
    </div>
  );
}
