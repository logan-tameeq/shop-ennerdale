import Link from 'next/link';
import { Brand } from '@/components/brand';
export default function NotFound() {
  return <><header className="top"><Brand /></header><main className="page"><h1>That page is not here</h1><p className="lead">The listing may have moved or closed.</p><Link href="/" className="main">See every place in Ennerdale</Link></main></>;
}
