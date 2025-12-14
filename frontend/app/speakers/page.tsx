'use client';

import { useState, useEffect, useRef } from 'react';
import Header from '@/components/Header';
import { fetchSpeakers, createSpeaker, deleteSpeaker, enrollSpeaker, Speaker } from '@/lib/api';

export default function SpeakersPage() {
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);

  useEffect(() => {
    loadSpeakers();
  }, []);

  async function loadSpeakers() {
    try {
      const data = await fetchSpeakers();
      setSpeakers(data);
    } catch (err) {
      console.error('Failed to load speakers:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await createSpeaker(newName.trim());
      setNewName('');
      loadSpeakers();
    } catch (err) {
      console.error('Failed to create speaker:', err);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this speaker? This cannot be undone.')) return;
    try {
      await deleteSpeaker(id);
      loadSpeakers();
    } catch (err) {
      console.error('Failed to delete speaker:', err);
    }
  }

  async function startRecording(speakerId: string) {
    setEnrollingId(speakerId);
    audioChunks.current = [];
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder.current = new MediaRecorder(stream);
      
      mediaRecorder.current.ondataavailable = (e) => {
        audioChunks.current.push(e.data);
      };
      
      mediaRecorder.current.onstop = async () => {
        const audioBlob = new Blob(audioChunks.current, { type: 'audio/wav' });
        try {
          await enrollSpeaker(speakerId, audioBlob);
          loadSpeakers();
        } catch (err) {
          console.error('Failed to enroll:', err);
        }
        setEnrollingId(null);
        stream.getTracks().forEach(track => track.stop());
      };
      
      mediaRecorder.current.start();
      setIsRecording(true);
      
      // Auto-stop after 10 seconds
      setTimeout(() => {
        if (mediaRecorder.current?.state === 'recording') {
          stopRecording();
        }
      }, 10000);
    } catch (err) {
      console.error('Failed to start recording:', err);
      setEnrollingId(null);
    }
  }

  function stopRecording() {
    if (mediaRecorder.current?.state === 'recording') {
      mediaRecorder.current.stop();
      setIsRecording(false);
    }
  }

  const statusColors: Record<string, string> = {
    enrolled: 'bg-accent-cyan/20 text-accent-cyan',
    enrolling: 'bg-accent-amber/20 text-accent-amber',
    pending: 'bg-midnight-500/20 text-midnight-300',
    failed: 'bg-red-500/20 text-red-400'
  };

  return (
    <>
      <Header />
      <main className="max-w-4xl mx-auto px-6 py-12">
        <div className="mb-12 animate-fade-in">
          <h2 className="text-3xl font-bold text-white mb-2">Speaker Management</h2>
          <p className="text-midnight-300">Enroll voice profiles to automatically identify speakers in your conversations.</p>
        </div>

        {/* Add New Speaker */}
        <div className="glass rounded-2xl p-6 mb-8 animate-slide-up">
          <h3 className="text-lg font-semibold text-white mb-4">Add New Speaker</h3>
          <div className="flex gap-4">
            <input
              type="text"
              placeholder="Enter name (e.g., John Smith)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1 bg-midnight-800/50 border border-midnight-600 rounded-xl px-4 py-3 text-white placeholder-midnight-400 focus:outline-none focus:border-accent-cyan transition-colors"
            />
            <button
              onClick={handleCreate}
              disabled={creating || !newName.trim()}
              className="px-6 py-3 bg-gradient-to-r from-accent-cyan to-midnight-500 text-white rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Add Speaker'}
            </button>
          </div>
        </div>

        {/* Speakers List */}
        <div className="space-y-4">
          {loading && (
            <div className="glass rounded-2xl p-12 text-center">
              <div className="animate-spin w-8 h-8 border-2 border-accent-cyan border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-midnight-400">Loading speakers...</p>
            </div>
          )}

          {!loading && speakers.length === 0 && (
            <div className="glass rounded-2xl p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-midnight-700/50 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-midnight-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <h4 className="text-lg font-medium text-white mb-2">No speakers yet</h4>
              <p className="text-midnight-400">Add a speaker above to get started with voice identification.</p>
            </div>
          )}

          {speakers.map((speaker, index) => (
            <div 
              key={speaker.id} 
              className="glass rounded-2xl p-6 animate-slide-up"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div 
                  className="w-14 h-14 rounded-xl flex items-center justify-center text-white text-xl font-bold"
                  style={{ backgroundColor: speaker.avatarColor }}
                >
                  {speaker.name.charAt(0).toUpperCase()}
                </div>

                {/* Info */}
                <div className="flex-1">
                  <h4 className="text-lg font-semibold text-white">{speaker.name}</h4>
                  <div className="flex items-center gap-4 text-sm text-midnight-400">
                    <span>{speaker.interactionCount} interactions</span>
                    {speaker.lastSeenAt && (
                      <span>Last seen: {new Date(speaker.lastSeenAt).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>

                {/* Status */}
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[speaker.enrollmentStatus]}`}>
                  {speaker.enrollmentStatus}
                </span>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  {speaker.enrollmentStatus !== 'enrolled' && (
                    <button
                      onClick={() => enrollingId === speaker.id && isRecording ? stopRecording() : startRecording(speaker.id)}
                      disabled={enrollingId !== null && enrollingId !== speaker.id}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        enrollingId === speaker.id && isRecording
                          ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                          : 'bg-accent-cyan/20 text-accent-cyan hover:bg-accent-cyan/30'
                      } disabled:opacity-50`}
                    >
                      {enrollingId === speaker.id && isRecording ? (
                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                          Stop Recording
                        </span>
                      ) : (
                        'Enroll Voice'
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(speaker.id)}
                    className="p-2 text-midnight-400 hover:text-red-400 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Enrollment Progress */}
              {speaker.enrollmentStatus === 'enrolling' && (
                <div className="mt-4 pt-4 border-t border-midnight-700/50">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-midnight-400">Enrollment Progress</span>
                    <span className="text-accent-amber">{speaker.enrollmentCount}/3 samples</span>
                  </div>
                  <div className="h-2 bg-midnight-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-accent-amber to-accent-cyan transition-all"
                      style={{ width: `${(speaker.enrollmentCount / 3) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </main>
    </>
  );
}

