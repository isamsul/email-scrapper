import 'server-only';
import { apiQuery } from '@/server/api-query';
import type { UserDto } from './users.types';

export const getUsers = (q: Record<string, string>) => apiQuery<UserDto[]>('/users', { query: q });
export const getMe = () => apiQuery<UserDto>('/users/me');
