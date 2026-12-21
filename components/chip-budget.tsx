"use client";

import { useState } from "react";
import styles from "@/styles/guides.module.css";

export function ChipBudget() {
  const [values, setValues] = useState(["1000", "740", "90"]);
  const [cost, balance, average] = values.map(Number);
  const valid = values.every((value, i) =>
    value.trim() !== "" && Number.isSafeInteger(Number(value)) && Number(value) >= (i === 2 ? 1 : 0)
  );
  const gap = Math.max(0, cost - balance);
  const games = Math.ceil(gap / average);

  return <fieldset className={styles.budget}>
    <legend>Estimate matches</legend>
    <div>
      {["Missing items cost", "Current chips", "Chips per match"].map((label, i) =>
        <label key={label}>{label}
          <input type="number" min={i === 2 ? 1 : 0} step="1" inputMode="numeric"
            value={values[i]} onChange={event => {
              const next = event.currentTarget.value;
              setValues(current => current.map((value, index) => index === i ? next : value));
            }} />
        </label>
      )}
    </div>
    <output aria-live="polite">
      {!valid ? "Use whole numbers of zero or more and at least one chip per match."
        : gap === 0 ? "You have enough chips for these items."
        : gap.toLocaleString("en-US") + " chips to go · About " + games.toLocaleString("en-US") + (games === 1 ? " match" : " matches")}
    </output>
  </fieldset>;
}
