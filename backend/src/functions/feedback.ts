import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { v4 as uuidv4 } from "uuid";
import { initCosmosDB, getInteraction, saveInteraction, Interaction } from "../lib/cosmosdb";
import { getSpeaker, getSpeakersByUser, saveSpeaker } from "../lib/speakers";

interface FeedbackRequest {
    segmentIndex: number;
    confirmedSpeakerId: string;
    action: "confirm" | "reject" | "change";
}

// POST /api/interactions/{id}/feedback - Submit speaker feedback
export async function submitFeedback(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const interactionId = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const body = await request.json() as FeedbackRequest;
        
        if (body.segmentIndex === undefined || !body.action) {
            return { status: 400, jsonBody: { error: "segmentIndex and action are required" } };
        }

        const interaction = await getInteraction(interactionId, userId);
        if (!interaction) {
            return { status: 404, jsonBody: { error: "Interaction not found" } };
        }

        if (!interaction.speakers || body.segmentIndex >= interaction.speakers.length) {
            return { status: 400, jsonBody: { error: "Invalid segment index" } };
        }

        const segment = interaction.speakers[body.segmentIndex];

        if (body.action === "confirm" || body.action === "change") {
            // Get the confirmed speaker
            const speaker = await getSpeaker(body.confirmedSpeakerId, userId);
            if (!speaker) {
                return { status: 404, jsonBody: { error: "Speaker not found" } };
            }

            // Update the segment with confirmed speaker
            segment.speakerName = speaker.name;
            segment.speakerId = speaker.id;

            // Update speaker's interaction count
            speaker.interactionCount += 1;
            speaker.lastSeenAt = interaction.timestamp;
            speaker.updatedAt = new Date().toISOString();
            await saveSpeaker(speaker);
        }

        // Save updated interaction
        interaction.updatedAt = new Date().toISOString();
        await saveInteraction(interaction);

        context.log(`Feedback submitted for interaction ${interactionId}, segment ${body.segmentIndex}`);

        return { 
            jsonBody: { 
                success: true,
                updatedSegment: segment
            } 
        };
    } catch (err: any) {
        context.error("Error submitting feedback:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// GET /api/interactions/{id}/suggestions - Get speaker suggestions for segments
export async function getSpeakerSuggestions(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const interactionId = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const interaction = await getInteraction(interactionId, userId);
        if (!interaction) {
            return { status: 404, jsonBody: { error: "Interaction not found" } };
        }

        const userSpeakers = await getSpeakersByUser(userId);
        
        // For each segment without a confirmed speaker, provide suggestions
        const suggestions = interaction.speakers?.map((segment, index) => {
            // If already has a confirmed speaker name (not "Speaker A/B"), skip
            if (segment.speakerName && !segment.speakerName.startsWith("Speaker")) {
                return {
                    segmentIndex: index,
                    confirmed: true,
                    speakerId: segment.speakerId,
                    speakerName: segment.speakerName
                };
            }

            // Otherwise, suggest all enrolled speakers as options
            return {
                segmentIndex: index,
                confirmed: false,
                currentLabel: segment.speakerId,
                suggestions: userSpeakers.map(s => ({
                    id: s.id,
                    name: s.name,
                    avatarColor: s.avatarColor,
                    confidence: 0.5 // Placeholder - would be from actual identification
                }))
            };
        }) || [];

        return { jsonBody: { suggestions } };
    } catch (err: any) {
        context.error("Error getting suggestions:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

app.http('submitFeedback', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: 'interactions/{id}/feedback',
    handler: submitFeedback
});

app.http('getSpeakerSuggestions', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: 'interactions/{id}/suggestions',
    handler: getSpeakerSuggestions
});

