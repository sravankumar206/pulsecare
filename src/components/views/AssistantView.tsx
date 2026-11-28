import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import { getSpeechLocale, t } from '../../utils/i18n';
import { apiFetch } from '../../lib/apiClient';

const TOPICS = [
  'General',
  'Diseases',
  'Nutrition',
  'Fitness',
  'Medicines',
  'Pregnancy',
  'Mental Health',
  'Child Care',
  'Elderly Care',
  'First Aid',
] as const;

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const AssistantView: React.FC = () => {
  const { activeProfile, profileSummaryText, language, chatHistory, addChatMessage, clearChatHistory } = useHealth();
  const labels = t(language);

  const [topic, setTopic] = useState<string>('General');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice Assistant state
  const [voiceListening, setVoiceListening] = useState(false);
  const [wakeWordMode, setWakeWordMode] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [voiceStatus, setVoiceStatus] = useState<string>('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [chatHistory.length]);

  const speakReply = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*#•]/g, ''));
    utterance.lang = getSpeechLocale(language);
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (textOverride?: string, fromVoice = false) => {
    const query = (textOverride ?? input).trim();
    if (!query) return;
    setErrorMsg(null);
    addChatMessage({ role: 'user', text: query, topic });
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          topic,
          history: chatHistory.map((m) => ({ role: m.role, text: m.text })),
          profileSummary: profileSummaryText,
          language,
          voiceMode: fromVoice,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Chat request failed');
      addChatMessage({ role: 'assistant', text: data.reply, topic });
      if (fromVoice || ttsEnabled) {
        speakReply(data.reply);
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to reach AI health assistant');
    } finally {
      setLoading(false);
    }
  };

  const startVoiceRecognition = (continuousWakeWord: boolean) => {
    const Win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = Win.SpeechRecognition || Win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Speech recognition is not supported in this browser. Try Chrome or Edge, or type your question.');
      return;
    }

    if (voiceListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setVoiceListening(false);
      setWakeWordMode(false);
      setVoiceStatus('');
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = continuousWakeWord;
    rec.interimResults = false;
    rec.lang = getSpeechLocale(language);

    rec.onresult = (event) => {
      const lastIdx = event.results.length - 1;
      const transcript = event.results[lastIdx]?.[0]?.transcript?.trim() || '';
      if (!transcript) return;

      if (continuousWakeWord) {
        const lower = transcript.toLowerCase();
        if (lower.includes('hey health')) {
          const cleaned = transcript.replace(/hey health[,:]?/i, '').trim();
          setVoiceStatus(`Heard wake word "Hey Health": "${cleaned || 'Listening...'}"`);
          if (cleaned) {
            void sendMessage(cleaned, true);
          }
        } else {
          setVoiceStatus(`Wake-word standby (heard: "${transcript}") — say "Hey Health ..."`);
        }
      } else {
        setVoiceStatus(`Transcribed: "${transcript}"`);
        void sendMessage(transcript, true);
        setVoiceListening(false);
      }
    };

    rec.onerror = (ev) => {
      setVoiceStatus(`Mic status: ${ev.error}`);
      setVoiceListening(false);
      setWakeWordMode(false);
    };

    rec.onend = () => {
      if (!continuousWakeWord) setVoiceListening(false);
    };

    recognitionRef.current = rec;
    rec.start();
    setVoiceListening(true);
    setWakeWordMode(continuousWakeWord);
    setVoiceStatus(continuousWakeWord ? 'Listening for wake word "Hey Health"...' : 'Speak your health question now...');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Panel: Voice Health Assistant ("Hey Health") & Topic Context */}
      <aside className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Voice Health Assistant</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {labels.askHeyHealth}. Supports Speech-to-Text and natural Text-to-Speech in {language}.
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => startVoiceRecognition(false)}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-colors ${
              voiceListening && !wakeWordMode
                ? 'bg-rose-600 text-white'
                : 'bg-teal-600 text-white hover:bg-teal-700'
            }`}
          >
            {voiceListening && !wakeWordMode ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {voiceListening && !wakeWordMode ? 'Stop Listening' : 'Tap to Speak Question'}
          </button>

          <button
            type="button"
            onClick={() => startVoiceRecognition(true)}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
              wakeWordMode
                ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-200'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
            }`}
          >
            <Mic className="h-3.5 w-3.5" />
            {wakeWordMode ? 'Wake Word Active: "Hey Health"' : 'Enable "Hey Health" Wake Word'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (ttsEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
              setTtsEnabled((v) => !v);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            {ttsEnabled ? <Volume2 className="h-3.5 w-3.5 text-teal-600" /> : <VolumeX className="h-3.5 w-3.5" />}
            {ttsEnabled ? 'Voice Replies: On' : 'Voice Replies: Muted'}
          </button>

          {voiceStatus && (
            <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {voiceStatus}
            </p>
          )}
        </div>

        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Consultation Topic</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {TOPICS.map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTopic(tp)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  topic === tp
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {tp}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Right Panel: Persistent AI Health Chatbot */}
      <section className="flex h-[600px] flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              AI Health Chatbot · {topic}
            </h3>
            <p className="text-xs text-slate-500">Context active for {activeProfile.name} · Responding in {language}</p>
          </div>
          {chatHistory.length > 0 && (
            <button
              type="button"
              onClick={clearChatHistory}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-6">
          {chatHistory.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Ask any question across Diseases, Nutrition, Medicines, Pregnancy, Child Care, Elderly Care, or First Aid
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {[
                  'What foods help lower LDL cholesterol naturally?',
                  'First aid steps for a minor kitchen burn?',
                  'How can I improve deep sleep quality?',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void sendMessage(sample)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-teal-500 dark:border-slate-700 dark:text-slate-300"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            chatHistory.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-teal-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-100'
                  }`}
                >
                  {msg.text}
                </div>
                <span className="mt-1 text-[11px] text-slate-400">
                  {msg.topic} · {msg.timestamp}
                </span>
              </div>
            ))
          )}
          {loading && <p className="text-xs text-slate-500">PulseCare AI is thinking...</p>}
          {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="flex items-center gap-2 border-t border-slate-200 p-4 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask about ${topic.toLowerCase()} in ${language}...`}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </section>
    </div>
  );
};
