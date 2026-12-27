import type { Metadata } from 'next';
import { Inter_Tight } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';

const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-inter-tight',
});

export const metadata: Metadata = {
  title: 'Glint — AI Career Intelligence',
  description:
    'Turn LinkedIn, Discord, and Gmail screenshots into ranked opportunities, ghost-risk estimates, shadow links, and high-EQ replies in seconds.',
  openGraph: {
    title: 'Glint — AI Career Intelligence',
    description:
      'Turn LinkedIn, Discord, and Gmail screenshots into ranked opportunities, ghost-risk estimates, shadow links, and high-EQ replies in seconds.',
    siteName: 'Glint',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Glint — AI Career Intelligence',
    description:
      'Turn LinkedIn, Discord, and Gmail screenshots into ranked opportunities, ghost-risk estimates, shadow links, and high-EQ replies in seconds.',
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('glint_theme_v1');document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light');}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={interTight.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
