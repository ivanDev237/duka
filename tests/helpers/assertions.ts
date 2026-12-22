import assert from "node:assert/strict";

/** Vérifie que l'objet possède les propriétés attendues (comparaison profonde). */
export function assertPartialObject(
  actual: unknown,
  expected: Record<string, unknown>,
): void {
  assert.ok(actual !== null && typeof actual === "object", "Objet attendu.");
  for (const [key, value] of Object.entries(expected)) {
    assert.deepEqual(
      (actual as Record<string, unknown>)[key],
      value,
      `Propriété « ${key} » inattendue.`,
    );
  }
}

/** Vérifie qu'une promesse rejette avec les propriétés attendues. */
export async function assertRejectsWith(
  promise: Promise<unknown>,
  expected: Record<string, unknown>,
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught !== undefined, "La promesse aurait dû être rejetée.");
  assertPartialObject(caught, expected);
}
