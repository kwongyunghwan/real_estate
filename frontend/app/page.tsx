'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Bookmark, Repeat } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import SearchForm from '@/components/SearchForm'
import FilterBar from '@/components/FilterBar'
import PropertyList from '@/components/PropertyList'
import { useSavedProperties } from '@/hooks/useSavedProperties'
import type {
  Property,
  SearchCondition,
  FilterState,
} from '@/lib/types'

const PAGE_SIZE = 20

const DEFAULT_FILTERS: FilterState = {
  sources: ['naver', 'zigbang', 'peterpan', 'dabang'],
  transactionType: 'all',
  sortBy: 'newest',
}

type TabType = 'list' | 'auto' | 'saved'

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabType>('list')
  const [properties, setProperties] = useState<Property[]>([])
  const [autoProperties, setAutoProperties] = useState<Property[]>([])
  const [autoGroups, setAutoGroups] = useState<{ condition: any; properties: Property[] }[]>([])
  const [autoLoading, setAutoLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [searchCondition, setSearchCondition] = useState<SearchCondition>({
    region: '',
    transaction_type: 'monthly',
  })

  const { saved, toggle, isSaved, clear } = useSavedProperties()

  const offsetRef = useRef(0)
  const currentFiltersRef = useRef(filters)
  const currentSearchRef = useRef(searchCondition)

  useEffect(() => {
    currentFiltersRef.current = filters
    currentSearchRef.current = searchCondition
  }, [filters, searchCondition])

  function buildParams(offset: number): URLSearchParams {
    const f = currentFiltersRef.current
    const s = currentSearchRef.current
    const params = new URLSearchParams()

    if (s.region) params.set('region', s.region)
    if (f.transactionType !== 'all') params.set('transaction_type', f.transactionType)
    if (f.sources.length > 0 && f.sources.length < 4) {
      params.set('source', f.sources.join(','))
    }
    params.set('sort', f.sortBy)
    params.set('limit', String(PAGE_SIZE))
    params.set('offset', String(offset))

    if (s.min_price) params.set('min_price', String(s.min_price))
    if (s.max_price) params.set('max_price', String(s.max_price))
    if (s.min_area) params.set('min_area', String(s.min_area))
    if (s.max_area) params.set('max_area', String(s.max_area))

    return params
  }

  const fetchProperties = useCallback(async (reset = true) => {
    if (reset) {
      setLoading(true)
      offsetRef.current = 0
    }

    try {
      const params = buildParams(reset ? 0 : offsetRef.current)
      const res = await fetch(`/api/properties?${params.toString()}`, { cache: 'no-store' })
      const data = await res.json()

      if (reset) {
        setProperties(data.properties)
      } else {
        setProperties((prev) => [...prev, ...data.properties])
      }

      setTotal(data.total)
      setHasMore(data.hasMore)
      offsetRef.current = (reset ? 0 : offsetRef.current) + data.properties.length
    } catch (err) {
      console.error('Failed to fetch properties:', err)
    } finally {
      setLoading(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = useCallback(() => {
    if (!hasMore || loading) return
    fetchProperties(false)
  }, [hasMore, loading, fetchProperties])

  const fetchAutoProperties = useCallback(async () => {
    setAutoLoading(true)
    try {
      const res = await fetch('/api/auto-properties?limit=100', { cache: 'no-store' })
      const data = await res.json()
      setAutoProperties(data.properties ?? [])
      setAutoGroups(data.groups ?? [])
    } catch (err) {
      console.error('Failed to fetch auto properties:', err)
    } finally {
      setAutoLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAutoProperties()
  }, [fetchAutoProperties])

  useEffect(() => {
    if (hasSearched) fetchProperties(true)
  }, [filters]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const channel = supabase
      .channel('properties_changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'properties' },
        (payload) => {
          const newProperty = payload.new as Property
          setProperties((prev) => [newProperty, ...prev])
          setTotal((t) => t + 1)
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  function handleSearch(condition: SearchCondition) {
    setSearchCondition(condition)
    currentSearchRef.current = condition
    setHasSearched(true)
    setActiveTab('list')
    fetchProperties(true)
  }

  function handleFilterChange(newFilters: FilterState) {
    setFilters(newFilters)
  }

  return (
    <div>
      <SearchForm
        onSearch={handleSearch}
        onCrawlComplete={() => {
          fetchProperties(true)
          fetchAutoProperties()
        }}
        onAutoConditionChange={fetchAutoProperties}
      />

      {/* Tab bar */}
      <div className="flex items-center gap-1 mb-4 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('list')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === 'list'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          매물 목록
        </button>
        <button
          onClick={() => { setActiveTab('auto'); fetchAutoProperties() }}
          className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === 'auto'
              ? 'border-emerald-500 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Repeat className="w-3.5 h-3.5" />
          자동 매물 목록
          {autoProperties.length > 0 && (
            <span className="ml-0.5 bg-emerald-100 text-emerald-700 text-xs px-1.5 py-0.5 rounded-full font-semibold">
              {autoProperties.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('saved')}
          className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === 'saved'
              ? 'border-amber-500 text-amber-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          저장목록
          {saved.length > 0 && (
            <span className="ml-0.5 bg-amber-100 text-amber-700 text-xs px-1.5 py-0.5 rounded-full font-semibold">
              {saved.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'saved' ? (
        <div>
          {saved.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-400">
              <Bookmark className="w-16 h-16 mb-4 opacity-20" />
              <p className="text-lg font-medium mb-1">저장된 매물이 없습니다</p>
              <p className="text-sm">매물 카드의 북마크 버튼을 눌러 저장해보세요.</p>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-slate-500">
                  총 <span className="text-slate-900 font-semibold">{saved.length}</span>개 저장됨
                </p>
                <button
                  onClick={clear}
                  className="text-xs text-slate-400 hover:text-red-500 transition-colors"
                >
                  전체 삭제
                </button>
              </div>
              <PropertyList
                properties={saved}
                loading={false}
                hasMore={false}
                total={saved.length}
                onLoadMore={() => {}}
                isSaved={isSaved}
                onToggleSave={toggle}
              />
            </div>
          )}
        </div>
      ) : activeTab === 'auto' ? (
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-xs text-slate-500">
              저장된 검색 조건에 맞춰 30분마다 자동 크롤링되는 매물입니다.
            </p>
            <button
              onClick={fetchAutoProperties}
              disabled={autoLoading}
              className="text-xs text-emerald-600 hover:text-emerald-700 disabled:opacity-50"
            >
              {autoLoading ? '갱신 중…' : '새로고침'}
            </button>
          </div>
          {autoGroups.length === 0 && !autoLoading ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-400">
              <Repeat className="w-16 h-16 mb-4 opacity-20" />
              <p className="text-lg font-medium mb-1">자동 매물이 아직 없습니다</p>
              <p className="text-sm">검색 조건을 한 번 등록하면 30분마다 자동으로 모입니다.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {autoGroups.map((g, i) => {
                const c = g.condition ?? {}
                const txLabel = c.transaction_type === 'monthly' ? '월세' : c.transaction_type === 'jeonse' ? '전세' : c.transaction_type === 'sale' ? '매매' : ''
                const fmtPrice = (n: number) => {
                  if (!n) return ''
                  const eok = Math.floor(n / 10000)
                  const man = n % 10000
                  const chun = Math.floor(man / 1000)
                  return eok && chun ? `${eok}억${chun}천` : eok ? `${eok}억` : `${man}만`
                }
                const priceRange = (c.min_price || c.max_price)
                  ? `${c.min_price ? fmtPrice(c.min_price) : '0'}~${c.max_price ? fmtPrice(c.max_price) : '무제한'}`
                  : ''
                const areaRange = (c.min_area || c.max_area)
                  ? `${c.min_area ? Math.round(c.min_area * 0.3025) : 0}평~${c.max_area ? Math.round(c.max_area * 0.3025) + '평' : '무제한'}`
                  : ''
                return (
                <section key={c.id ?? i}>
                  <div className="mb-2 pb-1.5 border-b border-emerald-200">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-emerald-700">
                        {c.region ?? '지역 미지정'}
                      </span>
                      {txLabel && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-medium">
                          {txLabel}
                        </span>
                      )}
                      <span className="text-xs text-slate-500">
                        · {g.properties.length}개
                      </span>
                    </div>
                    {(priceRange || areaRange) && (
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        {priceRange && <span>가격 {priceRange}</span>}
                        {priceRange && areaRange && <span className="text-slate-300">|</span>}
                        {areaRange && <span>면적 {areaRange}</span>}
                      </div>
                    )}
                  </div>
                  {g.properties.length === 0 ? (
                    <p className="text-xs text-slate-400 py-3">조건에 맞는 매물이 없습니다.</p>
                  ) : (
                    <PropertyList
                      properties={g.properties}
                      loading={false}
                      hasMore={false}
                      total={g.properties.length}
                      onLoadMore={() => {}}
                      isSaved={isSaved}
                      onToggleSave={toggle}
                      showNewBadge
                    />
                  )}
                </section>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          <FilterBar filters={filters} onChange={handleFilterChange} />

          {!hasSearched ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-400">
              <svg className="w-16 h-16 mb-4 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
              </svg>
              <p className="text-lg font-medium mb-1">검색 조건을 설정해주세요</p>
              <p className="text-sm">지역과 거래 유형을 선택하고 크롤링을 시작하면 매물이 표시됩니다.</p>
            </div>
          ) : (
            <PropertyList
              properties={properties}
              loading={loading}
              hasMore={hasMore}
              total={total}
              onLoadMore={loadMore}
              isSaved={isSaved}
              onToggleSave={toggle}
            />
          )}
        </>
      )}
    </div>
  )
}
