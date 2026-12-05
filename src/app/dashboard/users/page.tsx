import { Users } from 'lucide-react';
import type { Metadata } from 'next';
import { FILL_CARD, FillPage } from '@/components/layout/fill-page';
import { PageHeader } from '@/components/layout/page-header';
import { FilterBar } from '@/components/shared/filter-bar';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatRelative } from '@/lib/format';
import { pageSizeProps } from '@/lib/page-size';
import { readPageSize } from '@/lib/page-size.server';
import { flatParams, hrefWith, type SearchParams } from '@/lib/search-params';
import { requireAdmin } from '@/modules/auth/session';
import { CreateUserDialog } from '@/modules/users/components/create-user-dialog';
import { UserRowActions } from '@/modules/users/components/user-row-actions';
import { getUsers } from '@/modules/users/users.queries';

export const metadata: Metadata = { title: 'Users' };

export default async function UsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const me = await requireAdmin();
  const sp = flatParams(await searchParams);
  const limit = await readPageSize('users', sp, 20);
  const { data: users, meta } = await getUsers({ ...sp, limit: String(limit) });
  return (
    <FillPage>
      <PageHeader
        title="Users"
        description="Who can sign in. Admins also manage users and the scraper configuration."
        actions={<CreateUserDialog />}
      />
      <Card className={FILL_CARD}>
        <FilterBar
          action="/dashboard/users"
          q={sp.q}
          placeholder="Search by name or email"
          filtered={!!sp.q}
          clearHref="/dashboard/users"
        />
        {users.length ? (
          <Table caption="Users" fill>
            <THead>
              <Tr>
                <Th>User</Th>
                <Th>Status</Th>
                <Th>Last sign-in</Th>
                <Th className="text-right">Edit · role · access · password</Th>
              </Tr>
            </THead>
            <TBody>
              {users.map((u) => (
                <Tr key={u.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {u.name}{' '}
                          {u.id === me.id && (
                            <span className="text-xs font-normal text-muted-foreground">(you)</span>
                          )}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    {u.active ? (
                      <Badge tone="success">Active</Badge>
                    ) : (
                      <Badge tone="neutral">Deactivated</Badge>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{formatRelative(u.lastLoginAt)}</Td>
                  <Td>
                    <UserRowActions user={u} self={u.id === me.id} />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState className="min-h-0 flex-1" icon={Users} title="No users found" />
        )}
        {meta && meta.total !== null && (
          <div className="shrink-0 border-t px-5 py-3">
            <Pagination
              page={meta.page}
              totalPage={meta.totalPage ?? 1}
              total={meta.total}
              limit={meta.limit}
              href={(p) => hrefWith('/dashboard/users', sp, { page: p })}
              pageSize={pageSizeProps('users', '/dashboard/users', sp, limit)}
            />
          </div>
        )}
      </Card>
    </FillPage>
  );
}
