import asyncio
import re
import json
from typing import Optional
from loguru import logger
from playwright.async_api import async_playwright, Page

from .base import BaseCrawler, PropertyData

# Coordinates for major Korean regions (lat, lon)
REGION_COORDS: dict[str, tuple[float, float]] = {
    # Seoul districts
    '강남구': (37.4979, 127.0276), '강남': (37.4979, 127.0276),
    '역삼동': (37.4985, 127.0276), '역삼': (37.4985, 127.0276),
    '서초구': (37.4836, 127.0327), '서초': (37.4836, 127.0327),
    '반포동': (37.5043, 126.9988), '방배동': (37.4817, 126.9997),
    '송파구': (37.5145, 127.1059), '잠실': (37.5130, 127.1000),
    '강동구': (37.5301, 127.1238),
    '마포구': (37.5567, 126.9084), '마포': (37.5567, 126.9084),
    '홍대': (37.5571, 126.9248), '합정': (37.5498, 126.9141),
    '용산구': (37.5321, 126.9906), '이태원': (37.5345, 126.9946),
    '종로구': (37.5735, 126.9765), '종로': (37.5735, 126.9765),
    '중구': (37.5640, 126.9976),
    '성동구': (37.5633, 127.0369), '성수동': (37.5446, 127.0566),
    '광진구': (37.5385, 127.0823), '건대입구': (37.5403, 127.0699),
    '동대문구': (37.5744, 127.0404),
    '중랑구': (37.6067, 127.0927),
    '성북구': (37.5896, 127.0167),
    '강북구': (37.6397, 127.0256),
    '도봉구': (37.6688, 127.0471), '쌍문동': (37.6534, 127.0344), '창동': (37.6536, 127.0470),
    '노원구': (37.6543, 127.0568),
    '중계동': (37.6447, 127.0760), '상계동': (37.6722, 127.0670),
    '하계동': (37.6394, 127.0689), '월계동': (37.6261, 127.0633),
    '공릉동': (37.6235, 127.0747),
    '은평구': (37.6027, 126.9293),
    '서대문구': (37.5791, 126.9368), '신촌': (37.5593, 126.9368),
    '양천구': (37.5170, 126.8664), '목동': (37.5253, 126.8753),
    '강서구': (37.5509, 126.8495),
    '구로구': (37.4954, 126.8874),
    '금천구': (37.4567, 126.8956),
    '영등포구': (37.5264, 126.8964), '여의도': (37.5216, 126.9244),
    '동작구': (37.5122, 126.9393),
    '관악구': (37.4784, 126.9515), '신림': (37.4848, 126.9291),
    # Gyeonggi-do
    '수원': (37.2636, 127.0286),
    '성남': (37.4196, 127.1269), '분당': (37.3793, 127.1178),
    '판교': (37.3946, 127.1114),
    '용인': (37.2412, 127.1775),
    '안양': (37.3943, 126.9568), '평촌': (37.3930, 126.9553),
    '부천': (37.5035, 126.7660),
    '광명': (37.4784, 126.8663),
    '고양': (37.6584, 126.8320), '일산': (37.6762, 126.7697),
    '파주': (37.7599, 126.7800),
    '의정부': (37.7385, 127.0439),
    '남양주': (37.6360, 127.2163),
    '하남': (37.5396, 127.2148),
    '과천': (37.4291, 126.9877),
    '안산': (37.3219, 126.8311),
    '시흥': (37.3800, 126.8030),
    '광주': (37.4293, 127.2550),
    '인천': (37.4563, 126.7052),
}


