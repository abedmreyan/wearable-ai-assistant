import { CosmosClient, Database, Container } from "@azure/cosmos";

let client: CosmosClient;
let database: Database;
let speakersContainer: Container;

const DATABASE_ID = "wearable-ai";
const SPEAKERS_CONTAINER_ID = "speakers";

export async function initSpeakersDB(): Promise<Container> {
    if (speakersContainer) return speakersContainer;

    const endpoint = process.env.COSMOS_ENDPOINT;
    const key = process.env.COSMOS_KEY;

    if (!endpoint || !key) {
        throw new Error("Cosmos DB credentials not configured");
    }

    client = new CosmosClient({ endpoint, key });
    
    const { database: db } = await client.databases.createIfNotExists({ id: DATABASE_ID });
    database = db;
    
    const { container: cont } = await database.containers.createIfNotExists({
        id: SPEAKERS_CONTAINER_ID,
        partitionKey: { paths: ["/userId"] }
    });
    speakersContainer = cont;

    return speakersContainer;
}

export interface Speaker {
    id: string;
    userId: string;
    name: string;
    profileId: string; // Azure Speaker Recognition profile ID
    enrollmentStatus: "pending" | "enrolling" | "enrolled" | "failed";
    enrollmentCount: number;
    avatarColor: string;
    interactionCount: number;
    lastSeenAt?: string;
    createdAt: string;
    updatedAt: string;
}

export interface SpeakerFeedback {
    id: string;
    interactionId: string;
    userId: string;
    segmentIndex: number;
    suggestedSpeakerId: string;
    confirmedSpeakerId?: string;
    status: "pending" | "confirmed" | "rejected";
    confidence: number;
    createdAt: string;
    resolvedAt?: string;
}

export async function saveSpeaker(speaker: Speaker): Promise<Speaker> {
    const cont = await initSpeakersDB();
    const { resource } = await cont.items.upsert(speaker);
    return resource as Speaker;
}

export async function getSpeaker(id: string, userId: string): Promise<Speaker | null> {
    const cont = await initSpeakersDB();
    try {
        const { resource } = await cont.item(id, userId).read<Speaker>();
        return resource || null;
    } catch {
        return null;
    }
}

export async function getSpeakerByProfileId(profileId: string): Promise<Speaker | null> {
    const cont = await initSpeakersDB();
    const { resources } = await cont.items
        .query<Speaker>({
            query: "SELECT * FROM c WHERE c.profileId = @profileId",
            parameters: [{ name: "@profileId", value: profileId }]
        })
        .fetchAll();
    return resources[0] || null;
}

export async function getSpeakersByUser(userId: string): Promise<Speaker[]> {
    const cont = await initSpeakersDB();
    const { resources } = await cont.items
        .query<Speaker>({
            query: "SELECT * FROM c WHERE c.userId = @userId ORDER BY c.name ASC",
            parameters: [{ name: "@userId", value: userId }]
        })
        .fetchAll();
    return resources;
}

export async function deleteSpeaker(id: string, userId: string): Promise<void> {
    const cont = await initSpeakersDB();
    await cont.item(id, userId).delete();
}

// Get all profile IDs for a user (for identification)
export async function getUserProfileIds(userId: string): Promise<string[]> {
    const speakers = await getSpeakersByUser(userId);
    return speakers
        .filter(s => s.enrollmentStatus === "enrolled" && s.profileId)
        .map(s => s.profileId);
}

