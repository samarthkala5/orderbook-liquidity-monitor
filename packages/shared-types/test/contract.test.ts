import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { CONTRACT } from "../src/contract";

// api-contract.json is checked against the live FastAPI schema by tests/test_contract.py.
const python = JSON.parse(readFileSync(new URL("../api-contract.json", import.meta.url), "utf8"));

test("TypeScript types describe the same fields as the Python models", () => {
  expect(CONTRACT).toEqual(python);
});
