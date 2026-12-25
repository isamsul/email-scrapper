import { Card, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  FillCardSkeleton,
  FilterBarSkeleton,
  HeaderSkeleton,
  PaginationSkeleton,
  PillsSkeleton,
  SkeletonPage,
  StatsSkeleton,
  TableSkeleton,
  TabsSkeleton,
  type SkeletonColumn,
} from './skeleton-parts';

/** Each dashboard page's loading state, shaped like the page it stands in for. */

const JOB_COLUMNS: SkeletonColumn[] = [
  { track: '2fr', bar: 'w-3/4' },
  { track: '1fr', bar: 'w-16' },
  { track: '1.5fr', bar: 'w-full' },
  { track: '1fr', bar: 'w-20' },
  { track: '1fr', bar: 'w-20' },
  { track: '0.6fr', bar: 'w-12', end: true },
];

export function OverviewSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton actions={['w-36']} />
      <StatsSkeleton />
      <Card className="mt-6 flex min-h-0 flex-1 flex-col">
        <CardHeader>
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-8 w-20" />
        </CardHeader>
        <TableSkeleton columns={JOB_COLUMNS} rows={8} />
      </Card>
    </SkeletonPage>
  );
}

export function ListsSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton actions={['w-28', 'w-36']} />
      <FillCardSkeleton>
        <FilterBarSkeleton filters={['w-52', 'w-36', 'w-32']} />
        <TableSkeleton
          lead="checkbox"
          columns={[
            { track: '2fr', bar: 'w-3/4' },
            { track: '1.2fr', bar: 'w-24' },
            { track: '0.8fr', bar: 'w-16' },
            { track: '0.8fr', bar: 'w-12' },
            { track: '0.8fr', bar: 'w-12' },
            { track: '1fr', bar: 'w-20' },
            { track: '1fr', bar: 'w-20' },
            { track: '0.6fr', bar: 'w-8', end: true },
          ]}
        />
        <PaginationSkeleton />
      </FillCardSkeleton>
    </SkeletonPage>
  );
}

export function EmailsSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton actions={['w-32']} />
      <FillCardSkeleton>
        <FilterBarSkeleton filters={['w-44', 'w-44', 'w-36']} />
        <TableSkeleton
          columns={[
            { track: '2fr', bar: 'w-5/6' },
            { track: '1.2fr', bar: 'w-24' },
            { track: '1.6fr', bar: 'w-3/4' },
            { track: '1fr', bar: 'w-20' },
            { track: '1fr', bar: 'w-20' },
          ]}
        />
        <PaginationSkeleton />
      </FillCardSkeleton>
    </SkeletonPage>
  );
}

export function JobsSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton />
      <FillCardSkeleton>
        <PillsSkeleton count={7} />
        <TableSkeleton columns={JOB_COLUMNS} />
        <PaginationSkeleton />
      </FillCardSkeleton>
    </SkeletonPage>
  );
}

export function UsersSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton actions={['w-32']} />
      <FillCardSkeleton>
        <FilterBarSkeleton />
        <TableSkeleton
          lead="avatar"
          columns={[
            { track: '2fr', bar: 'w-2/3' },
            { track: '1fr', bar: 'w-16' },
            { track: '1fr', bar: 'w-24' },
            { track: '1.4fr', bar: 'w-32', end: true },
          ]}
        />
        <PaginationSkeleton />
      </FillCardSkeleton>
    </SkeletonPage>
  );
}

export function HealthSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton />
      <StatsSkeleton />
    </SkeletonPage>
  );
}

export function ListDetailSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton below actions={['w-28', 'w-28', 'w-28', 'w-9']} />
      <StatsSkeleton />
      <FillCardSkeleton className="mt-4">
        <TabsSkeleton />
        <FilterBarSkeleton />
        <TableSkeleton
          columns={[
            { track: '2fr', bar: 'w-5/6' },
            { track: '1.2fr', bar: 'w-24' },
            { track: '1.6fr', bar: 'w-3/4' },
            { track: '1fr', bar: 'w-20' },
          ]}
        />
        <PaginationSkeleton />
      </FillCardSkeleton>
    </SkeletonPage>
  );
}
