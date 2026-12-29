import { GeistSans } from 'geist/font/sans';
import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = { title: { default: 'Shop Ennerdale', template: '%s, Shop Ennerdale' }, description: 'Find, phone and get to every shop and business in Ennerdale. See what is open right now.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en-ZA" className={GeistSans.className}><body>{children}</body></html>;
}
