import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ExternalLink, Globe, Plus, RefreshCcw, RefreshCw, Sparkles, Trash2, AlertTriangle, BookOpen } from 'lucide-react';
import type { SyllabusSubject, Track } from '../syllabus';
import { trackSummary } from '../syllabus';
import type { SyllabusBuildResult, SyllabusSource } from '../syllabus-web';

interface SyllabusStudioProps {
  track: Track;
  syllabus: SyllabusSubject[];
  source: 'default' | 'ai' | 'edited';
  sources?: SyllabusSource[];
  mode?: 'web' | 'outline';
  onChange: (
    subjects: SyllabusSubject[],
    source: 'default' | 'ai' | 'edited',
    meta?: { sources: SyllabusSource[]; mode?: 'web' | 'outline' },
  ) => void;
  onBuildAI: (onStage?: (stage: string) => void) => Promise<SyllabusBuildResult>;
  onReset: () => void;
  /** True while an automatic rebuild runs after the track changes. */
  busy?: boolean;
  /** Stage text for the automatic rebuild. */
  busyStage?: string;
  /** Error from the automatic rebuild, if it failed. */
  busyError?: string | null;
}

const makeId = () => `subj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
};

export const SyllabusStudio: React.FC<SyllabusStudioProps> = ({ track, syllabus, source, sources = [], mode, onChange, onBuildAI, onReset, busy = false, busyStage = '', busyError = null }) => {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const working = loading || busy;
  const workingStage = loading ? stage : busyStage;
  const shownError = error || busyError;

  const change = (next: SyllabusSubject[], nextSource: 'default' | 'ai' | 'edited' = 'edited') =>
    onChange(next, nextSource, { sources, mode });

  const toggleOpen = (id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const renameSubject = (id: string, name: string) => {
    change(syllabus.map((s) => (s.id === id ? { ...s, name } : s)));
  };

  const removeSubject = (id: string) => {
    change(syllabus.filter((s) => s.id !== id));
  };

  const moveSubject = (index: number, direction: -1 | 1) => {
    const next = syllabus.slice();
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    change(next);
  };

  const addSubject = () => {
    const subject: SyllabusSubject = { id: makeId(), name: 'New subject', chapters: ['New chapter'] };
    change([...syllabus, subject]);
    setOpenIds((prev) => [...prev, subject.id]);
  };

  const addChapter = (id: string) => {
    change(syllabus.map((s) => (s.id === id ? { ...s, chapters: [...s.chapters, 'New chapter'] } : s)));
  };

  const renameChapter = (id: string, index: number, value: string) => {
    change(syllabus.map((s) => (s.id === id ? { ...s, chapters: s.chapters.map((c, i) => (i === index ? value : c)) } : s)));
  };

  const removeChapter = (id: string, index: number) => {
    change(syllabus.map((s) => (s.id === id ? { ...s, chapters: s.chapters.filter((_, i) => i !== index) } : s)));
  };

  const moveChapter = (id: string, index: number, direction: -1 | 1) => {
    change(syllabus.map((s) => {
      if (s.id !== id) return s;
      const chapters = s.chapters.slice();
      const target = index + direction;
      if (target < 0 || target >= chapters.length) return s;
      const [item] = chapters.splice(index, 1);
      chapters.splice(target, 0, item);
      return { ...s, chapters };
    }));
  };

  const buildWithAI = async () => {
    if (working) return;
    setLoading(true);
    setError(null);
    setStage('Searching the web for official syllabus pages…');
    try {
      const built = await onBuildAI((next) => setStage(next));
      if (!built || !Array.isArray(built.subjects) || built.subjects.length === 0) {
        throw new Error('The AI returned an empty syllabus. Please try again.');
      }
      onChange(
        built.subjects.map((s, index) => ({ id: s.id || `ai-${index}-${Date.now()}`, name: s.name, chapters: s.chapters || [] })),
        'ai',
        { sources: built.sources || [], mode: built.mode === 'outline' ? 'outline' : 'web' },
      );
      setOpenIds([]);
    } catch (e: any) {
      setError(e?.message || 'Could not build the syllabus. Please try again.');
    } finally {
      setLoading(false);
      setStage('');
    }
  };

  const chapterTotal = syllabus.reduce((sum, s) => sum + s.chapters.length, 0);
  const isOutline = mode === 'outline';
  const sourceLabel = source === 'default'
    ? 'Built-in default'
    : source === 'edited'
      ? 'Edited by you'
      : isOutline
        ? 'General outline · IntelliSheet-AI'
        : 'Built from official web sources';

  return (
    <div className="space-y-8">
      <div className="glass sheen lift rounded-3xl p-6 sm:p-9 space-y-7">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-500">
              <BookOpen className="w-3.5 h-3.5" />
              {sourceLabel}
            </div>
            <h2 className="text-2xl sm:text-3xl theme-heading tracking-tight">My syllabus</h2>
            <p className="theme-subtext text-sm break-words">{trackSummary(track) || 'Set your level and programme in Settings'}</p>
            <p className="theme-subtext text-xs">
              {syllabus.length} subjects &middot; {chapterTotal} chapters
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={buildWithAI}
              disabled={working}
              className="btn-glass btn-primary px-5 py-3 text-sm"
            >
              {working ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {working ? 'Building…' : (syllabus.length > 0 && (source === 'ai' || source === 'edited') ? 'Find my syllabus again' : 'Build my syllabus')}
            </button>
            <button type="button" onClick={onReset} className="btn-glass btn-secondary px-5 py-3 text-sm">
              <RefreshCw className="w-4 h-4" />
              Reset to default
            </button>
          </div>
        </div>

        {working && (
          <div className="alert alert-warn text-xs" role="status" aria-live="polite">
            <RefreshCw className="w-4 h-4 animate-spin flex-shrink-0" />
            <span>{workingStage || 'Working on your syllabus…'}</span>
          </div>
        )}

        {shownError && (
          <div className="alert alert-error">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm flex-1">{shownError}</p>
            <button
              type="button"
              onClick={buildWithAI}
              disabled={working}
              className="btn-glass btn-secondary !px-3 !py-1.5 text-xs shrink-0 flex items-center gap-1.5"
            >
              <RefreshCcw className="w-3.5 h-3.5" /> Try again
            </button>
          </div>
        )}

        {isOutline && source !== 'default' && (
          <div className="alert alert-warn text-xs">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>
              <strong>General outline.</strong> An official syllabus source could not be reached or found for this track, so this is a general outline written by IntelliSheet-AI. Check your board or university website for the exact syllabus.
            </span>
          </div>
        )}

        {sources.length > 0 && source !== 'default' && (
          <div className="glass-soft rounded-2xl p-4 space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-500 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" /> Official source links
            </p>
            <ul className="space-y-1.5">
              {sources.map((item) => {
                const host = hostOf(item.url);
                return (
                  <li key={item.url}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-xs text-cyan-500 hover:underline break-words inline-flex items-start gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>
                        {item.title || host || item.url}
                        {host && <span className="theme-subtext"> · {host}</span>}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="alert alert-warn text-xs">
          <Sparkles className="w-4 h-4 flex-shrink-0" />
          Subjects and chapters below feed Academic Notes, Formula Sheet, Test Generator and Practice.
        </div>
      </div>

      <div className="space-y-4">
        {syllabus.length === 0 && (
          <div className="glass rounded-3xl p-10 text-center space-y-3">
            <p className="theme-heading font-bold">No subjects yet</p>
            <p className="theme-subtext text-sm">Add a subject or reset to the built-in default.</p>
          </div>
        )}

        {syllabus.map((subject, index) => {
          const isOpen = openIds.includes(subject.id);
          return (
            <div key={subject.id} className="glass rounded-2xl overflow-hidden">
              <div className="flex items-center gap-2 p-3 sm:p-4">
                <button
                  type="button"
                  onClick={() => toggleOpen(subject.id)}
                  className="p-2 rounded-xl text-zinc-400 hover:text-cyan-500 transition-colors shrink-0"
                  title={isOpen ? 'Hide chapters' : 'Show chapters'}
                >
                  {isOpen ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                </button>

                <input
                  value={subject.name}
                  onChange={(e) => renameSubject(subject.id, e.target.value)}
                  className="theme-input flex-1 min-w-0 !py-2 text-sm font-bold"
                  aria-label={`Subject ${index + 1} name`}
                />

                <span className="hidden sm:inline text-[11px] font-mono theme-subtext shrink-0">
                  {subject.chapters.length} ch
                </span>

                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => moveSubject(index, -1)} disabled={index === 0} className="p-2 rounded-lg text-zinc-500 hover:text-cyan-500 disabled:opacity-30 transition-colors" title="Move up">
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => moveSubject(index, 1)} disabled={index === syllabus.length - 1} className="p-2 rounded-lg text-zinc-500 hover:text-cyan-500 disabled:opacity-30 transition-colors" title="Move down">
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => removeSubject(subject.id)} className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 transition-colors" title="Delete subject">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="px-3 sm:px-4 pb-4 space-y-2">
                  {subject.chapters.map((chapter, chapterIndex) => (
                    <div key={`${subject.id}-${chapterIndex}`} className="flex items-center gap-2">
                      <span className="w-6 text-[11px] font-mono theme-subtext text-right shrink-0">{chapterIndex + 1}</span>
                      <input
                        value={chapter}
                        onChange={(e) => renameChapter(subject.id, chapterIndex, e.target.value)}
                        className="theme-input flex-1 min-w-0 !py-2 text-xs"
                        aria-label={`Chapter ${chapterIndex + 1} of ${subject.name}`}
                      />
                      <button type="button" onClick={() => moveChapter(subject.id, chapterIndex, -1)} disabled={chapterIndex === 0} className="p-1.5 rounded-lg text-zinc-500 hover:text-cyan-500 disabled:opacity-30" title="Move chapter up">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => moveChapter(subject.id, chapterIndex, 1)} disabled={chapterIndex === subject.chapters.length - 1} className="p-1.5 rounded-lg text-zinc-500 hover:text-cyan-500 disabled:opacity-30" title="Move chapter down">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => removeChapter(subject.id, chapterIndex)} className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400" title="Delete chapter">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => addChapter(subject.id)}
                    className="mt-1 w-full py-2 rounded-xl border border-dashed border-white/15 text-xs font-bold text-zinc-400 hover:text-cyan-400 hover:border-cyan-400/40 transition-colors flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" /> Add chapter
                  </button>
                </div>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={addSubject}
          className="w-full py-4 rounded-2xl border border-dashed border-white/15 text-sm font-bold text-zinc-400 hover:text-cyan-400 hover:border-cyan-400/40 transition-colors flex items-center justify-center gap-2"
        >
          <Plus className="w-5 h-5" /> Add subject
        </button>
      </div>
    </div>
  );
};

export default SyllabusStudio;
