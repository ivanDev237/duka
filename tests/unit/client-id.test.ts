import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { newClientId } from "@/lib/offline/client-id";

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("identifiant d'encaissement", () => {
  it("génère un UUID v4", () => {
    assert.match(newClientId(), UUID_V4);
  });

  it("produit des identifiants uniques", () => {
    const ids = new Set(Array.from({ length: 200 }, () => newClientId()));
    assert.equal(ids.size, 200);
  });
});
