import { CosmosClient, Database, Container } from "@azure/cosmos";

let client: CosmosClient;
let database: Database;
let container: Container;

const DATABASE_ID = "wearable-ai";
const CONTAINER_ID = "interactions";

export async function initCosmosDB(): Promise<Container> {
    if (container) return container;

    const endpoint = process.env.COSMOS_ENDPOINT;
    const key = process.env.COSMOS_KEY;

    if (!endpoint || !key) {
        throw new Error("Cosmos DB credentials not configured");
    }

    client = new CosmosClient({ endpoint, key });
    
    // Create database if not exists
    const { database: db } = await client.databases.createIfNotExists({ id: DATABASE_ID });
    database = db;
    
    // Create container if not exists
    const { container: cont } = await database.containers.createIfNotExists({
        id: CONTAINER_ID,
        partitionKey: { paths: ["/userId"] }
    });
    container = cont;

    return container;
}

export interface Interaction {
    id: string;
    userId: string;
    timestamp: string;
    audioUrl: string;
    transcript: string;
    speakers: SpeakerSegment[];
    summary: string;
    status: "processing" | "transcribed" | "summarized" | "complete";
    createdAt: string;
    updatedAt: string;
}

export interface SpeakerSegment {
    speakerId: string;
    speakerName?: string;
    text: string;
    startTime: number;
    endTime: number;
}

export async function saveInteraction(interaction: Interaction): Promise<Interaction> {
    const cont = await initCosmosDB();
    const { resource } = await cont.items.upsert(interaction);
    return resource as Interaction;
}

export async function getInteraction(id: string, userId: string): Promise<Interaction | null> {
    const cont = await initCosmosDB();
    try {
        const { resource } = await cont.item(id, userId).read<Interaction>();
        return resource || null;
    } catch {
        return null;
    }
}

export async function getInteractionsByUser(userId: string): Promise<Interaction[]> {
    const cont = await initCosmosDB();
    const { resources } = await cont.items
        .query<Interaction>({
            query: "SELECT * FROM c WHERE c.userId = @userId ORDER BY c.timestamp DESC",
            parameters: [{ name: "@userId", value: userId }]
        })
        .fetchAll();
    return resources;
}

