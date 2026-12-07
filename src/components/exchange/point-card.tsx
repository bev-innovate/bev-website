import type { ReactNode } from "react";

import { Text } from "@/components/ui/typography";
import { cn } from "@/lib/utils";

/**
 * The Exchange's icon card: an icon, a short heading and a line or two under it.
 *
 * On phones the icon sits beside the heading to save height, with the description
 * beneath, set in line with the heading. The description is always shown: cards that
 * opened and closed as they crossed the screen made everything below them jump while
 * scrolling. From the `sm` breakpoint up the icon sits above the heading.
 */
export function PointCard({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div
      className={cn(
        "h-full rounded-3xl border border-border bg-background p-5 sm:p-6",
        "transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-24px_rgba(6,45,43,0.35)]",
      )}
    >
      <div className="flex items-center gap-4 sm:flex-col sm:items-start">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-exchange-mist text-exchange">
          {icon}
        </span>
        <Text variant="heading" className="text-lg">
          {title}
        </Text>
      </div>
      <Text className="pt-2 pl-16 text-base sm:pt-1.5 sm:pl-0">{description}</Text>
    </div>
  );
}
