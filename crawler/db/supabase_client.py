import os
from datetime import datetime, timezone, timedelta
from typing import Optional
from loguru import logger
from supabase import create_client, Client
from crawlers.base import PropertyData


class SupabaseDB:
    """Handles all database operations with Supabase."""

    def __init__(self):
        url = os.getenv('SUPABASE_URL')
        key = os.getenv('SUPABASE_SERVICE_KEY')

        if not url or not key:
            raise ValueError(
                "SUPABASE_URL and SUPABASE_SERVICE_KEY environment variables must be set"
            )

        self.client: Client = create_client(url, key)
        logger.info("Supabase client initialized")

    async def upsert_properties(self, properties: list[PropertyData]) -> int:
        """
        Upsert properties to the database.
        Uses (source, url) as unique constraint.
        Returns count of new records inserted.
        """
        if not properties:
            return 0

        # Convert PropertyData to dicts
        records = []
        for p in properties:
            if not p.url or not p.title:
                continue

            record = {
                'source': p.source,
                'title': p.title[:500],  # Truncate long titles
                'transaction_type': p.transaction_type,
                'price': max(0, int(p.price or 0)),
                'deposit': int(p.deposit) if p.deposit is not None else None,
                'monthly_rent': int(p.monthly_rent) if p.monthly_rent is not None else None,
                'area': round(float(p.area or 0), 2),
                'floor': int(p.floor or 0),
                'total_floors': int(p.total_floors) if p.total_floors is not None else None,
                'address': (p.address or '')[:500],
                'description': (p.description or '')[:2000],
                'url': p.url[:1000],
                'images': p.images[:10] if p.images else [],
                'is_new': True,
            }
            records.append(record)

        if not records:
            return 0

        # Get existing URLs to count truly new records
        existing_urls = set()
        try:
            urls_to_check = [r['url'] for r in records]
            # Check in batches of 50
            for i in range(0, len(urls_to_check), 50):
                batch_urls = urls_to_check[i:i+50]
                response = (
                    self.client
                    .table('properties')
                    .select('url, source')
                    .in_('url', batch_urls)
                    .execute()
                )
                for row in response.data or []:
                    existing_urls.add(row['url'])
        except Exception as e:
            logger.warning(f"Failed to check existing URLs: {e}")

        new_count = sum(1 for r in records if r['url'] not in existing_urls)

        # Upsert in batches
        batch_size = 50
        total_upserted = 0

        for i in range(0, len(records), batch_size):
            batch = records[i:i+batch_size]
            try:
                response = (
                    self.client
                    .table('properties')
                    .upsert(
                        batch,
                        on_conflict='source,url',
                        ignore_duplicates=False,
                    )
                    .execute()
                )
                total_upserted += len(response.data or [])
            except Exception as e:
                logger.error(f"Failed to upsert batch {i//batch_size + 1}: {e}")
                # Try inserting one by one if batch fails
                for record in batch:
                    try:
                        self.client.table('properties').upsert(
                            record, on_conflict='source,url'
                        ).execute()
                        total_upserted += 1
                    except Exception as e2:
                        logger.debug(f"Single upsert failed for {record.get('url', 'unknown')}: {e2}")

        logger.info(f"Upserted {total_upserted} records, {new_count} are new")
        return new_count

    async def get_search_conditions(self) -> list[dict]:
        """Return all active search conditions from the database."""
        try:
            response = (
                self.client
                .table('search_conditions')
                .select('*')
                .eq('is_active', True)
                .execute()
            )
            conditions = response.data or []
            logger.info(f"Loaded {len(conditions)} active search conditions")
            return conditions
        except Exception as e:
            logger.error(f"Failed to get search conditions: {e}")
            return []

    async def save_search_condition(self, condition: dict) -> Optional[dict]:
        """Save a new search condition."""
        try:
            response = (
                self.client
                .table('search_conditions')
                .insert({
                    'name': condition.get('name', f"검색조건_{condition.get('region', '')}"),
                    'region': condition.get('region', ''),
                    'transaction_type': condition.get('transaction_type', 'monthly'),
                    'min_price': condition.get('min_price'),
                    'max_price': condition.get('max_price'),
                    'min_area': condition.get('min_area'),
                    'max_area': condition.get('max_area'),
                    'min_floor': condition.get('min_floor'),
                    'max_floor': condition.get('max_floor'),
                    'is_active': True,
                })
                .execute()
            )
            if response.data:
                logger.info(f"Saved search condition: {condition.get('region')}")
                return response.data[0]
            return None
        except Exception as e:
            logger.error(f"Failed to save search condition: {e}")
            return None

    async def mark_old_properties(self, hours: int = 24):
        """
        Set is_new=False for properties older than specified hours.
        This is called periodically to age out "new" status.
        """
        try:
            cutoff_time = (
                datetime.now(timezone.utc) - timedelta(hours=hours)
            ).isoformat()

            response = (
                self.client
                .table('properties')
                .update({'is_new': False})
                .lt('created_at', cutoff_time)
                .eq('is_new', True)
                .execute()
            )

            updated_count = len(response.data or [])
            logger.info(f"Marked {updated_count} properties as old (older than {hours}h)")
            return updated_count
        except Exception as e:
            logger.error(f"Failed to mark old properties: {e}")
            return 0

    async def get_stats(self) -> dict:
        """Get summary statistics about the properties table."""
        try:
            # Total count
            total_res = self.client.table('properties').select('*', count='exact', head=True).execute()
            total = total_res.count or 0

            # New today
            today_str = datetime.now(timezone.utc).replace(
                hour=0, minute=0, second=0, microsecond=0
            ).isoformat()
            new_res = (
                self.client
                .table('properties')
                .select('*', count='exact', head=True)
                .eq('is_new', True)
                .gte('created_at', today_str)
                .execute()
            )
            new_today = new_res.count or 0

            # Per-source counts
            naver_res = (
                self.client
                .table('properties')
                .select('*', count='exact', head=True)
                .eq('source', 'naver')
                .execute()
            )
            zigbang_res = (
                self.client
                .table('properties')
                .select('*', count='exact', head=True)
                .eq('source', 'zigbang')
                .execute()
            )
            peterpan_res = (
                self.client
                .table('properties')
                .select('*', count='exact', head=True)
                .eq('source', 'peterpan')
                .execute()
            )

            return {
                'total': total,
                'new_today': new_today,
                'by_source': {
                    'naver': naver_res.count or 0,
                    'zigbang': zigbang_res.count or 0,
                    'peterpan': peterpan_res.count or 0,
                }
            }
        except Exception as e:
            logger.error(f"Failed to get stats: {e}")
            return {'total': 0, 'new_today': 0, 'by_source': {}}

    async def delete_old_properties(self, days: int = 30):
        """Delete properties older than specified days to keep database clean."""
        try:
            cutoff_time = (
                datetime.now(timezone.utc) - timedelta(days=days)
            ).isoformat()

            response = (
                self.client
                .table('properties')
                .delete()
                .lt('created_at', cutoff_time)
                .execute()
            )

            deleted_count = len(response.data or [])
            logger.info(f"Deleted {deleted_count} properties older than {days} days")
            return deleted_count
        except Exception as e:
            logger.error(f"Failed to delete old properties: {e}")
            return 0
