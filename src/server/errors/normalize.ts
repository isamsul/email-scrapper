import { ZodError } from 'zod';
import { AppError, type FieldErrors } from './app-error';

interface AdapterCause {
  table?: string;
  constraint?: { fields?: unknown; index?: string };
}

const camel = (snake: string) => snake.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/**
 * The fields a Prisma error names: `meta.target` (classic engine), or the driver adapter's constraint: its
 * fields, else the column part of the unique index name (`users_email_key` -> `email`).
 */
function prismaFields(meta: unknown): string[] {
  const m = (meta ?? {}) as { target?: unknown; driverAdapterError?: { cause?: AdapterCause } };
  const cause = m.driverAdapterError?.cause;
  const fields = m.target ?? cause?.constraint?.fields;
  if (Array.isArray(fields)) return fields.map(String);
  if (typeof fields === 'string') return [fields];
  const index = cause?.constraint?.index;
  const prefix = cause?.table ? `${cause.table}_` : '';
  if (index && index.startsWith(prefix) && index.endsWith('_key'))
    return [camel(index.slice(prefix.length, -4))];
  return [];
}

interface PrismaLike {
  name: string;
  code?: string;
  meta?: unknown;
}

const isPrismaError = (e: unknown): e is PrismaLike =>
  typeof e === 'object' &&
  e !== null &&
  typeof (e as PrismaLike).name === 'string' &&
  (e as PrismaLike).name.startsWith('PrismaClient');

/** Zod issues as field errors keyed by their dotted path (`_form` for issues on the whole object). */
export function zodFieldErrors(err: ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of err.issues) {
    const key = issue.path.length ? issue.path.join('.') : '_form';
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

/** Prisma's error codes (https://www.prisma.io/docs/orm/reference/error-reference) as AppErrors. */
function fromPrisma(e: PrismaLike): AppError {
  switch (e.code) {
    case 'P2002': {
      const fields = prismaFields(e.meta);
      const fieldErrors = Object.fromEntries(fields.map((f) => [f, ['This value is already in use.']]));
      return new AppError({
        code: 'CONFLICT',
        message: 'A record with these values already exists.',
        fieldErrors,
        cause: e,
      });
    }
    case 'P2025':
    case 'P2001':
      return new AppError({ code: 'NOT_FOUND', message: 'The record was not found.', cause: e });
    case 'P2003':
    case 'P2014':
      return new AppError({
        code: 'CONFLICT',
        message: 'This record is still referenced by other data.',
        cause: e,
      });
    case 'P2000':
      return new AppError({ code: 'BAD_REQUEST', message: 'A value is too long for its field.', cause: e });
    case 'P2006':
    case 'P2007':
    case 'P2011':
    case 'P2012':
      return new AppError({ code: 'BAD_REQUEST', message: 'A value is missing or not valid.', cause: e });
    case 'P2024':
    case 'P1001':
    case 'P1002':
    case 'P1017':
      return new AppError({
        code: 'SERVICE_UNAVAILABLE',
        message: 'The database is not reachable right now.',
        cause: e,
      });
    default:
      if (e.name === 'PrismaClientInitializationError')
        return AppError.unavailable('The database is not reachable right now.');
      if (e.name === 'PrismaClientValidationError')
        return new AppError({ code: 'BAD_REQUEST', message: 'The request is not valid.', cause: e });
      return AppError.internal(e);
  }
}

/** Anything thrown, as an AppError whose message is safe for the client. */
export function normalizeError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) return AppError.validation(zodFieldErrors(err));
  if (isPrismaError(err)) return fromPrisma(err);
  if (err instanceof SyntaxError)
    return new AppError({ code: 'BAD_REQUEST', message: 'The request body is not valid JSON.', cause: err });
  return AppError.internal(err);
}
