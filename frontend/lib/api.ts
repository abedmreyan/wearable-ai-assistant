const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:7071/api';

export interface InteractionSummary {
  id: string;
  timestamp: string;
  summary: string;
  status: string;
  speakerCount: number;
}

export interface SpeakerSegment {
  speakerId: string;
  speakerName?: string;
  text: string;
  startTime: number;
  endTime: number;
}

export interface Interaction {
  id: string;
  userId: string;
  timestamp: string;
  audioUrl: string;
  transcript: string;
  speakers: SpeakerSegment[];
  summary: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Speaker {
  id: string;
  userId: string;
  name: string;
  profileId: string;
  enrollmentStatus: 'pending' | 'enrolling' | 'enrolled' | 'failed';
  enrollmentCount: number;
  avatarColor: string;
  interactionCount: number;
  lastSeenAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SpeakerSuggestion {
  segmentIndex: number;
  confirmed: boolean;
  speakerId?: string;
  speakerName?: string;
  currentLabel?: string;
  suggestions?: Array<{
    id: string;
    name: string;
    avatarColor: string;
    confidence: number;
  }>;
}

// Interactions
export async function fetchInteractions(userId: string = 'default-user'): Promise<InteractionSummary[]> {
  const res = await fetch(`${API_BASE}/interactions?userId=${userId}`, {
    cache: 'no-store'
  });
  if (!res.ok) throw new Error('Failed to fetch interactions');
  const data = await res.json();
  return data.interactions;
}

export async function fetchInteraction(id: string, userId: string = 'default-user'): Promise<Interaction> {
  const res = await fetch(`${API_BASE}/interactions/${id}?userId=${userId}`, {
    cache: 'no-store'
  });
  if (!res.ok) throw new Error('Failed to fetch interaction');
  return res.json();
}

// Speakers
export async function fetchSpeakers(userId: string = 'default-user'): Promise<Speaker[]> {
  const res = await fetch(`${API_BASE}/speakers?userId=${userId}`, {
    cache: 'no-store'
  });
  if (!res.ok) throw new Error('Failed to fetch speakers');
  const data = await res.json();
  return data.speakers;
}

export async function createSpeaker(name: string, userId: string = 'default-user'): Promise<Speaker> {
  const res = await fetch(`${API_BASE}/speakers?userId=${userId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name })
  });
  if (!res.ok) throw new Error('Failed to create speaker');
  return res.json();
}

export async function deleteSpeaker(id: string, userId: string = 'default-user'): Promise<void> {
  const res = await fetch(`${API_BASE}/speakers/${id}?userId=${userId}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to delete speaker');
}

export async function enrollSpeaker(id: string, audioBlob: Blob, userId: string = 'default-user'): Promise<any> {
  const res = await fetch(`${API_BASE}/speakers/${id}/enroll?userId=${userId}`, {
    method: 'POST',
    body: audioBlob
  });
  if (!res.ok) throw new Error('Failed to enroll speaker');
  return res.json();
}

// Feedback
export async function getSpeakerSuggestions(interactionId: string, userId: string = 'default-user'): Promise<SpeakerSuggestion[]> {
  const res = await fetch(`${API_BASE}/interactions/${interactionId}/suggestions?userId=${userId}`, {
    cache: 'no-store'
  });
  if (!res.ok) throw new Error('Failed to get suggestions');
  const data = await res.json();
  return data.suggestions;
}

export async function submitFeedback(
  interactionId: string, 
  segmentIndex: number, 
  confirmedSpeakerId: string, 
  action: 'confirm' | 'reject' | 'change',
  userId: string = 'default-user'
): Promise<any> {
  const res = await fetch(`${API_BASE}/interactions/${interactionId}/feedback?userId=${userId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ segmentIndex, confirmedSpeakerId, action })
  });
  if (!res.ok) throw new Error('Failed to submit feedback');
  return res.json();
}

