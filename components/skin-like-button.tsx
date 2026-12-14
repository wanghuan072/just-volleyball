"use client";

import { useState } from "react";
import styles from "@/styles/site.module.css";

const endpoint = "/api/skin-likes/";
let voteSession: Promise<Response> | undefined;

export function SkinLikeButton({ slug, name, count, liked }: {
  slug: string;
  name: string;
  count: number;
  liked: boolean;
}) {
  const [vote, setVote] = useState({ count, liked });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function update() {
    if (pending) return;
    const previous = vote;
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
      <button type="button" className={styles.skinLikeButton} aria-label={`Like ${name}, ${vote.count} ${vote.count === 1 ? "vote" : "votes"}`}
        title={vote.liked ? "Remove like" : "Like this skin"} aria-pressed={vote.liked} disabled={pending} onClick={update}>
        <span aria-hidden="true">{vote.liked ? "♥" : "♡"}</span>
        {vote.count}
      </button>
      {error && <small role="status">{error}</small>}
    </div>
  );
}
