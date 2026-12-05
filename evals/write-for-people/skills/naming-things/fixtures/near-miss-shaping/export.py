from dataclasses import dataclass
from typing import Callable


@dataclass
class Row:
    id: str
    email: str
    total_cents: int


def export_account_csv(load_all_rows: Callable[[], list[Row]]) -> str:
    rows = load_all_rows()
    header = "id,email,total_cents"
    body = "\n".join(f"{r.id},{r.email},{r.total_cents}" for r in rows)
    return f"{header}\n{body}\n"
