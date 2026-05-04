import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseKey, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

export type Database = {
  public: {
    Tables: {
      properties: {
        Row: {
          id: string
          source: string
          title: string
          transaction_type: string
          price: number
          deposit: number | null
          monthly_rent: number | null
          area: number
          floor: number
          total_floors: number | null
          address: string
          description: string | null
          url: string
          images: string[]
          is_new: boolean
          created_at: string
          updated_at: string
        }
      }
      search_conditions: {
        Row: {
          id: string
          name: string | null
          region: string
          transaction_type: string
          min_price: number | null
          max_price: number | null
          min_area: number | null
          max_area: number | null
          min_floor: number | null
          max_floor: number | null
          is_active: boolean
          created_at: string
        }
      }
    }
  }
}
