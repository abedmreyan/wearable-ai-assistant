import axios from "axios";
import * as crypto from "crypto";
import { Webhook, WebhookPayload, WebhookEventType, getWebhooksForEvent, saveWebhook } from "./webhooks";

// Dispatch a webhook event to all registered endpoints
export async function dispatchWebhookEvent(
    userId: string, 
    event: WebhookEventType, 
    data: WebhookPayload["data"]
): Promise<{ success: number; failed: number }> {
    
    const webhooks = await getWebhooksForEvent(userId, event);
    
    if (webhooks.length === 0) {
        return { success: 0, failed: 0 };
    }

    const payload: WebhookPayload = {
        event,
        timestamp: new Date().toISOString(),
        data
    };

    const results = await Promise.allSettled(
        webhooks.map(webhook => sendWebhook(webhook, payload))
    );

    let success = 0;
    let failed = 0;

    for (let i = 0; i < results.length; i++) {
        if (results[i].status === "fulfilled") {
            success++;
        } else {
            failed++;
            // Increment failure count
            const webhook = webhooks[i];
            webhook.failureCount += 1;
            
            // Disable after 5 consecutive failures
            if (webhook.failureCount >= 5) {
                webhook.enabled = false;
                console.warn(`Webhook ${webhook.id} disabled after 5 failures`);
            }
            
            webhook.updatedAt = new Date().toISOString();
            await saveWebhook(webhook);
        }
    }

    return { success, failed };
}

async function sendWebhook(webhook: Webhook, payload: WebhookPayload): Promise<void> {
    const body = JSON.stringify(payload);
    
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "User-Agent": "WearableAI-Webhook/1.0",
        "X-Webhook-Event": payload.event,
        "X-Webhook-Timestamp": payload.timestamp
    };

    // Add HMAC signature if secret is configured
    if (webhook.secret) {
        const signature = crypto
            .createHmac("sha256", webhook.secret)
            .update(body)
            .digest("hex");
        headers["X-Webhook-Signature"] = `sha256=${signature}`;
    }

    try {
        const response = await axios.post(webhook.url, payload, {
            headers,
            timeout: 10000 // 10 second timeout
        });

        if (response.status >= 200 && response.status < 300) {
            // Success - reset failure count
            webhook.failureCount = 0;
            webhook.lastTriggered = new Date().toISOString();
            webhook.updatedAt = new Date().toISOString();
            await saveWebhook(webhook);
        } else {
            throw new Error(`Webhook returned status ${response.status}`);
        }
    } catch (error: any) {
        console.error(`Webhook ${webhook.id} failed:`, error.message);
        throw error;
    }
}

// Helper to trigger specific events
export async function triggerInteractionCreated(userId: string, interactionId: string) {
    return dispatchWebhookEvent(userId, "interaction.created", { interactionId });
}

export async function triggerInteractionTranscribed(
    userId: string, 
    interactionId: string, 
    transcript: string,
    speakers: string[]
) {
    return dispatchWebhookEvent(userId, "interaction.transcribed", { 
        interactionId, 
        transcript,
        speakers 
    });
}

export async function triggerInteractionSummarized(
    userId: string,
    interactionId: string,
    summary: string,
    keyPoints: string[],
    actionItems: string[]
) {
    return dispatchWebhookEvent(userId, "interaction.summarized", {
        interactionId,
        summary,
        keyPoints,
        actionItems
    });
}

export async function triggerActionEvent(
    userId: string,
    event: "action.note" | "action.remember" | "action.summarize",
    interactionId: string,
    metadata?: Record<string, any>
) {
    return dispatchWebhookEvent(userId, event, { interactionId, metadata });
}

