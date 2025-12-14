import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Wearable AI Assistant',
  description: 'Your personal conversation archive with AI-powered insights',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="antialiased">
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 -left-32 w-96 h-96 bg-accent-cyan/10 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-accent-pink/10 rounded-full blur-3xl" />
        </div>
        <div className="relative min-h-screen">
          {children}
        </div>
      </body>
    </html>
  )
}
