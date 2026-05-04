from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Optional
import random
import asyncio


@dataclass
class PropertyData:
    source: str
    title: str
    price: int          # 만원
    deposit: Optional[int] = None
    monthly_rent: Optional[int] = None
    area: float = 0.0   # m²
    floor: int = 0
    total_floors: Optional[int] = None
    address: str = ""
    description: str = ""
    url: str = ""
    images: list = field(default_factory=list)
    transaction_type: str = "sale"  # sale/jeonse/monthly


class BaseCrawler(ABC):
    """Abstract base class for all real estate crawlers."""

    # Common user agents for rotation
    USER_AGENTS = [
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15",
    ]

    def get_random_user_agent(self) -> str:
        return random.choice(self.USER_AGENTS)

    async def random_delay(self, min_s: float = 1.0, max_s: float = 3.0):
        """Add a realistic random delay between requests."""
        delay = random.uniform(min_s, max_s)
        await asyncio.sleep(delay)

    @abstractmethod
    async def crawl(self, condition: dict) -> list[PropertyData]:
        """Crawl listings based on the given search condition."""
        pass

    def deduplicate(self, properties: list[PropertyData]) -> list[PropertyData]:
        """Remove duplicate properties by (source, url) key."""
        seen = set()
        result = []
        for p in properties:
            key = f"{p.source}:{p.url}"
            if key not in seen:
                seen.add(key)
                result.append(p)
        return result

    def parse_price_string(self, price_str: str) -> tuple[int, Optional[int], str]:
        """
        Parse Korean price strings.
        Returns (price, monthly_rent, transaction_type)

        Examples:
          "500/50" -> deposit=500, monthly_rent=50, type=monthly
          "1억 2000" -> price=12000, type=jeonse or sale
          "보증금 500 / 월세 50" -> deposit=500, monthly_rent=50, type=monthly
        """
        import re
        price_str = price_str.strip().replace(',', '').replace(' ', '')

        # Monthly rent format: "500/50" or "500만/50만"
        slash_match = re.match(r'^(\d+)만?/(\d+)만?$', price_str)
        if slash_match:
            deposit = int(slash_match.group(1))
            rent = int(slash_match.group(2))
            return deposit, rent, 'monthly'

        # Contains 억
        eok_match = re.match(r'^(\d+)억(\d+)?만?$', price_str)
        if eok_match:
            eok = int(eok_match.group(1)) * 10000
            man = int(eok_match.group(2) or 0)
            return eok + man, None, 'sale'

        # Pure 만원
        man_match = re.match(r'^(\d+)만?$', price_str)
        if man_match:
            return int(man_match.group(1)), None, 'jeonse'

        return 0, None, 'sale'

    def parse_area(self, area_str: str) -> float:
        """Parse area string like '33.0m²' or '33평' to m²."""
        import re
        area_str = area_str.strip().replace(',', '')

        # m² format
        m2_match = re.match(r'([\d.]+)\s*m²?', area_str)
        if m2_match:
            return float(m2_match.group(1))

        # 평 format -> convert to m²
        pyeong_match = re.match(r'([\d.]+)\s*평', area_str)
        if pyeong_match:
            return round(float(pyeong_match.group(1)) / 0.3025, 2)

        # Just a number
        num_match = re.match(r'([\d.]+)', area_str)
        if num_match:
            return float(num_match.group(1))

        return 0.0

    def parse_floor(self, floor_str: str) -> tuple[int, Optional[int]]:
        """
        Parse floor string like '3층/10층' or '3층'.
        Returns (floor, total_floors).
        """
        import re
        floor_str = floor_str.strip()

        # "3층/10층" or "3/10"
        multi_match = re.match(r'(\d+)층?[/,](\d+)층?', floor_str)
        if multi_match:
            return int(multi_match.group(1)), int(multi_match.group(2))

        # "3층"
        single_match = re.match(r'(\d+)층?', floor_str)
        if single_match:
            return int(single_match.group(1)), None

        return 0, None
