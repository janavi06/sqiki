import './globals.css';
import type { ReactNode } from 'react';
export const metadata = {
  title: 'Sqiki • Doctor Intelligence',
  description: 'Find and shortlist doctors by specialty and hospital.',
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
