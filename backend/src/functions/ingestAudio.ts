import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { BlobServiceClient } from "@azure/storage-blob";

export async function ingestAudio(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);

    const body = await request.blob(); // Get the body as a Blob (web standard)
    // Note: In Node.js context, we might need to handle this differently depending on Azure Functions version
    // But V4 usually supports standard Request/Response. 
    // If body is empty, we check text or buffer.
    
    // For binary upload, we expect the body to be the audio file content
    const arrayBuffer = await body.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length === 0) {
        return { status: 400, body: "No audio data received" };
    }

    try {
        const connectionString = process.env.AzureWebJobsStorage;
        if (!connectionString) {
            return { status: 500, body: "Storage configuration missing" };
        }

        const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
        const containerName = "audio-uploads";
        const containerClient = blobServiceClient.getContainerClient(containerName);

        // Ensure container exists
        await containerClient.createIfNotExists();

        const blobName = `audio-${Date.now()}.wav`; // Assuming WAV for now
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);

        // Upload data
        await blockBlobClient.uploadData(buffer);
        context.log(`Uploaded blob ${blobName} successfully`);

        return { body: `Uploaded ${blobName}, size: ${buffer.length}` };

    } catch (error: any) {
        context.error("Error uploading to blob:", error);
        return { status: 500, body: `Upload failed: ${error.message}` };
    }
};

app.http('ingestAudio', {
    methods: ['POST'],
    authLevel: 'function',
    handler: ingestAudio
});

