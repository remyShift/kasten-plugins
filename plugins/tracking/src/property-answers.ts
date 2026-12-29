import type { Answer } from './kasten';
import type { Properties, PropertyValue } from './vault-types';

export const HTTP_OK = 200;
export const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

/**
 * The properties the note holds now, from a 409 that carries them. A note rewritten again during the
 * write also answers 409, with no properties: nothing was written, and it reads as a failure.
 */
export function conflictProperties(response: Answer): Properties | null {
  if (response.status !== HTTP_CONFLICT) return null;
  const body = response.body as { properties?: unknown } | null;
  return typeof body?.properties === 'object' && body.properties !== null ? (body.properties as Properties) : null;
}

export function same(left: PropertyValue | null | undefined, right: PropertyValue | null | undefined): boolean {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}
