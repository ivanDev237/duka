import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../prisma";

const SESSION_TTL_DAYS = 30;
export const SESSION_COOKIE_NAME = "duka_session";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "OWNER" | "MANAGER" | "CASHIER";
  tenantId: string;
  tenant: {
    id: string;
    name: string;
    currency: string;
  };
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function login(
  email: string,
  password: string,
): Promise<{ token: string; expiresAt: Date; user: SessionUser } | null> {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    include: { tenant: { select: { id: true, name: true, currency: true } } },
  });

  if (!user) {
    // Comparaison factice pour lisser le temps de réponse entre email inconnu
    // et mauvais mot de passe.
    await bcrypt.compare(password, "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin");
    return null;
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return null;
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: { id: hashToken(token), userId: user.id, expiresAt },
  });

  return {
    token,
    expiresAt,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId,
      tenant: user.tenant,
    },
  };
}

export async function getUserBySessionToken(token: string): Promise<SessionUser | null> {
  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { id: hashToken(token) },
    include: {
      user: {
        include: { tenant: { select: { id: true, name: true, currency: true } } },
      },
    },
  });

  if (!session || session.expiresAt.getTime() <= Date.now()) {
    return null;
  }

  const { user } = session;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tenantId: user.tenantId,
    tenant: user.tenant,
  };
}

export async function logout(token: string): Promise<void> {
  if (!token) {
    return;
  }
  await prisma.session.deleteMany({ where: { id: hashToken(token) } });
}

/** Utilisé par les tests et les scripts pour purger les sessions expirées. */
export async function purgeExpiredSessions(now = new Date()): Promise<number> {
  const result = await prisma.session.deleteMany({
    where: { expiresAt: { lte: now } },
  });
  return result.count;
}
