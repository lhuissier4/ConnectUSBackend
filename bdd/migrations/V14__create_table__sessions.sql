-- Sessions d'authentification côté serveur.
-- `id` est le SHA-256 (hex) du jeton porté par le cookie : le jeton lui-même
-- n'est jamais stocké. TIMESTAMPTZ pour éviter toute ambiguïté de fuseau.
CREATE TABLE sessions (
  id VARCHAR(64) PRIMARY KEY,

  user_id BIGINT NOT NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Fin d'inactivité (fenêtre glissante, prolongée par /auth/keepalive).
  expires_at TIMESTAMPTZ NOT NULL,

  -- Plafond absolu : created_at + durée maximale de session.
  absolute_expires_at TIMESTAMPTZ NOT NULL,

  CONSTRAINT fk_sessions_user
    FOREIGN KEY (user_id)
    REFERENCES user_accounts(id)
    ON DELETE CASCADE
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