class NaverCrawler(BaseCrawler):
    """Crawler for new.land.naver.com (네이버 부동산)."""

    BASE_URL = "https://new.land.naver.com"
    ARTICLE_API = "https://new.land.naver.com/api/articles"
    SEARCH_API = "https://new.land.naver.com/api/search"

    TRADE_TYPE_MAP = {
        'monthly': 'B2',
        'jeonse': 'B1',
        'sale': 'A1',
    }

    async def crawl(self, condition: dict) -> list[PropertyData]:
        region = condition.get('region', '강남구')
        transaction_type = condition.get('transaction_type', 'monthly')
        trade_type = self.TRADE_TYPE_MAP.get(transaction_type, 'B2')

        # Stash the requested region so parsers can use it as address fallback
        # (Naver's API doesn't return human-readable addresses on listing rows.)
        self._region_label = region

        all_properties: list[PropertyData] = []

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
                extra_http_headers={
                    'Accept-Language': 'ko-KR,ko;q=0.9',
                },
            )

            page = await context.new_page()
            article_data: list[dict] = []
            complex_data: list[list] = []

            async def handle_response(response):
                url = response.url
                if response.status != 200:
                    return
                try:
                    if '/api/articles' in url and '/complex/' not in url:
                        data = await response.json()
                        if data and data.get('articleList'):
                            article_data.append(data)
                    elif '/api/complexes/single-markers' in url:
                        data = await response.json()
                        if isinstance(data, list) and data:
                            complex_data.append(data)
                except Exception:
                    pass

            page.on('response', handle_response)

            target_lat: float = 0.0
            target_lon: float = 0.0
            try:
                lat, lon = await self._get_region_coords(page, region)
                target_lat, target_lon = lat, lon
                logger.info(f"Naver: using coords ({lat}, {lon}) for region '{region}'")

                # 매매: complexes URL with apartments. 월세/전세: rooms URL.
                if transaction_type == 'sale':
                    path_segment = 'complexes'
                    real_estate = 'APT:ABYG:JGC'
                    extra_aa = ''
                    zoom = 15
                else:
                    path_segment = 'rooms'
                    real_estate = 'OPST:OR:VL:DDDGG'
                    extra_aa = '&aa=SMALLSPCRENT'
                    zoom = 16

                url = (
                    f"{self.BASE_URL}/{path_segment}"
                    f"?ms={lat},{lon},{zoom}"
                    f"&a={real_estate}"
                    f"&b={trade_type}"
                    f"&e=RETAIL"
                    f"{extra_aa}"
                )
                await page.goto(url, wait_until='domcontentloaded', timeout=40000)

                # Poll until we capture markers/articles within the target lat/lon range.
                # The site loads its default map view first, then pans to the URL coords;
                # the second batch of API calls is for our actual target area.
                for _ in range(20):
                    await asyncio.sleep(1.0)
                    has_target = False
                    if transaction_type == 'sale':
                        for markers in complex_data:
                            for m in markers:
                                try:
                                    if abs(float(m.get('latitude', 0)) - lat) <= 0.025 and \
                                       abs(float(m.get('longitude', 0)) - lon) <= 0.035:
                                        has_target = True
                                        break
                                except Exception:
                                    pass
                            if has_target:
                                break
                    else:
                        # For rentals we trust article responses to be in-area
                        if article_data:
                            has_target = True
                    if has_target:
                        break

            except Exception as e:
                logger.error(f"Naver crawl failed: {e}")
            finally:
                await browser.close()

        for data in article_data:
            for article in data.get('articleList', []):
                prop = self._parse_article(article, transaction_type)
                if prop:
                    all_properties.append(prop)

        for markers in complex_data:
            for marker in markers:
                # Filter markers far from target coords (rough degree-based; ~0.03° ≈ 3km)
                try:
                    mlat = float(marker.get('latitude', 0) or 0)
                    mlon = float(marker.get('longitude', 0) or 0)
                    if target_lat and target_lon:
                        if abs(mlat - target_lat) > 0.03 or abs(mlon - target_lon) > 0.04:
                            continue
                except Exception:
                    pass
                prop = self._parse_complex_marker(marker, transaction_type)
                if prop:
                    all_properties.append(prop)

        deduped = self.deduplicate(all_properties)
        logger.info(f"Naver: found {len(deduped)} unique properties for '{region}'")
        return deduped

    async def _get_region_coords(self, page: Page, region: str) -> tuple[float, float]:
        """Get (lat, lon) coordinates for a region name.

        Match the most specific token first (typically the last word — 동 > 구 > 시),
        so 'A B C' tries C before B. This avoids a parent district swallowing the child.
        """
        region_stripped = region.strip()
        tokens = region_stripped.split()
        # Try tokens from most specific (last) to least specific (first)
        for token in reversed(tokens):
            if token in REGION_COORDS:
                return REGION_COORDS[token]
        # Fall back to substring match against the whole string
        for key, coords in REGION_COORDS.items():
            if key in region_stripped:
                return coords

        # Try the search API via page request
        try:
            encoded = region_stripped.replace(' ', '%20')
            resp = await page.request.get(
                f"{self.SEARCH_API}?keyword={encoded}",
                headers={'Referer': self.BASE_URL, 'Accept': 'application/json'},
            )
            if resp.ok:
                data = await resp.json()
                items = data if isinstance(data, list) else data.get('items', data.get('result', []))
                if isinstance(items, list) and items:
                    first = items[0]
                    lat = float(first.get('lat', 0) or first.get('latitude', 0) or 0)
                    lon = float(first.get('lon', 0) or first.get('longitude', 0) or 0)
                    if lat and lon:
                        return (lat, lon)
        except Exception as e:
            logger.debug(f"Naver region search failed: {e}")

        # Default to Seoul center
        logger.warning(f"Naver: unknown region '{region}', defaulting to Seoul center")
        return (37.5665, 126.9780)

    def _parse_article(self, article: dict, transaction_type: str) -> Optional[PropertyData]:
        try:
            article_no = article.get('articleNo', '')
            title = (
                article.get('articleName', '')
                or article.get('buildingName', '')
                or '네이버 매물'
            )

            trade_code = article.get('tradeTypeCode', '')
            trade_name = article.get('tradeTypeName', '')
            if '월세' in trade_name or trade_code == 'B2':
                tx_type = 'monthly'
            elif '전세' in trade_name or trade_code == 'B1':
                tx_type = 'jeonse'
            elif '매매' in trade_name or trade_code == 'A1':
                tx_type = 'sale'
            else:
                tx_type = transaction_type

            # Parse prices (in 만원, may have commas)
            deal_or_warrant = article.get('dealOrWarrantPrc', '') or ''
            rent_prc = article.get('rentPrc', '') or ''

            deposit = self._parse_price(deal_or_warrant)
            monthly_rent = self._parse_price(rent_prc) if rent_prc else None
            price = deposit

            area = float(article.get('area1', 0) or 0)

            floor_info = article.get('floorInfo', '') or ''
            floor, total_floors = self.parse_floor(floor_info) if floor_info else (0, None)

            description = article.get('articleFeatureDesc', '') or ''
            feature_tags = article.get('tagList', [])
            if feature_tags:
                tags_str = ', '.join(feature_tags[:5])
                description = f"{description} [{tags_str}]" if description else f"[{tags_str}]"

            # Build article URL
            cp_url = article.get('cpPcArticleUrl', '') or ''
            if cp_url:
                url = cp_url
            elif article_no:
                url = f"{self.BASE_URL}/rooms/{article_no}"
            else:
                url = self.BASE_URL

            # Use coordinates as partial address indicator
            lat = article.get('latitude', '')
            lon = article.get('longitude', '')
            address = article.get('detailAddress', '') or ''
            region_label = getattr(self, '_region_label', '')
            if not address:
                area_name = article.get('areaName', '') or ''
                address = f"{region_label} {area_name}".strip() if region_label else area_name
            elif region_label and region_label.split()[-1] not in address:
                address = f"{region_label} {address}"

            return PropertyData(
                source='naver',
                title=title,
                price=price,
                deposit=deposit if tx_type == 'monthly' else None,
                monthly_rent=monthly_rent,
                area=area,
                floor=floor,
                total_floors=total_floors,
                address=address,
                description=description[:200] if description else '',
                url=url,
                images=[],
                transaction_type=tx_type,
            )
        except Exception as e:
            logger.debug(f"Naver article parse error: {e}")
            return None

    def _parse_complex_marker(self, marker: dict, transaction_type: str) -> Optional[PropertyData]:
        """Parse a single complex marker (aggregate listing for an apartment building)."""
        try:
            if marker.get('markerType') != 'COMPLEX':
                return None

            complex_no = str(marker.get('markerId', '') or marker.get('complexNo', ''))
            name = marker.get('complexName', '') or '네이버 단지'

            tx = transaction_type
            if tx == 'sale':
                count = int(marker.get('dealCount', 0) or 0)
                min_price = int(marker.get('minDealPrice', 0) or 0)
                max_price = int(marker.get('maxDealPrice', 0) or 0)
            elif tx == 'jeonse':
                count = int(marker.get('leaseCount', 0) or 0)
                min_price = int(marker.get('minLeasePrice', 0) or 0)
                max_price = int(marker.get('maxLeasePrice', 0) or 0)
            else:
                count = int(marker.get('rentCount', 0) or 0)
                min_price = int(marker.get('minRentPrice', 0) or 0)
                max_price = int(marker.get('maxRentPrice', 0) or 0)

            if count <= 0:
                return None

            price = min_price or max_price
            area = float(marker.get('representativeArea', 0) or marker.get('minArea', 0) or 0)

            ymd = str(marker.get('completionYearMonth', '') or '')
            year_str = f" · 준공 {ymd[:4]}" if len(ymd) >= 4 else ''
            household = marker.get('totalHouseholdCount', 0) or 0
            description_parts = [
                f"{count}개 매물",
                f"{household}세대" if household else '',
                year_str.strip(' ·'),
            ]
            if min_price and max_price and min_price != max_price:
                description_parts.append(f"가격대 {self._fmt_price(min_price)}~{self._fmt_price(max_price)}")
            description = ' · '.join(p for p in description_parts if p)

            url = f"{self.BASE_URL}/complexes/{complex_no}" if complex_no else self.BASE_URL

            region_label = getattr(self, '_region_label', '')

            return PropertyData(
                source='naver',
                title=name,
                price=price,
                deposit=None,
                monthly_rent=None,
                area=area,
                floor=0,
                total_floors=None,
                address=region_label,
                description=description[:200],
                url=url,
                images=[],
                transaction_type=tx,
            )
        except Exception as e:
            logger.debug(f"Naver complex parse error: {e}")
            return None

    @staticmethod
    def _fmt_price(amount: int) -> str:
        """Format 만원 amount as Korean string (e.g., 65000 → '6억5천')."""
        if amount <= 0:
            return '0'
        eok = amount // 10000
        man = amount % 10000
        chunman = man // 1000
        if eok and chunman:
            return f"{eok}억{chunman}천"
        if eok:
            return f"{eok}억"
        return f"{man}만"

    @staticmethod
    def _parse_price(price_str: str) -> int:
        """Parse Naver price string like '1,000' to 만원 integer."""
        if not price_str:
            return 0
        cleaned = str(price_str).replace(',', '').strip()
        try:
            return int(cleaned)
        except ValueError:
            return 0
