import { app, InvocationContext } from "@azure/functions";
import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { v4 as uuidv4 } from "uuid";
import { saveInteraction, Interaction, SpeakerSegment } from "../lib/cosmosdb";
import { summarizeTranscript } from "../lib/openai";
import { 
    triggerInteractionCreated, 
    triggerInteractionTranscribed, 
    triggerInteractionSummarized,
    triggerActionEvent 
} from "../lib/webhookDispatcher";

async function transcribeAudio(blob: Buffer, context: InvocationContext): Promise<{ transcript: string; speakers: SpeakerSegment[] }> {
    const speechKey = process.env.SPEECH_KEY;
    const speechRegion = process.env.SPEECH_REGION;

    if (!speechKey || !speechRegion) {
        throw new Error("Speech credentials not configured");
    }

    const speechConfig = sdk.SpeechConfig.fromSubscription(speechKey, speechRegion);
    speechConfig.speechRecognitionLanguage = "en-US";
    
    const audioConfig = sdk.AudioConfig.fromWavFileInput(blob);
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

    return new Promise((resolve, reject) => {
        let transcript = "";
        const speakers: SpeakerSegment[] = [];
        let currentSpeaker = "Speaker A";
        let segmentStart = 0;
        
        recognizer.recognized = (s, e) => {
            if (e.result.reason === sdk.ResultReason.RecognizedSpeech) {
                const text = e.result.text;
                transcript += text + " ";
                
                // Basic speaker alternation (placeholder for real diarization)
                speakers.push({
                    speakerId: currentSpeaker,
                    text: text,
                    startTime: segmentStart,
                    endTime: segmentStart + e.result.duration / 10000000 // Convert to seconds
                });
                
                segmentStart += e.result.duration / 10000000;
                currentSpeaker = currentSpeaker === "Speaker A" ? "Speaker B" : "Speaker A";
                
                context.log(`RECOGNIZED: ${text}`);
            }
        };

        recognizer.canceled = (s, e) => {
            context.log(`CANCELED: Reason=${e.reason}`);
            if (e.reason === sdk.CancellationReason.Error) {
                reject(new Error(e.errorDetails));
            }
            recognizer.stopContinuousRecognitionAsync();
        };

        recognizer.sessionStopped = () => {
            context.log("Session stopped.");
            recognizer.stopContinuousRecognitionAsync();
            resolve({ transcript: transcript.trim(), speakers });
        };

        recognizer.startContinuousRecognitionAsync();
    });
}

export async function processAudio(blob: Buffer, context: InvocationContext): Promise<void> {
    context.log(`Processing audio blob with size ${blob.length} bytes`);
    
    // Extract metadata from trigger (blob name contains timestamp)
    const blobName = context.triggerMetadata?.name as string || `audio-${Date.now()}`;
    const userId = "default-user"; // TODO: Extract from metadata
    
    const interactionId = uuidv4();
    const timestamp = new Date().toISOString();
    
    // Create initial interaction record
    let interaction: Interaction = {
        id: interactionId,
        userId,
        timestamp,
        audioUrl: `https://storage.blob.core.windows.net/audio-uploads/${blobName}`,
        transcript: "",
        speakers: [],
        summary: "",
        status: "processing",
        createdAt: timestamp,
        updatedAt: timestamp
    };
    
    await saveInteraction(interaction);
    context.log(`Created interaction ${interactionId}`);

    // Trigger webhook: interaction created
    await triggerInteractionCreated(userId, interactionId);

    // Check for action phrase in metadata
    const actionPhrase = context.triggerMetadata?.actionPhrase as string | undefined;

    try {
        // Step 1: Transcribe
        const { transcript, speakers } = await transcribeAudio(blob, context);
        interaction.transcript = transcript;
        interaction.speakers = speakers;
        interaction.status = "transcribed";
        interaction.updatedAt = new Date().toISOString();
        await saveInteraction(interaction);
        context.log("Transcription complete");

        // Trigger webhook: transcription complete
        const speakerNames = [...new Set(speakers.map(s => s.speakerName || s.speakerId))];
        await triggerInteractionTranscribed(userId, interactionId, transcript, speakerNames);

        // Step 2: Summarize
        const summaryResult = await summarizeTranscript(transcript, speakerNames);
        interaction.summary = summaryResult.summary;
        interaction.status = "complete";
        interaction.updatedAt = new Date().toISOString();
        await saveInteraction(interaction);
        context.log("Summarization complete");

        // Trigger webhook: summarization complete
        await triggerInteractionSummarized(
            userId, 
            interactionId, 
            summaryResult.summary,
            summaryResult.keyPoints,
            summaryResult.actionItems
        );

        // Trigger action-specific webhooks if action phrase was detected
        if (actionPhrase) {
            if (actionPhrase.includes("note")) {
                await triggerActionEvent(userId, "action.note", interactionId, { phrase: actionPhrase });
            } else if (actionPhrase.includes("remember")) {
                await triggerActionEvent(userId, "action.remember", interactionId, { phrase: actionPhrase });
            } else if (actionPhrase.includes("summarize")) {
                await triggerActionEvent(userId, "action.summarize", interactionId, { phrase: actionPhrase });
            }
        }

    } catch (err) {
        context.error("Error processing audio:", err);
        interaction.status = "processing"; // Keep as processing to retry
        interaction.updatedAt = new Date().toISOString();
        await saveInteraction(interaction);
    }
}

app.storageBlob('processAudio', {
    path: 'audio-uploads/{name}',
    connection: 'AzureWebJobsStorage',
    handler: processAudio
});
