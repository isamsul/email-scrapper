import { StatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { Tooltip } from '@/components/ui/tooltip';
import { formatRelative, hostOf } from '@/lib/format';
import type { SiteDto } from '../lists.types';

export function SitesTable({ rows, fill }: { rows: SiteDto[]; fill?: boolean }) {
  return (
    <Table caption="Websites of this list" fill={fill}>
      <THead>
        <Tr>
          <Th>Website</Th>
          <Th>State</Th>
          <Th className="text-right">Emails</Th>
          <Th className="text-right">Pages</Th>
          <Th>Scraped</Th>
        </Tr>
      </THead>
      <TBody>
        {rows.map((s) => (
          <Tr key={s.id}>
            <Td className="max-w-72">
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="font-medium hover:text-primary hover:underline"
              >
                {hostOf(s.url)}
              </a>
              {(s.business || s.inputName) && (
                <p className="truncate text-xs text-muted-foreground">{s.inputName ?? s.business}</p>
              )}
            </Td>
            <Td>
              <div className="flex flex-wrap items-center gap-1">
                <StatusBadge status={s.state} />
                {s.error && (
                  <Tooltip content={s.errorDetail ?? s.error}>
                    <Badge tone={s.emailCount ? 'warning' : 'danger'} tabIndex={0}>
                      {s.error}
                    </Badge>
                  </Tooltip>
                )}
                {s.usedBrowser && <Badge tone="outline">browser</Badge>}
              </div>
            </Td>
            <Td className="text-right tabular">{s.emailCount}</Td>
            <Td className="text-right tabular">{s.pages}</Td>
            <Td className="whitespace-nowrap text-muted-foreground">
              {s.scrapedAt ? <time dateTime={s.scrapedAt}>{formatRelative(s.scrapedAt)}</time> : '—'}
            </Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
