import type { Metadata } from 'next'
import '@/styles/globals.css'
import { LocalMusicPlayer } from '@/components/shared/LocalMusicPlayer'

export const metadata: Metadata = {
  title: 'For Ella - A Romantic Surprise',
  description: 'A special romantic confession website created with love.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="min-h-screen overflow-x-hidden bg-ivory-50 text-purple-800 antialiased">
        {children}
        <LocalMusicPlayer />
      </body>
    </html>
  )
}