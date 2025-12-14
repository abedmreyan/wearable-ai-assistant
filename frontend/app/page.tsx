'use client';

import { useState, useEffect } from 'react';
import Header from '@/components/Header';
import InteractionCard from '@/components/InteractionCard';
import { fetchInteractions, InteractionSummary } from '@/lib/api';

export default function Home() {
  const [interactions, setInteractions] = useState<InteractionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const data = await fetchInteractions();
        setInteractions(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const today = new Date();
  const greeting = today.getHours() < 12 ? 'Good morning' : today.getHours() < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <Header />
      <main className="max-w-7xl mx-auto px-6 py-12">
        {/* Hero Section */}
        <div className="mb-12 animate-fade-in">
          <h2 className="text-4xl font-bold text-white mb-2">{greeting}</h2>
          <p className="text-midnight-300 text-lg">Here's your conversation archive for today.</p>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="glass rounded-2xl p-6 animate-slide-up" style={{ animationDelay: '0ms' }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-midnight-400 text-sm mb-1">Total Conversations</p>
                <p className="text-3xl font-bold text-white">{interactions.length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-accent-cyan/20 flex items-center justify-center">
                <svg className="w-6 h-6 text-accent-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="glass rounded-2xl p-6 animate-slide-up" style={{ animationDelay: '100ms' }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-midnight-400 text-sm mb-1">Hours Recorded</p>
                <p className="text-3xl font-bold text-white">{(interactions.length * 0.5).toFixed(1)}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-accent-pink/20 flex items-center justify-center">
                <svg className="w-6 h-6 text-accent-pink" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="glass rounded-2xl p-6 animate-slide-up" style={{ animationDelay: '200ms' }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-midnight-400 text-sm mb-1">Unique Speakers</p>
                <p className="text-3xl font-bold text-white">{new Set(interactions.flatMap(i => i.speakerCount)).size || 0}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-accent-amber/20 flex items-center justify-center">
                <svg className="w-6 h-6 text-accent-amber" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Interactions Grid */}
        <div className="mb-8">
          <h3 className="text-xl font-semibold text-white mb-6">Recent Interactions</h3>
          
          {loading && (
            <div className="glass rounded-2xl p-12 text-center">
              <div className="animate-spin w-8 h-8 border-2 border-accent-cyan border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-midnight-400">Loading your conversations...</p>
            </div>
          )}

          {error && (
            <div className="glass rounded-2xl p-12 text-center border-red-500/30">
              <p className="text-red-400 mb-2">Failed to load interactions</p>
              <p className="text-midnight-500 text-sm">{error}</p>
            </div>
          )}

          {!loading && !error && interactions.length === 0 && (
            <div className="glass rounded-2xl p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-midnight-700/50 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-midnight-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              </div>
              <h4 className="text-lg font-medium text-white mb-2">No conversations yet</h4>
              <p className="text-midnight-400">Say "Hey Assistant" to start recording your first conversation.</p>
            </div>
          )}

          {!loading && !error && interactions.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {interactions.map((interaction, index) => (
                <InteractionCard 
                  key={interaction.id}
                  {...interaction}
                  index={index}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
