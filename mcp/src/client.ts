/**
 * Client HTTP minimal pour l'API Duka. Le serveur MCP utilise le même chemin
 * que l'interface : authentification par cookie de session et routes /api.
 */

export type DukaClientConfig = {
  baseUrl: string;
  email: string;
  password: string;
};

export class DukaApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "DukaApiError";
    this.status = status;
    this.code = code;
  }
}

export class DukaClient {
  private cookie: string | null = null;
  private loginPromise: Promise<void> | null = null;

  constructor(private readonly config: DukaClientConfig) {}

  private async doLogin(): Promise<void> {
    const response = await fetch(`${this.config.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: this.config.email,
        password: this.config.password,
      }),
    });

    const text = await response.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }

    if (!response.ok) {
      const error = (body as { error?: { message?: string; code?: string } } | null)
        ?.error;
      throw new DukaApiError(
        response.status,
        error?.message ?? `Échec de connexion (${response.status}).`,
        error?.code,
      );
    }

    const setCookie = response.headers.getSetCookie?.() ?? [];
    const session = setCookie
      .map((value) => value.split(";")[0])
      .find((value) => value.startsWith("duka_session="));

    if (!session) {
      throw new DukaApiError(
        500,
        "Réponse de connexion sans cookie de session.",
      );
    }

    this.cookie = session;
  }

  private async ensureLogin(): Promise<void> {
    if (this.cookie) {
      return;
    }
    if (!this.loginPromise) {
      this.loginPromise = this.doLogin().finally(() => {
        this.loginPromise = null;
      });
    }
    await this.loginPromise;
  }

  async get<T>(path: string): Promise<T> {
    await this.ensureLogin();

    let response = await this.request(path);
    if (response.status === 401) {
      // Session expirée ou invalide : on se reconnecte une fois.
      this.cookie = null;
      await this.ensureLogin();
      response = await this.request(path);
    }

    const text = await response.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }

    if (!response.ok) {
      const error = (body as { error?: { message?: string; code?: string } } | null)
        ?.error;
      throw new DukaApiError(
        response.status,
        error?.message ?? `Erreur API ${response.status}.`,
        error?.code,
      );
    }

    return body as T;
  }

  private request(path: string): Promise<Response> {
    return fetch(`${this.config.baseUrl}${path}`, {
      headers: {
        Accept: "application/json",
        Cookie: this.cookie ?? "",
      },
    });
  }
}
