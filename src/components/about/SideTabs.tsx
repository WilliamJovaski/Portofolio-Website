"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icons";
import { accentBg } from "@/components/ui/colors";
import { about } from "@/data/about";
import { cn } from "@/lib/cn";

interface SideTabsProps {
  /**
   * fixed  : floating di tepi kiri layar, tengah vertikal (root layout).
   * inline : ikut alur halaman, menempel tepi kiri layar (dipakai di hero Home pada layar < xl).
   */
  variant?: "fixed" | "inline";
  className?: string;
}

/**
 * Tab cepat (Resume, LinkedIn, Email me) dengan panjang bertingkat: paling panjang di atas.
 * - fixed: selalu tampil. Di HP, tiga tab berlabel diperkecil dan ditempel di kiri bawah.
 * - inline: dirender oleh Hero pada tablet, di bawah CTA sehingga tidak menimpa avatar atau headline.
 */
export default function SideTabs({ variant = "fixed", className }: SideTabsProps) {
  const pathname = usePathname();
  const inline = variant === "inline";

  return (
    <nav
      aria-label="Quick links"
      className={cn(
        inline
          ? undefined
          : cn(
              // HP: tiga tab berlabel di kiri bawah. Tablet/desktop: tab penuh di tengah kiri.
              "fixed bottom-6 left-0 z-40 md:top-1/2 md:bottom-auto md:-translate-y-1/2",
              // Home: tablet (sm-xl) memakai versi inline di hero supaya tidak menimpa avatar
              pathname === "/" ? "block sm:hidden xl:block" : "block"
            ),
        className
      )}
    >
      <ul className="flex flex-col items-start gap-2.5">
        {about.tabs.map((tab) => {
          const external = tab.href.startsWith("http");
          const newTab = external || tab.href.endsWith(".pdf");
          const tabClass = cn(
            "flex min-h-11 items-center gap-2 rounded-r-xl border-2 border-l-0 border-ink py-2 pr-3 pl-3 shadow-hard transition-transform duration-200 hover:translate-x-2 focus-visible:translate-x-2",
            // HP: label tetap terlihat dengan lebar 116 / 102 / 94px. Tablet/desktop memakai lebar penuh.
            inline ? "w-[var(--tab-w)] pl-4" : "w-[var(--tab-mobile-w)] md:w-[var(--tab-w)] md:pl-4",
            accentBg[tab.color]
          );
          const style = {
            "--tab-w": `${tab.width}px`,
            "--tab-mobile-w": `${tab.mobileWidth}px`,
          } as CSSProperties;
          const content = (
            <>
              <Icon name={tab.icon} size={13} className="shrink-0" />
              <span
                className={cn(
                  "whitespace-nowrap font-mono text-[9px] font-medium uppercase tracking-wide md:text-[11px] md:tracking-wider",
                  "inline"
                )}
              >
                {tab.label}
              </span>
            </>
          );

          return (
            <li key={tab.label}>
              {newTab ? (
                <a
                  href={tab.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={tab.label}
                  className={tabClass}
                  style={style}
                >
                  {content}
                </a>
              ) : (
                <Link href={tab.href} aria-label={tab.label} className={tabClass} style={style}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
