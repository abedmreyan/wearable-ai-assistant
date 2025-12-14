import axios from "axios";

// Azure Speaker Recognition API client
// Uses REST API since the SDK is limited for Node.js

const SPEAKER_API_VERSION = "2021-09-05";

interface SpeakerProfile {
    profileId: string;
    locale: string;
    enrollmentStatus: "Enrolling" | "Enrolled" | "Training";
    enrollmentsCount: number;
    enrollmentsLength: number;
    remainingEnrollmentsCount?: number;
    createdDateTime: string;
    lastUpdatedDateTime: string;
}

interface IdentificationResult {
    identifiedProfile: {
        profileId: string;
        score: number;
    };
    profilesRanking: Array<{
        profileId: string;
        score: number;
    }>;
}

export class SpeakerRecognitionClient {
    private endpoint: string;
    private key: string;

    constructor() {
        this.endpoint = process.env.SPEAKER_ENDPOINT || "";
        this.key = process.env.SPEAKER_KEY || "";

        if (!this.endpoint || !this.key) {
            throw new Error("Speaker Recognition credentials not configured");
        }
    }

    private getHeaders() {
        return {
            "Ocp-Apim-Subscription-Key": this.key,
            "Content-Type": "application/json"
        };
    }

    private getAudioHeaders() {
        return {
            "Ocp-Apim-Subscription-Key": this.key,
            "Content-Type": "audio/wav"
        };
    }

    // Create a new voice profile for text-independent identification
    async createProfile(locale: string = "en-us"): Promise<SpeakerProfile> {
        const url = `${this.endpoint}/speaker-recognition/identification/text-independent/profiles?api-version=${SPEAKER_API_VERSION}`;
        
        const response = await axios.post(url, { locale }, {
            headers: this.getHeaders()
        });

        return response.data;
    }

    // Get profile details
    async getProfile(profileId: string): Promise<SpeakerProfile> {
        const url = `${this.endpoint}/speaker-recognition/identification/text-independent/profiles/${profileId}?api-version=${SPEAKER_API_VERSION}`;
        
        const response = await axios.get(url, {
            headers: this.getHeaders()
        });

        return response.data;
    }

    // Delete a voice profile
    async deleteProfile(profileId: string): Promise<void> {
        const url = `${this.endpoint}/speaker-recognition/identification/text-independent/profiles/${profileId}?api-version=${SPEAKER_API_VERSION}`;
        
        await axios.delete(url, {
            headers: this.getHeaders()
        });
    }

    // Enroll audio sample to a profile (for training)
    async enrollProfile(profileId: string, audioBuffer: Buffer): Promise<SpeakerProfile> {
        const url = `${this.endpoint}/speaker-recognition/identification/text-independent/profiles/${profileId}/enrollments?api-version=${SPEAKER_API_VERSION}`;
        
        const response = await axios.post(url, audioBuffer, {
            headers: this.getAudioHeaders()
        });

        return response.data;
    }

    // Identify speaker from a list of profile IDs
    async identifySpeaker(audioBuffer: Buffer, profileIds: string[]): Promise<IdentificationResult> {
        const profileIdsParam = profileIds.join(",");
        const url = `${this.endpoint}/speaker-recognition/identification/text-independent/profiles:identifySingleSpeaker?api-version=${SPEAKER_API_VERSION}&profileIds=${profileIdsParam}`;
        
        const response = await axios.post(url, audioBuffer, {
            headers: this.getAudioHeaders()
        });

        return response.data;
    }

    // List all profiles
    async listProfiles(): Promise<SpeakerProfile[]> {
        const url = `${this.endpoint}/speaker-recognition/identification/text-independent/profiles?api-version=${SPEAKER_API_VERSION}`;
        
        const response = await axios.get(url, {
            headers: this.getHeaders()
        });

        return response.data.profiles || [];
    }
}

// Singleton instance
let client: SpeakerRecognitionClient | null = null;

export function getSpeakerClient(): SpeakerRecognitionClient {
    if (!client) {
        client = new SpeakerRecognitionClient();
    }
    return client;
}

