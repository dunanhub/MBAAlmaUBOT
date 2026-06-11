import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Event Assistant Admin',
  description: 'Admin dashboard for event organizers',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
