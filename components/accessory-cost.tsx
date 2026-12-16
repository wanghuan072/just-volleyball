"use client";

import { useState } from "react";
import styles from "@/styles/site.module.css";

export function AccessoryCost({ items }: {
  items: { id: string; name: string; price: number; href: string }[];
}) {
  const [owned, setOwned] = useState<string[]>([]);
  const remaining = items.reduce((total, item) => total + (owned.includes(item.id) ? 0 : item.price), 0);

  return <>
    <p>Mark items you already own to estimate what you still need.</p>
    <ul>
      {items.map(item => (
        <li key={item.id}>
          <label className={styles.accessoryOwned}>
            <input
              type="checkbox"
              aria-label={`I own ${item.name}`}
              checked={owned.includes(item.id)}
              onChange={event => {
                const checked = event.currentTarget.checked;
                setOwned(current => checked ? [...current, item.id] : current.filter(id => id !== item.id));
              }}
            />
            Owned
          </label>
          <a href={item.href}>{item.name}</a>
          <strong>{item.price.toLocaleString("en-US")} chips</strong>
        </li>
      ))}
    </ul>
    <p><output aria-live="polite"><strong>{remaining.toLocaleString("en-US")} chips</strong> remaining</output></p>
  </>;
}
