import type { Route } from 'next';
import Link from 'next/link';
import { LocalDate } from '@/components/shared/local-date';
import { StatusBadge } from '@/components/shared/status-badge';
import { SortHeader, Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatRelative } from '@/lib/format';
import type { ListDto } from '../lists.types';
import { ListRowActions } from './list-row-actions';
import { RowCheckbox, SelectAllCheckbox } from './list-selection';

interface ListsTableProps {
  lists: ListDto[];
  sort: string;
  order: 'asc' | 'desc';
  sortHref: (field: string, order: 'asc' | 'desc') => string;
}

/** The lists table: a checkbox per row (inside a <ListSelectionProvider>), sortable headers, row actions. */
export function ListsTable({ lists, sort, order, sortHref }: ListsTableProps) {
  const sortable = { sort, order, href: sortHref };
  return (
    <Table caption="Lists" fill>
      <THead>
        <Tr>
          <Th className="w-10 pr-0">
            <SelectAllCheckbox />
          </Th>
          <SortHeader label="Name" field="name" {...sortable} />
          <Th>Category</Th>
          <Th>Status</Th>
          <SortHeader label="Sites" field="siteCount" className="text-right" {...sortable} />
          <SortHeader label="Emails" field="emailCount" className="text-right" {...sortable} />
          <SortHeader label="Uploaded" field="uploadedAt" {...sortable} />
          <SortHeader label="Updated" field="updatedAt" {...sortable} />
          <Th>
            <span className="sr-only">Actions</span>
          </Th>
        </Tr>
      </THead>
      <TBody>
        {lists.map((l) => (
          <Tr key={l.id} className="has-checked:bg-info-soft hover:has-checked:bg-info-soft">
            <Td className="w-10 pr-0">
              <RowCheckbox id={l.id} name={l.name} />
            </Td>
            <Td>
              <Link
                href={`/dashboard/lists/${l.id}` as Route}
                className="font-medium hover:text-primary hover:underline"
              >
                {l.name}
              </Link>
            </Td>
            <Td className="text-muted-foreground">{l.categoryName}</Td>
            <Td>
              <StatusBadge status={l.status} />
            </Td>
            <Td className="text-right tabular">{l.siteCount.toLocaleString()}</Td>
            <Td className="text-right tabular">{l.emailCount.toLocaleString()}</Td>
            <Td className="whitespace-nowrap text-muted-foreground">
              <LocalDate iso={l.uploadedAt} />
            </Td>
            <Td className="whitespace-nowrap text-muted-foreground">
              <time dateTime={l.updatedAt}>{formatRelative(l.updatedAt)}</time>
            </Td>
            <Td className="text-right">
              <ListRowActions id={l.id} name={l.name} status={l.status} />
            </Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
