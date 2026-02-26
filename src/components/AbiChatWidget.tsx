import { useState, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mic } from 'lucide-react';
import { useScribe, CommitStrategy } from '@elevenlabs/react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export function AbiChatWidget() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isListening, setIsListening] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const scribe = useScribe({
    modelId: 'scribe_v2_realtime',
    commitStrategy: CommitStrategy.VAD,
    onPartialTranscript: (data) => {
      setInputValue((prev) => {
        const committed = committedRef.current;
        return committed ? `${committed} ${data.text}` : data.text;
      });
    },
    onCommittedTranscript: (data) => {
      committedRef.current = committedRef.current
        ? `${committedRef.current} ${data.text}`
        : data.text;
      setInputValue(committedRef.current);
    },
  });

  const committedRef = useRef('');

  const toggleListening = useCallback(async () => {
    if (isListening) {
      scribe.disconnect();
      setIsListening(false);
      return;
    }

    try {
      // Ensure the bar is open
      if (!isOpen) setIsOpen(true);

      committedRef.current = inputValue;

      const { data, error } = await supabase.functions.invoke(
        'elevenlabs-scribe-token'
      );

      if (error || !data?.token) {
        throw new Error(error?.message || 'No token received');
      }

      await scribe.connect({
        token: data.token,
        microphone: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      setIsListening(true);
    } catch (e) {
      console.error('Speech-to-text error:', e);
      toast({
        variant: 'destructive',
        title: 'Microphone error',
        description:
          e instanceof Error ? e.message : 'Could not start transcription',
      });
    }
  }, [isListening, isOpen, inputValue, scribe]);

  const handleSubmit = useCallback(() => {
    if (!inputValue.trim()) return;
    const prompt = inputValue.trim();
    if (isListening) {
      scribe.disconnect();
      setIsListening(false);
    }
    setInputValue('');
    committedRef.current = '';
    setIsOpen(false);
    navigate(`/abi?prompt=${encodeURIComponent(prompt)}`);
  }, [inputValue, isListening, scribe, navigate]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  }, [handleSubmit]);

  // Hide widget on /abi page
  if (location.pathname === '/abi') return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-0">
      {/* Slide-out input bar */}
      <div
        className={`h-12 bg-slate-900 rounded-full flex items-center overflow-hidden transition-all duration-300 ease-out ${
          isOpen ? 'w-[340px] opacity-100 mr-2' : 'w-0 opacity-0'
        }`}
      >
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Work with Abi..."
          className="flex-1 h-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none px-5 min-w-0"
        />
        <button
          onClick={toggleListening}
          className={`transition-colors pr-4 flex-shrink-0 ${
            isListening
              ? 'text-red-500 animate-pulse'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Mic className="h-4 w-4" />
        </button>
      </div>

      {/* Floating trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-12 h-12 rounded-full bg-slate-900 shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 flex items-center justify-center flex-shrink-0"
      >
        <img src="/abi-logo.png" alt="Abi" className="w-7 h-7 rounded-full" />
      </button>
    </div>
  );
}
