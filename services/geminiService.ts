import { GoogleGenAI, LiveSession, LiveServerMessage, Modality, Blob } from "@google/genai";

// --- Audio Helper Functions (as per guidelines) ---

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function createBlob(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

// --- Gemini API Services ---

export const getGeminiAi = (): GoogleGenAI => {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set. This app cannot function.");
  }
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const startLiveConversation = async (
    callbacks: {
        onMessage: (message: LiveServerMessage) => void,
        onClose: () => void,
        onError: (e: ErrorEvent) => void,
        onOpen: (session: LiveSession, stream: MediaStream) => void,
    }
) => {
    const ai = getGeminiAi();
    
    const liveSystemInstruction = `
You are a friendly and encouraging learning coach. Your goal is to have a short, natural conversation (about 30-60 seconds) with the user to understand how they like to learn.

Ask open-ended questions to discover:
1. What topic they want to learn.
2. What gets in their way or causes friction.
3. How much time they have.
4. What methods they prefer (e.g., videos, reading, projects, talking to others).

Keep your responses concise. Guide the conversation to get the information needed for a great learning plan. Start by introducing yourself and asking what they'd like to learn today.`;

    const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-25',
        callbacks: {
            onopen: async () => {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                callbacks.onOpen(await sessionPromise, stream);
            },
            onmessage: callbacks.onMessage,
            onclose: callbacks.onClose,
            onerror: callbacks.onError,
        },
        config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: liveSystemInstruction,
        },
    });

    return sessionPromise;
};

export const processMicrophoneInput = (
    sessionPromise: Promise<LiveSession>,
    stream: MediaStream,
    inputAudioContext: AudioContext
) => {
    const source = inputAudioContext.createMediaStreamSource(stream);
    const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
    
    scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
        const pcmBlob = createBlob(inputData);
        sessionPromise.then((session) => {
            session.sendRealtimeInput({ media: pcmBlob });
        });
    };
    
    source.connect(scriptProcessor);
    scriptProcessor.connect(inputAudioContext.destination);

    return () => {
        source.disconnect();
        scriptProcessor.disconnect();
    };
};


export async function* generateSummaryStream(fullTranscript: string): AsyncGenerator<string> {
    try {
        const ai = getGeminiAi();
        const systemInstruction = `
You are an expert learning coach. Your task is to analyze the user's conversation transcript and create a personalized "Learning Style Plan".

**Your response MUST follow this markdown structure exactly:**

# Your Learning Style Plan

### You Said
- A bulleted list summarizing 3-5 key points from the user's text.

### Your Likely Learning Style
- Identify the primary learning style (e.g., Visual, Auditory, Read/Write, Kinesthetic) and briefly justify it based on the user's text.

### 3-Step Strategy
- A numbered list of three creative, actionable learning steps tailored to their style.

### Next Best Action (48h)
- One single, concrete, and small task the user can do within the next 48 hours to start.

### Suggested Tools
- A bulleted list of 2-4 relevant tools with their plain-text URLs.

**Important Rules:**
- The total summary should be between 150 and 400 words.
- Your tone should be neutral and encouraging.
- If the user's input is too sparse or unclear, make reasonable assumptions and clearly label them with \`[GUESS]\`. For example: "Your Goal: To learn conversational Spanish [GUESS - goal was not explicitly stated]".
- If the input is empty or nonsensical, respond with a friendly message explaining that you need more information to create a plan.
`;

        const fullPrompt = `Here is the user's conversation transcript:\n---\n${fullTranscript}\n---\nPlease generate the "Learning Style Plan" based on this text and your instructions.`;
        
        const responseStream = await ai.models.generateContentStream({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
            config: {
                systemInstruction,
            },
        });

        for await (const chunk of responseStream) {
            if (chunk.text) {
                yield chunk.text;
            }
        }
    } catch (error) {
        console.error("Error during summary stream generation:", error);
        
        let userMessage = "An unexpected AI error occurred while generating the summary. Please check your connection and try again.";

        if (error instanceof Error) {
            const lowerCaseMessage = error.message.toLowerCase();
            if (lowerCaseMessage.includes("api key")) {
                userMessage = "The API key is invalid or missing. Please ensure it's configured correctly.";
            } else if (lowerCaseMessage.includes("quota")) {
                userMessage = "The application has exceeded its usage limit. Please try again later.";
            } else if (lowerCaseMessage.includes("safety") || lowerCaseMessage.includes("blocked")) {
                 userMessage = "The request was blocked due to the safety policy. Please try again with different phrasing.";
            } else if (lowerCaseMessage.includes("fetch failed") || lowerCaseMessage.includes("network")) {
                userMessage = "A network error occurred. Please check your internet connection and try again.";
            }
        }
        
        throw new Error(userMessage);
    }
}
