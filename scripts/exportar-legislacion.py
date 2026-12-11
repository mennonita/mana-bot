#!/usr/bin/env python3
"""Export a legislative corpus for sequential import into a fresh D1 database.

Usage: python3 scripts/exportar-legislacion.py CORPUS_DIRECTORY EMPTY_OUTPUT_DIRECTORY
The source is read-only. Import 0000-esquema.sql followed by numbered data files.
Create/rebuild the external-content FTS5 index separately after the last import.

estado_catalogo retains the source classification: listado_vigente_federal is listed
as current in the federal catalog; listado_estatal is included in the state catalog;
texto_alterno_revisar_vigencia marks alternate texts requiring currency review;
version_historica marks the previous civil code. calidad preserves ocr and
pdf_escaneado from the scan manifest; texto denotes an unflagged page.
"""
import argparse
import json
import re
import sqlite3
from pathlib import Path

FILE_LIMIT = 20_000_000
STATEMENT_LIMIT = 80_000
DOCUMENT_FIELDS = "id,jurisdiccion,titulo,familia,estado_catalogo,fecha_catalogo,url,sha256,paginas"
PAGE_FIELDS = "id,documento,pagina,articulos_detectados,texto"

SCHEMA = """CREATE TABLE documentos (
  id TEXT PRIMARY KEY, jurisdiccion TEXT NOT NULL, titulo TEXT NOT NULL,
  familia TEXT NOT NULL, estado_catalogo TEXT NOT NULL, fecha_catalogo TEXT,
  url TEXT NOT NULL, sha256 TEXT NOT NULL, paginas INTEGER NOT NULL
);
CREATE TABLE paginas (
  id INTEGER PRIMARY KEY, documento TEXT NOT NULL REFERENCES documentos(id),
  pagina INTEGER NOT NULL, articulos_detectados TEXT NOT NULL, texto TEXT NOT NULL,
  calidad TEXT NOT NULL, UNIQUE(documento,pagina)
);
CREATE TABLE escaneos_sin_texto (
  documento TEXT NOT NULL REFERENCES documentos(id), pagina INTEGER NOT NULL,
  calidad TEXT NOT NULL, PRIMARY KEY(documento,pagina)
);
CREATE INDEX documentos_catalogo ON documentos(jurisdiccion,estado_catalogo,titulo);
"""


def literal(value):
    if value is None:
        return "NULL"
    if isinstance(value, int):
        return str(value)
    if re.search(r"[\x00-\x1f\x7f;]", value):
        # One physical line per statement, including arbitrary extracted PDF text.
        return "CAST(X'" + value.encode("utf-8").hex() + "' AS TEXT)"
    return "'" + value.replace("'", "''") + "'"


def statements(table, fields, rows):
    prefix = f"INSERT INTO {table}({fields}) VALUES ".encode()
    batch = []
    size = len(prefix) + 2
    for row in rows:
        record = ("(" + ",".join(map(literal, row)) + ")").encode()
        if len(prefix) + len(record) + 2 > STATEMENT_LIMIT:
            raise ValueError(f"Row exceeds SQL statement limit: {table} {row[0]}")
        if batch and size + len(record) + 1 > STATEMENT_LIMIT:
            yield prefix + b",".join(batch) + b";\n"
            batch.clear()
            size = len(prefix) + 2
        size += len(record) + bool(batch)
        batch.append(record)
    if batch:
        yield prefix + b",".join(batch) + b";\n"


def sorted_keys_after_pages(flags):
    # Evaluation must follow consumption of the page cursor and its matched flags.
    yield from sorted(flags)


def export(corpus, output):
    output.mkdir(parents=True, exist_ok=True)
    if any(output.iterdir()):
        raise ValueError("Use an empty output directory")
    manifest = json.loads((corpus / "escaneos.json").read_text(encoding="utf-8"))
    flags = {}
    for document, entries in manifest.items():
        for entry in entries:
            key = (document, entry["pagina"])
            if key in flags or entry["estado"] not in {"pdf_escaneado", "ocr"}:
                raise ValueError(f"Invalid scan manifest entry: {key}")
            flags[key] = entry["estado"]

    uri = (corpus / "busqueda.sqlite").resolve().as_uri() + "?mode=ro"
    db = sqlite3.connect(uri, uri=True)
    stream = None
    try:
        db.execute("BEGIN")
        docs = db.execute(f"SELECT {DOCUMENT_FIELDS} FROM documentos ORDER BY id")
        pages = db.execute(f"SELECT {PAGE_FIELDS} FROM paginas ORDER BY id")
        annotated = ((*row, flags.pop((row[1], row[2]), "texto")) for row in pages)
        (output / "0000-esquema.sql").write_text(SCHEMA, encoding="utf-8")
        number = 0
        for table, fields, rows in [
            ("documentos", DOCUMENT_FIELDS, docs),
            ("paginas", PAGE_FIELDS + ",calidad", annotated),
            ("escaneos_sin_texto", "documento,pagina,calidad",
             ((*key, flags[key]) for key in sorted_keys_after_pages(flags))),
        ]:
            for sql in statements(table, fields, rows):
                if stream is None or stream.tell() + len(sql) > FILE_LIMIT:
                    if stream:
                        stream.close()
                    number += 1
                    stream = (output / f"{number:04d}-datos.sql").open("xb")
                stream.write(sql)

    finally:
        if stream:
            stream.close()
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("corpus", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    export(args.corpus, args.output)
