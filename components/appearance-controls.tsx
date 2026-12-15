"use client";

import { useId, useState, type ReactNode } from "react";
import styles from "@/styles/site.module.css";

export function AppearanceSections({ sections }: {
  sections: { title: string; content: ReactNode }[];
}) {
  const id = useId();
  const [active, setActive] = useState(0);
  return (
    <div className={styles.appearanceLayout}>
      <div className={styles.appearanceFilters} role="group" aria-label="Appearance categories">
        {sections.map(({ title }, index) => (
          <button key={title} type="button" aria-pressed={active === index}
            aria-controls={`${id}-${index}`} onClick={() => setActive(index)}>
            {title}
          </button>
        ))}
      </div>
      {sections.map(({ title, content }, index) => (
        <section className={styles.appearanceSection} key={title} id={`${id}-${index}`} hidden={active !== index}>
          <h3>{title}</h3>
          {content}
        </section>
      ))}
    </div>
  );
}

export function ColourButton({ label, hex }: { label: string; hex: string }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(hex);
      setStatus(`Copied ${hex}`);
    } catch {
      setStatus("Copy unavailable");
    }
  }
  return (
    <button type="button" className={styles.colourButton} onClick={copy} title={`Copy ${hex}`} aria-label={`Copy ${label} ${hex}`}>
      <span aria-hidden="true" style={{ backgroundColor: hex }} />
      <strong>{label}</strong>
      <code>{hex}</code>
      <small className={styles.visuallyHidden} role="status">{status}</small>
      {status && <span className={styles.colourStatus} aria-hidden="true">{status.startsWith("Copied") ? "Copied" : status}</span>}
    </button>
  );
}
