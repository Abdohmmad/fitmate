"""Writes docs/database.md (a picture of the tables) and docs/schema.sql from server/models.py.  python tools/schema.py"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from sqlalchemy.dialects import postgresql  # noqa: E402
from sqlalchemy.schema import CreateIndex, CreateTable  # noqa: E402

from server.models import db  # noqa: E402

tables, pg = db.metadata.sorted_tables, postgresql.dialect()
sql = ["-- FitMate v2, PostgreSQL. Made by tools/schema.py from server/models.py. The app makes these tables itself when it starts."]
er, lists = ["erDiagram"], []
for t in tables:
    sql += [str(CreateTable(t).compile(dialect=pg)).strip() + ";"] + [str(CreateIndex(i).compile(dialect=pg)) + ";" for i in sorted(t.indexes, key=lambda i: i.name)]
    er.append(f"  {t.name} {{")
    for c in t.columns:
        keys = ", ".join(k for k, on in (("PK", c.primary_key), ("FK", c.foreign_keys)) if on)
        er.append(f"    {str(c.type).split('(')[0].lower()} {c.name} {keys}".rstrip())
    er.append("  }")
    for c in t.columns:
        for f in c.foreign_keys:
            one = c.primary_key and len(t.primary_key) == 1
            er.append(f"  {f.column.table.name} ||--{'o|' if one else 'o{'} {t.name} : \"{c.name}\"")
(ROOT / "docs").mkdir(exist_ok=True)
(ROOT / "docs" / "schema.sql").write_text("\n\n".join(sql) + "\n", encoding="utf-8")
(ROOT / "docs" / "database.md").write_text(f"# The database\n\n{len(tables)} tables, made by `tools/schema.py` from `server/models.py`. GitHub draws the picture below. The same tables as SQL are in `schema.sql`.\n\n```mermaid\n" + "\n".join(er) + "\n```\n", encoding="utf-8")
print(len(tables), "tables")
