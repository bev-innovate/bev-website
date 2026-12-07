import { ArrowRight } from "lucide-react";
import Image from "next/image";

import { ButtonLink } from "@/components/ui/button";
import { textVariants } from "@/components/ui/typography";
import { cn } from "@/lib/utils";

/**
 * Home hero. Keeps the old site's purple field and orange CTAs, but replaces the flat
 * colour block with a layered treatment, photography under a duotone wash, and gives
 * the copy a staggered entrance.
 */
export function Hero({
  headline,
  intro,
  primary,
  secondary,
  image,
}: {
  headline: [string, string];
  intro: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  image: string;
}) {
  // CSS entrances (the `animate-rise` keyframes), so the hero shows even before, or
  // without, the page's scripts; reduced motion collapses them in globals.css.
  const step = (i: number) => ({ animationDelay: `${0.08 * i}s` });

  return (
    <section className="relative isolate overflow-hidden bg-purple text-white">
      <div aria-hidden className="absolute inset-0 -z-10">
        <Image src={image} alt="" fill priority sizes="100vw" className="object-cover" />
        {/* Duotone: the photograph reads as brand purple rather than as a stock image. */}
        <div className="absolute inset-0 bg-purple/85" />
        <div className="absolute inset-0 bg-gradient-to-tr from-purple-deep via-purple/70 to-orange/25" />
        <div className="absolute -right-24 -bottom-32 size-[34rem] rounded-full bg-orange/25 blur-[120px]" />
      </div>

      <div className="shell relative py-16 md:py-20 lg:py-36">
        <div className="max-w-4xl">
          <h1 style={step(0)} className={cn("animate-rise", textVariants({ variant: "display" }), "text-white")}>
            {headline[0]}
            <br />
            {headline[1]}
          </h1>

          <p
            style={step(1)}
            className={cn("animate-rise", textVariants({ variant: "lead" }), "mt-7 max-w-2xl text-white/90")}
          >
            {intro}
          </p>

          <div style={step(2)} className="mt-10 flex animate-rise flex-wrap gap-4">
            <ButtonLink href={primary.href} size="lg">
              {primary.label}
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href={secondary.href} size="lg" variant="white">
              {secondary.label}
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
