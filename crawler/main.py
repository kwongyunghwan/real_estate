"""
Main entry point for the real estate crawler.
Run with: python main.py
Or trigger via HTTP (when used with scheduler).
"""

import asyncio
import os
import sys
from loguru import logger
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

from crawlers.zigbang import ZigbangCrawler
from crawlers.peterpan import PeterpanCrawler
from crawlers.naver import NaverCrawler
from crawlers.dabang import DabangCrawler
from db.supabase_client import SupabaseDB


# Default conditions to use if none are stored in DB
DEFAULT_CONDITIONS = [
    {
        'region': '강남구',
        'transaction_type': 'monthly',
        'min_price': None,
        'max_price': 50000,  # 5억 이하
        'min_area': None,
        'max_area': None,
    },
]


async def run_crawl(condition: dict) -> int:
    """
    Run all crawlers for a single search condition.
    Returns the total count of new properties saved.
    """
    region = condition.get('region', '알 수 없음')
    tx_type = condition.get('transaction_type', 'monthly')
    logger.info(f"Starting crawl: region={region}, type={tx_type}")

    db = SupabaseDB()
    crawlers = [
        ZigbangCrawler(),
        PeterpanCrawler(),
        NaverCrawler(),
        DabangCrawler(),
    ]

    all_properties = []

    for crawler in crawlers:
        crawler_name = crawler.__class__.__name__
        try:
            logger.info(f"Running {crawler_name}...")
            props = await crawler.crawl(condition)
            logger.info(f"{crawler_name}: found {len(props)} properties")
            all_properties.extend(props)
        except Exception as e:
            logger.error(f"Crawler {crawler_name} failed: {e}")
            continue

    if not all_properties:
        logger.warning("No properties found from any crawler")
        return 0

    logger.info(f"Total properties collected: {len(all_properties)}")

    try:
        new_count = await db.upsert_properties(all_properties)
        logger.success(f"Saved {new_count} new properties to database")
        return new_count
    except Exception as e:
        logger.error(f"Failed to save properties: {e}")
        return 0


async def run_all_conditions() -> int:
    """
    Load all active search conditions from DB and run crawlers for each.
    Falls back to DEFAULT_CONDITIONS if none are configured.
    """
    total_new = 0

    try:
        db = SupabaseDB()
        conditions = await db.get_search_conditions()
    except Exception as e:
        logger.warning(f"Could not load conditions from DB: {e}. Using defaults.")
        conditions = DEFAULT_CONDITIONS

    if not conditions:
        logger.info("No conditions in DB, using defaults")
        conditions = DEFAULT_CONDITIONS

    logger.info(f"Running crawl for {len(conditions)} condition(s)")

    for i, condition in enumerate(conditions):
        logger.info(f"Processing condition {i+1}/{len(conditions)}: {condition.get('region')}")
        try:
            new_count = await run_crawl(condition)
            total_new += new_count
        except Exception as e:
            logger.error(f"Failed to process condition {condition}: {e}")
        # Delay between conditions to avoid rate limiting
        if i < len(conditions) - 1:
            await asyncio.sleep(10)

    # Mark old properties
    try:
        db = SupabaseDB()
        await db.mark_old_properties(hours=24)
    except Exception as e:
        logger.warning(f"Failed to mark old properties: {e}")

    logger.success(f"Crawl run complete. Total new properties: {total_new}")
    return total_new


async def main():
    """Main entry point - runs one full crawl cycle."""
    logger.add(
        "logs/crawler_{time}.log",
        rotation="1 day",
        retention="7 days",
        level="INFO",
        format="{time:YYYY-MM-DD HH:mm:ss} | {level} | {message}",
    )

    # Allow passing a specific region via command line
    if len(sys.argv) > 1:
        region = sys.argv[1]
        tx_type = sys.argv[2] if len(sys.argv) > 2 else 'monthly'
        condition = {'region': region, 'transaction_type': tx_type}
        new_count = await run_crawl(condition)
        print(f"Saved {new_count} new properties")
    else:
        total = await run_all_conditions()
        print(f"Total new properties saved: {total}")


if __name__ == '__main__':
    asyncio.run(main())
