export default function Header() {
  return (
    <header className="glass sticky top-0 z-50 border-b border-midnight-700/50">
      <div className="max-w-7xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-cyan via-midnight-500 to-accent-pink flex items-center justify-center glow-cyan">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">Wearable AI</h1>
              <p className="text-xs text-midnight-400">Personal Memory Archive</p>
            </div>
          </div>

          <nav className="flex items-center gap-6">
            <a href="/" className="text-midnight-200 hover:text-accent-cyan transition-colors text-sm font-medium">
              Dashboard
            </a>
            <a href="/speakers" className="text-midnight-400 hover:text-accent-cyan transition-colors text-sm font-medium">
              Speakers
            </a>
            <a href="/settings" className="text-midnight-400 hover:text-accent-cyan transition-colors text-sm font-medium">
              Settings
            </a>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-pink to-accent-cyan flex items-center justify-center text-white text-sm font-medium">
              U
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}

