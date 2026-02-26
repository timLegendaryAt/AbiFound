import { useState, useRef, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Send, Mic, Volume2, ArrowUp } from 'lucide-react';
import { useAbiChat, type AbiMessage } from '@/hooks/useAbiChat';
import ReactMarkdown from 'react-markdown';
import { useScribe, CommitStrategy } from '@elevenlabs/react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { WorkflowApprovalCard } from '@/components/abi/WorkflowApprovalCard';
import { SlotPickerCard } from '@/components/abi/SlotPickerCard';

/** Try to extract proposedSlots from a workflow step result */
function extractProposedSlots(msg: AbiMessage): { slots: any[]; attendeeNames?: string[] } | null {
  if (msg.metadata?.type !== 'workflow_plan') return null;
  const meta = msg.metadata;
  if (meta.status !== 'completed' || !meta.execution_steps) return null;

  for (const step of meta.execution_steps) {
    if (step.status !== 'completed' || !step.result) continue;
    try {
      const parsed = typeof step.result === 'string' ? JSON.parse(step.result) : step.result;
      if (parsed?.proposedSlots?.length > 0 && !parsed?.booked) {
        return { slots: parsed.proposedSlots, attendeeNames: parsed.attendeeNames };
      }
    } catch { /* skip */ }
  }
  return null;
}

export default function AbiChat() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { messages, isLoading, sendMessage, conversationId, handleWorkflowAction, statusMessage } = useAbiChat();
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const initialPromptSent = useRef(false);
  const committedRef = useRef('');

  // ElevenLabs Scribe for voice input
  const scribe = useScribe({
    modelId: 'scribe_v2_realtime',
    commitStrategy: CommitStrategy.VAD,
    onPartialTranscript: (data) => {
      setInput(() => {
        const committed = committedRef.current;
        return committed ? `${committed} ${data.text}` : data.text;
      });
    },
    onCommittedTranscript: (data) => {
      committedRef.current = committedRef.current
        ? `${committedRef.current} ${data.text}`
        : data.text;
      setInput(committedRef.current);
    },
  });

  const toggleListening = useCallback(async () => {
    if (isListening) {
      scribe.disconnect();
      setIsListening(false);
      return;
    }
    try {
      committedRef.current = input;
      const { data, error } = await supabase.functions.invoke('elevenlabs-scribe-token');
      if (error || !data?.token) throw new Error(error?.message || 'No token received');
      await scribe.connect({ token: data.token, microphone: { echoCancellation: true, noiseSuppression: true } });
      setIsListening(true);
    } catch (e) {
      console.error('Speech-to-text error:', e);
      toast({ variant: 'destructive', title: 'Microphone error', description: e instanceof Error ? e.message : 'Could not start transcription' });
    }
  }, [isListening, input, scribe]);

  // Auto-send initial prompt from query param
  useEffect(() => {
    if (initialPromptSent.current) return;
    const prompt = searchParams.get('prompt');
    if (prompt) {
      initialPromptSent.current = true;
      setSearchParams({}, { replace: true });
      sendMessage(prompt);
    }
  }, [searchParams, sendMessage, setSearchParams]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, statusMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    if (isListening) {
      scribe.disconnect();
      setIsListening(false);
    }
    committedRef.current = '';
    sendMessage(input);
    setInput('');
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto rounded-2xl bg-slate-950 border border-slate-800 mx-auto w-full max-w-4xl">
        <div className="flex flex-col gap-4 p-6">
          {messages.length === 0 && !isLoading && (
            <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
              <img src="/abi-logo.png" alt="Abi" className="w-12 h-12 rounded-full opacity-40" />
              <p className="text-sm">Start a conversation with Abi</p>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.metadata?.type === 'workflow_plan') {
              const meta = msg.metadata;
              const slotData = extractProposedSlots(msg);
              return (
                <div key={msg.id} className="flex flex-col items-start gap-2">
                  <WorkflowApprovalCard
                    summary={meta.summary}
                    steps={meta.steps}
                    status={meta.status}
                    executionSteps={meta.execution_steps}
                    onApprove={() => handleWorkflowAction(msg.id, 'approve')}
                    onReject={() => handleWorkflowAction(msg.id, 'reject')}
                  />
                  {slotData && (
                    <SlotPickerCard
                      slots={slotData.slots}
                      workflowRunId={meta.workflow_run_id}
                      attendeeNames={slotData.attendeeNames}
                    />
                  )}
                </div>
              );
            }


            return (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-slate-800 text-slate-100'
                      : 'bg-slate-900 border border-slate-800 text-slate-200'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <div className="prose prose-sm prose-invert max-w-none">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    msg.content
                  )}
                </div>
              </div>
            );
          })}

          {/* Live status message instead of bouncing dots */}
          {isLoading && statusMessage && messages[messages.length - 1]?.role !== 'assistant' && !messages[messages.length - 1]?.metadata && (
            <div className="flex justify-start">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
                <span className="text-sm text-slate-400 animate-pulse">{statusMessage}</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input bar */}
      <div className="pt-4 max-w-4xl mx-auto w-full">
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-3 bg-slate-900 rounded-2xl px-5 py-4 border border-slate-800"
        >
          <button
            type="button"
            onClick={toggleListening}
            className={`transition-colors flex-shrink-0 ${
              isListening ? 'text-red-500 animate-pulse' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Mic className="h-5 w-5" />
          </button>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
            className="flex-1 bg-transparent text-base text-white placeholder:text-slate-600 outline-none min-w-0"
          />
          <button type="button" className="text-slate-600 flex-shrink-0 hover:text-slate-400 transition-colors">
            <Volume2 className="h-5 w-5" />
          </button>
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-700 hover:bg-slate-600 disabled:opacity-30 transition-colors flex items-center justify-center text-white"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
