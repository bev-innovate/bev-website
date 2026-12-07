"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";

import { useDrift } from "@/components/exchange/use-drift";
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
 * Movement comes from useDrift: a GPU transform with fractional pixels, so the glide is
 * even, plus drag, swipe and trackpad input. It drifts and autoplays for everyone,
 * including visitors whose devices ask for reduced motion: the films are the point of the
 * page, and the movement is slow. A drag or the play button bring it to rest.
 *
 * Loading: films are attached only after the page has finished loading, and nothing
 * downloads until a film is about to play (preload="none"); phones get a smaller encode. Each film is muted as an attribute as well as a property before
 * it is asked to play (some browsers check the attribute, and React only sets the
 * property). If a browser still refuses, as Low Power Mode on iPhone does, the film is
 * tried again every couple of seconds and on the visitor's first touch or click anywhere.
 */

export interface VoiceClip {
  name: string;
  role: string;
  src: string;
  /** A lighter encode for phones. */
  srcSmall: string;
  poster: string;
}

/** Pixels per second. */
const SPEED = 21;
/** Copies of the set laid side by side, so the loop never shows a seam. */
const COPIES = 3;
/** Smallest a film gets at the edges, as a fraction of the centre one. */
const MIN_SCALE = 0.68;
const PHONE = "(max-width: 767px)";

