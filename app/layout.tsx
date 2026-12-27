import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';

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
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
