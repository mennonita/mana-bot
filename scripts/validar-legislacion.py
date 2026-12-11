#!/usr/bin/env python3
"""Replay the SQL into temporary SQLite and compare every exported row to its source."""
import argparse
import json
import sqlite3
import tempfile
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate(corpus, exports, directory):
    db = sqlite3.connect(Path(directory) / "replay.sqlite", uri=True)
    try:
        db.execute("PRAGMA foreign_keys=ON")
        for file in sorted(exports.glob("*.sql")):
            db.executescript(file.read_text(encoding="utf-8"))
        uri = (corpus / "busqueda.sqlite").resolve().as_uri() + "?mode=ro"
        db.execute("ATTACH DATABASE ? AS fuente", (uri,))
        for table, fields in [
            ("documentos", "id,jurisdiccion,titulo,familia,estado_catalogo,fecha_catalogo,url,sha256,paginas"),
            ("paginas", "id,documento,pagina,articulos_detectados,texto"),
        ]:
            exported = db.execute(f"SELECT {fields} FROM main.{table} ORDER BY id")
            original = db.execute(f"SELECT {fields} FROM fuente.{table} ORDER BY id")
            for i, row in enumerate(original, start=1):
                require(row == exported.fetchone(), f"Source mismatch: {table} row {i}")
            require(exported.fetchone() is None, f"Extra rows in {table}")
            print(f"{table}: {i} source rows verified")

        manifest = json.loads((corpus / "escaneos.json").read_text(encoding="utf-8"))
        expected = {(doc, row["pagina"], row["estado"]) for doc, rows in manifest.items() for row in rows}
        actual = set(db.execute("""SELECT documento,pagina,calidad FROM paginas WHERE calidad!='texto'
                                   UNION SELECT documento,pagina,calidad FROM escaneos_sin_texto"""))
        require(actual == expected, "Scan flags differ from manifest")
        require(not db.execute("""SELECT 1 FROM escaneos_sin_texto e JOIN paginas p
                                 USING(documento,pagina) LIMIT 1""").fetchone(), "Duplicate scan page")
        require(not db.execute("""SELECT 1 FROM escaneos_sin_texto e JOIN documentos d ON d.id=e.documento
                                 WHERE e.pagina NOT BETWEEN 1 AND d.paginas LIMIT 1""").fetchone(),
                "Scan page is outside the physical PDF range")
        for table, field in [("documentos","estado_catalogo"), ("paginas","calidad"), ("escaneos_sin_texto","calidad")]:
            for group, count in db.execute(f"SELECT {field},count(*) FROM {table} GROUP BY {field}"):
                print(table, group, count)
        db.execute("""CREATE VIRTUAL TABLE paginas_fts USING fts5(texto,content='paginas',
                      content_rowid='id',tokenize='unicode61 remove_diacritics 2')""")
        db.execute("INSERT INTO paginas_fts(paginas_fts) VALUES('rebuild')")
        db.execute("INSERT INTO paginas_fts(paginas_fts,rank) VALUES('integrity-check',1)")
        for doc, page, phrase in [("mx-lft",25,"aguinaldo anual"),
                                  ("jal-f74d2067cb7af5e26f1a",1,"La Ley dará trato igual")]:
            result = db.execute("""SELECT d.titulo,p.articulos_detectados,d.url || '#page=' || p.pagina
                         FROM paginas_fts JOIN paginas p ON p.id=paginas_fts.rowid
                         JOIN documentos d ON d.id=p.documento
                         WHERE paginas_fts MATCH ? AND p.documento=? AND p.pagina=?""",
                         (f'"{phrase}"',doc,page)).fetchone()
            require(result, f"Missing FTS sample {doc} {page}")
            print(*result, sep=" | ")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("corpus", type=Path)
    parser.add_argument("exports", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="leyes-replay-") as temp_directory:
        validate(args.corpus, args.exports, temp_directory)
