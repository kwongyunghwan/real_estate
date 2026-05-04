'use client'

import { useState, useEffect } from 'react'
import { Search, ChevronDown, ChevronUp, Loader2, Repeat, BookmarkPlus, Trash2 } from 'lucide-react'
import type { SearchCondition } from '@/lib/types'

// 지역 데이터
const REGIONS: Record<string, Record<string, string[]>> = {
  '서울': {
    '강남구': ['개포동', '논현동', '대치동', '도곡동', '삼성동', '수서동', '압구정동', '역삼동', '일원동', '청담동'],
    '강동구': ['강일동', '고덕동', '길동', '둔촌동', '명일동', '상일동', '성내동', '암사동', '천호동'],
    '강북구': ['미아동', '번동', '수유동', '우이동'],
    '강서구': ['가양동', '개화동', '공항동', '내발산동', '등촌동', '마곡동', '방화동', '염창동', '외발산동', '화곡동'],
    '관악구': ['남현동', '봉천동', '신림동'],
    '광진구': ['구의동', '군자동', '광장동', '능동', '자양동', '중곡동', '화양동'],
    '구로구': ['가리봉동', '고척동', '구로동', '궁동', '신도림동', '오류동', '온수동', '항동'],
    '금천구': ['가산동', '독산동', '시흥동'],
    '노원구': ['공릉동', '상계동', '월계동', '중계동', '하계동'],
    '도봉구': ['도봉동', '방학동', '쌍문동', '창동'],
    '동대문구': ['답십리동', '용두동', '이문동', '장안동', '전농동', '청량리동', '회기동', '휘경동'],
    '동작구': ['노량진동', '대방동', '동작동', '본동', '사당동', '상도동', '신대방동'],
    '마포구': ['공덕동', '대흥동', '도화동', '마포동', '망원동', '상암동', '서교동', '성산동', '신수동', '아현동', '염리동', '용강동', '합정동', '홍익동'],
    '서대문구': ['남가좌동', '냉천동', '북가좌동', '신촌동', '연희동', '창천동', '천연동', '홍은동', '홍제동'],
    '서초구': ['내곡동', '반포동', '방배동', '서초동', '양재동', '우면동', '원지동', '잠원동'],
    '성동구': ['금호동', '도선동', '마장동', '사근동', '송정동', '옥수동', '왕십리동', '응봉동', '행당동', '홍익동'],
    '성북구': ['길음동', '돈암동', '동소문동', '보문동', '삼선동', '석관동', '성북동', '정릉동', '종암동'],
    '송파구': ['가락동', '거여동', '마천동', '문정동', '방이동', '삼전동', '석촌동', '송파동', '신천동', '오금동', '잠실동', '장지동', '천호동'],
    '양천구': ['목동', '신정동', '신월동'],
    '영등포구': ['당산동', '대림동', '도림동', '문래동', '신길동', '양평동', '양화동', '여의도동', '영등포동'],
    '용산구': ['갈월동', '동자동', '문배동', '보광동', '부암동', '서빙고동', '이촌동', '이태원동', '주성동', '청파동', '한강로동', '한남동', '효창동'],
    '은평구': ['갈현동', '구산동', '녹번동', '대조동', '불광동', '수색동', '신사동', '역촌동', '응암동', '진관동'],
    '종로구': ['가회동', '경운동', '계동', '공평동', '관수동', '교남동', '교북동', '궁정동', '낙원동', '내수동', '누상동', '누하동', '돈의동', '동숭동', '명륜동', '묘동', '무악동', '봉익동', '부암동', '사간동', '삼청동', '서린동', '세종로', '소격동', '숭인동', '신교동', '안국동', '연건동', '옥인동', '원서동', '율곡로', '이화동', '인사동', '인왕동', '재동', '적선동', '종로', '창성동', '청운동', '청진동', '통의동', '통인동', '팔판동', '평창동', '필운동', '행촌동', '혜화동', '홍지동', '홍파동', '화동', '효제동'],
    '중구': ['광희동', '남대문로', '다동', '남산동', '명동', '묵정동', '방산동', '북창동', '산림동', '서소문동', '소공동', '수표동', '순화동', '신당동', '쌍림동', '을지로', '장충동', '정동', '주교동', '중림동', '초동', '태평로', '필동', '황학동', '회현동'],
    '중랑구': ['면목동', '묵동', '상봉동', '신내동', '망우동', '중화동'],
  },
  '경기': {
    '수원시': ['장안구', '권선구', '팔달구', '영통구'],
    '성남시': ['수정구', '중원구', '분당구'],
    '고양시': ['덕양구', '일산동구', '일산서구'],
    '용인시': ['처인구', '기흥구', '수지구'],
    '부천시': ['원미구', '소사구', '오정구'],
    '안산시': ['단원구', '상록구'],
    '안양시': ['만안구', '동안구'],
    '남양주시': ['화도읍', '진접읍', '별내동', '다산동'],
    '화성시': ['동탄1동', '동탄2동', '병점동', '향남읍'],
    '평택시': ['안중읍', '포승읍', '팽성읍', '고덕동'],
    '의정부시': ['의정부동', '호원동', '장암동', '신곡동'],
    '시흥시': ['대야동', '신천동', '정왕동', '목감동'],
    '파주시': ['운정동', '금촌동', '문산읍', '교하동'],
    '광명시': ['광명동', '철산동', '하안동', '소하동'],
    '김포시': ['사우동', '풍무동', '장기동', '통진읍'],
    '군포시': ['산본동', '당정동', '금정동', '부곡동'],
    '하남시': ['미사동', '망월동', '풍산동', '덕풍동'],
    '오산시': ['오산동', '세마동', '초평동'],
    '이천시': ['관고동', '중리동', '증포동'],
    '구리시': ['인창동', '교문동', '수택동', '토평동'],
  },
  '부산': {
    '해운대구': ['우동', '중동', '좌동', '반여동', '반송동', '재송동', '송정동'],
    '수영구': ['망미동', '민락동', '수영동', '광안동', '남천동'],
    '남구': ['대연동', '용호동', '용당동', '감만동', '우암동', '문현동'],
    '연제구': ['거제동', '연산동', '연제동'],
    '부산진구': ['부전동', '범전동', '전포동', '양정동', '연지동', '초읍동', '가야동'],
    '동래구': ['수안동', '낙민동', '복천동', '명장동', '온천동', '사직동', '거제동'],
    '기장군': ['기장읍', '일광읍', '정관읍', '철마면'],
    '강서구': ['명지동', '가락동', '녹산동', '강동동'],
    '사하구': ['괴정동', '당리동', '하단동', '신평동', '장림동', '다대동'],
    '북구': ['구포동', '덕천동', '만덕동', '화명동', '금곡동'],
    '사상구': ['삼락동', '모라동', '덕포동', '괘법동', '감전동', '주례동', '학장동'],
    '중구': ['중앙동', '동광동', '대청동', '보수동', '부평동', '광복동', '남포동', '영주동'],
    '동구': ['초량동', '수정동', '좌천동', '범일동'],
    '서구': ['동대신동', '서대신동', '부용동', '아미동', '초장동', '충무동'],
    '영도구': ['봉래동', '청학동', '동삼동', '신선동'],
    '금정구': ['서동', '금성동', '남산동', '선두구동', '부곡동', '장전동', '온천동', '구서동', '금사동', '청룡동', '노포동'],
  },
  '인천': {
    '남동구': ['구월동', '간석동', '만수동', '서창동', '논현동'],
    '연수구': ['연수동', '청학동', '동춘동', '송도동', '옥련동'],
    '부평구': ['부평동', '산곡동', '청천동', '갈산동', '십정동'],
    '서구': ['검단동', '청라동', '원당동', '가좌동', '석남동'],
    '미추홀구': ['주안동', '도화동', '용현동', '학익동', '문학동'],
    '계양구': ['계산동', '임학동', '작전동', '효성동', '귤현동'],
    '강화군': ['강화읍', '선원면', '불은면', '양도면'],
    '중구': ['신흥동', '도원동', '인현동', '항동', '운서동', '중산동'],
    '동구': ['만석동', '화수동', '송현동', '창영동', '금곡동'],
    '옹진군': ['영흥면', '자월면', '덕적면', '백령면'],
  },
  '대구': {
    '수성구': ['수성동', '황금동', '범물동', '지산동', '범어동', '만촌동'],
    '달서구': ['성당동', '두류동', '감삼동', '죽전동', '용산동', '본동', '월성동'],
    '북구': ['침산동', '산격동', '복현동', '칠성동', '동천동', '검단동'],
    '동구': ['효목동', '신천동', '율하동', '안심동', '지저동'],
    '남구': ['대명동', '봉덕동', '이천동'],
    '서구': ['평리동', '내당동', '원대동', '비산동'],
    '중구': ['동성로', '삼덕동', '수창동', '완전동', '포정동', '서성동'],
    '달성군': ['다사읍', '화원읍', '논공읍', '유가읍', '테크노폴리스'],
  },
  '대전': {
    '서구': ['둔산동', '탄방동', '월평동', '가수원동', '관저동'],
    '유성구': ['봉명동', '구암동', '노은동', '지족동', '죽동'],
    '중구': ['태평동', '목동', '대흥동', '은행동', '선화동'],
    '동구': ['가오동', '판암동', '용운동', '홍도동'],
    '대덕구': ['오정동', '법동', '중리동', '신탄진동'],
  },
  '광주': {
    '서구': ['화정동', '쌍촌동', '치평동', '농성동', '광천동'],
    '북구': ['일곡동', '운암동', '용봉동', '문흥동', '풍향동'],
    '남구': ['봉선동', '진월동', '주월동', '방림동'],
    '동구': ['학동', '산수동', '계림동', '충장동'],
    '광산구': ['수완동', '운남동', '하남동', '첨단동', '월계동'],
  },
  '울산': {
    '남구': ['삼산동', '달동', '무거동', '신정동', '옥동'],
    '북구': ['연암동', '화봉동', '천곡동', '호계동', '정자동'],
    '동구': ['방어동', '일산동', '화정동', '전하동'],
    '중구': ['학산동', '북정동', '반구동', '성안동', '우정동'],
    '울주군': ['언양읍', '온양읍', '범서읍', '청량읍'],
  },
  '세종': {
    '세종시': ['보람동', '아름동', '종촌동', '고운동', '소담동', '다정동', '한솔동', '새롬동', '도담동', '어진동'],
  },
}

