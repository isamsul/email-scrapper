import { cn } from 'cn';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { FieldSkeleton, HeaderSkeleton, SectionCardSkeleton, SkeletonPage } from './skeleton-parts';

/** The loading states of the form pages: upload, scraper config and account. */

/** A label, a control and a hint line, like `FormField`. */
function HintedField({ control }: { control: string }) {
  return (
    <div className="grid gap-1.5">
      <Skeleton className="h-4 w-28" />
      <Skeleton className={cn('w-full', control)} />
      <Skeleton className="h-3 w-full max-w-md" />
    </div>
  );
}

export function UploadSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton />
      <Card className="px-5 py-6">
        <div className="grid gap-6">
          <div className="grid gap-1.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="h-3 w-40" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <HintedField control="h-9" />
            <HintedField control="h-5" />
          </div>
          <div className="grid gap-2">
            <Skeleton className="mb-1 h-4 w-28" />
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-[4.25rem] w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-11 w-36" />
        </div>
      </Card>
    </SkeletonPage>
  );
}

export function ConfigSkeleton() {
  const fields = (n: number) => (
    <div className="grid gap-5 sm:grid-cols-2">
      {Array.from({ length: n }, (_, i) => (
        <FieldSkeleton key={i} />
      ))}
    </div>
  );
  return (
    <SkeletonPage>
      <HeaderSkeleton />
      <div className="grid gap-6">
        <SectionCardSkeleton>{fields(4)}</SectionCardSkeleton>
        <SectionCardSkeleton>{fields(4)}</SectionCardSkeleton>
        <SectionCardSkeleton footer>{fields(2)}</SectionCardSkeleton>
      </div>
    </SkeletonPage>
  );
}

export function AccountSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton />
      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <Card className="flex flex-col items-center gap-3 px-5 py-8">
          <Skeleton className="size-16 rounded-full" />
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-3 w-40" />
        </Card>
        <div className="grid gap-6">
          <SectionCardSkeleton>
            <div className="grid gap-4">
              <FieldSkeleton />
              <FieldSkeleton />
            </div>
          </SectionCardSkeleton>
          <SectionCardSkeleton>
            <div className="grid gap-4">
              <FieldSkeleton />
              <FieldSkeleton />
            </div>
          </SectionCardSkeleton>
        </div>
      </div>
    </SkeletonPage>
  );
}
