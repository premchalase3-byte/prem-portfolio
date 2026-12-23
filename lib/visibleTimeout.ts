/**
 * setTimeout that only counts time while the tab is visible.
 *
 * Browsers do not render background tabs, so a "has this drawn yet?" deadline
 * measured in wall-clock time expires before the page ever had a chance.
 * Returns a cancel function.
 */
export function visibleTimeout(callback: () => void, ms: number): () => void {
  let remaining = ms;
  let startedAt = 0;
  let timer: number | null = null;

  const pause = () => {
    if (timer === null) return;
    window.clearTimeout(timer);
    timer = null;
    remaining -= performance.now() - startedAt;
  };

  const resume = () => {
    if (timer !== null) return;
    startedAt = performance.now();
    timer = window.setTimeout(() => {
      cancel();
      callback();
    }, Math.max(0, remaining));
  };

  const sync = () => (document.visibilityState === "visible" ? resume() : pause());

  function cancel() {
    pause();
    document.removeEventListener("visibilitychange", sync);
  }

  document.addEventListener("visibilitychange", sync);
  sync();
  return cancel;
}
