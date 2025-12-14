'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/Header';
import SpeakerFeedback from '@/components/SpeakerFeedback';
import { fetchInteraction, fetchSpeakers, Interaction, Speaker } from '@/lib/api';

export default function InteractionDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [interaction, setInteraction] = useState<Interaction | null>(null);
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [interactionData, speakersData] = await Promise.all([
          fetchInteraction(id),
          fetchSpeakers()
        ]);
        setInteraction(interactionData);
        setSpeakers(speakersData);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    if (id) load();
  }, [id]);

  const handleSpeakerConfirm = (segmentIndex: number, speakerName: string) => {
    if (!interaction) return;
    
    const updatedSpeakers = [...interaction.speakers];
    updatedSpeakers[segmentIndex] = {
      ...updatedSpeakers[segmentIndex],
      speakerName
    };
    
    setInteraction({
      ...interaction,
      speakers: updatedSpeakers
    });
  };

  const speakerColors: Record<string, string> = {
    'Speaker A': 'border-accent-cyan text-accent-cyan',
    'Speaker B': 'border-accent-pink text-accent-pink',
    'You': 'border-accent-amber text-accent-amber',
  };

  if (loading) {
    return (
      <>
        <Header />
        <main className="max-w-4xl mx-auto px-6 py-12">
          <div className="glass rounded-2xl p-12 text-center">
            <div className="animate-spin w-8 h-8 border-2 border-accent-cyan border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-midnight-400">Loading conversation...</p>
          </div>
        </main>
      </>
    );
  }

  if (error || !interaction) {
    return (
      <>
        <Header />
        <main className="max-w-4xl mx-auto px-6 py-12">
          <div className="glass rounded-2xl p-12 text-center border-red-500/30">
            <p className="text-red-400 mb-4">Failed to load conversation</p>
            <Link href="/" className="text-accent-cyan hover:underline">← Back to Dashboard</Link>
          </div>
        </main>
      </>
    );
  }

  const date = new Date(interaction.timestamp);
  const formattedDate = date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
  const formattedTime = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });

  // Count unconfirmed speakers
  const unconfirmedCount = interaction.speakers?.filter(
    s => !s.speakerName || s.speakerName.startsWith('Speaker')
  ).length || 0;

  return (
    <>
      <Header />
      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* Back Link */}
        <Link href="/" className="inline-flex items-center gap-2 text-midnight-400 hover:text-accent-cyan transition-colors mb-8 group">
          <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Dashboard
        </Link>

        {/* Header Card */}
        <div className="glass rounded-2xl p-8 mb-8 animate-fade-in">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white mb-2">Conversation</h1>
              <p className="text-midnight-300">{formattedDate} at {formattedTime}</p>
            </div>
            <span className={`px-4 py-2 rounded-full text-sm font-medium ${
              interaction.status === 'complete' 
                ? 'bg-accent-cyan/20 text-accent-cyan' 
                : 'bg-accent-amber/20 text-accent-amber'
            }`}>
              {interaction.status}
            </span>
          </div>

          {/* Summary Section */}
          {interaction.summary && (
            <div className="bg-midnight-800/50 rounded-xl p-6 border border-midnight-700/50">
              <div className="flex items-center gap-2 mb-3">
                <svg className="w-5 h-5 text-accent-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
                <h3 className="text-lg font-semibold text-white">AI Summary</h3>
              </div>
              <p className="text-midnight-200 leading-relaxed">{interaction.summary}</p>
            </div>
          )}
        </div>

        {/* Speaker Identification Notice */}
        {unconfirmedCount > 0 && (
          <div className="glass rounded-xl p-4 mb-6 border-accent-amber/30 bg-accent-amber/5 animate-slide-up">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-accent-amber/20 flex items-center justify-center">
                <svg className="w-5 h-5 text-accent-amber" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="text-white font-medium">Help identify speakers</p>
                <p className="text-midnight-400 text-sm">{unconfirmedCount} segment{unconfirmedCount !== 1 ? 's' : ''} need speaker identification. Click on speaker labels to assign names.</p>
              </div>
            </div>
          </div>
        )}

        {/* Transcript */}
        <div className="glass rounded-2xl p-8 animate-slide-up">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-white">Full Transcript</h2>
            <span className="text-midnight-400 text-sm">
              {interaction.speakers?.length || 0} segments
            </span>
          </div>

          {interaction.speakers && interaction.speakers.length > 0 ? (
            <div className="space-y-4">
              {interaction.speakers.map((segment, index) => {
                const isConfirmed = segment.speakerName && !segment.speakerName.startsWith('Speaker');
                const displayName = segment.speakerName || segment.speakerId;
                
                return (
                  <div 
                    key={index}
                    className="flex gap-4 animate-slide-up"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <div className="flex-shrink-0 w-28 pt-1">
                      {isConfirmed ? (
                        <span className={`inline-block px-3 py-1 rounded-lg border text-xs font-medium ${
                          speakerColors[displayName] || 'border-accent-cyan text-accent-cyan'
                        }`}>
                          {displayName}
                        </span>
                      ) : (
                        <SpeakerFeedback
                          interactionId={interaction.id}
                          segmentIndex={index}
                          currentLabel={displayName}
                          speakers={speakers}
                          onConfirm={(name) => handleSpeakerConfirm(index, name)}
                        />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-midnight-100 leading-relaxed">{segment.text}</p>
                      <p className="text-midnight-500 text-xs mt-1">
                        {segment.startTime.toFixed(1)}s - {segment.endTime.toFixed(1)}s
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-midnight-800/30 rounded-xl p-6">
              <p className="text-midnight-200 leading-relaxed whitespace-pre-wrap font-mono text-sm">
                {interaction.transcript || 'No transcript available.'}
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
