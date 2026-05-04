import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '부동산 모니터',
  description: '실시간 부동산 매물 모니터링 서비스 - 네이버, 직방, 피터팬 통합',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: '부동산 모니터',
  },
  icons: {
    apple: '/icon-192.png',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
}

export const viewport: Viewport = {
  themeColor: '#3b82f6',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="부동산 모니터" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <meta name="theme-color" content="#3b82f6" />
      </head>
      <body className="bg-slate-100 text-slate-900 min-h-screen antialiased">
        <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow shadow-blue-200">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M3 9.5L12 3L21 9.5V20C21 20.5523 20.5523 21 20 21H15V15H9V21H4C3.44772 21 3 20.5523 3 20V9.5Z" fill="white" fillOpacity="0.95"/>
                  <rect x="9" y="15" width="6" height="6" rx="0.5" fill="#93c5fd"/>
                </svg>
              </div>
              <h1 className="text-lg font-bold text-slate-800 tracking-tight">부동산 모니터</h1>
            </div>
            <div className="text-xs text-slate-400">실시간 매물 알림</div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-6">
          {children}
        </main>
        <footer className="border-t border-slate-200 mt-12 py-4 text-center text-xs text-slate-400">
          <p>네이버 부동산 · 직방 · 피터팬의 좋은 방 구해요 | 개인 사용 목적</p>
        </footer>
      </body>
    </html>
  )
}
