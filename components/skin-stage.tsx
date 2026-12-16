"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode, type Ref } from "react";
import type { Look } from "@/lib/local-look";
import type { PlayerMotion, PlayerPreviewHandle } from "./local-player-preview";
import { frontOrbit, type Orbit } from "./preview-orbit";
import styles from "@/styles/site.module.css";

const Preview = dynamic(() => import("./local-player-preview").then(module => module.LocalPlayerPreview), { ssr: false });

const motions: [PlayerMotion, string][] = [["idle", "Idle"], ["still", "Still"], ["bounce", "Jump"], ["cheer", "Cheer"]];
const views: [number, string][] = [[0, "Front"], [90, "Side"], [180, "Back"]];

export function SkinStage({
  config, outfit = "uniform", loading = false, emptyMessage, viewportClassName, overlay, stillPreview,
  orbit: controlledOrbit, onOrbit, view = "full", onViewChange, onReady, onError, onImage, previewRef,
}: {
  config: Look | null;
  outfit?: string;
  loading?: boolean;
  emptyMessage?: string;
  viewportClassName?: string;
  overlay?: ReactNode;
  stillPreview?: ReactNode;
  orbit?: Orbit;
  onOrbit?: (orbit: Orbit) => void;
  view?: "full" | "head";
  onViewChange?: (view: "full" | "head") => void;
  onReady?: () => void;
  onError?: (message: string) => void;
  onImage?: (image: string) => void;
  previewRef?: Ref<PlayerPreviewHandle>;
}) {
  const [attempt, setAttempt] = useState(0);
  const [rendered, setRendered] = useState<{ config: Look; outfit: string; attempt: number }>();
  const [failure, setFailure] = useState<{ config: Look; outfit: string; message: string }>();
  const [localOrbit, setLocalOrbit] = useState(frontOrbit);
  const orbit = controlledOrbit ?? localOrbit;
  const [motion, setMotion] = useState<PlayerMotion>("idle");
  const error = failure?.config === config && failure.outfit === outfit ? failure.message : "";
  const ready = !!config && rendered?.config === config && rendered.outfit === outfit && rendered.attempt === attempt;
  function changeOrbit(next: Orbit) {
    if (!controlledOrbit) setLocalOrbit(next);
    onOrbit?.(next);
  }

  return (
    <div className={styles.skinStage}>
      <div className={viewportClassName ?? styles.skinDetailImage} aria-busy={loading || (!!config && !ready && !error)}>
        {(!ready || error) && stillPreview && <div className={styles.skinStageStill}>{stillPreview}</div>}
        {config && !error && (
          <Preview key={attempt} ref={previewRef} config={config} outfit={outfit} view={view}
            orbit={orbit} onOrbit={changeOrbit} motion={motion} fitFullView onImage={onImage}
            onReady={() => { setRendered({ config, outfit, attempt }); onReady?.(); }}
            onError={message => { setFailure({ config, outfit, message }); onError?.(message); }} />
        )}
        {(loading || (config && !ready && !error)) && <p className={styles.skinStageMessage} role="status">Loading 3D preview…</p>}
        {!config && !loading && <p className={styles.skinStageMessage}>{emptyMessage ?? "This character code could not be read for the preview."}</p>}
        {error && <div className={`${styles.skinStageMessage} ${stillPreview ? styles.skinStageNotice : ""}`}>
          <p role="status">{error}</p>
          <button type="button" onClick={() => {
            setFailure(undefined);
            setAttempt(current => current + 1);
          }}>Retry 3D preview</button>
        </div>}
        {ready && !error && overlay}
      </div>
      <div className={styles.skinStageControls}>
        <div role="group" aria-label="Action">
          <span>Action</span>
          {motions.map(([value, label]) => (
            <button key={value} type="button" disabled={!ready || !!error} aria-pressed={motion === value}
              onClick={() => setMotion(value)}>{label}</button>
          ))}
        </div>
        <div role="group" aria-label="View">
          <span>View</span>
          {views.map(([yaw, label]) => (
            <button key={yaw} type="button" disabled={!ready || !!error}
              aria-pressed={Math.abs((((orbit.yaw - yaw) % 360) + 540) % 360 - 180) < 1 && Math.abs(orbit.pitch - frontOrbit.pitch) < 1}
              onClick={() => changeOrbit({ ...frontOrbit, yaw })}>{label}</button>
          ))}
        </div>
        {onViewChange && <div role="group" aria-label="Framing">
          <span>Framing</span>
          <button type="button" disabled={!ready || !!error} aria-pressed={view === "full"} onClick={() => onViewChange("full")}>Full body</button>
          <button type="button" disabled={!ready || !!error} aria-pressed={view === "head"} onClick={() => onViewChange("head")}>Head</button>
        </div>}
        <span>Drag to rotate and tilt</span>
      </div>
    </div>
  );
}
