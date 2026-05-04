'use client'

import { useEffect, useRef, useCallback } from 'react'
import { Loader2, HomeIcon } from 'lucide-react'
import PropertyCard from './PropertyCard'
import type { Property } from '@/lib/types'

interface PropertyListProps {
  properties: Property[]
  loading: boolean
  hasMore: boolean
  total: number
  onLoadMore: () => void
  isSaved?: (id: string) => boolean
  onToggleSave?: (property: Property) => void
  showNewBadge?: boolean
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="skeleton h-24" />
      <div className="p-4 space-y-3">
        <div className="flex gap-2">
          <div className="skeleton h-5 w-14 rounded-full" />
          <div className="skeleton h-5 w-10 rounded-full" />
        </div>
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-7 w-1/2 rounded" />
        <div className="skeleton h-3 w-full rounded" />
        <div className="skeleton h-8 w-full rounded-lg" />
      </div>
    </div>
  )
}

export default function PropertyList({
  properties,
  loading,
  hasMore,
  total,
  onLoadMore,
  isSaved,
  onToggleSave,
  showNewBadge = false,
}: PropertyListProps) {
  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadMoreRef = useRef<HTMLDivElement | null>(null)

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [target] = entries
      if (target.isIntersecting && hasMore && !loading) {
        onLoadMore()
      }
    },
    [hasMore, loading, onLoadMore]
  )

  useEffect(() => {
    const element = loadMoreRef.current
    if (!element) return

    observerRef.current = new IntersectionObserver(handleObserver, {
      threshold: 0.1,
    })
    observerRef.current.observe(element)

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect()
      }
    }
  }, [handleObserver])

  if (!loading && properties.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400">
        <HomeIcon className="w-16 h-16 mb-4 opacity-30" />
        <p className="text-lg font-medium mb-1">매물이 없습니다</p>
        <p className="text-sm">검색 조건을 변경하거나 크롤링을 시작해보세요.</p>
      </div>
    )
  }

  return (
    <div>
      {properties.length > 0 && (
        <div className="mb-4 text-sm text-slate-500">
          총 <span className="text-slate-900 font-semibold">{total.toLocaleString()}</span>개 매물
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {properties.map((property) => (
          <PropertyCard
            key={property.id}
            property={property}
            isSaved={isSaved?.(property.id)}
            onToggleSave={onToggleSave}
            showNewBadge={showNewBadge}
          />
        ))}

        {/* Loading skeletons */}
        {loading &&
          Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={`skeleton-${i}`} />
          ))}
      </div>

      {/* Infinite scroll trigger */}
      <div ref={loadMoreRef} className="h-8 mt-4" />

      {/* Load more indicator */}
      {loading && properties.length > 0 && (
        <div className="flex justify-center py-6">
          <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
        </div>
      )}

      {!hasMore && properties.length > 0 && (
        <div className="text-center py-6 text-sm text-slate-400">
          모든 매물을 불러왔습니다.
        </div>
      )}
    </div>
  )
}
