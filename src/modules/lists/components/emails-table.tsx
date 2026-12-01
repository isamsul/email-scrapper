import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { hostOf } from '@/lib/format';
import type { EmailRowDto } from '../lists.types';

export function EmailsTable({ rows, fill }: { rows: EmailRowDto[]; fill?: boolean }) {
  return (
    <Table caption="Emails found" fill={fill}>
      <THead>
        <Tr>
          <Th>Name</Th>
          <Th>Email</Th>
          <Th>Website</Th>
          <Th>Found on</Th>
        </Tr>
      </THead>
      <TBody>
        {rows.map((r) => (
          <Tr key={r.position}>
            <Td className="max-w-56 truncate font-medium">{r.name}</Td>
            <Td className="font-mono text-xs">{r.email}</Td>
            <Td className="text-muted-foreground">{hostOf(r.website)}</Td>
            <Td className="max-w-64 truncate">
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
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