// 만원을 억/천만원 표시로 변환
function formatPrice(manwon: number): string {
  if (!manwon) return ''
  const eok = Math.floor(manwon / 10000)
  const rest = manwon % 10000
  if (eok > 0 && rest > 0) return `${eok}억 ${rest.toLocaleString()}만원`
  if (eok > 0) return `${eok}억`
  return `${manwon.toLocaleString()}만원`
}

// 입력 문자열에서 만원 숫자 추출 (쉼표 제거)
function parseManwon(raw: string): number | undefined {
  const clean = raw.replace(/[^0-9]/g, '')
  if (!clean) return undefined
  return parseInt(clean, 10)
}

// 입력값에 쉼표 포맷 적용
function addCommas(raw: string): string {
  const num = raw.replace(/[^0-9]/g, '')
  if (!num) return ''
  return parseInt(num, 10).toLocaleString()
}

interface SearchFormProps {
  onSearch: (condition: SearchCondition) => void
  onCrawlComplete?: () => void
  onAutoConditionChange?: () => void
}

type FormMode = 'manual' | 'auto'

interface AutoCondition {
  id: string
  name: string
  region: string
  transaction_type: string
  min_price: number | null
  max_price: number | null
  min_area: number | null
  max_area: number | null
  is_active: boolean
}

