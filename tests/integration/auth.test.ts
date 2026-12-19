import { beforeEach, describe, expect, it } from "vitest";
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

    expect(session).not.toBeNull();
    expect(session?.user).toMatchObject({
      id: user.id,
      email: "gerant@test.local",
      role: "MANAGER",
    });
    expect(session?.user.tenant.name).toBe("Boutique de test");
    expect(session?.user.tenant.currency).toBe("KMF");
    expect(session?.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("refuse un mauvais mot de passe ou un email inconnu", async () => {
    await userWithPassword();

    expect(await login("gerant@test.local", "mauvais")).toBeNull();
    expect(await login("inconnu@test.local", TEST_PASSWORD)).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });

  it("ne stocke jamais le jeton brut en base", async () => {
    await userWithPassword();
    const session = await login("gerant@test.local", TEST_PASSWORD);
    const rows = await prisma.session.findMany();

    expect(rows).toHaveLength(1);
    expect(rows[0].id).not.toBe(session?.token);
    expect(rows[0].id).toMatch(/^[0-9a-f]{64}$/);
  });

  it("retrouve l'utilisateur à partir du jeton de session", async () => {
    const { user } = await userWithPassword();
    const session = await login("gerant@test.local", TEST_PASSWORD);

    const found = await getUserBySessionToken(session!.token);
    expect(found?.id).toBe(user.id);
    expect(found?.tenant.id).toBe(user.tenantId);
  });

  it("refuse une session expirée, puis la purge", async () => {
    await userWithPassword();
    const session = await login("gerant@test.local", TEST_PASSWORD);
    await prisma.session.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect(await getUserBySessionToken(session!.token)).toBeNull();
    expect(await purgeExpiredSessions()).toBe(1);
    expect(await prisma.session.count()).toBe(0);
  });

  it("révoque la session à la déconnexion", async () => {
    await userWithPassword();
    const session = await login("gerant@test.local", TEST_PASSWORD);

    await logout(session!.token);

    expect(await getUserBySessionToken(session!.token)).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });

  it("refuse un jeton vide ou inconnu", async () => {
    await userWithPassword();
    expect(await getUserBySessionToken("")).toBeNull();
    expect(await getUserBySessionToken("jeton-inconnu")).toBeNull();
  });
});
