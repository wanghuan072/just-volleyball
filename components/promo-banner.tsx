"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/styles/promo-banner.module.css";

const campaign = {
  enabled: true,
  id: "grape_burst",
  url: "https://aigrapesinmouth.com/?utm_source=justvolleyball",
  video: "/images/promo/grape-burst.mp4",
  poster: "/images/promo/grape-burst.webp",
  brand: "AI Grapes in Mouth",
  title: "What If You Spit Grapes?",
  description: "Turn your selfie into a hilarious AI GIF.",
  action: "Try It",
};

function track(event: "promo_impression" | "promo_click", placement: string) {
  const host = window as Window & { dataLayer?: object[] };
  (host.dataLayer ??= []).push({ event, campaign: campaign.id, placement });
}

export function PromoBanner({ placement }: { placement: string }) {
  const [closed, setClosed] = useState(false);
  const banner = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const seen = useRef(false);

  useEffect(() => {
    const player = video.current;
    if (!player || !banner.current) return;

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const refresh = () => {
      if (!visible || document.hidden) return player.pause();
      if (!seen.current) {
        seen.current = true;
        track("promo_impression", placement);
      }
      if (motion.matches) player.pause();
      else void player.play().catch(() => { /* Keep the poster if autoplay is blocked. */ });
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.5;
      refresh();
    }, { threshold: 0.5 });
    observer.observe(banner.current);
    document.addEventListener("visibilitychange", refresh);
    motion.addEventListener("change", refresh);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      motion.removeEventListener("change", refresh);
      player.pause();
    };
  }, [closed, placement]);

  if (!campaign.enabled || closed) return null;

  return (
    <aside ref={banner} aria-label="Sponsored" className={styles.banner}>
      <a href={campaign.url} target="_blank" rel="sponsored noopener noreferrer"
        onClick={() => track("promo_click", placement)}>
        <span className={styles.frame}>
          <video ref={video} muted loop playsInline preload="none" aria-hidden="true"
            src={campaign.video} poster={campaign.poster} width="480" height="480" />
        </span>
        <span className={styles.copy}>
          <span className={styles.brand}>
            <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M8 2Q9 10 16 11Q9 12 8 20Q7 12 0 11Q7 10 8 2M16 0Q16 4 20 5Q16 6 16 10Q15 6 11 5Q15 4 16 0"/>
            </svg>
            {campaign.brand}
          </span>
          <strong>{campaign.title}</strong>
          <span className={styles.description}>{campaign.description}</span>
        </span>
        <span className={styles.action}>{campaign.action}
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 16 16 4M5 4h11v11"/>
          </svg>
        </span>
        <span className={styles.label}>Sponsored</span>
      </a>
      <button type="button" aria-label="Close promotion" onClick={() => setClosed(true)}>
        <svg width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 3l10 10M3 13 13 3"/></svg>
      </button>
    </aside>
  );
}
