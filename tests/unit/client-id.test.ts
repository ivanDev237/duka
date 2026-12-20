import { describe, expect, it } from "vitest";
import { newClientId } from "@/lib/offline/client-id";

describe("identifiant d'encaissement", () => {
  it("génère un UUID v4", () => {
    expect(newClientId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("produit des identifiants uniques", () => {
    const ids = new Set(Array.from({ length: 200 }, () => newClientId()));
    expect(ids.size).toBe(200);
  });
});
