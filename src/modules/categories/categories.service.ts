import 'server-only';
import { AppError } from '@/server/errors';
import { categoriesRepository } from './categories.repository';
import { slugify } from './categories.schema';
import type { CategoryDto } from './categories.types';

type Row = NonNullable<Awaited<ReturnType<typeof categoriesRepository.findById>>>;

const toDto = (c: Row): CategoryDto => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  listCount: c._count.lists,
  createdAt: c.createdAt.toISOString(),
});

export const categoriesService = {
  async all(): Promise<CategoryDto[]> {
    return (await categoriesRepository.all()).map(toDto);
  },

  async create(name: string): Promise<CategoryDto> {
    return toDto(await categoriesRepository.create(name, slugify(name)));
  },

  /** The category of that name, created when new (uploads may name a new one). */
  async ensure(name: string): Promise<CategoryDto> {
    const found = await categoriesRepository.findByName(name);
    return found ? toDto(found) : this.create(name);
  },

  async require(id: number): Promise<CategoryDto> {
    const c = await categoriesRepository.findById(id);
    if (!c) throw AppError.notFound('Category');
    return toDto(c);
  },

  async delete(id: number): Promise<void> {
    const c = await this.require(id);
    if (c.listCount) throw AppError.conflict('Move or delete the lists of this category first.');
    await categoriesRepository.delete(id);
  },
};