export function VoicesCarousel({ clips, label }: { clips: readonly VoiceClip[]; label: string }) {
  // Which card (by index across all copies) is playing aloud, if any.
  const [speaking, setSpeaking] = useState<number | null>(null);
  const speakingRef = useRef<number | null>(null);
  // Filled in once the cards are in the page; read by the per-frame callback.
  const frameRef = useRef<(offset: number, period: number, width: number) => void>(() => {});

  const { viewport, track, controls } = useDrift<HTMLDivElement, HTMLUListElement>({
    speed: SPEED,
    copies: COPIES,
    // Open with the first film in the middle.
    start: (_period, width, tr) => {
      const first = tr.querySelector<HTMLElement>("[data-card]");
      return first ? first.offsetLeft + first.offsetWidth / 2 - width / 2 : 0;
    },
    held: () => speakingRef.current !== null,
    onFrame: (offset, period, width) => frameRef.current(offset, period, width),
  });

  const cards = Array.from({ length: COPIES }, () => clips).flat();

  // The posters around the opening position are the first large thing on screen, so
  // fetch them ahead of everything else.
  for (const clip of [clips[0], clips[1], clips[clips.length - 1]]) {
    if (clip) preload(clip.poster, { as: "image", fetchPriority: "high" });
  }

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  useEffect(() => {
    const tr = track.current;
    const vp = viewport.current;
    if (!tr || !vp) return;
    const items = [...tr.querySelectorAll<HTMLLIElement>("[data-card]")];
    const videos = items.map((item) => item.querySelector("video")!);

    videos.forEach((video) => {
      video.muted = true;
      video.defaultMuted = true;
      video.setAttribute("muted", "");
    });

    // Sources go in only once the page itself has finished loading (the posters stand in
    // until then), so the films never compete with the page for a slow connection. Phones
    // get the lighter encode.
    let ready = false;
    const small = window.matchMedia(PHONE).matches;
    const attach = () => {
      if (ready) return;
      ready = true;
      videos.forEach((video, i) => {
        const clip = clips[i % clips.length];
        video.src = small ? clip.srcSmall : clip.src;
      });
    };
    let attachTimer = 0;
    const whenLoaded = () => (attachTimer = window.setTimeout(attach, 300));
    if (document.readyState === "complete") whenLoaded();
    else window.addEventListener("load", whenLoaded, { once: true });

    // When a play() was last attempted for each film, so refusals are retried gently.
    const tried = videos.map(() => -Infinity);
    const tryPlay = (i: number, now: number) => {
      if (!ready || now - tried[i] < 2000) return;
      tried[i] = now;
      videos[i].play().then(
        () => (tried[i] = -Infinity),
        () => {},
      );
    };
    const unlock = () => tried.fill(-Infinity);
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    window.addEventListener("touchstart", unlock, { once: true, capture: true, passive: true });

    let onScreen = true;
    const io = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
    io.observe(vp);

    // Last transform/opacity written to each card, to skip unchanged writes.
    const looks: string[] = [];

    // Card centres along the track, measured again whenever the layout changes width.
    let centres: number[] = [];
    let itemWidth = 0;
    let measuredFor = -1;

    frameRef.current = (offset, period, width) => {
      if (period !== measuredFor) {
        centres = items.map((item) => item.offsetLeft + item.offsetWidth / 2);
        itemWidth = items[0]?.offsetWidth ?? 0;
        measuredFor = period;
      }
      const now = performance.now();
      const mid = offset + width / 2;
      const reach = width / 2 + itemWidth / 2;
      const aloud = speakingRef.current;

      items.forEach((item, i) => {
        const d = Math.min(1, Math.abs(centres[i] - mid) / reach);
        const ease = Math.cos((d * Math.PI) / 2);
        const scale = (MIN_SCALE + (1 - MIN_SCALE) * ease).toFixed(3);
        // Write only what changed: cards off at the edges stay untouched frame to frame.
        const look = `${scale}|${(0.45 + 0.55 * ease).toFixed(2)}`;
        if (looks[i] !== look) {
          looks[i] = look;
          item.style.transform = `scale(${scale})`;
          item.style.opacity = look.split("|")[1];
          item.style.zIndex = String(Math.round(ease * 10));
        }

        // Films in view play; on phones only the one nearest the centre, which keeps the
        // decoding work light. The one speaking aloud keeps going regardless.
        const video = videos[i];
        const near = small ? d < 0.35 : d < 0.98;
        const shouldPlay = i === aloud || (near && onScreen);
        if (shouldPlay && video.paused) tryPlay(i, now);
        else if (!shouldPlay && !video.paused) video.pause();
      });

      // If the speaking film is dragged away, let it fall quiet again.
      if (aloud !== null && Math.abs(centres[aloud] - mid) / reach > 1) {
        videos[aloud].muted = true;
        speakingRef.current = null;
        setSpeaking(null);
      }
    };

    return () => {
      frameRef.current = () => {};
      io.disconnect();
      window.clearTimeout(attachTimer);
      window.removeEventListener("load", whenLoaded);
      window.removeEventListener("pointerdown", unlock, { capture: true });
      window.removeEventListener("touchstart", unlock, { capture: true });
    };
  }, [clips, track, viewport]);

  const toggle = (i: number) => {
    const tr = track.current;
    if (!tr) return;
    const videos = tr.querySelectorAll("video");
    const items = tr.querySelectorAll<HTMLElement>("[data-card]");
    if (speaking === i) {
      videos[i].muted = true;
      speakingRef.current = null;
      setSpeaking(null);
      return;
    }
    // Tapped before the page finished loading: give this one film its source now.
    if (!videos[i].getAttribute("src")) {
      const clip = clips[i % clips.length];
      videos[i].src = window.matchMedia(PHONE).matches ? clip.srcSmall : clip.src;
    }
    // Inside the tap, so even strict browsers allow the sound.
    videos.forEach((video, j) => (video.muted = j !== i));
    videos[i].currentTime = 0;
    videos[i].play().catch(() => {});
    speakingRef.current = i;
    setSpeaking(i);
    controls.current.centreOn(items[i].offsetLeft + items[i].offsetWidth / 2);
  };

  // The viewport clips what overflows it, so it carries extra padding (offset by a
  // negative margin) to leave the films' shadows room to fall softly.
  return (
    <section aria-label={label} className="relative">
      <div
        ref={viewport}
        className="relative -my-10 cursor-grab touch-pan-y overflow-hidden py-14 select-none"
      >
        <ul ref={track} className="relative flex w-max items-center will-change-transform">
          {cards.map((clip, i) => {
            const copy = i >= clips.length;
            const aloud = speaking === i;
            return (
              <li
                key={i}
                data-card
                aria-hidden={copy || undefined}
                className="relative w-[clamp(15rem,24vw,22rem)] shrink-0 px-2"
              >
                <div className="relative aspect-square overflow-hidden rounded-[1.75rem] bg-exchange-mist shadow-[0_24px_50px_-28px_rgba(6,45,43,0.6)]">
                  <video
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
