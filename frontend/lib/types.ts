export type TransactionType = 'sale' | 'jeonse' | 'monthly'
export type Source = 'naver' | 'zigbang' | 'peterpan' | 'dabang'

export interface Property {
  id: string
  source: Source
  title: string
  price: number        // 만원 단위
  deposit?: number     // 보증금 (월세의 경우)
  monthly_rent?: number // 월세
  area: number         // m² 단위
  floor: number
  total_floors?: number
  address: string
  description?: string
  url: string
  images: string[]
  transaction_type: TransactionType
  created_at: string
  updated_at?: string
  is_new: boolean
}

export interface SearchCondition {
  id?: string
  name?: string
  region: string
  transaction_type: TransactionType
  min_price?: number
  max_price?: number
  min_area?: number
  max_area?: number
  min_floor?: number
  max_floor?: number
  is_active?: boolean
}

export interface PropertiesResponse {
  properties: Property[]
  total: number
  hasMore: boolean
}

export interface StatsData {
  total: number
  newToday: number
  bySource: {
    naver: number
    zigbang: number
    peterpan: number
    dabang: number
  }
  lastUpdated: string | null
}

export type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'area_desc'

export interface FilterState {
  sources: Source[]
  transactionType: TransactionType | 'all'
  sortBy: SortOption
  minPrice?: number
  maxPrice?: number
  minArea?: number
  maxArea?: number
}
