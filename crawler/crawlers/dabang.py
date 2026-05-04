import asyncio
import re
from typing import Optional
from loguru import logger
from playwright.async_api import async_playwright

from .base import BaseCrawler, PropertyData
from .naver import REGION_COORDS  # reuse the region → coord mapping


class DabangCrawler(BaseCrawler):
    """Crawler for dabangapp.com (다방).

    다방 is rent-focused: 월세/전세 listings for 원룸/투룸/오피스텔/아파트.
    매매(sale) is not supported by 다방, so a sale request returns no results.
    """

    BASE_URL = "https://www.dabangapp.com"

    SELLING_TYPE_MAP = {
        'monthly': 'MONTHLY_RENT',
        'jeonse': 'LEASE',
        'sale': 'TRADE',
    }

    async def crawl(self, condition: dict) -> list[PropertyData]:
        region = condition.get('region', '강남구')
        transaction_type = condition.get('transaction_type', 'monthly')

        if transaction_type == 'sale':
            logger.info("Dabang: 매매는 다방에서 지원하지 않습니다. 빈 결과 반환.")
            return []

        lat, lon = self._region_coords(region)
        logger.info(f"Dabang: using coords ({lat}, {lon}) for region '{region}'")

        all_properties: list[PropertyData] = []
        captured_rooms: list[dict] = []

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
                extra_http_headers={'Accept-Language': 'ko-KR,ko;q=0.9'},
            )
            page = await context.new_page()

            async def handle_response(response):
                if response.status != 200:
                    return
                url = response.url
                if '/api/v5/room-list/category/' not in url:
                    return
                try:
                    data = await response.json()
                    result = (data or {}).get('result') or {}
                    rooms = result.get('roomList') or []
                    if rooms:
                        captured_rooms.extend(rooms)
                except Exception:
                    pass

            page.on('response', handle_response)

            try:
                # Visit each rental category for the area to maximize coverage
                paths = ['onetwo', 'officetel', 'apt', 'villa']
                for path in paths:
                    url = f"{self.BASE_URL}/map/{path}?m_lat={lat}&m_lng={lon}&m_zoom=15"
                    try:
                        await page.goto(url, wait_until='domcontentloaded', timeout=30000)
                        # Poll for room data; the map fetches after load
                        for _ in range(10):
                            await asyncio.sleep(0.8)
                            if any(r.get('randomLocation') for r in captured_rooms):
                                break
                    except Exception as e:
                        logger.debug(f"Dabang {path} navigation error: {e}")
                        continue

            except Exception as e:
                logger.error(f"Dabang crawl failed: {e}")
            finally:
                await browser.close()

        # Filter to user's transaction type (since /map/* shows both 월세 and 전세 by default)
        target_price_type = '월세' if transaction_type == 'monthly' else '전세'
        for room in captured_rooms:
            if room.get('priceTypeName') != target_price_type:
                continue
            prop = self._parse_room(room, transaction_type, region)
            if prop:
                all_properties.append(prop)

        deduped = self.deduplicate(all_properties)
        logger.info(f"Dabang: found {len(deduped)} unique properties for '{region}'")
        return deduped

    def _region_coords(self, region: str) -> tuple[float, float]:
        """Look up coordinates by most-specific token first."""
        tokens = region.strip().split()
        for token in reversed(tokens):
            if token in REGION_COORDS:
                return REGION_COORDS[token]
        for key, coords in REGION_COORDS.items():
            if key in region:
                return coords
        # Default Seoul center
        return (37.5665, 126.9780)

    def _parse_room(self, room: dict, transaction_type: str, region_label: str) -> Optional[PropertyData]:
        try:
            seq = room.get('seq')
            room_id = room.get('id', '')
            title = (
                room.get('roomTitle')
                or room.get('complexName')
                or '다방 매물'
            )

            price_type_name = room.get('priceTypeName', '') or ''
            if '월세' in price_type_name:
                tx_type = 'monthly'
            elif '전세' in price_type_name:
                tx_type = 'jeonse'
            elif '매매' in price_type_name:
                tx_type = 'sale'
            else:
                tx_type = transaction_type

            # priceTitle is typically formatted like "2000/90" (deposit/rent in 만원)
            price_title = room.get('priceTitle', '') or ''
            price, monthly_rent, deposit = self._parse_price_title(price_title, tx_type)

            # roomDesc looks like "5층, 69.05m², 관리비 12만"
            desc = room.get('roomDesc', '') or ''
            area = self._extract_area(desc)
            floor, total_floors = self._extract_floor(desc)

            complex_name = room.get('complexName', '') or ''
            dong_name = room.get('dongName', '') or ''
            address_parts = [region_label or '', dong_name, complex_name]
            address = ' '.join(p for p in address_parts if p).strip()

            description = desc[:200] if desc else ''

            images = []
            for img in (room.get('imgUrlList') or [])[:3]:
                if isinstance(img, str) and img.startswith('http'):
                    images.append(img)

            url = f"{self.BASE_URL}/room/{room_id}" if room_id else (
                f"{self.BASE_URL}/room/{seq}" if seq else self.BASE_URL
            )

            return PropertyData(
                source='dabang',
                title=str(title)[:100],
                price=price,
                deposit=deposit if tx_type == 'monthly' else None,
                monthly_rent=monthly_rent if tx_type == 'monthly' else None,
                area=area,
                floor=floor,
                total_floors=total_floors,
                address=address[:120],
                description=description,
                url=url,
                images=images,
                transaction_type=tx_type,
            )
        except Exception as e:
            logger.debug(f"Dabang room parse error: {e}")
            return None

    @staticmethod
    def _parse_price_title(price_title: str, tx_type: str) -> tuple[int, Optional[int], Optional[int]]:
        """Parse '2000/90' or '5억' or '15000' into (price, monthly_rent, deposit) — all 만원."""
        s = (price_title or '').replace(',', '').strip()
        if not s:
            return 0, None, None

        def to_manwon(part: str) -> int:
            part = part.strip()
            total = 0
            m = re.search(r'(\d+)\s*억', part)
            if m:
                total += int(m.group(1)) * 10000
                part = re.sub(r'\d+\s*억', '', part)
            m2 = re.search(r'(\d+)', part)
            if m2:
                total += int(m2.group(1))
            return total

        if '/' in s:
            parts = s.split('/', 1)
            deposit = to_manwon(parts[0])
            rent = to_manwon(parts[1])
            return deposit, rent, deposit

        amount = to_manwon(s)
        if tx_type == 'jeonse':
            return amount, None, amount
        return amount, None, None

    @staticmethod
    def _extract_area(desc: str) -> float:
        m = re.search(r'(\d+(?:\.\d+)?)\s*m²', desc)
        if m:
            try:
                return float(m.group(1))
            except ValueError:
                return 0.0
        return 0.0

    @staticmethod
    def _extract_floor(desc: str) -> tuple[int, Optional[int]]:
        m = re.search(r'(\d+)층(?:/(\d+)층)?', desc)
        if m:
            try:
                fl = int(m.group(1))
                tot = int(m.group(2)) if m.group(2) else None
                return fl, tot
            except ValueError:
                pass
        return 0, None
