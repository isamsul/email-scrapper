import { UploadDateFilter } from '@/components/shared/upload-date-filter';
import { FormMultiSelect } from '@/components/ui/form-multi-select';
import type { CategoryDto } from '@/modules/categories/categories.types';
import type { ListOptionDto } from '../exports.types';
import { DomainFilter } from './domain-filter';
import { ExportStatusFilter } from './export-status-filter';
import { splitCsv } from './export-params';
import { UniqueSwitch } from './unique-switch';

interface EmailsFiltersProps {
  params: Record<string, string>;
  categories: CategoryDto[];
  lists: ListOptionDto[];
}

/** The controls of the emails filter bar (after the search box): categories, lists, upload date, export status, each-once
 * and domain endings. */
export function EmailsFilters({ params, categories, lists }: EmailsFiltersProps) {
  const categoryIds = new Set(splitCsv(params.categoryId));
  const chosen = new Set(splitCsv(params.lists));
  // Lists of the chosen categories (all without a choice); a list picked by hand stays offered.
  const options = lists
    .filter((l) => !categoryIds.size || categoryIds.has(String(l.categoryId)) || chosen.has(String(l.id)))
    .map((l) => ({
      value: String(l.id),
      label: categoryIds.size === 1 ? l.name : `${l.name} · ${l.categoryName}`,
    }));
  return (
    <>
      <div className="min-w-36 flex-1 sm:w-38 sm:flex-none lg:w-40 xl:w-52 2xl:w-60">
        <label htmlFor="categoryId" className="sr-only">
          Categories
        </label>
        <FormMultiSelect
          id="categoryId"
          name="categoryId"
          defaultValue={params.categoryId ?? ''}
          placeholder="All categories"
          noun="categories"
          searchPlaceholder="Search categories…"
          emptyText="No category found."
          options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
        />
      </div>
      <div className="min-w-36 flex-1 sm:w-38 sm:flex-none lg:w-40 xl:w-52 2xl:w-60">
        <label htmlFor="lists" className="sr-only">
          Lists
        </label>
        <FormMultiSelect
          id="lists"
          name="lists"
          defaultValue={params.lists ?? ''}
          placeholder="All lists"
          noun="lists"
          searchPlaceholder="Search lists…"
          emptyText="No list found."
          options={options}
        />
      </div>
      {/* Icons with tooltips keep the bar on one line; what is set shows highlighted and as a chip below. */}
      <div className="flex items-center gap-1">
        <UploadDateFilter compact from={params.uploadedFrom} to={params.uploadedTo} />
        <ExportStatusFilter value={params.exported} />
        <UniqueSwitch on={params.unique !== '0'} />
        <DomainFilter include={params.include} exclude={params.exclude} generic={params.generic === '1'} />
      </div>
    </>
  );
}
