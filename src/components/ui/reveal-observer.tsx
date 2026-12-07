"use client";

import { useEffect } from "react";

/**
 * Runs the scroll reveals for the whole site (see reveal.tsx).
 *
 * On start it marks everything already on screen as revealed, then sets
 * `html[data-reveal]`, which is what lets the CSS hide the rest. Both happen in the same
 * task, before the browser paints, so nothing visible ever blinks out. From then on each
 * `.reveal` or `.reveal-group` is shown as it scrolls into view, once.
 *
 * New content arriving later (a client-side page change) is picked up by a
 * MutationObserver, and treated the same way.
 */

const SELECTOR = ".reveal, .reveal-group";

export function RevealObserver() {
  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const show = (el: Element) => {
      if (el.classList.contains("reveal-group")) {
        const stagger = Number((el as HTMLElement).dataset.revealStagger ?? 0.12);
        const base = Number((el as HTMLElement).dataset.revealDelay ?? 0.05);
        el.querySelectorAll<HTMLElement>(":scope > .reveal-item, :scope > * > .reveal-item").forEach(
          (item, i) => item.style.setProperty("--reveal-delay", `${base + i * stagger}s`),
        );
      }
      el.classList.add("is-in");
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          show(entry.target);
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -60px 0px" },
    );

    const adopt = (el: Element) => {
      if ((el as HTMLElement).dataset.revealSeen) return;
      (el as HTMLElement).dataset.revealSeen = "";
      // Already on screen (or above it): reveal straight away, with no transition.
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight) {
        el.classList.add("is-in", "reveal-instant");
        return;
      }
      io.observe(el);
    };
    const scan = (node: ParentNode) => {
      if (node instanceof Element && node.matches(SELECTOR)) adopt(node);
      node.querySelectorAll(SELECTOR).forEach(adopt);
    };

    scan(document);
    root.dataset.reveal = "";

    const mo = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) scan(node);
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      delete root.dataset.reveal;
    };
  }, []);

  return null;
}
