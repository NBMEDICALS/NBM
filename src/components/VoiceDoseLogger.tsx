import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Volume2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { RefillReminder } from '../types/pharmacy';
import {
  parseVoiceDoseCommand,
  type VoiceAction,
  type VoiceCommandParseResult,
} from '../utils/voiceDoseParser';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface LoggedOutcome {
  action: VoiceAction;
  reminderId: string;
  medicineName: string;
  transcript: string;
  timestamp: string;
}

interface VoiceDoseLoggerProps {
  refills: RefillReminder[];
  onMarkDoseTaken: (id: string) => void;
  onUndoDose: (id: string) => void;
  onRequestRefill: (refill: RefillReminder) => void;
}

export function VoiceDoseLogger({
  refills,
  onMarkDoseTaken,
  onUndoDose,
  onRequestRefill,
}: VoiceDoseLoggerProps) {
  const speechCtor = useMemo(() => getSpeechRecognitionCtor(), []);
  const speechSupported = Boolean(speechCtor);

  const [listening, setListening] = useState(false);
  const [locale, setLocale] = useState<'en-IN' | 'en-US'>('en-IN');
  const [autoLog, setAutoLog] = useState(true);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [parseResult, setParseResult] = useState<VoiceCommandParseResult | null>(null);
  const [lastOutcome, setLastOutcome] = useState<LoggedOutcome | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors on unmount
      }
    };
  }, []);

  const executeAction = (reminder: RefillReminder, action: VoiceAction, transcript: string) => {
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (action === 'undo') {
      if (reminder.unitsRemaining >= reminder.totalUnits) {
        setVoiceError(`${reminder.medicineName} is already at full pack count (${reminder.totalUnits} pills).`);
        return;
      }
      onUndoDose(reminder.id);
      setLastOutcome({
        action: 'undo',
        reminderId: reminder.id,
        medicineName: reminder.medicineName,
        transcript,
        timestamp: timeLabel,
      });
      setParseResult(null);
      setVoiceError('');
      return;
    }

    if (reminder.unitsRemaining === 0) {
      setVoiceError(`${reminder.medicineName} has 0 pills left. Tap Refill to reorder.`);
      setParseResult({
        transcript,
        action: 'take',
        status: 'matched',
        match: reminder,
        candidates: [reminder],
        confidence: 'high',
      });
      return;
    }

    onMarkDoseTaken(reminder.id);
    setLastOutcome({
      action: 'take',
      reminderId: reminder.id,
      medicineName: reminder.medicineName,
      transcript,
      timestamp: timeLabel,
    });
    setParseResult(null);
    setVoiceError('');
  };

  const processTranscript = (raw: string) => {
    const result = parseVoiceDoseCommand(raw, refills);
    if (result.status === 'empty') {
      setVoiceError('No words detected. Try saying "Took Metformin" or type below.');
      return;
    }

    if (result.status === 'matched' && result.match && autoLog && result.confidence === 'high') {
      executeAction(result.match, result.action, result.transcript);
      return;
    }

    setLastOutcome(null);
    setVoiceError('');
    setParseResult(result);
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore if already stopped
    }
    setListening(false);
  };

  const startListening = () => {
    if (!speechCtor) {
      setVoiceError(
        'Voice recognition is unavailable in this browser. Type a command or tap a quick phrase below.'
      );
      return;
    }
    if (refills.length === 0) {
      setVoiceError('Add at least one medicine reminder before using voice dose logging.');
      return;
    }

    setVoiceError('');
    setInterimTranscript('');
    setParseResult(null);

    try {
      const recognition = new speechCtor();
      recognition.lang = locale;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let latestText = '';
      let hadError = false;

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0].transcript;
        }
        latestText = combined.trim();
        setInterimTranscript(latestText);
      };

      recognition.onerror = (event) => {
        hadError = true;
        setListening(false);
        switch (event.error) {
          case 'not-allowed':
          case 'service-not-allowed':
            setVoiceError(
              'Microphone permission was denied. Allow mic access in your browser settings or use quick typing below.'
            );
            break;
          case 'no-speech':
            setVoiceError('No speech heard. Hold close to the mic and try "Took Metformin".');
            break;
          case 'audio-capture':
            setVoiceError('No microphone detected on this device. Use the command box below.');
            break;
          case 'network':
            setVoiceError('Speech service could not be reached. Check connectivity or type below.');
            break;
          default:
            setVoiceError('Could not complete voice capture. Try again or type the command.');
            break;
        }
      };

      recognition.onend = () => {
        setListening(false);
        if (!hadError && latestText) {
          processTranscript(latestText);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError('Could not start microphone capture. Please try again or type your command.');
    }
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    processTranscript(manualInput);
    setManualInput('');
  };

  const examplePhrases = useMemo(() => {
    const first = refills[0]?.medicineName.split(' ')[0];
    const second = refills[1]?.medicineName.split(' ').slice(0, 2).join(' ');
    const list: string[] = [];
    if (first) list.push(`Took ${first}`);
    if (second) list.push(`Log ${second}`);
    if (first) list.push(`Undo ${first}`);
    return list;
  }, [refills]);

  return (
    <section
      className="rounded-2xl border border-primary-900/25 bg-surface p-4 sm:p-5 space-y-4"
      aria-label="Voice quick dose logging"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            aria-label={listening ? 'Stop voice listening' : 'Start voice command to log dose'}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all shadow-xs ${
              listening
                ? 'bg-red-600 hover:bg-red-700 text-white ring-4 ring-red-200'
                : 'bg-primary-900 hover:bg-primary-800 text-white'
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <div className="space-y-0.5">
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
              Voice Quick Dose Log
            </h2>
            <p className="text-xs text-[#526174]">
              {listening
                ? 'Listening now — say the medicine you took (e.g., "Took Metformin")'
                : 'Tap the mic and say "Took [medicine]" or "Undo [medicine]"'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            aria-label="Speech recognition accent"
            value={locale}
            onChange={(e) => setLocale(e.target.value as 'en-IN' | 'en-US')}
            className="h-9 px-2.5 rounded-lg border border-line bg-white text-xs font-semibold text-[#334155]"
          >
            <option value="en-IN">English (IN)</option>
            <option value="en-US">English (US)</option>
          </select>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoLog}
              onChange={(e) => setAutoLog(e.target.checked)}
              className="w-4 h-4 accent-[#0E5A31]"
            />
            Auto-log match
          </label>
        </div>
      </div>

      {/* Browser fallback notice when Web Speech API is absent */}
      {!speechSupported && (
        <div className="rounded-xl bg-amber-50 border border-amber-300/90 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            This browser does not support built-in speech-to-text. You can still type natural
            commands below or tap a quick phrase chip.
          </span>
        </div>
      )}

      {/* Active Listening Transcript */}
      {listening && (
        <div className="rounded-xl bg-white border border-primary-900/35 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Volume2 className="w-4 h-4 text-primary-900 shrink-0" />
            <p className="text-sm font-medium text-[#0F172A] truncate">
              {interimTranscript || 'Waiting for speech...'}
            </p>
          </div>
          <button
            type="button"
            onClick={stopListening}
            className="text-xs font-bold text-red-700 hover:underline shrink-0"
          >
            Stop
          </button>
        </div>
      )}

      {/* Quick Phrase Chips + Text Command Fallback */}
      {refills.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-semibold text-[#64748B] shrink-0 mr-0.5">Try:</span>
            {examplePhrases.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => processTranscript(phrase)}
                className="min-h-[34px] px-3 rounded-lg bg-white border border-line hover:border-primary-900/40 text-[11px] font-semibold text-primary-900 whitespace-nowrap shrink-0 transition-colors"
              >
                &ldquo;{phrase}&rdquo;
              </button>
            ))}
          </div>

          <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder='Or type command: "Took Metformin 500"'
              aria-label="Type a voice dose command"
              className="flex-1 h-11 px-3.5 rounded-xl border border-line bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-primary-900/20 focus:border-primary-900"
            />
            <button
              type="submit"
              aria-label="Run command"
              className="min-w-[44px] h-11 px-3.5 rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Log</span>
            </button>
          </form>
        </div>
      )}

      {/* Logged Confirmation Banner */}
      {lastOutcome && (
        <div
          className="rounded-xl bg-[#E7F4EC] border border-[#157A42]/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          role="status"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#0A4726]">
            <CheckCircle2 className="w-4 h-4 text-[#0E5A31] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                {lastOutcome.action === 'undo'
                  ? `Undid last dose for ${lastOutcome.medicineName}`
                  : `Marked 1 dose taken: ${lastOutcome.medicineName}`}
              </p>
              <p className="text-[#0A4726]/80">
                Heard &ldquo;{lastOutcome.transcript}&rdquo; · {lastOutcome.timestamp}
              </p>
            </div>
          </div>

          {lastOutcome.action === 'take' && (
            <button
              type="button"
              onClick={() => {
                onUndoDose(lastOutcome.reminderId);
                setLastOutcome(null);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-[#157A42]/30 text-xs font-bold text-[#0A4726] hover:bg-[#F3FAF6] shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo
            </button>
          )}
        </div>
      )}

      {/* Confirmation / Ambiguous / No Match Result */}
      {parseResult && (
        <div className="rounded-xl bg-white border border-line p-3.5 space-y-2.5">
          <p className="text-xs text-[#526174]">
            Heard: <strong className="text-[#0F172A]">&ldquo;{parseResult.transcript}&rdquo;</strong>
          </p>

          {parseResult.status === 'matched' && parseResult.match ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <p className="text-sm font-bold text-[#0F172A]">{parseResult.match.medicineName}</p>
                <p className="text-xs text-[#526174]">
                  {parseResult.match.dosage} · {parseResult.match.unitsRemaining} pills left
                </p>
              </div>
              {parseResult.action === 'take' && parseResult.match.unitsRemaining === 0 ? (
                <button
                  type="button"
                  onClick={() => onRequestRefill(parseResult.match!)}
                  className="min-h-[40px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0"
                >
                  Refill Now
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      executeAction(parseResult.match!, parseResult.action, parseResult.transcript)
                    }
                    className="min-h-[40px] px-4 rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold shrink-0"
                  >
                    {parseResult.action === 'undo' ? 'Confirm Undo' : 'Confirm Dose'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setParseResult(null)}
                    className="min-h-[40px] px-3 rounded-xl border border-line text-xs font-semibold text-[#475569]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-medium text-amber-900">
                {parseResult.spokenNote || 'Choose the medicine you meant:'}
              </p>
              <div className="flex flex-wrap gap-2">
                {parseResult.candidates.map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => executeAction(cand, parseResult.action, parseResult.transcript)}
                    className="min-h-[38px] px-3 rounded-lg bg-primary-100 border border-primary-900/25 text-xs font-bold text-primary-900 hover:bg-primary-100"
                  >
                    {parseResult.action === 'undo' ? 'Undo' : 'Log'} {cand.medicineName}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setParseResult(null)}
                  className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-[#64748B]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error Message */}
      {voiceError && (
        <div
          className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 flex items-start gap-2 text-xs font-medium text-red-900"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>{voiceError}</span>
        </div>
      )}
    </section>
  );
}
