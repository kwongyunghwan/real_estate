-- =====================================================
-- Real Estate Monitor - Initial Database Schema
-- =====================================================

-- Properties table: stores all crawled real estate listings
CREATE TABLE IF NOT EXISTS properties (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  source VARCHAR(20) NOT NULL,              -- naver, zigbang, peterpan
  title TEXT NOT NULL,
  transaction_type VARCHAR(10) NOT NULL,    -- sale, jeonse, monthly
  price INTEGER NOT NULL DEFAULT 0,         -- 만원 (for sale/jeonse: total; for monthly: ignored, use deposit/monthly_rent)
  deposit INTEGER,                          -- 보증금 (월세인 경우)
  monthly_rent INTEGER,                     -- 월세 금액
  area DECIMAL(8,2) NOT NULL DEFAULT 0,    -- 전용면적 m²
  floor INTEGER NOT NULL DEFAULT 0,
  total_floors INTEGER,
  address TEXT NOT NULL DEFAULT '',
  description TEXT DEFAULT '',
  url TEXT NOT NULL,
  images JSONB DEFAULT '[]',
  is_new BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(source, url)
);

-- Search conditions table: stores user-defined search criteria
CREATE TABLE IF NOT EXISTS search_conditions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(100),
  region TEXT NOT NULL,
  transaction_type VARCHAR(10) NOT NULL,    -- sale, jeonse, monthly
  min_price INTEGER,
  max_price INTEGER,
  min_area DECIMAL(8,2),
  max_area DECIMAL(8,2),
  min_floor INTEGER,
  max_floor INTEGER,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(region, transaction_type)
);

-- =====================================================
-- Indexes for common query patterns
-- =====================================================

-- Source-based queries (filtering by platform)
CREATE INDEX IF NOT EXISTS idx_properties_source
  ON properties(source);

-- Time-based queries (most recent listings, newest first)
CREATE INDEX IF NOT EXISTS idx_properties_created_at
  ON properties(created_at DESC);

-- New listings filter
CREATE INDEX IF NOT EXISTS idx_properties_is_new
  ON properties(is_new)
  WHERE is_new = TRUE;

-- Price range queries
CREATE INDEX IF NOT EXISTS idx_properties_price
  ON properties(price);

-- Transaction type filter
CREATE INDEX IF NOT EXISTS idx_properties_transaction_type
  ON properties(transaction_type);

-- Area range queries
CREATE INDEX IF NOT EXISTS idx_properties_area
  ON properties(area);

-- Floor range queries
CREATE INDEX IF NOT EXISTS idx_properties_floor
  ON properties(floor);

-- Composite index for common filter combinations
CREATE INDEX IF NOT EXISTS idx_properties_source_created
  ON properties(source, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_properties_type_created
  ON properties(transaction_type, created_at DESC);

-- Full-text search on address (for region filtering)
CREATE INDEX IF NOT EXISTS idx_properties_address_gin
  ON properties USING gin(to_tsvector('simple', address));

-- =====================================================
-- Row Level Security (RLS)
-- Personal use - allow all operations
-- =====================================================

ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_conditions ENABLE ROW LEVEL SECURITY;

-- Allow all operations (personal use only)
DROP POLICY IF EXISTS "Allow all on properties" ON properties;
CREATE POLICY "Allow all on properties"
  ON properties FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all on search_conditions" ON search_conditions;
CREATE POLICY "Allow all on search_conditions"
  ON search_conditions FOR ALL
  USING (true)
  WITH CHECK (true);

-- =====================================================
-- Triggers
-- =====================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_properties_updated_at ON properties;
CREATE TRIGGER update_properties_updated_at
  BEFORE UPDATE ON properties
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Sample search condition (optional - for testing)
-- =====================================================

-- INSERT INTO search_conditions (name, region, transaction_type, max_price, min_area)
-- VALUES ('강남 월세', '강남구', 'monthly', 50000, 20);

-- =====================================================
-- Enable Realtime for live updates in frontend
-- =====================================================

-- Run this in Supabase dashboard or via CLI:
-- ALTER PUBLICATION supabase_realtime ADD TABLE properties;
