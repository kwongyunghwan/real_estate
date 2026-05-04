import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!,
    {
      global: {
        fetch: (url, opts) => fetch(url, { ...(opts as RequestInit), cache: 'no-store' }),
      },
    }
  )
}

/**
 * Returns properties matching ANY of the saved active search_conditions.
 * For each condition: filters by region (last token, ilike), transaction_type,
 * and optional price/area ranges. Results are unioned and de-duplicated by id.
 */
export async function GET(request: NextRequest) {
  try {
    const sb = getSupabase()
    const { searchParams } = new URL(request.url)
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '60', 10), 200)

    const { data: conditions, error: condErr } = await sb
      .from('search_conditions')
      .select('region, transaction_type, min_price, max_price, min_area, max_area')
      .eq('is_active', true)

    if (condErr) {
      return NextResponse.json({ error: condErr.message }, { status: 500 })
    }
    if (!conditions || conditions.length === 0) {
      return NextResponse.json({ properties: [], total: 0, conditions: [] })
    }

    const seen = new Map<string, any>()
    const groups: { condition: any; properties: any[] }[] = []

    for (const c of conditions) {
      let q = sb
        .from('properties')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit)

      if (c.transaction_type) q = q.eq('transaction_type', c.transaction_type)
      if (c.region) {
        const lastToken = String(c.region).trim().split(/\s+/).at(-1)
        if (lastToken) q = q.ilike('address', `%${lastToken}%`)
      }
      if (c.min_price != null) q = q.gte('price', c.min_price)
      if (c.max_price != null) q = q.lte('price', c.max_price)
      if (c.min_area != null) q = q.gte('area', c.min_area)
      if (c.max_area != null) q = q.lte('area', c.max_area)

      const { data, error } = await q
      const rows = error ? [] : (data || [])
      groups.push({ condition: c, properties: rows })
      for (const p of rows) {
        if (!seen.has(p.id)) seen.set(p.id, p)
      }
    }

    const properties = Array.from(seen.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )

    return NextResponse.json({
      properties: properties.slice(0, limit),
      total: properties.length,
      conditions,
      groups,
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
