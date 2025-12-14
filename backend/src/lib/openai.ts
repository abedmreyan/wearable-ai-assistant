import { OpenAIClient, AzureKeyCredential } from "@azure/openai";

let client: OpenAIClient;

export function initOpenAI(): OpenAIClient {
    if (client) return client;

    const endpoint = process.env.OPENAI_ENDPOINT;
    const key = process.env.OPENAI_KEY;

    if (!endpoint || !key) {
        throw new Error("Azure OpenAI credentials not configured");
    }

    client = new OpenAIClient(endpoint, new AzureKeyCredential(key));
    return client;
}

export interface SummarizationResult {
    summary: string;
    keyPoints: string[];
    actionItems: string[];
}

export async function summarizeTranscript(transcript: string, speakerNames?: string[]): Promise<SummarizationResult> {
    const openai = initOpenAI();
    const deploymentName = process.env.OPENAI_DEPLOYMENT || "gpt-4";

    const speakerContext = speakerNames?.length 
        ? `The conversation involved: ${speakerNames.join(", ")}.` 
        : "";

    const systemPrompt = `You are an AI assistant that summarizes conversations. 
Provide a concise summary, key points, and any action items mentioned.
${speakerContext}
Respond in JSON format with keys: summary, keyPoints (array), actionItems (array).`;

    const response = await openai.getChatCompletions(deploymentName, [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Please summarize the following conversation:\n\n${transcript}` }
    ], {
        temperature: 0.3,
        maxTokens: 1000
    });

    const content = response.choices[0]?.message?.content || "{}";
    
    try {
        return JSON.parse(content) as SummarizationResult;
    } catch {
        return {
            summary: content,
            keyPoints: [],
            actionItems: []
        };
    }
}

