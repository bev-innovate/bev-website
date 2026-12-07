"use client";

import { Quote } from "lucide-react";

import { useDrift } from "@/components/exchange/use-drift";
import { cn } from "@/lib/utils";

/**
 * Founder quotes in two rows drifting in opposite directions.
 *
 * The rows glide on a GPU transform (see useDrift), so they move evenly. They can be
 * dragged or swiped sideways, or pushed along with a trackpad, and carry on from wherever
 * they are left. The cards are repeated three times so the loop never shows a seam, even
 * on very wide screens.
 */

export interface MarqueeQuote {
  text: string;
  name: string;
  company: string;
}

/** Pixels per second. */
const SPEED = 26;
const COPIES = 3;

function Card({ quote }: { quote: MarqueeQuote }) {
  return (
    <figure className="flex h-full flex-col rounded-3xl bg-exchange-mist p-7 text-exchange-ink">
      <Quote className="mb-3 size-6 shrink-0 rotate-180 text-exchange-sun" aria-hidden />
      <blockquote className="text-lg leading-relaxed">{quote.text}</blockquote>
      <figcaption className="mt-auto pt-5 text-base">
        <span className="font-bold">{quote.name}</span>, {quote.company}
      </figcaption>
    </figure>
  );
}

function Row({ quotes, reverse }: { quotes: MarqueeQuote[]; reverse?: boolean }) {
  const { viewport, track } = useDrift<HTMLDivElement, HTMLUListElement>({
    speed: reverse ? -SPEED : SPEED,
    copies: COPIES,
  });

  // Enough cards that one set is wider than a phone screen, then repeated for the loop.
  const set = Array.from({ length: Math.max(1, Math.ceil(5 / Math.max(quotes.length, 1))) }, () => quotes).flat();
  const cards = Array.from({ length: COPIES }, () => set).flat();

  return (
    <div ref={viewport} className="cursor-grab touch-pan-y overflow-hidden py-1 select-none">
      <ul ref={track} className="flex w-max will-change-transform">
        {cards.map((quote, i) => (
          <li
            key={i}
            aria-hidden={i >= set.length || undefined}
            // Spacing lives inside each card's own box, so one set is exactly a third of
            // the track and the loop lands seamlessly.
            className="w-[min(80vw,22rem)] shrink-0 pr-4"
          >
            <Card quote={quote} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function QuoteMarquee({ quotes, className }: { quotes: readonly MarqueeQuote[]; className?: string }) {
  const list = [...quotes];
  return (
    <div
      className={cn(
        "space-y-4 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]",
        className,
      )}
    >
      <Row quotes={list} />
      <Row quotes={[...list].reverse()} reverse />
    </div>
  );
}
