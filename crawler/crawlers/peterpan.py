import asyncio
import re
import json
from typing import Optional
from loguru import logger
from playwright.async_api import async_playwright, Page

from .base import BaseCrawler, PropertyData

PETERPAN_URLS = [
    "https://www.peterpan.co.kr",
    "http://www.peterpan.co.kr",
]


class PeterpanCrawler(BaseCrawler):
    """Crawler for peterpan.co.kr (피터팬의 좋은 방 구해요)."""

    BASE_URL = "https://www.peterpan.co.kr"

    async def crawl(self, condition: dict) -> list[PropertyData]:
        region = condition.get('region', '강남구')
        transaction_type = condition.get('transaction_type', 'monthly')

        async with async_playwright() as p:
            browser = await p.chromium.launch(
                headless=True,
                args=['--no-sandbox', '--disable-dev-shm-usage'],
            )
            context = await browser.new_context(
                user_agent=self.get_random_user_agent(),
                viewport={'width': 1280, 'height': 800},
                locale='ko-KR',
                timezone_id='Asia/Seoul',
            )
            await context.add_init_script(
                "Object.defineProperty(navigator, 'webdriver', { get: () => undefined });"
            )
            page = await context.new_page()

            # Find a working URL
            working_url = await self._find_working_url(page)
            if not working_url:
                logger.warning("PeterPan: site is currently unreachable, skipping")
                await browser.close()
                return []

            all_properties: list[PropertyData] = []
            captured_api: list[dict] = []

            async def handle_response(response):
                url = response.url
                ct = response.headers.get('content-type', '')
                if 'json' in ct and response.status == 200:
                    try:
                        data = await response.json()
                        data_str = json.dumps(data, ensure_ascii=False)
                        if any(k in data_str for k in ['room', 'price', 'deposit', 'rent', 'area', 'floor']):
                            captured_api.append({'url': url, 'data': data})
                    except Exception:
                        pass

            page.on('response', handle_response)

            try:
                await page.goto(f"{working_url}/room/list", wait_until='domcontentloaded', timeout=30000)
                await self.random_delay(2.0, 3.0)

                await self._apply_filters(page, region, transaction_type, condition)
                await self.random_delay(2.0, 3.0)

                # Try to parse from captured API responses
                for call in captured_api:
                    props = self._parse_api_response(call['data'], transaction_type)
                    all_properties.extend(props)

                # If no API data, parse the DOM
                if not all_properties:
                    dom_props = await self._extract_from_dom(page, transaction_type)
                    all_properties.extend(dom_props)

                # Paginate up to 3 pages
                for _ in range(2):
                    if not await self._go_next_page(page):
                        break
                    await self.random_delay(1.5, 2.5)

                    for call in captured_api:
                        props = self._parse_api_response(call['data'], transaction_type)
                        all_properties.extend(props)
                    captured_api.clear()

                    if not all_properties:
                        dom_props = await self._extract_from_dom(page, transaction_type)
                        all_properties.extend(dom_props)

            except Exception as e:
                logger.error(f"PeterPan crawl failed: {e}")
            finally:
                await browser.close()

        deduped = self.deduplicate(all_properties)
        logger.info(f"PeterPan: found {len(deduped)} unique properties for '{region}'")
        return deduped

    async def _find_working_url(self, page: Page) -> Optional[str]:
        """Try each base URL and return the first that responds."""
        for base_url in PETERPAN_URLS:
            try:
                response = await page.goto(base_url, wait_until='domcontentloaded', timeout=10000)
                if response and response.status < 500:
                    self.BASE_URL = base_url
                    return base_url
            except Exception:
                continue
        return None

    async def _apply_filters(self, page: Page, region: str, transaction_type: str, condition: dict):
        """Apply search filters on the listing page."""
        try:
            search_selectors = [
                'input[placeholder*="지역"]',
                'input[placeholder*="동"]',
                'input[placeholder*="주소"]',
                'input[placeholder*="검색"]',
                '#search-input',
                '.search-bar input',
            ]
            search_input = None
            for sel in search_selectors:
                try:
                    el = await page.wait_for_selector(sel, timeout=3000)
                    if el:
                        search_input = el
                        break
                except Exception:
                    continue

            if search_input:
                await search_input.fill(region)
                await self.random_delay(0.5, 1.0)
                await page.keyboard.press('Enter')
                await self.random_delay(1.5, 2.5)

            tx_map = {'monthly': '월세', 'jeonse': '전세', 'sale': '매매'}
            tx_label = tx_map.get(transaction_type, '월세')

            for sel in [
                f'button:has-text("{tx_label}")',
                f'label:has-text("{tx_label}")',
                f'.tab-item:has-text("{tx_label}")',
            ]:
                try:
                    btn = await page.query_selector(sel)
                    if btn:
                        await btn.click()
                        await self.random_delay(0.8, 1.5)
                        break
                except Exception:
                    continue
        except Exception as e:
            logger.warning(f"PeterPan filter error: {e}")

    def _parse_api_response(self, data: dict, transaction_type: str) -> list[PropertyData]:
        """Parse API response JSON for property listings."""
        properties = []
        try:
            items = (
                data.get('data', {}).get('rooms', [])
                or data.get('rooms', [])
                or data.get('items', [])
                or data.get('result', [])
                or (data if isinstance(data, list) else [])
            )

            for item in items[:50]:
                if not isinstance(item, dict):
                    continue
                prop = self._parse_api_item(item, transaction_type)
                if prop:
                    properties.append(prop)
        except Exception as e:
            logger.debug(f"PeterPan API parse error: {e}")
        return properties

    def _parse_api_item(self, item: dict, transaction_type: str) -> Optional[PropertyData]:
        try:
            room_id = str(item.get('id', '') or item.get('room_id', ''))
            title = item.get('title', '') or item.get('name', '') or '피터팬 매물'

            tx_raw = str(item.get('transaction_type', '') or item.get('trade_type', '')).lower()
            if '월세' in tx_raw or 'monthly' in tx_raw:
                tx_type = 'monthly'
            elif '전세' in tx_raw or 'jeonse' in tx_raw:
                tx_type = 'jeonse'
            elif '매매' in tx_raw or 'sale' in tx_raw:
                tx_type = 'sale'
            else:
                tx_type = transaction_type

            deposit = int(item.get('deposit', 0) or item.get('보증금', 0) or 0)
            monthly = int(item.get('rent', 0) or item.get('monthly_rent', 0) or item.get('월세', 0) or 0)
            price = int(item.get('price', 0) or deposit or 0)

            area = float(item.get('area', 0) or item.get('전용면적', 0) or 0)
            floor = int(item.get('floor', 0) or 0)
            total_floors = item.get('total_floors') or item.get('총층수')

            address = str(item.get('address', '') or item.get('location', '') or '')
            description = str(item.get('description', '') or item.get('memo', '') or '')

            url = item.get('url', '') or item.get('link', '')
            if not url and room_id:
                url = f"{self.BASE_URL}/room/{room_id}"
            if not url:
                url = self.BASE_URL

            images = []
            img = item.get('thumbnail', '') or item.get('image', '')
            if img:
                images = [img]

            return PropertyData(
                source='peterpan',
                title=title[:100],
                price=price,
                deposit=deposit if tx_type == 'monthly' else None,
                monthly_rent=monthly if tx_type == 'monthly' else None,
                area=area,
                floor=floor,
                total_floors=int(total_floors) if total_floors else None,
                address=address[:100],
                description=description[:200],
                url=url,
                images=images,
                transaction_type=tx_type,
            )
        except Exception as e:
            logger.debug(f"PeterPan item parse error: {e}")
            return None

    async def _extract_from_dom(self, page: Page, transaction_type: str) -> list[PropertyData]:
        """Extract property listings from DOM when API interception fails."""
        properties = []

        selectors = [
            '.room-list-item',
            '.room-card',
            '[class*="RoomItem"]',
            '[class*="room-item"]',
            'article.room',
            '.list-item',
            '[data-cy="room-card"]',
            'li[class*="room"]',
        ]

        items = []
        for sel in selectors:
            try:
                await page.wait_for_selector(sel, timeout=5000)
                items = await page.query_selector_all(sel)
                if items:
                    logger.debug(f"PeterPan DOM: found {len(items)} items with '{sel}'")
                    break
            except Exception:
                continue

        for item in items[:50]:
            try:
                link = await item.query_selector('a')
                url = ''
                if link:
                    href = await link.get_attribute('href') or ''
                    url = href if href.startswith('http') else f"{self.BASE_URL}{href}"

                if not url:
                    continue

                text = await item.inner_text()
                lines = [l.strip() for l in text.split('\n') if l.strip()]
                if not lines:
                    continue

                title = lines[0]
                price_raw = ''
                area_raw = ''
                floor_raw = ''
                address_raw = ''
                description = ''

                for line in lines[1:]:
                    if re.search(r'\d+억|\d+만?/\d+만?|\d+만원', line) and not price_raw:
                        price_raw = line
                    elif re.search(r'\d+\.?\d*\s*(m²|평)', line) and not area_raw:
                        area_raw = line
                    elif re.search(r'\d+층', line) and not floor_raw:
                        floor_raw = line
                    elif re.search(r'[가-힣]+[구동로길]\s', line) and not address_raw:
                        address_raw = line
                    elif len(line) > 10 and not description:
                        description = line

                # Try dedicated elements
                price_el = await item.query_selector('[class*="price"], [class*="Price"]')
                if price_el:
                    price_raw = await price_el.inner_text()

                area_el = await item.query_selector('[class*="area"], [class*="Area"]')
                if area_el:
                    area_raw = await area_el.inner_text()

                title_el = await item.query_selector('h2, h3, [class*="title"], [class*="Title"]')
                if title_el:
                    t = await title_el.inner_text()
                    if t.strip():
                        title = t.strip()

                price, monthly_rent, tx_type = (
                    self.parse_price_string(price_raw) if price_raw else (0, None, transaction_type)
                )
                area = self.parse_area(area_raw) if area_raw else 0.0
                floor, total_floors = self.parse_floor(floor_raw) if floor_raw else (0, None)

                images = []
                for img_el in (await item.query_selector_all('img'))[:3]:
                    src = await img_el.get_attribute('src') or await img_el.get_attribute('data-src') or ''
                    if src and src.startswith('http') and not src.endswith('.svg'):
                        images.append(src)

                properties.append(PropertyData(
                    source='peterpan',
                    title=title or '피터팬 매물',
                    price=price,
                    deposit=price if tx_type == 'monthly' else None,
                    monthly_rent=monthly_rent,
                    area=area,
                    floor=floor,
                    total_floors=total_floors,
                    address=address_raw,
                    description=description,
                    url=url,
                    images=images,
                    transaction_type=tx_type,
                ))
            except Exception as e:
                logger.debug(f"PeterPan DOM item error: {e}")
                continue

        return properties

    async def _go_next_page(self, page: Page) -> bool:
        for sel in [
            'a[aria-label="다음"]',
            'button[aria-label="다음"]',
            '.pagination .next:not(.disabled)',
            '[data-cy="pagination-next"]',
        ]:
            try:
                btn = await page.query_selector(sel)
                if btn:
                    disabled = await btn.get_attribute('disabled')
                    cls = await btn.get_attribute('class') or ''
                    if not disabled and 'disabled' not in cls:
                        await btn.click()
                        await self.random_delay(1.5, 2.5)
                        return True
            except Exception:
                continue
        return False
