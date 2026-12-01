"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Founders' voices: square films drifting slowly sideways.
 *
 * The row breathes as it moves: the film nearest the centre is full size and the ones
 * towards either edge shrink and soften, so the strip reads as a gentle lens rather than
 * a flat line of tiles. Films play muted (each has its words burned in) and only while
 * they are on screen; the play button in a film's top right corner brings it to the
 * centre, holds the row still and plays it aloud, and pressing it again lets the row
 * drift on.
 *
 * The row keeps drifting under the pointer; it only waits while a finger is on it, while
 * it is being dragged, or while a film plays aloud. It is an ordinary horizontal
 * scroller, so it can also be swiped, trackpad-scrolled or dragged.
 *
 * It drifts and autoplays for everyone, including visitors whose devices ask for reduced
 * motion: the films are the point of the page, and the movement is slow. A finger on the
 * row, a drag or the play button all bring it to rest.
 *
 * Autoplay: each film is muted as an attribute as well as a property before it is asked
 * to play (some browsers check the attribute, and React only sets the property). If a
 * browser still refuses, as Low Power Mode on iPhone does, the film is tried again every
 * couple of seconds and on the visitor's first touch or click anywhere.
 */

export interface VoiceClip {
  name: string;
  role: string;
  src: string;
  poster: string;
}

/** Pixels per frame at 60fps. */
const SPEED = 0.35;
/** Smallest a film gets at the edges, as a fraction of the centre one. */
const MIN_SCALE = 0.68;

