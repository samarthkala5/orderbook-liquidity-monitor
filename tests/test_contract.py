"""packages/shared-types/api-contract.json must match the FastAPI response models.

The TypeScript side checks its interfaces against the same file, so a changed
Pydantic model fails here first.
"""
import json
from pathlib import Path

from app.api import app

CONTRACT = Path(__file__).parent.parent / "packages" / "shared-types" / "api-contract.json"
MODELS = ("Comparison", "Health", "HistoryRow", "LiveMetrics", "Symbols")


def kind(schema: dict) -> str:
    if "anyOf" in schema:
        return "|".join(kind(option) for option in schema["anyOf"])
    return {"integer": "number"}.get(schema["type"], schema["type"])


def test_contract_file_matches_openapi_schema():
    schemas = app.openapi()["components"]["schemas"]
    actual = {
        name: {field: kind(spec) for field, spec in schemas[name]["properties"].items()}
        for name in MODELS
    }
    assert actual == json.loads(CONTRACT.read_text())
