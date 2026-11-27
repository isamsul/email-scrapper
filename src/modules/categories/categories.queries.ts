import 'server-only';
import { apiQuery } from '@/server/api-query';
import type { CategoryDto } from './categories.types';

export const getCategories = () => apiQuery<CategoryDto[]>('/categories');