export function VoicesCarousel({ clips, label }: { clips: readonly VoiceClip[]; label: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  // Which card (by index in the doubled list) is playing aloud, if any.
  const [speaking, setSpeaking] = useState<number | null>(null);
  const speakingRef = useRef<number | null>(null);
  // A card the row should glide to, set when someone asks to hear it.
  const target = useRef<number | null>(null);

  // Two copies of the set, so the drift can loop without a seam.
  const cards = [...clips, ...clips];

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const items = [...el.querySelectorAll<HTMLLIElement>("[data-card]")];
    const videos = items.map((item) => item.querySelector("video")!);
    for (const video of videos) {
      video.muted = true;
      video.defaultMuted = true;
      video.setAttribute("muted", "");
    }

    // When a play() was last attempted for each film, so refusals are retried gently
    // rather than every frame.
    const tried = videos.map(() => -Infinity);
    const tryPlay = (i: number, now: number) => {
      if (now - tried[i] < 2000) return;
      tried[i] = now;
      videos[i].play().then(
        () => (tried[i] = -Infinity),
        () => {},
      );
    };
    // The first touch or click anywhere unlocks playback on the strictest browsers.
    const unlock = () => tried.fill(-Infinity);
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    window.addEventListener("touchstart", unlock, { once: true, capture: true, passive: true });

    const half = () => el.scrollWidth / 2;
    const centreOf = (i: number) => items[i].offsetLeft + items[i].offsetWidth / 2;

    // Start with the first film of the second copy in the middle.
    let pos = centreOf(clips.length) - el.clientWidth / 2;
    el.scrollLeft = pos;

    let paused = false;
    let onScreen = true;
    let dragging = false;
    let moved = 0;
    let dragX = 0;
    let dragStart = 0;

    const io = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
    io.observe(el);

    // A finger on the row holds it; it picks up again a moment after the finger lifts,
    // once any native momentum scroll has settled.
    let resumeTimer = 0;
    const onTouchStart = () => {
      window.clearTimeout(resumeTimer);
      paused = true;
    };
    const onTouchEnd = () => {
      window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        paused = false;
        pos = el.scrollLeft;
      }, 1200);
    };
    const onScroll = () => {
      if (el.scrollLeft >= half()) el.scrollLeft -= half();
      else if (el.scrollLeft <= 0) el.scrollLeft += half();
      if (Math.abs(el.scrollLeft - pos) > 2) {
        pos = el.scrollLeft;
        target.current = null;
      }
    };

    // Mouse drag; touch and trackpads already scroll natively. A drag never counts as
    // a click on the sound button underneath it.
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      dragging = paused = true;
      moved = 0;
      dragX = e.clientX;
      dragStart = el.scrollLeft;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      moved = Math.max(moved, Math.abs(e.clientX - dragX));
      if (moved > 4) {
        el.setPointerCapture(e.pointerId);
        el.style.cursor = "grabbing";
        el.scrollLeft = dragStart - (e.clientX - dragX);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      el.style.cursor = "";
      pos = el.scrollLeft;
      paused = false;
    };
    const onClickCapture = (e: MouseEvent) => {
      if (moved > 4) {
        e.stopPropagation();
        e.preventDefault();
        moved = 0;
      }
    };

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / (1000 / 60);
      last = now;
      const speakingIndex = speakingRef.current;

      if (target.current !== null) {
        // Glide the chosen film to the centre.
        const goal = centreOf(target.current) - el.clientWidth / 2;
        pos += (goal - pos) * Math.min(1, 0.1 * dt);
        el.scrollLeft = pos;
        if (Math.abs(goal - pos) < 1) target.current = null;
      } else if (!paused && speakingIndex === null && onScreen) {
        pos += SPEED * dt;
        if (pos >= half()) pos -= half();
        el.scrollLeft = pos;
      }

      // Breathe: size, softness and stacking follow distance from the centre.
      const mid = el.scrollLeft + el.clientWidth / 2;
      const reach = el.clientWidth / 2 + items[0].offsetWidth / 2;
      items.forEach((item, i) => {
        const d = Math.min(1, Math.abs(centreOf(i) - mid) / reach);
        const ease = Math.cos((d * Math.PI) / 2);
        const scale = MIN_SCALE + (1 - MIN_SCALE) * ease;
        item.style.transform = `scale(${scale.toFixed(4)})`;
        item.style.opacity = (0.45 + 0.55 * ease).toFixed(3);
        item.style.zIndex = String(Math.round(ease * 100));

        // Only films in view play; the one speaking aloud keeps going regardless.
        const video = videos[i];
        const visible = d < 0.98 && onScreen;
        const shouldPlay = i === speakingIndex || visible;
        if (shouldPlay && video.paused) tryPlay(i, now);
        else if (!shouldPlay && !video.paused) video.pause();
      });

      // If the speaking film is scrolled away, let it fall quiet again.
      if (speakingIndex !== null) {
        const d = Math.abs(centreOf(speakingIndex) - mid) / reach;
        if (d > 1) {
          speakingRef.current = null;
          setSpeaking(null);
        }
      }

      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClickCapture, true);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      window.removeEventListener("pointerdown", unlock, { capture: true });
      window.removeEventListener("touchstart", unlock, { capture: true });
      el.removeEventListener("scroll", onScroll);
      window.clearTimeout(resumeTimer);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("click", onClickCapture, true);
    };
  }, [clips.length]);

  // Sound follows `speaking`: one film aloud at a time, everything else muted. Muting
  // can happen at any moment; turning sound on is done in the tap itself (below).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.querySelectorAll("video").forEach((video, i) => {
      if (i !== speaking) video.muted = true;
    });
  }, [speaking]);

  const toggle = (i: number) => {
    const videos = scroller.current?.querySelectorAll("video");
    if (!videos) return;
    if (speaking === i) {
      videos[i].muted = true;
      setSpeaking(null);
      return;
    }
    // Inside the tap, so even strict browsers allow the sound.
    videos.forEach((video, j) => (video.muted = j !== i));
    videos[i].currentTime = 0;
    videos[i].play().catch(() => {});
    target.current = i;
    setSpeaking(i);
  };

  // The scroller clips what overflows it, so it carries extra padding (offset by a
  // negative margin) to leave the films' shadows room to fall softly.
  return (
    <section aria-label={label} className="relative">
      <div
        ref={scroller}
        className="relative -my-10 cursor-grab overflow-x-auto overscroll-x-contain py-14 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <ul className="relative flex w-max items-center">
          {cards.map((clip, i) => {
            const copy = i >= clips.length;
            const aloud = speaking === i;
            return (
              <li
                key={i}
                data-card
                aria-hidden={copy || undefined}
                className="relative w-[clamp(15rem,24vw,22rem)] shrink-0 px-2 will-change-transform"
              >
                <div className="relative aspect-square overflow-hidden rounded-[1.75rem] bg-exchange-mist shadow-[0_24px_50px_-28px_rgba(6,45,43,0.6)]">
                  <video
                    src={clip.src}
                    poster={clip.poster}
                    muted
                    loop
                    playsInline
                    preload="none"
                    aria-label={`${clip.name}, ${clip.role}`}
                    className="size-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => toggle(i)}
                    tabIndex={copy ? -1 : undefined}
                    aria-pressed={aloud}
                    aria-label={aloud ? `Pause sound: ${clip.name}` : `Play ${clip.name} with sound`}
                    className={cn(
                      "absolute top-3 right-3 grid size-12 place-items-center rounded-full shadow-[0_8px_20px_-8px_rgba(6,45,43,0.6)] transition-[transform,background-color] duration-200 hover:scale-105 md:size-14",
                      aloud ? "bg-exchange text-white" : "bg-white/95 text-exchange hover:bg-white",
                    )}
                  >
                    {aloud ? (
                      <Pause className="size-5 fill-current md:size-6" aria-hidden />
                    ) : (
                      <Play className="ml-0.5 size-5 fill-current md:size-6" aria-hidden />
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
