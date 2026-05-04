"""
Scheduler for running crawlers every 30 minutes.
Run with: python scheduler.py
"""

import schedule
import asyncio
import time
import os
import sys
from loguru import logger
from dotenv import load_dotenv

load_dotenv()

# Configure logging
logger.add(
    sys.stdout,
    format="{time:YYYY-MM-DD HH:mm:ss} | {level:<8} | {message}",
    level="INFO",
    colorize=True,
)

os.makedirs('logs', exist_ok=True)
logger.add(
    "logs/scheduler_{time:YYYY-MM-DD}.log",
    rotation="1 day",
    retention="7 days",
    level="INFO",
    format="{time:YYYY-MM-DD HH:mm:ss} | {level} | {message}",
)


def job():
    """Job function called by the scheduler."""
    logger.info("=" * 50)
    logger.info("Scheduled crawl job starting...")
    logger.info("=" * 50)

    try:
        from main import run_all_conditions
        total_new = asyncio.run(run_all_conditions())
        logger.success(f"Scheduled crawl completed. New properties: {total_new}")
    except Exception as e:
        logger.error(f"Scheduled crawl job failed: {e}")


def run_scheduler():
    """Set up the schedule and run indefinitely."""
    # Schedule the job every 30 minutes
    schedule.every(30).minutes.do(job)

    # Also run at specific times for peak hours (Korean time: 9am, 12pm, 6pm, 9pm)
    schedule.every().day.at("00:00").do(job)  # 9am KST
    schedule.every().day.at("03:00").do(job)  # 12pm KST
    schedule.every().day.at("09:00").do(job)  # 6pm KST
    schedule.every().day.at("12:00").do(job)  # 9pm KST

    logger.info("Scheduler initialized. Running every 30 minutes.")
    logger.info(f"Next scheduled run in 30 minutes.")
    logger.info("Running initial crawl now...")

    # Run immediately on startup
    job()

    # Main scheduler loop
    while True:
        try:
            schedule.run_pending()
            time.sleep(60)  # Check every minute
        except KeyboardInterrupt:
            logger.info("Scheduler stopped by user")
            break
        except Exception as e:
            logger.error(f"Scheduler loop error: {e}")
            time.sleep(60)


if __name__ == '__main__':
    run_scheduler()
