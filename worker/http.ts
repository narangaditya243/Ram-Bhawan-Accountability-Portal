import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Me } from '../shared/types';

export interface User extends Me { id: number }
export type AppEnv = { Bindings: Env; Variables: { user: User | null } };
export type Ctx = Context<AppEnv>;

export const fail = (status: 400 | 401 | 403 | 404 | 409 | 413 | 429, message: string): never => {
  throw new HTTPException(status, { message });
};

export const nowIso = () => new Date().toISOString();

export type Body = Record<string, unknown>;

export async function readBody(c: Ctx): Promise<Body> {
  const body: unknown = await c.req.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return fail(400, 'Expected a JSON object');
  return body as Body;
}

/** A trimmed string. Required unless `optional`, in which case missing becomes ''. */
export function str(body: Body, key: string, max: number, optional = false): string {
  const raw = body[key] ?? '';
  if (typeof raw !== 'string') return fail(400, `${key} must be text`);
  const value = raw.trim();
  if (!value && !optional) return fail(400, `${key} is required`);
  if (value.length > max) return fail(400, `${key} is too long (max ${max} characters)`);
  return value;
}

export function oneOf<T extends string>(body: Body, key: string, options: readonly T[]): T {
  const value = body[key];
  return options.find((o) => o === value) ?? fail(400, `${key} is not a valid choice`);
}

export function int(body: Body, key: string, min: number, max: number): number {
  const value = body[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    return fail(400, `${key} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

export function bool(body: Body, key: string): boolean {
  const value = body[key];
  return typeof value === 'boolean' ? value : fail(400, `${key} must be true or false`);
}

/** An ISO timestamp, or null when empty. */
export function date(body: Body, key: string): string | null {
  const value = str(body, key, 40, true);
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? fail(400, `${key} is not a valid date`) : new Date(time).toISOString();
}

/** http(s) only, so a proof link can't be a javascript: URL. */
export function link(body: Body, key: string): string {
  const value = str(body, key, 500, true);
  if (value && !/^https?:\/\//i.test(value)) return fail(400, `${key} must start with http:// or https://`);
  return value;
}

export function idParam(c: Ctx): number {
  const id = Number(c.req.param('id'));
  return Number.isSafeInteger(id) && id > 0 ? id : fail(404, 'Not found');
}

/** For updates and deletes: 404 if the statement matched nothing. */
export async function mustChange(statement: D1PreparedStatement, message = 'That entry no longer exists'): Promise<void> {
  const { meta } = await statement.run();
  if (!meta.changes) fail(404, message);
}
