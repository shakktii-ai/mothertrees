import './globals.css';
import { LanguageProvider } from '@/i18n/LanguageContext';
import { AuthProvider } from '@/components/AuthContext';
import { PwaProvider } from '@/components/PwaProvider';

export const metadata = {
  title: 'Mother Tree Seed Sourcing | Maharashtra Forest Department',
  description: 'Forest Department Mother Tree, Seed Lot & Nursery Traceability Platform',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Mother Tree MH',
  },
  icons: {
    icon: '/icon-192.png',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport = {
  themeColor: '#1d5e36',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f7faf7] text-slate-900">
        <PwaProvider>
          <LanguageProvider>
            <AuthProvider>{children}</AuthProvider>
          </LanguageProvider>
        </PwaProvider>
      </body>
    </html>
  );
}
