import 'server-only';
import { apiQuery } from '@/server/api-query';
import type { EmailRowDto, ListOptionDto } from './exports.types';

export const getEmails = (q: Record<string, string>) =>
  apiQuery<EmailRowDto[]>('/exports/emails', { query: q });
export const getListOptions = () => apiQuery<ListOptionDto[]>('/exports/lists');
