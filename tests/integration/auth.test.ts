import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import {
  getUserBySessionToken,
  login,
  logout,
  purgeExpiredSessions,
} from "@/lib/services/auth-service";
import {
  TEST_PASSWORD,
  createTenant,
  createUser,
  resetDatabase,
} from "../helpers/db";
import { assertPartialObject } from "../helpers/assertions";

describe("authentification et sessions", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  async function userWithPassword() {
    const tenant = await createTenant();
    const user = await createUser(tenant.id, "MANAGER", {
      email: "gerant@test.local",
      name: "Fatima",
    });
    return { tenant, user };
  }

  it("connecte un utilisateur avec le bon mot de passe", async () => {
    const { user } = await userWithPassword();

    const session = await login("GERANT@test.local", TEST_PASSWORD);

    assert.ok(session);
    assertPartialObject(session.user, {
      id: user.id,
      email: "gerant@test.local",
      role: "MANAGER",
    });
    assert.equal(session.user.tenant.name, "Boutique de test");
    assert.equal(session.user.tenant.currency, "KMF");
    assert.ok(session.expiresAt.getTime() > Date.now());
  });

  it("refuse un mauvais mot de passe ou un email inconnu", async () => {
    await userWithPassword();

    assert.equal(await login("gerant@test.local", "mauvais"), null);
    assert.equal(await login("inconnu@test.local", TEST_PASSWORD), null);
    assert.equal(await prisma.session.count(), 0);
  });

  it("ne stocke jamais le jeton brut en base", async () => {
    await userWithPassword();
    const session = await login("gerant@test.local", TEST_PASSWORD);
    assert.ok(session);

    const rows = await prisma.session.findMany();

    assert.equal(rows.length, 1);
    assert.notEqual(rows[0].id, session.token);
    assert.match(rows[0].id, /^[0-9a-f]{64}$/);
  });

  it("retrouve l'utilisateur à partir du jeton de session", async () => {
    const { user } = await userWithPassword();
    const session = await login("gerant@test.local", TEST_PASSWORD);
    assert.ok(session);

    const found = await getUserBySessionToken(session.token);
    assert.ok(found);
    assert.equal(found.id, user.id);
    assert.equal(found.tenant.id, user.tenantId);
  });

  it("refuse une session expirée, puis la purge", async () => {
    await userWithPassword();
    const session = await login("gerant@test.local", TEST_PASSWORD);
    assert.ok(session);
    await prisma.session.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    assert.equal(await getUserBySessionToken(session.token), null);
    assert.equal(await purgeExpiredSessions(), 1);
    assert.equal(await prisma.session.count(), 0);
  });

  it("révoque la session à la déconnexion", async () => {
    await userWithPassword();
    const session = await login("gerant@test.local", TEST_PASSWORD);
    assert.ok(session);

    await logout(session.token);

    assert.equal(await getUserBySessionToken(session.token), null);
    assert.equal(await prisma.session.count(), 0);
  });

  it("refuse un jeton vide ou inconnu", async () => {
    await userWithPassword();
    assert.equal(await getUserBySessionToken(""), null);
    assert.equal(await getUserBySessionToken("jeton-inconnu"), null);
  });
});
