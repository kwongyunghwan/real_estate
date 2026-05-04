import asyncio
import json
from typing import Optional
from loguru import logger
from playwright.async_api import async_playwright, Page

from .base import BaseCrawler, PropertyData


class ZigbangCrawler(BaseCrawler):
    BASE_URL = "https://www.zigbang.com"
    ITEMS_LIST_URL = "https://apis.zigbang.com/house/property/v1/items/list"
    ITEMS_ONEROOM_URL = "https://apis.zigbang.com/house/property/v1/items/onerooms"
    SEARCH_URL = "https://apis.zigbang.com/v2/search"

    SERVICE_TYPE_MAP = {
        'monthly': '원룸',
        'jeonse': '원룸',
        'sale': '아파트',
    }

    async def crawl(self, condition: dict) -> list[PropertyData]:
        region = condition.get('region', '강남구')
        transaction_type = condition.get('transaction_type', 'monthly')

        all_properties: list[PropertyData] = []

        async with async_playwright() as p:
            browser = await p.chromium.launch(
                headless=True,
                args=['--no-sandbox', '--disable-blink-features=AutomationControlled'],
            )
            context = await browser.new_context(
                user_agent=self.get_random_user_agent(),
                viewport={'width': 1366, 'height': 768},
                locale='ko-KR',
                timezone_id='Asia/Seoul',
            )
            await context.add_init_script(
                "Object.defineProperty(navigator, 'webdriver', { get: () => undefined });"
            )

            page = await context.new_page()

            # items/list POST 응답 캡처
            captured_items: list[dict] = []
            items_list_url = self.ITEMS_LIST_URL

            async def handle_response(response):
                if items_list_url in response.url and response.status == 200:
                    try:
                        data = await response.json()
                        items = data.get('items', [])
                        captured_items.extend(items)
                        logger.debug(f"Captured {len(items)} items from items/list")
                    except Exception as e:
                        logger.debug(f"Failed to parse items/list: {e}")

            page.on('response', handle_response)

            try:
                # 1단계: 검색 API로 지역 좌표 확보
                service_type = self.SERVICE_TYPE_MAP.get(transaction_type, '원룸')
                search_url = (
                    f"{self.SEARCH_URL}?leaseYn=N&os=web"
                    f"&q={region}&serviceType={service_type}"
                )
                search_resp = await page.request.get(
                    search_url,
                    headers={'Accept': 'application/json'},
                )
                lat, lng = 37.5174, 127.0473  # 강남구 기본값
                if search_resp.ok:
                    search_data = await search_resp.json()
                    items = search_data.get('items', [])
                    if items:
                        lat = items[0].get('lat', lat)
                        lng = items[0].get('lng', lng)
                        logger.debug(f"Region '{region}' → lat={lat}, lng={lng}")

                # 2단계: 지역 URL로 페이지 이동 (geohash 자동 생성)
                page_url = f"{self.BASE_URL}/home/oneroom"
                if transaction_type == 'sale':
                    page_url = f"{self.BASE_URL}/home/apt"
                await page.goto(page_url, wait_until='domcontentloaded', timeout=30000)
                await self.random_delay(1.5, 2.5)

                # 3단계: 검색창에 지역 입력
                search_selectors = [
                    'input[placeholder*="지역"]',
                    'input[placeholder*="동/역"]',
                    'input[placeholder*="검색"]',
                    'input[type="search"]',
                    'input[class*="search"]',
                ]
                for sel in search_selectors:
                    try:
                        inp = await page.wait_for_selector(sel, timeout=3000)
                        if inp:
                            await inp.click()
                            await self.random_delay(0.3, 0.6)
                            await inp.fill(region)
                            await self.random_delay(0.8, 1.5)
                            # 자동완성 첫 번째 항목 클릭
                            for ac_sel in [
                                '[class*="AutoComplete"] li:first-child',
                                '[class*="autocomplete"] li:first-child',
                                '[class*="suggest"] li:first-child',
                                '[role="option"]:first-child',
                            ]:
                                try:
                                    ac = await page.wait_for_selector(ac_sel, timeout=2000)
                                    if ac:
                                        await ac.click()
                                        break
                                except Exception:
                                    pass
                            else:
                                await page.keyboard.press('Enter')
                            await self.random_delay(2.0, 3.5)
                            break
                    except Exception:
                        continue

                # items/list 응답 대기 (최대 8초)
                for _ in range(8):
                    if captured_items:
                        break
                    await asyncio.sleep(1)

                # 4단계: 인터셉트된 데이터 없으면 직접 onerooms API 호출
                if not captured_items:
                    logger.info("items/list 캡처 실패 → onerooms API 직접 시도")
                    captured_items = await self._fetch_via_onerooms_api(page, lat, lng, transaction_type, condition)

            except Exception as e:
                logger.error(f"Zigbang crawl error: {e}")
            finally:
                await browser.close()

        # 파싱
        for item in captured_items:
            prop = self._parse_item(item, transaction_type)
            if prop:
                all_properties.append(prop)

        deduped = self.deduplicate(all_properties)
        logger.info(f"Zigbang: '{region}' → {len(deduped)}개 수집")
        return deduped

    async def _fetch_via_onerooms_api(
        self, page: Page, lat: float, lng: float, transaction_type: str, condition: dict
    ) -> list[dict]:
        """onerooms geohash API → items/list POST 직접 호출"""
        items = []
        try:
            deposit_min = condition.get('min_price', 0) or 0
            rent_min = 0

            geo_url = (
                f"{self.ITEMS_ONEROOM_URL}"
                f"?lat={lat}&lng={lng}&depositMin={deposit_min}&rentMin={rent_min}"
            )
            geo_resp = await page.request.get(geo_url, headers={'Accept': 'application/json'})
            if not geo_resp.ok:
                return items

            geo_data = await geo_resp.json()
            item_ids = [str(i['id']) for i in geo_data.get('items', [])[:100]]
            if not item_ids:
                return items

            logger.debug(f"onerooms API → {len(item_ids)}개 ID 확보")

            # items/list POST
            for chunk_start in range(0, len(item_ids), 30):
                chunk = item_ids[chunk_start:chunk_start + 30]
                list_resp = await page.request.post(
                    self.ITEMS_LIST_URL,
                    headers={'Content-Type': 'application/json', 'Accept': 'application/json'},
                    data=json.dumps({'itemIds': chunk, 'serviceType': 'oneroom'}),
                )
                if list_resp.ok:
                    data = await list_resp.json()
                    items.extend(data.get('items', []))
                await asyncio.sleep(0.5)

        except Exception as e:
            logger.warning(f"onerooms API fallback failed: {e}")
        return items

    def _parse_item(self, item: dict, default_tx_type: str) -> Optional[PropertyData]:
        try:
            item_id = item.get('item_id') or item.get('id', '')
            if not item_id:
                return None

            sales_type = item.get('sales_type', '') or ''
            if '월세' in sales_type:
                tx_type = 'monthly'
            elif '전세' in sales_type:
                tx_type = 'jeonse'
            elif '매매' in sales_type:
                tx_type = 'sale'
            else:
                tx_type = default_tx_type

            deposit = int(item.get('deposit', 0) or 0)
            rent = int(item.get('rent', 0) or 0)
            price = deposit  # 보증금을 대표가격으로

            # 면적
            size_info = item.get('전용면적') or {}
            area = float(size_info.get('m2', 0) if isinstance(size_info, dict) else 0)
            if not area:
                area = float(item.get('size_m2', 0) or 0)

            # 층수
            floor_raw = str(item.get('floor', '0') or '0')
            try:
                floor = int(floor_raw.replace('층', '').strip())
            except Exception:
                floor = 0

            address = item.get('address', '') or item.get('address1', '') or ''
            title = item.get('title', '') or item.get('room_type_title', '') or f"직방 {sales_type}"
            description = item.get('memo', '') or ''

            images = []
            thumb = item.get('images_thumbnail', '')
            if thumb:
                images.append(thumb)

            url = f"https://www.zigbang.com/home/oneroom/{item_id}"

            return PropertyData(
                source='zigbang',
                title=title,
                price=price,
                deposit=deposit if tx_type == 'monthly' else None,
                monthly_rent=rent if tx_type == 'monthly' else None,
                area=area,
                floor=floor,
                address=address,
                description=description,
                url=url,
                images=images,
                transaction_type=tx_type,
            )
        except Exception as e:
            logger.debug(f"parse_item error: {e}")
            return None
