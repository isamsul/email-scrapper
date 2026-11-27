import 'server-only';
import { apiQuery } from '@/server/api-query';
import type { EmailRowDto, ListDetailDto, ListDto, SiteDto } from './lists.types';

type Q = Record<string, string>;

export const getLists = (q: Q) => apiQuery<ListDto[]>('/lists', { query: q });
export const getList = (id: number) => apiQuery<ListDetailDto>(`/lists/${id}`);
export const getListSites = (id: number, q: Q) => apiQuery<SiteDto[]>(`/lists/${id}/sites`, { query: q });
export const getListEmails = (id: number, q: Q) =>
  apiQuery<EmailRowDto[]>(`/lists/${id}/emails`, { query: q });
