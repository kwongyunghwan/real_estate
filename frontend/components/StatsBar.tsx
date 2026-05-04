'use client'

import { RefreshCw, TrendingUp, Home } from 'lucide-react'
import type { StatsData } from '@/lib/types'

interface StatsBarProps {
  stats: StatsData
  onRefresh?: () => void
  isRefreshing?: boolean
}

function formatTime(dateStr: string | null): string {
  if (!dateStr) return '아직 없음'
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMinutes = Math.floor(diffMs / 60000)

  if (diffMinutes < 1) return '방금 전'
  if (diffMinutes < 60) return `${diffMinutes}분 전`
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours}시간 전`
  return date.toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function StatsBar({ stats, onRefresh, isRefreshing }: StatsBarProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
      {/* Total count */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-1">
          <Home className="w-4 h-4 text-slate-400" />
          <span className="text-xs text-slate-500 font-medium">전체 매물</span>
        </div>
        <div className="text-2xl font-bold text-slate-900">
          {stats.total.toLocaleString()}
          <span className="text-sm font-normal text-slate-500 ml-1">개</span>
        </div>
      </div>

      {/* New today */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-1">
          <TrendingUp className="w-4 h-4 text-red-400" />
          <span className="text-xs text-slate-500 font-medium">오늘 신규</span>
        </div>
        <div className="text-2xl font-bold text-red-400">
          {stats.newToday.toLocaleString()}
          <span className="text-sm font-normal text-slate-500 ml-1">개</span>
        </div>
      </div>

      {/* Per-source */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="text-xs text-slate-400 font-medium mb-2">출처별</div>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
              <span className="text-xs text-slate-600">네이버</span>
            </div>
            <span className="text-xs font-medium text-slate-900">{stats.bySource.naver.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
              <span className="text-xs text-slate-600">직방</span>
            </div>
            <span className="text-xs font-medium text-slate-900">{stats.bySource.zigbang.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-purple-500 inline-block" />
              <span className="text-xs text-slate-600">피터팬</span>
            </div>
            <span className="text-xs font-medium text-slate-900">{stats.bySource.peterpan.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Last updated + refresh */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-slate-500 font-medium">마지막 업데이트</span>
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="text-slate-500 hover:text-blue-400 disabled:opacity-50 transition-colors"
              title="새로고침"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
        <div className="text-sm font-medium text-slate-700">
          {formatTime(stats.lastUpdated)}
        </div>
        <div className="mt-1 text-xs text-slate-400">30분마다 자동 크롤링</div>
      </div>
    </div>
  )
}
