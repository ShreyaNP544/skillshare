import type { FC, ReactNode } from "react";
import { Logo } from "@/components/app/logo";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { Reveal } from "@/components/motion/reveal";

const PHOTO = "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&q=72&w=1400";

/** Split auth layout: focused form on the left, campus photo with a student's words on the right. */
export function AuthCard({ title, description, icon, children, footer }: { title: string; description?: ReactNode; icon?: FC<{ className?: string }>; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="grid min-h-dvh bg-primary lg:grid-cols-2">
      <div className="flex flex-col px-4 py-8 sm:px-8 lg:px-12">
        <a href="/" aria-label="CampusBridge home" className="self-start">
          <Logo />
        </a>
        <div className="flex flex-1 items-center justify-center py-12">
          <Reveal stagger className="flex w-full max-w-[400px] flex-col gap-8">
            <div className="flex flex-col gap-3">
              {icon && <FeaturedIcon icon={icon} color="gray" theme="modern" size="lg" className="mb-3" />}
              <h1 className="text-display-xs font-semibold tracking-tight text-primary md:text-display-sm">{title}</h1>
              {description && <p className="text-md text-tertiary">{description}</p>}
            </div>
            <div>{children}</div>
            {footer && <div className="flex justify-center gap-1 text-center">{footer}</div>}
          </Reveal>
        </div>
        <p className="text-sm text-quaternary">© CampusBridge · Made by students, for students</p>
      </div>
      <div className="relative hidden p-3 lg:block">
        <div className="relative h-full overflow-hidden rounded-3xl bg-secondary">
          {/* biome-ignore lint/performance/noImgElement: decorative remote photo */}
          <img src={PHOTO} alt="" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          <figure className="absolute inset-x-8 bottom-8 flex flex-col gap-6 text-white">
            <blockquote className="font-display text-display-xs leading-tight font-medium tracking-tight">
              “I taught Aarav spacing and type, he taught me React. We were both a level ahead of each other in exactly the right way.”
            </blockquote>
            <figcaption className="flex items-center gap-3">
              {/* biome-ignore lint/performance/noImgElement: remote avatar */}
              <img src="https://www.untitledui.com/images/avatars/lana-steiner?fm=webp&q=80" alt="" className="size-10 rounded-full ring-2 ring-white/40" />
              <span className="flex flex-col">
                <span className="text-md font-semibold">Diya Sharma</span>
                <span className="text-sm text-white/75">Design, Year 2 · swapped UI Design for React</span>
              </span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
