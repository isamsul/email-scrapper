'use client';

import { useState } from 'react';
import { Combobox } from '@/components/ui/combobox';
import { createCategoryAction } from '@/modules/categories/categories.actions';
import { categoryNameSchema } from '@/modules/categories/categories.schema';
import type { CategoryDto } from '@/modules/categories/categories.types';
import { useToast } from '@/providers/toast-provider';

interface Props {
  id: string;
  categories: CategoryDto[];
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  'aria-describedby'?: string;
}

/**
 * The category choice of the upload form: a searchable list of the categories. When the search finds nothing it
 * offers to create the typed name as a new category, which is then selected.
 */
export function CategoryCombobox({ categories, value, onValueChange, ...rest }: Props) {
  const [created, setCreated] = useState<CategoryDto[]>([]);
  const toast = useToast();
  const known = new Set(categories.map((c) => c.id));
  const options = [...categories, ...created.filter((c) => !known.has(c.id))].map((c) => ({
    value: String(c.id),
    label: c.name,
  }));

  const create = async (name: string): Promise<string | null> => {
    const check = categoryNameSchema.safeParse(name);
    if (!check.success) {
      toast.error(check.error.issues[0]?.message ?? 'This name cannot be used.');
      return null;
    }
    const res = await createCategoryAction({ name: check.data });
    if (!res.ok) {
      toast.error(res.error.message);
      return null;
    }
    setCreated((list) => [...list, res.data]);
    toast.success(res.message ?? 'Category created.');
    return String(res.data.id);
  };

  return (
    <Combobox
      {...rest}
      value={value || undefined}
      onValueChange={onValueChange}
      options={options}
      placeholder="Select a category"
      searchPlaceholder="Search categories…"
      emptyText="No category found."
      onCreate={create}
      createLabel={(q) => `Create new category “${q}”`}
    />
  );
}
