import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { v4 as uuidv4 } from "uuid";
import { saveSpeaker, getSpeaker, getSpeakersByUser, deleteSpeaker, Speaker } from "../lib/speakers";
import { getSpeakerClient } from "../lib/speakerRecognition";

const AVATAR_COLORS = [
    "#22d3ee", "#f472b6", "#fbbf24", "#a78bfa", "#34d399", 
    "#f87171", "#60a5fa", "#c084fc", "#4ade80", "#fb923c"
];

// GET /api/speakers - List all speakers for a user
export async function listSpeakers(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const speakers = await getSpeakersByUser(userId);
        return { jsonBody: { speakers } };
    } catch (err: any) {
        context.error("Error fetching speakers:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// POST /api/speakers - Create a new speaker profile
export async function createSpeaker(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const body = await request.json() as { name: string };
        
        if (!body.name || body.name.trim().length === 0) {
            return { status: 400, jsonBody: { error: "Speaker name is required" } };
        }

        // Create Azure Speaker Recognition profile
        const speakerClient = getSpeakerClient();
        const profile = await speakerClient.createProfile("en-us");

        const speaker: Speaker = {
            id: uuidv4(),
            userId,
            name: body.name.trim(),
            profileId: profile.profileId,
            enrollmentStatus: "pending",
            enrollmentCount: 0,
            avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
            interactionCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        await saveSpeaker(speaker);
        context.log(`Created speaker ${speaker.id} with profile ${profile.profileId}`);

        return { status: 201, jsonBody: speaker };
    } catch (err: any) {
        context.error("Error creating speaker:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// GET /api/speakers/{id} - Get a single speaker
export async function getSpeakerById(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const id = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const speaker = await getSpeaker(id, userId);
        
        if (!speaker) {
            return { status: 404, jsonBody: { error: "Speaker not found" } };
        }

        return { jsonBody: speaker };
    } catch (err: any) {
        context.error("Error fetching speaker:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// DELETE /api/speakers/{id} - Delete a speaker
export async function deleteSpeakerById(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const id = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const speaker = await getSpeaker(id, userId);
        
        if (!speaker) {
            return { status: 404, jsonBody: { error: "Speaker not found" } };
        }

        // Delete from Azure Speaker Recognition
        if (speaker.profileId) {
            try {
                const speakerClient = getSpeakerClient();
                await speakerClient.deleteProfile(speaker.profileId);
            } catch (err) {
                context.warn("Failed to delete Azure profile:", err);
            }
        }

        await deleteSpeaker(id, userId);
        return { status: 204 };
    } catch (err: any) {
        context.error("Error deleting speaker:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// POST /api/speakers/{id}/enroll - Enroll audio sample
export async function enrollSpeaker(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const id = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const speaker = await getSpeaker(id, userId);
        
        if (!speaker) {
            return { status: 404, jsonBody: { error: "Speaker not found" } };
        }

        if (!speaker.profileId) {
            return { status: 400, jsonBody: { error: "Speaker has no Azure profile" } };
        }

        // Get audio from request body
        const audioBlob = await request.blob();
        const audioBuffer = Buffer.from(await audioBlob.arrayBuffer());

        if (audioBuffer.length === 0) {
            return { status: 400, jsonBody: { error: "No audio data provided" } };
        }

        // Enroll with Azure
        const speakerClient = getSpeakerClient();
        const enrollmentResult = await speakerClient.enrollProfile(speaker.profileId, audioBuffer);

        // Update speaker record
        speaker.enrollmentCount += 1;
        speaker.enrollmentStatus = enrollmentResult.enrollmentStatus === "Enrolled" ? "enrolled" : "enrolling";
        speaker.updatedAt = new Date().toISOString();
        await saveSpeaker(speaker);

        return { 
            jsonBody: { 
                speaker,
                enrollment: {
                    status: enrollmentResult.enrollmentStatus,
                    enrollmentsCount: enrollmentResult.enrollmentsCount,
                    remainingEnrollments: enrollmentResult.remainingEnrollmentsCount
                }
            } 
        };
    } catch (err: any) {
        context.error("Error enrolling speaker:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// Register all routes
app.http('listSpeakers', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: 'speakers',
    handler: listSpeakers
});

app.http('createSpeaker', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: 'speakers',
    handler: createSpeaker
});

app.http('getSpeakerById', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: 'speakers/{id}',
    handler: getSpeakerById
});

app.http('deleteSpeakerById', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    route: 'speakers/{id}',
    handler: deleteSpeakerById
});

app.http('enrollSpeaker', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: 'speakers/{id}/enroll',
    handler: enrollSpeaker
});

