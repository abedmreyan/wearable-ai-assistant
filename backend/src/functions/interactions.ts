import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getInteractionsByUser, getInteraction } from "../lib/cosmosdb";

// GET /api/interactions - List all interactions for a user
export async function listInteractions(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log("Fetching interactions list");
    
    // TODO: Get userId from auth token
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const interactions = await getInteractionsByUser(userId);
        
        // Return summary list (not full transcripts)
        const summary = interactions.map(i => ({
            id: i.id,
            timestamp: i.timestamp,
            summary: i.summary?.substring(0, 200) + (i.summary?.length > 200 ? "..." : ""),
            status: i.status,
            speakerCount: new Set(i.speakers?.map(s => s.speakerId)).size
        }));
        
        return {
            jsonBody: { interactions: summary }
        };
    } catch (err: any) {
        context.error("Error fetching interactions:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// GET /api/interactions/{id} - Get single interaction detail
export async function getInteractionDetail(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const id = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    if (!id) {
        return { status: 400, jsonBody: { error: "Missing interaction ID" } };
    }
    
    try {
        const interaction = await getInteraction(id, userId);
        
        if (!interaction) {
            return { status: 404, jsonBody: { error: "Interaction not found" } };
        }
        
        return { jsonBody: interaction };
    } catch (err: any) {
        context.error("Error fetching interaction:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

app.http('listInteractions', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: 'interactions',
    handler: listInteractions
});

app.http('getInteractionDetail', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: 'interactions/{id}',
    handler: getInteractionDetail
});

