CREATE TABLE IF NOT EXISTS aportes (
  folio TEXT PRIMARY KEY,
  estado TEXT NOT NULL,
  materia TEXT NOT NULL,
  barrera TEXT NOT NULL,
  alternativa TEXT NOT NULL,
  revision TEXT NOT NULL DEFAULT 'pendiente'
);
CREATE TABLE IF NOT EXISTS explicaciones (
  caso TEXT PRIMARY KEY,
  texto TEXT,
  siguiente INTEGER NOT NULL
);
