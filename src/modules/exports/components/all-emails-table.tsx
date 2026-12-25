import { LocalDate } from '@/components/shared/local-date';
import { SortHeader, Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { TruncateTip } from '@/components/ui/truncate-tip';
import { hostOf } from '@/lib/format';
import type { EmailRowDto } from '../exports.types';

interface AllEmailsTableProps {
  rows: EmailRowDto[];
  sort?: string;
  order: 'asc' | 'desc';
  sortHref: (field: string, order: 'asc' | 'desc') => string;
}

// The table never scrolls sideways: fixed layout, shares of the width per screen size, and the less important
// columns drop out on narrower screens (Website from md, List and Exported from lg, Found on and Category from xl,
// Uploaded from 2xl).
const SHOW = {
  website: 'hidden md:table-cell',
  list: 'hidden lg:table-cell',
  late: 'hidden xl:table-cell',
  last: 'hidden 2xl:table-cell',
};
const COLS = [
  'w-[48%] md:w-[38%] lg:w-[28%] xl:w-[22%] 2xl:w-[20%]', // email
  'w-[52%] md:w-[30%] lg:w-[18%] xl:w-[14%] 2xl:w-[13%]', // name
  'hidden md:table-column md:w-[32%] lg:w-[18%] xl:w-[13%] 2xl:w-[12%]', // website
  'hidden xl:table-column xl:w-[14%]', // found on
  'hidden lg:table-column lg:w-[20%] xl:w-[14%] 2xl:w-[13%]', // list
  'hidden xl:table-column xl:w-[10%] 2xl:w-[9%]', // category
  'hidden 2xl:table-column 2xl:w-[9%]', // uploaded
  'hidden lg:table-column lg:w-[16%] xl:w-[13%] 2xl:w-[10%]', // exported
];

/**
 * Every email with the list and category it came from; Email, Name and List sort by link. Cut-off text shows in
 * full in a tooltip on hover.
 */
export function AllEmailsTable({ rows, sort, order, sortHref }: AllEmailsTableProps) {
  const header = { sort, order, href: sortHref };
  return (
    <TruncateTip className="flex min-h-0 flex-1 flex-col">
      <Table caption="Emails found" fill className="table-fixed" wrapperClassName="overflow-x-hidden">
        <colgroup>
          {COLS.map((c, i) => (
            <col key={i} className={c} />
          ))}
        </colgroup>
        <THead>
          <Tr>
            <SortHeader label="Email" field="email" {...header} />
            <SortHeader label="Name" field="name" {...header} />
            <Th className={SHOW.website}>Website</Th>
            <Th className={SHOW.late}>Found on</Th>
            <SortHeader label="List" field="list" {...header} className={SHOW.list} />
            <Th className={SHOW.late}>Category</Th>
            <Th className={SHOW.last}>Uploaded</Th>
            <Th className={SHOW.list}>Exported</Th>
          </Tr>
        </THead>
        <TBody>
          {rows.map((r) => (
            <Tr key={`${r.listId}-${r.position}`}>
              <Td className="truncate font-mono text-xs">{r.email}</Td>
              <Td className="truncate font-medium">{r.name}</Td>
              <Td className={`${SHOW.website} truncate text-muted-foreground`}>{hostOf(r.website)}</Td>
              <Td className={`${SHOW.late} truncate`}>
                {r.link && (
                  <a
                    href={r.link}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-primary hover:underline"
                  >
                    {r.link.replace(/^https?:\/\/(www\.)?/, '')}
                  </a>
                )}
              </Td>
              <Td className={`${SHOW.list} truncate`}>{r.listName}</Td>
              <Td className={`${SHOW.late} truncate text-muted-foreground`}>{r.categoryName}</Td>
              <Td className={`${SHOW.last} truncate text-muted-foreground`}>
                <LocalDate iso={r.uploadedAt} />
              </Td>
              <Td className={`${SHOW.list} truncate text-muted-foreground`}>
                <LocalDate iso={r.exportedAt} />
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TruncateTip>
  );
}
