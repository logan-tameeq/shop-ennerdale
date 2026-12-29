import Link from 'next/link';
export function Brand({ href = '/' }: { href?: string }) {
  return <Link href={href} className="brand"><svg aria-hidden="true" width="20" height="26" viewBox="0 0 22 28"><path d="M11 0a11 11 0 0 0-11 11c0 8 11 17 11 17s11-9 11-17A11 11 0 0 0 11 0z" /><circle cx="11" cy="11" r="4.5" fill="#fff" /></svg>Shop Ennerdale</Link>;
}
