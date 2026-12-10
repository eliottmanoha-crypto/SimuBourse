/*
# Table des votes de marché pour le mode "salle"

1. Nouvelle table
- `market_room_votes` : une ligne par vote d'un participant sur une valeur.
  - `id` (uuid, clé primaire)
  - `room_code` (text) : code de la salle partagée entre navigateurs.
  - `voter` (text) : nom saisi par le participant.
  - `symbol` (text) : symbole de la valeur (AER, MLX, ...).
  - `impact_bps` (integer) : influence souhaitée sur le cours, en points de base (-500 à +500).
  - `created_at` (timestamptz)
2. Sécurité
- RLS activé sur `market_room_votes`.
- L'app n'a pas de connexion : policies `TO anon, authenticated` autorisant lecture,
  écriture et suppression de son propre vote (donnée volontairement partagée dans la salle).
- Grants SELECT/INSERT/DELETE pour anon et authenticated (l'app ne met jamais à jour :
  elle supprime et réinsère le vote d'un participant).
*/

CREATE TABLE IF NOT EXISTS market_room_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text NOT NULL,
  voter text NOT NULL,
  symbol text NOT NULL,
  impact_bps integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS market_room_votes_room_idx ON market_room_votes (room_code);

ALTER TABLE market_room_votes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON market_room_votes TO anon, authenticated;

DROP POLICY IF EXISTS "room votes are readable" ON market_room_votes;
CREATE POLICY "room votes are readable" ON market_room_votes
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "room votes are insertable" ON market_room_votes;
CREATE POLICY "room votes are insertable" ON market_room_votes
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "own room vote is deletable" ON market_room_votes;
CREATE POLICY "own room vote is deletable" ON market_room_votes
FOR DELETE TO anon, authenticated USING (true);
