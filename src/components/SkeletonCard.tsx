// components/ui/skeleton-card.tsx

import { Skeleton } from "./ui/skeleton";

export function SkeletonCard() {
  return (
    <div className='rounded-lg border p-6 shadow-sm'>
      <div className='flex items-center space-x-4'>
        <Skeleton className='h-12 w-12 rounded-full' />
        <div className='space-y-2'>
          <Skeleton className='h-4 w-[250px]' />
          <Skeleton className='h-4 w-[200px]' />
        </div>
      </div>
    </div>
  );
}

export function SkeletonStatsGrid() {
  return (
    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          className='rounded-lg border p-6'
          key={i}
        >
          <div className='flex items-center justify-between'>
            <div className='space-y-2'>
              <Skeleton className='h-4 w-24' />
              <Skeleton className='h-8 w-16' />
            </div>
            <Skeleton className='h-12 w-12 rounded-full' />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className='rounded-lg border'>
      <div className='border-b p-4'>
        <Skeleton className='h-6 w-32' />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          className='flex items-center justify-between border-b p-4'
          key={i}
        >
          <div className='space-y-2'>
            <Skeleton className='h-4 w-32' />
            <Skeleton className='h-3 w-24' />
          </div>
          <Skeleton className='h-4 w-16' />
        </div>
      ))}
    </div>
  );
}
