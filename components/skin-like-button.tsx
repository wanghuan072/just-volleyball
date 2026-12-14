"use client";

import { useState } from "react";
import styles from "@/styles/site.module.css";

const endpoint = "/api/skin-likes/";
let voteSession: Promise<Response> | undefined;

export function SkinLikeButton({ slug, name, count, liked }: {
  slug: string;
  name: string;
  count?: number;
  liked: boolean;
}) {
  const [vote, setVote] = useState({ count, liked });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function update() {
    const previous = vote;
    if (pending || previous.count === undefined) return;
    const nextLiked = !previous.liked;
    setPending(true);
    setError("");
    setVote({ liked: nextLiked, count: Math.max(0, previous.count + (nextLiked ? 1 : -1)) });

    try {
      voteSession ??= fetch(endpoint, { method: "POST" });
      if (!(await voteSession).ok) throw new Error();
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, liked: nextLiked }),
      });
      if (response.status === 429) {
        setError("Too many votes. Try again in a minute.");
        setVote(previous);
      } else if (response.ok) {
        setVote(await response.json());
      } else {
        throw new Error();
      }
    } catch {
      voteSession = undefined;
      setError("Couldn’t save your vote. Try again.");
      setVote(previous);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.skinLikeControl}>
      <button type="button" className={styles.skinLikeButton} aria-label={vote.count === undefined ? `Like ${name}` : `Like ${name}, ${vote.count} ${vote.count === 1 ? "like" : "likes"}`}
        title={vote.liked ? "Remove like" : "Like this skin"} aria-pressed={vote.liked} disabled={pending || vote.count === undefined} onClick={update}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill={vote.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 21s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.1-8 11-8 11Z" />
        </svg>
        <span>{vote.liked ? "Liked" : "Like this skin"}</span>
        {vote.count !== undefined && <span className={styles.skinLikeCount}>{vote.count}</span>}
      </button>
      {vote.count === undefined ? <small>Voting is currently unavailable.</small> : error && <small role="status">{error}</small>}
    </div>
  );
}
