import Link from 'next/link';

interface InteractionCardProps {
  id: string;
  timestamp: string;
  summary: string;
  status: string;
  speakerCount: number;
  index: number;
}

export default function InteractionCard({ id, timestamp, summary, status, speakerCount, index }: InteractionCardProps) {
  const date = new Date(timestamp);
  const formattedDate = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  const formattedTime = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const statusColors: Record<string, string> = {
    complete: 'bg-accent-cyan/20 text-accent-cyan',
    processing: 'bg-accent-amber/20 text-accent-amber',
    transcribed: 'bg-midnight-400/20 text-midnight-300',
  };

  return (
    <Link href={`/interactions/${id}`}>
      <div 
        className="glass rounded-2xl p-6 hover:border-accent-cyan/40 transition-all duration-300 cursor-pointer group animate-slide-up"
        style={{ animationDelay: `${index * 100}ms` }}
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-cyan to-midnight-500 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </div>
            <div>
              <p className="text-sm text-midnight-300">{formattedDate}</p>
              <p className="text-xs text-midnight-400">{formattedTime}</p>
            </div>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[status] || statusColors.processing}`}>
            {status}
          </span>
        </div>

        <p className="text-midnight-100 mb-4 line-clamp-3 group-hover:text-white transition-colors">
          {summary || 'Processing conversation...'}
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-midnight-400 text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span>{speakerCount} speaker{speakerCount !== 1 ? 's' : ''}</span>
          </div>
          <div className="text-accent-cyan group-hover:translate-x-1 transition-transform">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </div>
      </div>
    </Link>
  );
}

