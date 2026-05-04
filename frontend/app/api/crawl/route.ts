import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'node:child_process'
import path from 'node:path'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

function runCrawler(region: string, tx: string): Promise<{ count: number; output: string }> {
  return new Promise((resolve, reject) => {
    const crawlerDir = path.resolve(process.cwd(), '..', 'crawler')
    const proc = spawn('python3', ['main.py', region, tx], {
      cwd: crawlerDir,
      env: { ...process.env },
    })

    let output = ''
    proc.stdout.on('data', (d) => { output += d.toString() })
    proc.stderr.on('data', (d) => { output += d.toString() })

    proc.on('error', reject)
    proc.on('close', (code) => {
      const match = output.match(/Saved (\d+) new properties/)
      const count = match ? parseInt(match[1], 10) : 0
      if (code !== 0 && count === 0) {
        reject(new Error(`Crawler exited with code ${code}\n${output.slice(-1000)}`))
      } else {
        resolve({ count, output })
      }
    })
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { region, transaction_type, min_price, max_price, min_area, max_area } = body

    if (!region) {
      return NextResponse.json({ error: '지역을 입력해주세요.' }, { status: 400 })
    }

    const tx = transaction_type || 'monthly'
    // Suppress unused-var warnings; these come from the body but aren't used in one-shot mode.
    void min_price; void max_price; void min_area; void max_area

    // One-shot crawl: trigger Python crawler subprocess without persisting as auto-condition
    try {
      const result = await runCrawler(region, tx)
      return NextResponse.json({
        success: true,
        message: `크롤링 완료! ${result.count}개 신규 매물`,
        count: result.count,
      })
    } catch (crawlErr) {
      console.error('Crawler subprocess failed:', crawlErr)
      return NextResponse.json({
        success: false,
        message: '크롤러 실행에 실패했습니다.',
        error: String(crawlErr),
        count: 0,
      }, { status: 500 })
    }
  } catch (err) {
    console.error('Crawl API error:', err)
    return NextResponse.json({ error: `서버 오류: ${String(err)}` }, { status: 500 })
  }
}
