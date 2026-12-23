"use client";

import React, { useEffect, useRef, useState, startTransition } from "react";

/* ------------------------------------------------------------------
   The full command that gets typed out character by character.
------------------------------------------------------------------ */
const COMMAND = "node developer.js";

/* ------------------------------------------------------------------
   Strict JSON output — quoted keys (blue), string values (green),
   structural punctuation (grey).
------------------------------------------------------------------ */
const G = ({ children }: { children: React.ReactNode }) => (
  <span className="term-punct">{children}</span>
);

function JsonOutput() {
  return (
    <pre className="term-output">
      <G>{'{'}</G>{
        '\n'}
      {'  '}<span className="term-key">&quot;name&quot;</span><G>{': '}</G><span className="term-str">&quot;Prem Chalase&quot;</span><G>{','}</G>{
        '\n'}
      {'  '}<span className="term-key">&quot;roles&quot;</span><G>{': ['}</G>{
        '\n'}
      {'    '}<span className="term-str">&quot;Software Dev @ Saktiware&quot;</span><G>{','}</G>{
        '\n'}
      {'    '}<span className="term-str">&quot;Marketing @ Diginik&quot;</span>{
        '\n'}
      {'  '}<G>{'],'}</G>{
        '\n'}
      {'  '}<span className="term-key">&quot;education&quot;</span><G>{': '}</G><span className="term-str">&quot;BCA, Jabin Science College&quot;</span><G>{','}</G>{
        '\n'}
      {'  '}<span className="term-key">&quot;focus&quot;</span><G>{': ['}</G>{
        '\n'}
      {'    '}<span className="term-str">&quot;Full-Stack Development&quot;</span><G>{','}</G>{
        '\n'}
      {'    '}<span className="term-str">&quot;Mobile & TV Apps&quot;</span><G>{','}</G>{
        '\n'}
      {'    '}<span className="term-str">&quot;Performance Marketing&quot;</span>{
        '\n'}
      {'  '}<G>{'],'}</G>{
        '\n'}
      {'  '}<span className="term-key">&quot;certs&quot;</span><G>{': ['}</G><span className="term-str">&quot;Google Ads&quot;</span><G>{', '}</G><span className="term-str">&quot;GA4&quot;</span><G>{', '}</G><span className="term-str">&quot;HubSpot SEO&quot;</span><G>{'],'}</G>{
        '\n'}
      {'  '}<span className="term-key">&quot;status&quot;</span><G>{': '}</G><span className="term-str">&quot;building digital products&quot;</span>{
        '\n'}
      <G>{'}'}</G>
    </pre>
  );
}

/* ------------------------------------------------------------------
   TerminalBlock
------------------------------------------------------------------ */
export default function TerminalBlock() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [command, setCommand] = useState("");
  const [showOutput, setShowOutput] = useState(false);
  const [started, setStarted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  /* Detect prefers-reduced-motion on mount */
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    startTransition(() => setReducedMotion(mq.matches));
    const handler = (e: MediaQueryListEvent) => startTransition(() => setReducedMotion(e.matches));
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  /* ---- IntersectionObserver: fires the sequence on first entry ---- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !started) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [started]);

  /* ---- Typewriter: runs once `started` flips to true ---- */
  useEffect(() => {
    if (!started) return;

    /* Under reduced motion: show full command and output instantly */
    if (reducedMotion) {
      startTransition(() => {
        setCommand(COMMAND);
        setShowOutput(true);
      });
      return;
    }

    let charIndex = 0;

    const interval = setInterval(() => {
      charIndex += 1;
      setCommand(COMMAND.slice(0, charIndex));

      if (charIndex === COMMAND.length) {
        clearInterval(interval);
        setTimeout(() => setShowOutput(true), 500);
      }
    }, 95); // ~95 ms per character — deliberate, readable pace

    return () => clearInterval(interval);
  }, [started, reducedMotion]);

  return (
    <div ref={containerRef} className="term-shell">
      <div className="term-shell-inner">
        {/* ---- Title bar ---- */}
        <div className="term-bar">
          <div className="term-dots">
            <span className="term-dot term-dot--red" />
            <span className="term-dot term-dot--yellow" />
            <span className="term-dot term-dot--green" />
          </div>
          <span className="term-title">guest@premchalase: ~</span>
        </div>

        {/* ---- Body ---- */}
        <div className={`term-body${showOutput ? " is-expanded" : ""}`}>
          {/* Command line being typed */}
          <div className="term-line">
            <span className="term-prompt-arrow">➡︎</span>
            <span className="term-prompt-dir">~</span>
            <span className="term-typed">{command}</span>
            {!showOutput && <span className="terminal-cursor" aria-hidden="true" />}
          </div>

          {/* Output: revealed after typing finishes */}
          {showOutput && (
            <div className="fade-in-fast">
              <JsonOutput />
              {/* Second prompt line at the bottom */}
              <div className="term-line term-line--mt">
                <span className="term-prompt-arrow">➡︎</span>
                <span className="term-prompt-dir">~</span>
                <span className="terminal-cursor" aria-hidden="true" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
