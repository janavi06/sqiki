import { notFound } from 'next/navigation';
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  if (
    process.env.SQIKI_ENV === 'production' ||
    !['development', 'staging'].includes(process.env.SQIKI_ENV || '')
  )
    notFound();
  return children;
}
