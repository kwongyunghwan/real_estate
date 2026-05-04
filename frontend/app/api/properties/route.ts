import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        fetch: (url, options) => fetch(url, { ...options, cache: 'no-store' }),
      },
    }
  )
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)

  const region = searchParams.get('region')
  const transaction_type = searchParams.get('transaction_type')
  const min_price = searchParams.get('min_price')
  const max_price = searchParams.get('max_price')
  const min_area = searchParams.get('min_area')
  const max_area = searchParams.get('max_area')
  const min_floor = searchParams.get('min_floor')
  const max_floor = searchParams.get('max_floor')
  const source = searchParams.get('source')
  const sort = searchParams.get('sort') || 'newest'
  const limit = parseInt(searchParams.get('limit') || '20', 10)
  const offset = parseInt(searchParams.get('offset') || '0', 10)

  const supabase = getSupabase()

  let query = supabase
    .from('properties')
    .select('*', { count: 'exact' })

  // Apply filters
  if (region) {
    // "서울 강남구 역삼동" → 가장 구체적인 단위로 검색 (마지막 토큰)
    const regionParts = region.trim().split(/\s+/)
    const searchTerm = regionParts[regionParts.length - 1]
    query = query.ilike('address', `%${searchTerm}%`)
  }

  if (transaction_type && transaction_type !== 'all') {
    query = query.eq('transaction_type', transaction_type)
  }

  if (min_price) {
    query = query.gte('price', parseInt(min_price, 10))
  }

  if (max_price) {
    query = query.lte('price', parseInt(max_price, 10))
  }

  if (min_area) {
    query = query.gte('area', parseFloat(min_area))
  }

  if (max_area) {
    query = query.lte('area', parseFloat(max_area))
  }

  if (min_floor) {
    query = query.gte('floor', parseInt(min_floor, 10))
  }

  if (max_floor) {
    query = query.lte('floor', parseInt(max_floor, 10))
  }

  if (source && source !== 'all') {
    const sources = source.split(',').filter(Boolean)
    if (sources.length > 0) {
      query = query.in('source', sources)
    }
  }

  // Apply sorting
  switch (sort) {
    case 'price_asc':
      query = query.order('price', { ascending: true })
      break
    case 'price_desc':
      query = query.order('price', { ascending: false })
      break
    case 'area_desc':
      query = query.order('area', { ascending: false })
      break
    case 'newest':
    default:
      query = query.order('created_at', { ascending: false })
      break
  }

  // Apply pagination
  query = query.range(offset, offset + limit - 1)

  const { data, error, count } = await query

  if (error) {
    console.error('Supabase error:', error)
    return NextResponse.json(
      { error: '데이터를 불러오는 중 오류가 발생했습니다.' },
      { status: 500 }
    )
  }

  const total = count ?? 0
  const hasMore = offset + limit < total

  return NextResponse.json({
    properties: data ?? [],
    total,
    hasMore,
  })
}
