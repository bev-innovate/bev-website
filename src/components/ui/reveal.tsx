import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Scroll reveals: content fades and lifts into view once as it is scrolled to.
 *
 * Visible first, animated second. These render plain markup with a class, and the page is
 * fully readable as delivered. Only once the small RevealObserver script is running does
 * anything get hidden, and then only what is still below the screen, so a slow or blocked
 * script can never leave a blank space where content should be. (The earlier version
 * arrived from the server invisible and waited for the scripts to fade it in, which left
 * gaps on phones on a slow connection.)
 *
 * Timing lives in globals.css: 0.9s over `distance` px on a long-tailed ease. Reduced
 * motion shows everything without movement.
 */

type RevealStyle = React.CSSProperties & Record<`--${string}`, string>;

export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = "div",
  /** Distance travelled, in px. Larger for full sections, smaller for items in a grid. */
  distance = 28,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li" | "section";
  distance?: number;
}) {
  const style: RevealStyle = { "--reveal-y": `${distance}px`, "--reveal-delay": `${delay}s` };
  return (
    <Tag className={cn("reveal", className)} style={style}>
      {children}
    </Tag>
  );
}

/**
 * Reveals its `RevealItem` children one after another when the group comes into view.
 * RevealObserver gives each item its delay from its position in the group.
 */
export function RevealGroup({
  children,
  className,
  stagger = 0.12,
  delay = 0.05,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
  as?: "div" | "ul";
}) {
  return (
    <Tag
      className={cn("reveal-group", className)}
      data-reveal-stagger={stagger}
      data-reveal-delay={delay}
    >
      {children}
    </Tag>
  );
}

/** A child of {@link RevealGroup}. Takes its timing from the parent. */
export function RevealItem({
  children,
  className,
  as: Tag = "div",
  distance = 28,
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "li";
  distance?: number;
}) {
  const style: RevealStyle = { "--reveal-y": `${distance}px` };
  return (
    <Tag className={cn("reveal-item", className)} style={style}>
      {children}
    </Tag>
  );
}
