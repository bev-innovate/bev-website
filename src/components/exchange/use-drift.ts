"use client";

import { useEffect, useRef } from "react";

/**
 * A row that drifts sideways forever, and that people can push along by hand.
 *
 * Movement is a GPU transform on the track, updated every frame with fractional pixels,
 * so it glides evenly. (Moving a scroller's `scrollLeft` instead rounds to whole pixels,
 * which advances 0, 1, 0, 0, 1... pixels a frame and reads as a judder.)
 *
 * The track holds `copies` identical sets of items laid out side by side; the offset wraps
 * by the width of one set, so the loop never shows a seam.
 *
 * Input, all handled here so the transform stays in charge:
 * - touch and mouse drags move the row sideways, with a little momentum on release. The
 *   viewport sets `touch-action: pan-y`, so a vertical swipe still scrolls the page.
 * - horizontal trackpad and shift-wheel scrolling move it too.
 * - a drag never counts as a click on whatever is underneath it.
 *
 * `held()` lets the caller stop the drift (say, while a film plays aloud); `onFrame` runs
 * after each move with the current offset, for effects that follow the row's position.
 */

export interface DriftControls {
  /** Glide so that `x` (in track pixels) sits at the viewport's centre. */
  centreOn(x: number): void;
}

interface Options<T extends HTMLElement> {
  /** Pixels per second; negative drifts the other way. */
  speed: number;
  copies: number;
  /** Where to start, in track pixels from the left of the first set. */
  start?: (period: number, viewportWidth: number, track: T) => number;
  held?: () => boolean;
  onFrame?: (offset: number, period: number, viewportWidth: number) => void;
}

export function useDrift<V extends HTMLElement, T extends HTMLElement>(options: Options<T>) {
  const viewport = useRef<V>(null);
  const track = useRef<T>(null);
  const controls = useRef<DriftControls>({ centreOn: () => {} });
  const opts = useRef(options);
  useEffect(() => {
    opts.current = options;
  });

  useEffect(() => {
    const vp = viewport.current;
    const tr = track.current;
    if (!vp || !tr) return;

    let period = 0;
    let width = 0;
    const measure = () => {
      period = tr.scrollWidth / opts.current.copies;
      width = vp.clientWidth;
    };
    measure();
    const wrap = (x: number) => (period > 0 ? ((x % period) + period) % period : 0);

    let offset = wrap(opts.current.start?.(period, width, tr) ?? 0);
    let velocity = 0; // px per ms, after a fling
    let glide: number | null = null;
    let holdUntil = 0;
    let onScreen = true;

    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    ro.observe(tr);
    const io = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
    io.observe(vp);

    controls.current = {
      centreOn(x: number) {
        glide = x - width / 2;
      },
    };

    // ── Dragging ──
    let pointerId: number | null = null;
    let startX = 0;
    let startY = 0;
    let startOffset = 0;
    let lastX = 0;
    let lastT = 0;
    let axis: "x" | "y" | null = null;
    let suppressClick = false;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || pointerId !== null) return;
      pointerId = e.pointerId;
      startX = lastX = e.clientX;
      startY = e.clientY;
      startOffset = offset;
      lastT = e.timeStamp;
      axis = null;
      velocity = 0;
      glide = null;
      suppressClick = false;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (axis === null) {
        if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
          axis = "x";
          suppressClick = true;
          vp.setPointerCapture(e.pointerId);
          vp.style.cursor = "grabbing";
        } else if (Math.abs(dy) > 6) {
          axis = "y";
        }
      }
      if (axis !== "x") return;
      offset = wrap(startOffset - dx);
      const dt = e.timeStamp - lastT;
      if (dt > 0) velocity = -(e.clientX - lastX) / dt;
      lastX = e.clientX;
      lastT = e.timeStamp;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (axis === "x") {
        // A pause before the release means no fling.
        if (e.timeStamp - lastT > 80) velocity = 0;
        velocity = Math.max(-3, Math.min(3, velocity));
        holdUntil = performance.now() + 400;
      }
      if (vp.hasPointerCapture(e.pointerId)) vp.releasePointerCapture(e.pointerId);
      vp.style.cursor = "";
      pointerId = null;
      axis = null;
    };
    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      e.stopPropagation();
      e.preventDefault();
      suppressClick = false;
    };
    const onWheel = (e: WheelEvent) => {
      // Sideways trackpad swipes, or shift + wheel; plain vertical scrolling passes through.
      const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
      if (!dx || (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return;
      e.preventDefault();
      offset = wrap(offset + dx);
      velocity = 0;
      glide = null;
      holdUntil = performance.now() + 700;
    };

    vp.addEventListener("pointerdown", onDown);
    vp.addEventListener("pointermove", onMove);
    vp.addEventListener("pointerup", onUp);
    vp.addEventListener("pointercancel", onUp);
    vp.addEventListener("click", onClickCapture, true);
    vp.addEventListener("wheel", onWheel, { passive: false });

    // ── The loop ──
    let frame = 0;
    let last = performance.now();
    let applied = NaN;
    const tick = (now: number) => {
      const dt = Math.min(250, now - last); // ms; capped so a tab waking from the background does not leap
      last = now;
      const dragging = axis === "x";

      if (!dragging && onScreen) {
        if (glide !== null) {
          // Shortest way round the loop to the chosen point.
          let delta = wrap(glide - offset);
          if (delta > period / 2) delta -= period;
          const step = delta * Math.min(1, dt / 160);
          offset = wrap(offset + step);
          if (Math.abs(delta) < 0.5) glide = null;
        } else if (Math.abs(velocity) > 0.005) {
          offset = wrap(offset + velocity * dt);
          velocity *= Math.pow(0.94, dt / 16.7);
        } else if (pointerId === null && now > holdUntil && !opts.current.held?.()) {
          offset = wrap(offset + (opts.current.speed * dt) / 1000);
        }
      }

      if (offset !== applied) {
        tr.style.transform = `translate3d(${(-offset).toFixed(2)}px,0,0)`;
        applied = offset;
      }
      opts.current.onFrame?.(offset, period, width);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      vp.removeEventListener("pointerdown", onDown);
      vp.removeEventListener("pointermove", onMove);
      vp.removeEventListener("pointerup", onUp);
      vp.removeEventListener("pointercancel", onUp);
      vp.removeEventListener("click", onClickCapture, true);
      vp.removeEventListener("wheel", onWheel);
    };
  }, []);

  return { viewport, track, controls };
}
