import React, { useEffect, useState } from 'react';
import { BrainCircuit, CheckCircle2, AlertTriangle, FlaskConical } from 'lucide-react';
import { AI_ENGINE_NAME, AI_BUSY_MESSAGE, generateWithProviders, aiFairState } from '../providers';

export const AISettings: React.FC = () => {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const state = aiFairState();

  const runTest = async () => {
    setBusy(true);
    setResult({ ok: false, text: 'Checking…' });
    try {
      const res = await generateWithProviders('Reply with one short word: ok');
      setResult({ ok: true, text: `Works. Answer: ${res.text.slice(0, 120)}` });
    } catch {
      setResult({ ok: false, text: AI_BUSY_MESSAGE });
    } finally {
      setBusy(false);
      setTick((x) => x + 1);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h3 className="text-lg sm:text-xl font-bold theme-heading flex items-center gap-2">
          <BrainCircuit className="w-5 h-5 text-cyan-400" /> {AI_ENGINE_NAME}
        </h3>
        <p className="theme-subtext text-sm">
          {AI_ENGINE_NAME} powers study notes, tests, practice, flashcards, summaries and research.
          If it is busy, wait a moment and try again.
        </p>
      </div>

      <div className="glass rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-3">
          {state.slowMs > 0 ? (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <div>
            <p className="font-bold theme-heading">{AI_ENGINE_NAME}</p>
            <p className="text-xs font-bold text-cyan-400">
              {state.slowMs > 0 ? 'Busy right now. Try again in a moment.' : 'Ready'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={runTest}
          disabled={busy}
          className="btn-glass btn-primary !px-4 !py-2 text-xs disabled:opacity-40 flex items-center gap-2"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          {busy ? 'Checking…' : 'Check'}
        </button>

        {result && (
          <p className={`text-xs font-bold break-words ${result.ok ? 'text-emerald-400' : 'text-red-400'}`}>
            {result.text}
          </p>
        )}
      </div>
    </div>
  );
};

export default AISettings;
