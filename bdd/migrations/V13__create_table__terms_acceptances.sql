CREATE TABLE terms_acceptances (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  user_id BIGINT NOT NULL,

  -- Version des CGU acceptée (ex. 'v1'). Les versions sont des fichiers
  -- markdown immuables côté backend, d'où l'absence de clé étrangère.
  version VARCHAR(16) NOT NULL,

  accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_terms_acceptance_user
    FOREIGN KEY (user_id)
    REFERENCES user_accounts(id)
    ON DELETE CASCADE,

  CONSTRAINT terms_acceptance_unique_per_version
    UNIQUE (user_id, version)
);
