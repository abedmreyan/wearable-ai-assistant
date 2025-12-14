'use client';

import { useState } from 'react';
import { Speaker, submitFeedback } from '@/lib/api';

interface SpeakerFeedbackProps {
  interactionId: string;
  segmentIndex: number;
  currentLabel: string;
  speakers: Speaker[];
  onConfirm: (speakerName: string) => void;
}

export default function SpeakerFeedback({ 
  interactionId, 
  segmentIndex, 
  currentLabel, 
  speakers,
  onConfirm 
}: SpeakerFeedbackProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSelect(speaker: Speaker) {
    setSubmitting(true);
    try {
      await submitFeedback(interactionId, segmentIndex, speaker.id, 'confirm');
      onConfirm(speaker.name);
      setIsOpen(false);
    } catch (err) {
      console.error('Failed to submit feedback:', err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-midnight-500 text-midnight-300 text-xs font-medium hover:border-accent-cyan hover:text-accent-cyan transition-colors group"
      >
        {currentLabel}
        <svg className="w-3 h-3 opacity-50 group-hover:opacity-100" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 top-full mt-2 z-50 w-56 bg-midnight-800 border border-midnight-600 rounded-xl shadow-xl overflow-hidden animate-fade-in">
            <div className="p-2 border-b border-midnight-700">
              <p className="text-xs text-midnight-400 px-2">Who is this speaker?</p>
            </div>
            <div className="max-h-48 overflow-y-auto">
              {speakers.length === 0 ? (
                <p className="p-4 text-sm text-midnight-400 text-center">No speakers enrolled yet</p>
              ) : (
                speakers.map((speaker) => (
                  <button
                    key={speaker.id}
                    onClick={() => handleSelect(speaker)}
                    disabled={submitting}
                    className="w-full flex items-center gap-3 px-3 py-2 hover:bg-midnight-700/50 transition-colors disabled:opacity-50"
                  >
                    <div 
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold"
                      style={{ backgroundColor: speaker.avatarColor }}
                    >
                      {speaker.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm text-white">{speaker.name}</span>
                    {speaker.enrollmentStatus === 'enrolled' && (
                      <svg className="w-4 h-4 text-accent-cyan ml-auto" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                ))
              )}
            </div>
            <div className="p-2 border-t border-midnight-700">
              <a 
                href="/speakers" 
                className="block text-center text-xs text-accent-cyan hover:underline py-1"
              >
                + Add new speaker
              </a>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

