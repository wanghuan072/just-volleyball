CREATE TABLE IF NOT EXISTS skin_likes (
  skin_slug text NOT NULL,
  voter_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (skin_slug, voter_key)
);

CREATE INDEX IF NOT EXISTS skin_likes_voter_idx ON skin_likes (voter_key);

CREATE TABLE IF NOT EXISTS skin_vote_limits (
  client_key text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  requests integer NOT NULL
);

CREATE INDEX IF NOT EXISTS skin_vote_limits_window_idx ON skin_vote_limits (window_start);
