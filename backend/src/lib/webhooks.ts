import { CosmosClient, Database, Container } from "@azure/cosmos";

let client: CosmosClient;
let database: Database;
let webhooksContainer: Container;

const DATABASE_ID = "wearable-ai";
const WEBHOOKS_CONTAINER_ID = "webhooks";

export async function initWebhooksDB(): Promise<Container> {
    if (webhooksContainer) return webhooksContainer;

    const endpoint = process.env.COSMOS_ENDPOINT;
    const key = process.env.COSMOS_KEY;

    if (!endpoint || !key) {
        throw new Error("Cosmos DB credentials not configured");
    }

    client = new CosmosClient({ endpoint, key });
    
    const { database: db } = await client.databases.createIfNotExists({ id: DATABASE_ID });
    database = db;
    
    const { container: cont } = await database.containers.createIfNotExists({
        id: WEBHOOKS_CONTAINER_ID,
        partitionKey: { paths: ["/userId"] }
    });
    webhooksContainer = cont;

    return webhooksContainer;
}

export type WebhookEventType = 
    | "interaction.created"
    | "interaction.transcribed" 
    | "interaction.summarized"
    | "action.note"
    | "action.remember"
    | "action.summarize";

export interface Webhook {
    id: string;
    userId: string;
    name: string;
    url: string;
    secret?: string;
    events: WebhookEventType[];
    enabled: boolean;
    lastTriggered?: string;
    failureCount: number;
    createdAt: string;
    updatedAt: string;
}

export interface WebhookPayload {
    event: WebhookEventType;
    timestamp: string;
    data: {
        interactionId?: string;
        summary?: string;
        transcript?: string;
        speakers?: string[];
        actionItems?: string[];
        keyPoints?: string[];
        metadata?: Record<string, any>;
    };
}

export async function saveWebhook(webhook: Webhook): Promise<Webhook> {
    const cont = await initWebhooksDB();
    const { resource } = await cont.items.upsert(webhook);
    return resource as Webhook;
}

export async function getWebhook(id: string, userId: string): Promise<Webhook | null> {
    const cont = await initWebhooksDB();
    try {
        const { resource } = await cont.item(id, userId).read<Webhook>();
        return resource || null;
    } catch {
        return null;
    }
}

export async function getWebhooksByUser(userId: string): Promise<Webhook[]> {
    const cont = await initWebhooksDB();
    const { resources } = await cont.items
        .query<Webhook>({
            query: "SELECT * FROM c WHERE c.userId = @userId ORDER BY c.name ASC",
            parameters: [{ name: "@userId", value: userId }]
        })
        .fetchAll();
    return resources;
}

export async function getWebhooksForEvent(userId: string, event: WebhookEventType): Promise<Webhook[]> {
    const cont = await initWebhooksDB();
    const { resources } = await cont.items
        .query<Webhook>({
            query: "SELECT * FROM c WHERE c.userId = @userId AND c.enabled = true AND ARRAY_CONTAINS(c.events, @event)",
            parameters: [
                { name: "@userId", value: userId },
                { name: "@event", value: event }
            ]
        })
        .fetchAll();
    return resources;
}

export async function deleteWebhook(id: string, userId: string): Promise<void> {
    const cont = await initWebhooksDB();
    await cont.item(id, userId).delete();
}

