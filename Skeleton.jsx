import React from 'react'

const Skeleton = ({ className = '', style = {} }) => (
  <div className={`skeleton ${className}`} style={style} />
)

export const QuestionCardSkeleton = () => (
  <div className="card-neon p-5 animate-pulse">
    <div className="flex items-start gap-4">
      <div className="flex flex-col items-center gap-1 min-w-12">
        <Skeleton className="w-12 h-12 rounded-2xl" />
        <Skeleton className="w-12 h-3 rounded" />
      </div>
      <div className="flex-1">
        <div className="flex gap-2 mb-3">
          <Skeleton className="w-16 h-5 rounded-md" />
          <Skeleton className="w-12 h-5 rounded-md" />
        </div>
        <Skeleton className="w-full h-6 rounded mb-2" />
        <Skeleton className="w-3/4 h-6 rounded mb-3" />
        <Skeleton className="w-full h-4 rounded mb-2" />
        <Skeleton className="w-1/2 h-3 rounded" />
      </div>
    </div>
  </div>
)

export const SideCardSkeleton = () => (
  <div className="card-neon p-5 animate-pulse">
    <div className="flex items-center gap-2 mb-4">
      <Skeleton className="w-5 h-5 rounded" />
      <Skeleton className="w-24 h-5 rounded" />
    </div>
    <Skeleton className="w-full h-12 rounded mb-2" />
    <Skeleton className="w-full h-10 rounded" />
  </div>
)

export default function HomeSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <Skeleton className="w-full h-14 rounded-2xl mb-6" />
      <Skeleton className="w-full h-56 rounded-3xl mb-10" />
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
        <div className="space-y-4">
          <div className="flex gap-2 overflow-x-auto pb-3 mb-3">
            {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-9 w-24 rounded-full flex-shrink-0" />)}
          </div>
          {[1, 2, 3, 4, 5].map(i => <QuestionCardSkeleton key={i} />)}
        </div>
        <div className="space-y-5">
          <SideCardSkeleton />
          <SideCardSkeleton />
          <SideCardSkeleton />
        </div>
      </div>
    </div>
  )
}
