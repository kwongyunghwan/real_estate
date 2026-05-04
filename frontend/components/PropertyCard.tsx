'use client'

import { ExternalLink, MapPin, Maximize2, Layers, Clock, Bookmark, BookmarkCheck } from 'lucide-react'
import type { Property } from '@/lib/types'

interface PropertyCardProps {
  property: Property
  isSaved?: boolean
  onToggleSave?: (property: Property) => void
  showNewBadge?: boolean
}

function formatPrice(property: Property): string {
  const { transaction_type, price, deposit, monthly_rent } = property

  if (transaction_type === 'monthly') {
    const depositStr = formatAmount(deposit ?? 0)
    const rentStr = formatAmount(monthly_rent ?? 0)
    return `${depositStr} / 월 ${rentStr}`
  }

  return formatAmount(price)
}

function formatAmount(amount: number): string {
  if (amount === 0) return '0'
  const eok = Math.floor(amount / 10000)
  const remainder = amount % 10000
  const cheonman = Math.floor(remainder / 1000)
  const parts: string[] = []
  if (eok > 0) parts.push(`${eok}억`)
  if (cheonman > 0) parts.push(`${cheonman}천만원`)
  if (parts.length === 0) parts.push(`${amount}만원`)
  else if (remainder > 0 && cheonman === 0) parts.push(`${remainder}만원`)
  return parts.join(' ')
}

function formatRelativeTime(dateStr: string): string {
  const now = new Date()
  const date = new Date(dateStr)
  const diffMs = now.getTime() - date.getTime()
  const diffMinutes = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMinutes < 1) return '방금 전'
  if (diffMinutes < 60) return `${diffMinutes}분 전`
  if (diffHours < 24) return `${diffHours}시간 전`
  if (diffDays < 7) return `${diffDays}일 전`
  return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })
}

function areaInPyeong(m2: number): string {
  return (m2 * 0.3025).toFixed(1)
}

const SOURCE_CONFIG = {
  naver: {
    label: '네이버',
    className: 'bg-green-100 text-green-700 border border-green-300',
  },
  zigbang: {
    label: '직방',
    className: 'bg-blue-100 text-blue-700 border border-blue-300',
  },
  peterpan: {
    label: '피터팬',
    className: 'bg-purple-100 text-purple-700 border border-purple-300',
  },
  dabang: {
    label: '다방',
    className: 'bg-rose-100 text-rose-700 border border-rose-300',
  },
}

const TRANSACTION_LABELS: Record<string, string> = {
  sale: '매매',
  jeonse: '전세',
  monthly: '월세',
}

export default function PropertyCard({ property, isSaved = false, onToggleSave, showNewBadge = false }: PropertyCardProps) {
  const sourceConfig = SOURCE_CONFIG[property.source] ?? {
    label: property.source,
    className: 'bg-slate-100 text-slate-600 border border-slate-300',
  }

  const transactionLabel = TRANSACTION_LABELS[property.transaction_type] ?? property.transaction_type

  return (
    <div className="property-card bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-400 transition-all duration-200">
      {/* NEW 뱃지 — 자동 매물 목록 탭에서만 표시 */}
      {showNewBadge && property.is_new && (
        <div className="px-3 pt-3">
          <span className="animate-new-pulse inline-flex items-center bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-full shadow-lg">
            NEW
          </span>
        </div>
      )}

      <div className="p-4">
        {/* Header badges */}
        <div className="flex items-center gap-2 mb-2">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${sourceConfig.className}`}>
            {sourceConfig.label}
          </span>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-300">
            {transactionLabel}
          </span>
          <span className="ml-auto flex items-center gap-1 text-xs text-slate-400">
            <Clock className="w-3 h-3" />
            {formatRelativeTime(property.created_at)}
          </span>
        </div>

        {/* Title */}
        <h3 className="font-semibold text-slate-800 text-sm mb-1 line-clamp-1">
          {property.title}
        </h3>

        {/* Price */}
        <div className="text-lg font-bold text-slate-900 mb-2">
          {formatPrice(property)}
        </div>

        {/* Details row */}
        <div className="flex flex-wrap gap-3 text-xs text-slate-500 mb-2">
          <span className="flex items-center gap-1">
            <Maximize2 className="w-3 h-3" />
            {property.area}m² ({areaInPyeong(property.area)}평)
          </span>
          <span className="flex items-center gap-1">
            <Layers className="w-3 h-3" />
            {property.floor}층
            {property.total_floors ? ` / 전체 ${property.total_floors}층` : ''}
          </span>
        </div>

        {/* Address */}
        <div className="flex items-start gap-1 text-xs text-slate-500 mb-2">
          <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0" />
          <span className="line-clamp-1">{property.address || '주소 정보 없음'}</span>
        </div>

        {/* Description */}
        {property.description && (
          <p className="text-xs text-slate-400 line-clamp-2 mb-3">
            {property.description}
          </p>
        )}

        {/* Action button */}
        <div className="flex gap-2">
          <a
            href={property.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium py-2 px-3 rounded-lg transition-colors duration-150"
          >
            <ExternalLink className="w-3 h-3" />
            원본 보기
          </a>
          {onToggleSave && (
            <button
              onClick={() => onToggleSave(property)}
              title={isSaved ? '저장 해제' : '저장'}
              className={`flex items-center justify-center w-9 rounded-lg border transition-colors duration-150 ${
                isSaved
                  ? 'bg-amber-50 border-amber-300 text-amber-500 hover:bg-amber-100'
                  : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100 hover:text-slate-600'
              }`}
            >
              {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
