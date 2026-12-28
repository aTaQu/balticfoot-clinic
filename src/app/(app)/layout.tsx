import type { Metadata } from 'next';
import { Cormorant_Garamond, DM_Sans } from 'next/font/google';
import { resolveProfile } from '@/lib/profile';
import '../globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-dm-sans',
  display: 'swap',
});

// Profile-aware (map #14): title/description come from the active clinic's
// profile. Under siauliai they resolve to today's exact strings, so the
// Šiauliai invariant holds; Vilnius gets its own identity.
export function generateMetadata(): Metadata {
  const { site } = resolveProfile();
  return {
    title: site.metaTitle,
    description: site.metaDescription,
    // Only clinics that set keywords get the tag (Šiauliai never had one).
    ...(site.metaKeywords ? { keywords: site.metaKeywords } : {}),
    icons: {
      icon: '/images/favicon.png',
    },
  };
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="lt" className={`${cormorant.variable} ${dmSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
