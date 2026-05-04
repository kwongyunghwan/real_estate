'use client'

import { X, SlidersHorizontal } from 'lucide-react'
import type { FilterState, Source, SortOption, TransactionType } from '@/lib/types'

interface FilterBarProps {
  filters: FilterState
  onChange: (filters: FilterState) => void
}

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'newest', label: '최신순' },
  { value: 'price_asc', label: '가격낮은순' },
  { value: 'price_desc', label: '가격높은순' },
  { value: 'area_desc', label: '면적넓은순' },
]

const SOURCE_OPTIONS: { value: Source; label: string; color: string }[] = [
  { value: 'naver', label: '네이버', color: 'text-green-400' },
  { value: 'zigbang', label: '직방', color: 'text-blue-400' },
  { value: 'peterpan', label: '피터팬', color: 'text-purple-400' },
  { value: 'dabang', label: '다방', color: 'text-rose-400' },
]

const TRANSACTION_TABS: { value: TransactionType | 'all'; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'monthly', label: '월세' },
  { value: 'jeonse', label: '전세' },
  { value: 'sale', label: '매매' },
]

export default function FilterBar({ filters, onChange }: FilterBarProps) {
  function toggleSource(source: Source) {
    const newSources = filters.sources.includes(source)
      ? filters.sources.filter((s) => s !== source)
      : [...filters.sources, source]
    onChange({ ...filters, sources: newSources })
  }

  function setSort(sortBy: SortOption) {
    onChange({ ...filters, sortBy })
  }

  function setTransactionType(t: TransactionType | 'all') {
    onChange({ ...filters, transactionType: t })
  }

  function resetFilters() {
    onChange({
      sources: ['naver', 'zigbang', 'peterpan', 'dabang'],
      transactionType: 'all',
      sortBy: 'newest',
    })
  }

  const hasActiveFilters =
    filters.sources.length < 4 ||
    filters.transactionType !== 'all' ||
    filters.sortBy !== 'newest'

  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 mb-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="font-medium">필터</span>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-4 bg-slate-300" />

        {/* Transaction type tabs */}
        <div className="flex items-center gap-1">
          {TRANSACTION_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setTransactionType(tab.value)}
              className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors ${
                filters.transactionType === tab.value
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-4 bg-slate-300" />

        {/* Source checkboxes */}
        <div className="flex items-center gap-2">
          {SOURCE_OPTIONS.map((src) => (
            <label
              key={src.value}
              className="flex items-center gap-1.5 cursor-pointer group"
            >
              <input
                type="checkbox"
                checked={filters.sources.includes(src.value)}
                onChange={() => toggleSource(src.value)}
                className="w-3.5 h-3.5 rounded accent-blue-500 cursor-pointer"
              />
              <span className={`text-xs font-medium transition-colors ${
                filters.sources.includes(src.value)
                  ? src.color
                  : 'text-slate-400 group-hover:text-slate-500'
              }`}>
                {src.label}
              </span>
            </label>
          ))}
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-4 bg-slate-300" />

        {/* Sort select */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500">정렬:</span>
          <select
            value={filters.sortBy}
            onChange={(e) => setSort(e.target.value as SortOption)}
            className="bg-slate-100 border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 focus:outline-none focus:border-blue-500 transition-colors cursor-pointer"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Reset button */}
        {hasActiveFilters && (
          <button
            onClick={resetFilters}
            className="ml-auto flex items-center gap-1 text-xs text-slate-500 hover:text-red-400 transition-colors"
          >
            <X className="w-3 h-3" />
            초기화
          </button>
        )}
      </div>
    </div>
  )
}
