'use client';

import { FolderInput } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Modal } from '@/components/ui/modal';
import { Tooltip } from '@/components/ui/tooltip';
import { useDisclosure } from '@/hooks/use-disclosure';
import type { CategoryDto } from '@/modules/categories/categories.types';
import { useToast } from '@/providers/toast-provider';
import { bulkCategoryAction } from '../lists.actions';
import type { BulkTarget } from '../lists.schema';
import { CategoryCombobox } from './category-combobox';

interface ChangeCategoryDialogProps {
  target: BulkTarget;
  /** How many lists the target covers. */
  count: number;
  categories: CategoryDto[];
  onDone: () => void;
}

/** The bulk bar's "Change category": pick (or create) a category in a dialog and move the selected lists there. */
export function ChangeCategoryDialog({ target, count, categories, onDone }: ChangeCategoryDialogProps) {
  const { open, onOpen, onClose } = useDisclosure();
  const [categoryId, setCategoryId] = useState('');
  const [pending, start] = useTransition();
  const toast = useToast();
  const noun = count === 1 ? 'list' : 'lists';
  const move = () =>
    start(async () => {
      const res = await bulkCategoryAction({ ...target, categoryId: Number(categoryId) });
      if (!res.ok) return toast.error(res.error.message);
      toast.success(res.message ?? 'Lists moved.');
      onClose();
      onDone();
    });

  return (
    <>
      <Tooltip content={`Move the selected ${noun} to another category`}>
        <Button
          size="sm"
          variant="ghost"
          aria-label="Change category"
          className="max-xl:w-8 max-xl:px-0"
          onClick={() => {
            setCategoryId('');
            onOpen();
          }}
        >
          <FolderInput aria-hidden />
          <span className="max-xl:sr-only">Change category</span>
        </Button>
      </Tooltip>
      <Modal
        open={open}
        onClose={onClose}
        title="Change category"
        description={`Moves ${count.toLocaleString('en')} ${noun}. A list is skipped when the category already has one of the same name.`}
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={move} loading={pending} disabled={!categoryId}>
              Move {noun}
            </Button>
          </>
        }
      >
        <FormField id="bulk-category" label="New category">
          <CategoryCombobox
            id="bulk-category"
            categories={categories}
            value={categoryId}
            onValueChange={setCategoryId}
            disabled={pending}
          />
        </FormField>
      </Modal>
    </>
  );
}
