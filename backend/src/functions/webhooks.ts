import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { v4 as uuidv4 } from "uuid";
import { 
    saveWebhook, 
    getWebhook, 
    getWebhooksByUser, 
    deleteWebhook, 
    Webhook,
    WebhookEventType 
} from "../lib/webhooks";

const VALID_EVENTS: WebhookEventType[] = [
    "interaction.created",
    "interaction.transcribed",
    "interaction.summarized",
    "action.note",
    "action.remember",
    "action.summarize"
];

// GET /api/webhooks - List all webhooks
export async function listWebhooks(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const webhooks = await getWebhooksByUser(userId);
        
        // Don't expose secrets in list view
        const safeWebhooks = webhooks.map(w => ({
            ...w,
            secret: w.secret ? "****" : undefined
        }));
        
        return { jsonBody: { webhooks: safeWebhooks } };
    } catch (err: any) {
        context.error("Error fetching webhooks:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// POST /api/webhooks - Create a new webhook
export async function createWebhook(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const body = await request.json() as {
            name: string;
            url: string;
            secret?: string;
            events: WebhookEventType[];
        };
        
        // Validation
        if (!body.name || body.name.trim().length === 0) {
            return { status: 400, jsonBody: { error: "Webhook name is required" } };
        }
        
        if (!body.url || !isValidUrl(body.url)) {
            return { status: 400, jsonBody: { error: "Valid webhook URL is required" } };
        }
        
        if (!body.events || body.events.length === 0) {
            return { status: 400, jsonBody: { error: "At least one event type is required" } };
        }
        
        // Validate event types
        for (const event of body.events) {
            if (!VALID_EVENTS.includes(event)) {
                return { status: 400, jsonBody: { error: `Invalid event type: ${event}` } };
            }
        }

        const webhook: Webhook = {
            id: uuidv4(),
            userId,
            name: body.name.trim(),
            url: body.url,
            secret: body.secret,
            events: body.events,
            enabled: true,
            failureCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        await saveWebhook(webhook);
        context.log(`Created webhook ${webhook.id}`);

        return { 
            status: 201, 
            jsonBody: {
                ...webhook,
                secret: webhook.secret ? "****" : undefined
            }
        };
    } catch (err: any) {
        context.error("Error creating webhook:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// GET /api/webhooks/{id} - Get a single webhook
export async function getWebhookById(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const id = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const webhook = await getWebhook(id, userId);
        
        if (!webhook) {
            return { status: 404, jsonBody: { error: "Webhook not found" } };
        }

        return { 
            jsonBody: {
                ...webhook,
                secret: webhook.secret ? "****" : undefined
            }
        };
    } catch (err: any) {
        context.error("Error fetching webhook:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// PATCH /api/webhooks/{id} - Update a webhook
export async function updateWebhook(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const id = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const webhook = await getWebhook(id, userId);
        
        if (!webhook) {
            return { status: 404, jsonBody: { error: "Webhook not found" } };
        }

        const body = await request.json() as Partial<{
            name: string;
            url: string;
            secret: string;
            events: WebhookEventType[];
            enabled: boolean;
        }>;

        // Update fields
        if (body.name) webhook.name = body.name.trim();
        if (body.url && isValidUrl(body.url)) webhook.url = body.url;
        if (body.secret !== undefined) webhook.secret = body.secret || undefined;
        if (body.events && body.events.length > 0) {
            for (const event of body.events) {
                if (!VALID_EVENTS.includes(event)) {
                    return { status: 400, jsonBody: { error: `Invalid event type: ${event}` } };
                }
            }
            webhook.events = body.events;
        }
        if (body.enabled !== undefined) {
            webhook.enabled = body.enabled;
            if (body.enabled) {
                webhook.failureCount = 0; // Reset failure count on re-enable
            }
        }
        
        webhook.updatedAt = new Date().toISOString();
        await saveWebhook(webhook);

        return { 
            jsonBody: {
                ...webhook,
                secret: webhook.secret ? "****" : undefined
            }
        };
    } catch (err: any) {
        context.error("Error updating webhook:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// DELETE /api/webhooks/{id} - Delete a webhook
export async function deleteWebhookById(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const id = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const webhook = await getWebhook(id, userId);
        
        if (!webhook) {
            return { status: 404, jsonBody: { error: "Webhook not found" } };
        }

        await deleteWebhook(id, userId);
        return { status: 204 };
    } catch (err: any) {
        context.error("Error deleting webhook:", err);
        return { status: 500, jsonBody: { error: err.message } };
    }
}

// POST /api/webhooks/{id}/test - Test a webhook
export async function testWebhook(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const id = request.params.id;
    const userId = request.query.get("userId") || "default-user";
    
    try {
        const webhook = await getWebhook(id, userId);
        
        if (!webhook) {
            return { status: 404, jsonBody: { error: "Webhook not found" } };
        }

        // Send test payload
        const testPayload = {
            event: "test" as const,
            timestamp: new Date().toISOString(),
            data: {
                message: "This is a test webhook from Wearable AI",
                webhookId: webhook.id
            }
        };

        const axios = (await import("axios")).default;
        const response = await axios.post(webhook.url, testPayload, {
            headers: {
                "Content-Type": "application/json",
                "User-Agent": "WearableAI-Webhook/1.0",
                "X-Webhook-Event": "test"
            },
            timeout: 10000
        });

        return { 
            jsonBody: { 
                success: true, 
                statusCode: response.status,
                message: "Webhook test successful"
            }
        };
    } catch (err: any) {
        context.error("Error testing webhook:", err);
        return { 
            status: 200,
            jsonBody: { 
                success: false, 
                error: err.message,
                message: "Webhook test failed"
            }
        };
    }
}

function isValidUrl(url: string): boolean {
    try {
        new URL(url);
        return url.startsWith("https://") || url.startsWith("http://");
    } catch {
        return false;
    }
}

// Register routes
app.http('listWebhooks', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: 'webhooks',
    handler: listWebhooks
});

app.http('createWebhook', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: 'webhooks',
    handler: createWebhook
});

app.http('getWebhookById', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: 'webhooks/{id}',
    handler: getWebhookById
});

app.http('updateWebhook', {
    methods: ['PATCH'],
    authLevel: 'anonymous',
    route: 'webhooks/{id}',
    handler: updateWebhook
});

app.http('deleteWebhookById', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    route: 'webhooks/{id}',
    handler: deleteWebhookById
});

app.http('testWebhook', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: 'webhooks/{id}/test',
    handler: testWebhook
});

