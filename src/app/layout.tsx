import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import {
  ADSENSE_CLIENT_ID,
  BING_SITE_VERIFICATION,
  GOOGLE_SITE_VERIFICATION,
  GOOGLE_SITE_VERIFICATION_LEGACY,
  NAVER_SITE_VERIFICATION,
  NAVER_SITE_VERIFICATION_LEGACY,
  SITE_NAME,
  SITE_URL,
} from '@/lib/site-config';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const verificationOther: Record<string, string | string[]> = {};
if (NAVER_SITE_VERIFICATION) {
  verificationOther['naver-site-verification'] = Array.from(
    new Set([NAVER_SITE_VERIFICATION, NAVER_SITE_VERIFICATION_LEGACY].filter(Boolean))
  );
}
if (BING_SITE_VERIFICATION) {
  verificationOther['msvalidate.01'] = BING_SITE_VERIFICATION;
}
if (ADSENSE_CLIENT_ID) {
  verificationOther['google-adsense-account'] = ADSENSE_CLIENT_ID;
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Local & Cloud AI Hardware Compatibility Checker`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    'Check which Local AI models run on your PC, Mac, or smartphone 100% locally in your browser with zero server upload, plus anti-scam official download links and Cloud AI guides.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  alternates: {
    types: {
      'application/rss+xml': [
        { url: `${SITE_URL}/rss-en.xml`, title: `${SITE_NAME} RSS (English)` },
        { url: `${SITE_URL}/rss-ko.xml`, title: `${SITE_NAME} RSS (한국어)` },
        { url: `${SITE_URL}/rss.xml`, title: `${SITE_NAME} RSS (All Languages)` },
      ],
    },
  },
  openGraph: {
    siteName: SITE_NAME,
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — Local & Cloud AI Hardware Compatibility Checker`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og-image.png'],
  },
  verification: {
    google: GOOGLE_SITE_VERIFICATION
      ? Array.from(new Set([GOOGLE_SITE_VERIFICATION, GOOGLE_SITE_VERIFICATION_LEGACY].filter(Boolean)))
      : undefined,
    other: Object.keys(verificationOther).length > 0 ? verificationOther : undefined,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#2563EB' },
    { media: '(prefers-color-scheme: dark)', color: '#0F172A' },
  ],
  width: 'device-width',
  initialScale: 1,
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('aifitcheck-theme');if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {ADSENSE_CLIENT_ID && (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`}
            crossOrigin="anonymous"
          />
        )}
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased transition-colors duration-150 dark:bg-slate-950 dark:text-slate-100">
        {children}
      </body>
    </html>
  );
}
