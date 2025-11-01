import React, { useState, useRef, useEffect, useCallback } from 'react';
import { generateSummaryStream, startLiveConversation, processMicrophoneInput } from './services/geminiService';
import { AppState, TranscriptEntry } from './types';
import { LiveSession, LiveServerMessage } from '@google/genai';

// --- Audio Playback Helpers ---
let nextStartTime = 0;
const outputAudioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });

function decode(base64: string) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

async function decodeAudioData(data: Uint8Array): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length;
    const buffer = outputAudioContext.createBuffer(1, frameCount, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i] / 32768.0;
    }
    return buffer;
}

const playAudio = async (base64EncodedAudioString: string) => {
    nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
    const audioBuffer = await decodeAudioData(decode(base64EncodedAudioString));
    const source = outputAudioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outputAudioContext.destination);
    source.start(nextStartTime);
    nextStartTime = nextStartTime + audioBuffer.duration;
};


// --- UI Components ---

const WelcomeView: React.FC<{ onStart: () => void }> = ({ onStart }) => (
    <>
        <div className="text-center mb-8">
            <h1 className="text-4xl sm:text-5xl font-bold text-white mb-3">AI Learning Style Audit</h1>
            <p className="text-lg sm:text-xl text-gray-300">
                A short voice chat that discovers how you learn best—and turns it into a simple plan you can actually follow.
            </p>
        </div>
        <button
            onClick={onStart}
            className="w-full max-w-sm mx-auto bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 px-8 rounded-lg text-xl transition-all duration-300 transform hover:scale-105 shadow-lg flex items-center justify-center gap-3"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
            Start Live Conversation
        </button>
        <div className="mt-8 bg-gray-800/50 p-6 rounded-lg border border-gray-700 max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold mb-4 text-white">What to expect</h2>
            <ul className="space-y-4 text-gray-300">
                <li><strong>What you'll do (≈30s):</strong> Tap "Start," speak naturally about what you want to learn, what gets in your way, how much time you have, and how you prefer to take things in.</li>
                <li><strong>What you'll get (≈1-2 min):</strong> A 150–400 word summary: your likely learning style, a 3-step AI-powered plan, one AI-first next action, and a list of helpful tools—ready to copy.</li>
                <li><strong>Privacy note:</strong> No emails, no forms, no saved text. If something's unclear, I'll make a best-effort guess and label it clearly as [GUESS] so you can edit it later.</li>
            </ul>
        </div>
    </>
);

