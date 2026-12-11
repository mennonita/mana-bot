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

-- Contadores agregados del chat público. No contienen preguntas ni datos de visitantes.
CREATE TABLE IF NOT EXISTS chat_cuota (
  minuto INTEGER PRIMARY KEY,
  total INTEGER NOT NULL
);
