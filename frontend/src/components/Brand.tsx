import Link from 'next/link';
import { Activity } from 'lucide-react';
export function Brand() {
  return (
    <Link href="/" className="brand">
      <Activity size={31} strokeWidth={3} />
      sqiki
    </Link>
  );
}