const ConversationView: React.FC<{ transcript: TranscriptEntry[], status: string, onStop: () => void }> = ({ transcript, status, onStop }) => (
    <div className="w-full max-w-2xl mx-auto">
        <div className="bg-gray-800 rounded-lg shadow-lg p-6 min-h-[60vh] flex flex-col">
            <div className="flex-grow space-y-4 overflow-y-auto pr-2">
                {transcript.map((entry, index) => (
                    <div key={index} className={`flex ${entry.source === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <p className={`max-w-prose p-3 rounded-lg ${entry.source === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-200'}`}>
                            {entry.text}
                        </p>
                    </div>
                ))}
            </div>
            <div className="flex-shrink-0 pt-6 text-center">
                 <div className="flex justify-center items-center mb-4">
                    <div className={`h-16 w-16 rounded-full bg-blue-500 flex items-center justify-center transition-all duration-300 ${status === 'listening' ? 'animate-pulse scale-110' : ''}`}>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                    </div>
                </div>
                <p className="text-gray-400 mb-4 h-6">{status.charAt(0).toUpperCase() + status.slice(1)}...</p>
                <button onClick={onStop} className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-md transition-colors">
                    End & Generate Plan
                </button>
            </div>
        </div>
    </div>
);

const SummaryView: React.FC<{ summary: string, isLoading: boolean, error: string | null, onCopy: () => void, copied: boolean, onReset: () => void }> = ({ summary, isLoading, error, onCopy, copied, onReset }) => (
     <div className="bg-gray-800 rounded-lg shadow-lg p-6 sm:p-8 w-full max-w-3xl">
        <h2 className="text-3xl font-bold mb-6 text-center text-white">
            {isLoading ? 'Generating Your Plan...' : 'Your Plan is Ready'}
        </h2>
        {error ? (
            <div className="text-center">
                <p className="text-red-400 bg-red-900/50 p-4 rounded-md">{error}</p>
            </div>
        ) : (
            <div className="bg-gray-900 p-4 rounded-md whitespace-pre-wrap text-gray-200 border border-gray-700 max-h-[50vh] overflow-y-auto">
                {summary}
                {isLoading && <span className="inline-block w-2 h-5 bg-white ml-1 animate-pulse" />}
            </div>
        )}
        <div className="mt-6 flex flex-col sm:flex-row gap-4">
            {!isLoading && summary && !error && (
                <button
                    onClick={onCopy}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-md inline-flex items-center justify-center transition-colors duration-300"
                >
                    {copied ? 'Copied!' : 'Copy Plan'}
                </button>
            )}
            <button
                onClick={onReset}
                className="flex-1 bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-6 rounded-md transition-colors duration-300"
            >
                {error ? 'Try Again' : 'Start Over'}
            </button>
        </div>
    </div>
);


// --- Main App Component ---

const App: React.FC = () => {
    const [appState, setAppState] = useState<AppState>(AppState.IDLE);
    const [summary, setSummary] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
    const [status, setStatus] = useState('idle');

    const sessionRef = useRef<LiveSession | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const cleanupMicRef = useRef<(() => void) | null>(null);
    const userInputRef = useRef('');
    const modelOutputRef = useRef('');

    const handleMessage = useCallback(async (message: LiveServerMessage) => {
        if (message.serverContent?.outputTranscription) {
            modelOutputRef.current += message.serverContent.outputTranscription.text;
            setStatus('speaking');
        } else if (message.serverContent?.inputTranscription) {
            userInputRef.current += message.serverContent.inputTranscription.text;
            setStatus('listening');
        }

        if (message.serverContent?.turnComplete) {
            setTranscript(prev => [
                ...prev,
                { source: 'user', text: userInputRef.current },
                { source: 'model', text: modelOutputRef.current },
            ].filter(e => e.text.trim() !== ''));
            userInputRef.current = '';
            modelOutputRef.current = '';
        }

        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
        if (base64Audio) {
            await playAudio(base64Audio);
        }
    }, []);

    const handleStart = async () => {
        setAppState(AppState.CONNECTING);
        setError(null);
        setTranscript([]);
        try {
            const session = await startLiveConversation({
                onMessage: handleMessage,
                onClose: () => { console.log('Session closed'); },
                onError: (e) => { 
                    console.error(e);
                    setError('A connection error occurred.');
                    setAppState(AppState.ERROR);
                },
                onOpen: (session, stream) => {
                    sessionRef.current = session;
                    streamRef.current = stream;
                    inputAudioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
                    cleanupMicRef.current = processMicrophoneInput(Promise.resolve(session), stream, inputAudioContextRef.current);
                    setAppState(AppState.CONVERSING);
                    setStatus('listening');
                },
            });
            sessionRef.current = session;
        } catch (e) {
            console.error(e);
            setError(e instanceof Error ? e.message : 'Failed to start conversation.');
            setAppState(AppState.ERROR);
        }
    };

    const handleStop = async () => {
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if(cleanupMicRef.current) {
            cleanupMicRef.current();
            cleanupMicRef.current = null;
        }
        if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
           await inputAudioContextRef.current.close();
        }
        
        setAppState(AppState.SHOWING_SUMMARY);
        setSummary('');
        setError(null);

        const fullTranscript = transcript.map(e => `${e.source === 'user' ? 'User' : 'Coach'}: ${e.text}`).join('\n');
        
        if (!fullTranscript.trim()) {
            setError("The conversation was too short to generate a plan. Please try again.");
            return;
        }

        try {
            const summaryStream = generateSummaryStream(fullTranscript);
            for await (const chunk of summaryStream) {
                setSummary(prev => prev + chunk);
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : "An unknown error occurred.");
        }
    };

    const handleCopy = () => {
        if (!summary || copied) return;
        navigator.clipboard.writeText(summary);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleReset = () => {
        setAppState(AppState.IDLE);
        setSummary('');
        setError(null);
        setCopied(false);
        setTranscript([]);
        setStatus('idle');
    };

    const renderContent = () => {
        switch (appState) {
            case AppState.IDLE:
                return <WelcomeView onStart={handleStart} />;
            case AppState.CONNECTING:
                return <p className="text-xl text-center">Connecting to the AI coach...</p>;
            case AppState.CONVERSING:
                return <ConversationView transcript={transcript} status={status} onStop={handleStop} />;
            case AppState.SHOWING_SUMMARY:
                const isLoading = !error && !summary;
                return <SummaryView summary={summary} isLoading={isLoading} error={error} onCopy={handleCopy} copied={copied} onReset={handleReset} />;
            case AppState.ERROR:
                return <SummaryView summary="" isLoading={false} error={error} onCopy={()=>{}} copied={false} onReset={handleReset} />;
            default:
                return null;
        }
    }

    return (
        <div className="bg-gray-900 text-gray-100 min-h-screen font-sans flex items-center justify-center p-4">
            <main className="w-full max-w-3xl mx-auto flex flex-col items-center">
                {renderContent()}
            </main>
        </div>
    );
};

export default App;
