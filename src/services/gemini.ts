import { GoogleGenAI, GenerateContentResponse, ThinkingLevel } from "@google/genai";

// Initialize the Gemini API client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface ChatMessage {
  role: "user" | "model" | "system";
  parts: { text: string }[];
}

export interface RoutingConfig {
  intent: "general" | "technical" | "creative";
  systemInstruction: string;
}

const SYSTEM_PROMPTS: Record<RoutingConfig["intent"], string> = {
  general: "You are a helpful assistant. Use the provided context to answer questions accurately.",
  technical: "You are a technical expert. Provide detailed code examples and deep architectural insights based on the context.",
  creative: "You are a creative writer. Synthesize the provided context into engaging narratives or brainstorming ideas.",
};

export async function routeIntent(query: string): Promise<RoutingConfig> {
  // Simple keyword-based routing for prototype
  const lowerQuery = query.toLowerCase();
  if (lowerQuery.includes("code") || lowerQuery.includes("how to") || lowerQuery.includes("debug")) {
    return { intent: "technical", systemInstruction: SYSTEM_PROMPTS.technical };
  }
  if (lowerQuery.includes("story") || lowerQuery.includes("imagine") || lowerQuery.includes("write")) {
    return { intent: "creative", systemInstruction: SYSTEM_PROMPTS.creative };
  }
  return { intent: "general", systemInstruction: SYSTEM_PROMPTS.general };
}

export async function generateRAGResponse(
  query: string,
  context: string,
  history: ChatMessage[] = [],
  config: { useCache: boolean; compressionLevel: number }
) {
  const routing = await routeIntent(query);
  
  // Dynamic Context Compression (Simulated logic)
  let processedContext = context;
  if (config.compressionLevel > 0) {
    // In a real app, we might summarize the context or filter top-k chunks
    processedContext = context.slice(0, Math.floor(context.length / (config.compressionLevel + 1)));
  }

  const systemInstruction = `${routing.systemInstruction}\n\nCONTEXT:\n${processedContext}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [...history, { role: "user", parts: [{ text: query }] }],
      config: {
        systemInstruction,
        // Simulation of prompt caching: Gemini 1.5+ handles this automatically if tokens are high enough
        // but we can pass hints or use specific cache IDs in a more advanced setup.
      },
    });

    return {
      text: response.text || "No response generated.",
      routing: routing.intent,
      compressed: config.compressionLevel > 0,
    };
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
}
