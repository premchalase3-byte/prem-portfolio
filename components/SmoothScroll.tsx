"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { setLenis } from "../lib/lenisInstance";
import { IMMERSIVE_SCROLL_MEDIA_QUERY } from "../lib/mediaQueries";

gsap.registerPlugin(ScrollTrigger);

/* Wheel feel. Every wheel event restarts Lenis' tween, so a fixed
   ease-out jumps to top speed on each notch (a kick) and a fixed
   ease-in would stall between notches. Instead each restart gets a
   critically damped spring curve that begins at the speed the page is
   already moving: a gentle ramp from rest, continuous while scrolling. */
const WHEEL_DURATION = 0.8;
const WHEEL_STIFFNESS = 12;
/* One mouse notch travels 80px instead of the native 100px. */
const WHEEL_MULTIPLIER = 0.8;

const SPRING_DECAY = WHEEL_STIFFNESS * WHEEL_DURATION;

/* entrySlope is the starting speed in tween units (total distance per
   duration). Capping it at SPRING_DECAY is what rules out overshoot. */
const springEase = (entrySlope: number) => {
  const slope = Math.max(0, Math.min(SPRING_DECAY, entrySlope));
  return (t: number) =>
    1 - (1 + (SPRING_DECAY - slope) * t) * Math.exp(-SPRING_DECAY * t);
};

export default function SmoothScroll({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    /*
     * Drive Lenis from the GSAP ticker so ScrollTrigger's scrub values
     * remain frame-perfect with the eased scroll position.
     */
    let velocity = 0; // px per second, sampled per frame below
    const lenis = new Lenis({
      duration: WHEEL_DURATION,
      easing: springEase(0),
      smoothWheel: true,
      wheelMultiplier: WHEEL_MULTIPLIER,
      /* Runs just before Lenis starts the tween for this wheel event. A
         new function each time leaves any running tween's curve alone. */
      virtualScroll: ({ deltaY }) => {
        const target = Math.max(
          0,
          Math.min(lenis.limit, lenis.targetScroll + deltaY),
        );
        const distance = target - lenis.animatedScroll;
        lenis.options.easing = springEase(
          distance ? (velocity * WHEEL_DURATION) / distance : 0,
        );
        return true;
      },
      // The chapter coordinator owns every in-page destination.
      anchors: false,
      allowNestedScroll: true,
    });

    setLenis(lenis);
    lenis.on("scroll", ScrollTrigger.update);
    const tickerFn = (time: number, deltaTime: number) => {
      const before = lenis.animatedScroll;
      lenis.raf(time * 1000);
      velocity = deltaTime
        ? ((lenis.animatedScroll - before) / deltaTime) * 1000
        : 0;
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    /* Many components (StackTransitions, ContactSection, etc.) key their
       own ScrollTriggers off this same immersive/touch boundary and
       rebuild them when it's crossed (resize, orientation change, DevTools
       device toggle). Schedule a refresh once those contexts have settled
       so ScrollTrigger's cached start/end positions don't go stale. */
    const media = window.matchMedia(IMMERSIVE_SCROLL_MEDIA_QUERY);
    let refreshFrame = 0;
    const scheduleRefresh = () => {
      cancelAnimationFrame(refreshFrame);
      refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
    };
    media.addEventListener("change", scheduleRefresh);

    return () => {
      cancelAnimationFrame(refreshFrame);
      media.removeEventListener("change", scheduleRefresh);
      setLenis(null);
      lenis.off("scroll", ScrollTrigger.update);
      gsap.ticker.remove(tickerFn);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
