import type { FastifyInstance, FastifyRequest } from 'fastify';

/**
 * Nahtstelle für die spätere Anmeldung (Microsoft-Konto / Entra ID).
 *
 * Prototyp: keine Anmeldung, alle sehen alles. Später wird hier z. B. das
 * Bearer-Token (MSAL im Browser) geprüft und `request.user` gesetzt.
 * Routen und Oberfläche müssen dafür nicht umgebaut werden.
 */
export interface AppUser {
  id: string;
  name: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AppUser;
  }
}

export function registerAuth(app: FastifyInstance): void {
  app.decorateRequest('user', undefined);
  app.addHook('onRequest', async (req: FastifyRequest) => {
    req.user = { id: 'anonymous', name: 'Gast' };
  });
}
