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

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('search_conditions')
    .select('*')
    .eq('is_active', true)
    .order('id', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ conditions: data ?? [] })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { region, transaction_type, min_price, max_price, min_area, max_area } = body

    if (!region) {
      return NextResponse.json({ error: '지역을 입력해주세요.' }, { status: 400 })
    }

    const sb = getSupabase()
    const tx = transaction_type || 'monthly'
    const label = `${region} ${tx === 'monthly' ? '월세' : tx === 'jeonse' ? '전세' : '매매'}`

    const { data: existing } = await sb
      .from('search_conditions')
      .select('id')
      .eq('region', region)
      .eq('transaction_type', tx)
      .maybeSingle()

    const payload = {
      name: label,
      region,
      transaction_type: tx,
      min_price: min_price || null,
      max_price: max_price || null,
      min_area: min_area || null,
      max_area: max_area || null,
      min_floor: null,
      max_floor: null,
      is_active: true,
    }

    const { error } = existing
      ? await sb.from('search_conditions').update(payload).eq('id', existing.id)
      : await sb.from('search_conditions').insert(payload)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const sb = getSupabase()
  const { error } = await sb.from('search_conditions').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