export default function SearchForm({ onSearch, onCrawlComplete, onAutoConditionChange }: SearchFormProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isCrawling, setIsCrawling] = useState(false)
  const [crawlMessage, setCrawlMessage] = useState('')
  const [mode, setMode] = useState<FormMode>('manual')
  const [autoConditions, setAutoConditions] = useState<AutoCondition[]>([])
  const [autoLoading, setAutoLoading] = useState(false)

  // 지역 선택 상태
  const [selectedCity, setSelectedCity] = useState('')
  const [selectedDistrict, setSelectedDistrict] = useState('')
  const [selectedDong, setSelectedDong] = useState('')

  // 가격 입력 문자열 (표시용)
  const [minPriceStr, setMinPriceStr] = useState('')
  const [maxPriceStr, setMaxPriceStr] = useState('')

  // 면적 단위 토글
  const [areaUnit, setAreaUnit] = useState<'m2' | 'pyeong'>('m2')
  const [minAreaStr, setMinAreaStr] = useState('')
  const [maxAreaStr, setMaxAreaStr] = useState('')

  const [form, setForm] = useState<SearchCondition>({
    region: '',
    transaction_type: 'monthly',
    min_price: undefined,
    max_price: undefined,
    min_area: undefined,
    max_area: undefined,
    min_floor: undefined,
    max_floor: undefined,
  })

  const cities = Object.keys(REGIONS)
  const districts = selectedCity ? Object.keys(REGIONS[selectedCity] || {}) : []
  const dongs = selectedCity && selectedDistrict ? (REGIONS[selectedCity]?.[selectedDistrict] || []) : []

  function buildRegion(city: string, district: string, dong: string) {
    if (dong) return `${city} ${district} ${dong}`
    if (district) return `${city} ${district}`
    if (city) return city
    return ''
  }

  function handleCityChange(city: string) {
    setSelectedCity(city)
    setSelectedDistrict('')
    setSelectedDong('')
    setForm(prev => ({ ...prev, region: buildRegion(city, '', '') }))
  }

  function handleDistrictChange(district: string) {
    setSelectedDistrict(district)
    setSelectedDong('')
    setForm(prev => ({ ...prev, region: buildRegion(selectedCity, district, '') }))
  }

  function handleDongChange(dong: string) {
    setSelectedDong(dong)
    setForm(prev => ({ ...prev, region: buildRegion(selectedCity, selectedDistrict, dong) }))
  }

  function handleMinPrice(e: React.ChangeEvent<HTMLInputElement>) {
    const formatted = addCommas(e.target.value)
    setMinPriceStr(formatted)
    setForm(prev => ({ ...prev, min_price: parseManwon(formatted) }))
  }

  function handleMaxPrice(e: React.ChangeEvent<HTMLInputElement>) {
    const formatted = addCommas(e.target.value)
    setMaxPriceStr(formatted)
    setForm(prev => ({ ...prev, max_price: parseManwon(formatted) }))
  }

  function handleMinArea(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.replace(/[^0-9.]/g, '')
    setMinAreaStr(val)
    const num = parseFloat(val)
    const m2 = isNaN(num) ? undefined : areaUnit === 'pyeong' ? parseFloat((num * 3.3058).toFixed(2)) : num
    setForm(prev => ({ ...prev, min_area: m2 }))
  }

  function handleMaxArea(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.replace(/[^0-9.]/g, '')
    setMaxAreaStr(val)
    const num = parseFloat(val)
    const m2 = isNaN(num) ? undefined : areaUnit === 'pyeong' ? parseFloat((num * 3.3058).toFixed(2)) : num
    setForm(prev => ({ ...prev, max_area: m2 }))
  }

  function toggleAreaUnit(unit: 'm2' | 'pyeong') {
    setAreaUnit(unit)
    // 기존 값 단위 변환
    if (minAreaStr) {
      const num = parseFloat(minAreaStr)
      if (!isNaN(num)) {
        const converted = unit === 'pyeong' ? (num * 0.3025).toFixed(1) : (num * 3.3058).toFixed(2)
        setMinAreaStr(converted)
        const m2 = unit === 'pyeong' ? parseFloat((parseFloat(converted) * 3.3058).toFixed(2)) : parseFloat(converted)
        setForm(prev => ({ ...prev, min_area: m2 }))
      }
    }
    if (maxAreaStr) {
      const num = parseFloat(maxAreaStr)
      if (!isNaN(num)) {
        const converted = unit === 'pyeong' ? (num * 0.3025).toFixed(1) : (num * 3.3058).toFixed(2)
        setMaxAreaStr(converted)
        const m2 = unit === 'pyeong' ? parseFloat((parseFloat(converted) * 3.3058).toFixed(2)) : parseFloat(converted)
        setForm(prev => ({ ...prev, max_area: m2 }))
      }
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = e.target
    setForm(prev => ({
      ...prev,
      [name]: value === '' ? undefined
        : name.includes('floor') ? parseInt(value, 10)
        : value,
    }))
  }

  async function fetchAutoConditions() {
    setAutoLoading(true)
    try {
      const res = await fetch('/api/auto-conditions', { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setAutoConditions(data.conditions ?? [])
      }
    } finally {
      setAutoLoading(false)
    }
  }

  useEffect(() => {
    if (mode === 'auto') fetchAutoConditions()
  }, [mode])

  async function deleteAutoCondition(id: string) {
    const res = await fetch(`/api/auto-conditions?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
    if (res.ok) {
      await fetchAutoConditions()
      onAutoConditionChange?.()
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.region) {
      setCrawlMessage('지역을 선택해주세요.')
      setTimeout(() => setCrawlMessage(''), 3000)
      return
    }

    if (mode === 'auto') {
      setIsCrawling(true)
      setCrawlMessage('')
      try {
        const res = await fetch('/api/auto-conditions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        })
        if (res.ok) {
          setCrawlMessage('자동 크롤링 조건이 등록되었습니다.')
          await fetchAutoConditions()
          onAutoConditionChange?.()
        } else {
          const data = await res.json().catch(() => ({}))
          setCrawlMessage(data.error || '등록 중 오류가 발생했습니다.')
        }
      } catch {
        setCrawlMessage('서버 연결 오류가 발생했습니다.')
      } finally {
        setIsCrawling(false)
        setTimeout(() => setCrawlMessage(''), 4000)
      }
      return
    }

    // manual mode
    onSearch(form)
    setIsCrawling(true)
    setCrawlMessage('')
    try {
      const res = await fetch('/api/crawl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (res.ok) {
        const data = await res.json()
        setCrawlMessage(`크롤링 완료! ${data.count ?? 0}개 신규 매물`)
        onCrawlComplete?.()
      } else {
        const data = await res.json().catch(() => ({}))
        setCrawlMessage(data.message || '크롤링 요청 중 오류가 발생했습니다.')
      }
    } catch {
      setCrawlMessage('크롤러 서버에 연결할 수 없습니다. 검색만 진행됩니다.')
    } finally {
      setIsCrawling(false)
      setTimeout(() => setCrawlMessage(''), 5000)
    }
  }

  const selectClass = "w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-blue-500 transition-colors"
  const inputClass = "w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
  const labelClass = "block text-xs text-slate-500 mb-1"

  return (
    <div className="bg-white border border-slate-200 rounded-xl mb-4">
      <button
        type="button"
        onClick={() => setIsExpanded(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2">
          <Search className="w-4 h-4 text-blue-400" />
          <span className="font-medium text-slate-700 text-sm">검색 조건 설정</span>
          {form.region && (
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full border border-blue-300">
              {form.region}
            </span>
          )}
        </div>
        {isExpanded
          ? <ChevronUp className="w-4 h-4 text-slate-500" />
          : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>

      {isExpanded && (
        <form onSubmit={handleSubmit} className="border-t border-slate-200 px-4 pb-4 pt-3 space-y-3">

          {/* 모드 탭 */}
          <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-medium py-1.5 rounded-md transition-colors ${
                mode === 'manual'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              일반 검색 (즉시 크롤링)
            </button>
            <button
              type="button"
              onClick={() => setMode('auto')}
              className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-medium py-1.5 rounded-md transition-colors ${
                mode === 'auto'
                  ? 'bg-white text-emerald-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              자동 크롤링 등록 (30분 주기)
            </button>
          </div>

          {/* 자동 모드 안내 + 등록된 조건 목록 */}
          {mode === 'auto' && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 space-y-2">
              <p className="text-xs text-emerald-700">
                등록한 조건은 30분마다 자동으로 크롤링되어 <strong>자동 매물 목록</strong> 탭에 누적됩니다.
              </p>
              {autoConditions.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-500 font-medium">등록된 조건 ({autoConditions.length})</p>
                  {autoConditions.map(c => (
                    <div key={c.id} className="flex items-center justify-between bg-white border border-emerald-200 rounded px-2.5 py-1.5">
                      <div className="text-xs text-slate-700 flex-1 min-w-0">
                        <span className="font-medium">{c.name}</span>
                        {(c.min_price || c.max_price) && (
                          <span className="ml-2 text-slate-500">
                            {c.min_price ? formatPrice(c.min_price) : '0'}~{c.max_price ? formatPrice(c.max_price) : '무제한'}
                          </span>
                        )}
                        {(c.min_area || c.max_area) && (
                          <span className="ml-2 text-slate-500">
                            {c.min_area ? `${(c.min_area * 0.3025).toFixed(0)}평` : '0평'}~{c.max_area ? `${(c.max_area * 0.3025).toFixed(0)}평` : '무제한'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteAutoCondition(c.id)}
                        className="ml-2 text-slate-400 hover:text-red-500 transition-colors"
                        title="삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : autoLoading ? (
                <p className="text-xs text-slate-400">불러오는 중…</p>
              ) : (
                <p className="text-xs text-slate-400">등록된 자동 크롤링 조건이 없습니다.</p>
              )}
            </div>
          )}

          {/* 지역 선택 - 3단계 드롭다운 */}
          <div>
            <label className={labelClass}>지역</label>
            <div className="grid grid-cols-3 gap-2">
              <select value={selectedCity} onChange={e => handleCityChange(e.target.value)} className={selectClass}>
                <option value="">시/도 선택</option>
                {cities.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                value={selectedDistrict}
                onChange={e => handleDistrictChange(e.target.value)}
                disabled={!selectedCity}
                className={selectClass + (selectedCity ? '' : ' opacity-40 cursor-not-allowed')}
              >
                <option value="">구/시/군 선택</option>
                {districts.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <select
                value={selectedDong}
                onChange={e => handleDongChange(e.target.value)}
                disabled={!selectedDistrict || dongs.length === 0}
                className={selectClass + (selectedDistrict && dongs.length > 0 ? '' : ' opacity-40 cursor-not-allowed')}
              >
                <option value="">동 선택</option>
                {dongs.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            {form.region && (
              <p className="mt-1 text-xs text-blue-400">선택: {form.region}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* 거래 유형 */}
            <div>
              <label className={labelClass}>거래 유형</label>
              <select name="transaction_type" value={form.transaction_type} onChange={handleChange} className={selectClass}>
                <option value="monthly">월세</option>
                <option value="jeonse">전세</option>
                <option value="sale">매매</option>
              </select>
            </div>

            {/* 면적 + 단위 토글 */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelClass + ' mb-0'}>면적</label>
                <div className="flex rounded-md overflow-hidden border border-slate-300 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleAreaUnit('m2')}
                    className={`px-2.5 py-0.5 transition-colors ${areaUnit === 'm2' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-100'}`}
                  >
                    m²
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAreaUnit('pyeong')}
                    className={`px-2.5 py-0.5 transition-colors ${areaUnit === 'pyeong' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-100'}`}
                  >
                    평
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <div className="flex-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={minAreaStr}
                    onChange={handleMinArea}
                    placeholder={areaUnit === 'pyeong' ? '최소 (예: 10)' : '최소 (예: 33)'}
                    className={inputClass}
                  />
                  {form.min_area && areaUnit === 'pyeong' && (
                    <p className="mt-0.5 text-xs text-blue-400">{form.min_area.toFixed(1)}m²</p>
                  )}
                  {form.min_area && areaUnit === 'm2' && (
                    <p className="mt-0.5 text-xs text-blue-400">{(form.min_area * 0.3025).toFixed(1)}평</p>
                  )}
                </div>
                <span className="text-slate-400 text-xs flex-shrink-0">~</span>
                <div className="flex-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={maxAreaStr}
                    onChange={handleMaxArea}
                    placeholder={areaUnit === 'pyeong' ? '최대 (예: 30)' : '최대 (예: 99)'}
                    className={inputClass}
                  />
                  {form.max_area && areaUnit === 'pyeong' && (
                    <p className="mt-0.5 text-xs text-blue-400">{form.max_area.toFixed(1)}m²</p>
                  )}
                  {form.max_area && areaUnit === 'm2' && (
                    <p className="mt-0.5 text-xs text-blue-400">{(form.max_area * 0.3025).toFixed(1)}평</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 가격 범위 */}
          <div>
            <label className={labelClass}>
              가격 범위 (만원 단위 입력)
              {form.transaction_type === 'monthly' && <span className="ml-1 text-slate-400">보증금 기준</span>}
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={minPriceStr}
                  onChange={handleMinPrice}
                  placeholder="최소 (예: 5,000)"
                  className={inputClass}
                />
                {form.min_price ? (
                  <p className="mt-0.5 text-xs text-blue-400">{formatPrice(form.min_price)}</p>
                ) : null}
              </div>
              <span className="text-slate-400 text-sm flex-shrink-0">~</span>
              <div className="flex-1 relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={maxPriceStr}
                  onChange={handleMaxPrice}
                  placeholder="최대 (예: 30,000)"
                  className={inputClass}
                />
                {form.max_price ? (
                  <p className="mt-0.5 text-xs text-blue-400">{formatPrice(form.max_price)}</p>
                ) : null}
              </div>
            </div>
          </div>

          {/* 버튼 */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={isCrawling}
              className={`flex items-center gap-2 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors ${
                mode === 'auto'
                  ? 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-800'
                  : 'bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800'
              }`}
            >
              {isCrawling ? (
                <><Loader2 className="w-4 h-4 animate-spin" />{mode === 'auto' ? '등록 중...' : '크롤링 중...'}</>
              ) : mode === 'auto' ? (
                <><BookmarkPlus className="w-4 h-4" />자동 크롤링 조건 등록</>
              ) : (
                <><Search className="w-4 h-4" />검색 및 크롤링 시작</>
              )}
            </button>
            {crawlMessage && (
              <span className={`text-xs ${crawlMessage.includes('오류') || crawlMessage.includes('없습니다') ? 'text-yellow-400' : 'text-green-400'}`}>
                {crawlMessage}
              </span>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
