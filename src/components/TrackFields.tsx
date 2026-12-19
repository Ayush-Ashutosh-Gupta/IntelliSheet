import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  EXAM_SUGGESTIONS,
  INSTITUTE_SUGGESTIONS,
  SCHOOL_BOARDS,
  SCHOOL_GRADES,
  SCHOOL_STREAMS,
  UNIVERSITY_PROGRAMMES,
  UNIVERSITY_YEARS,
  branchesFor,
  specialisationsFor,
  yearsForProgramme,
  type CatalogueOfferings,
  type CatalogueProgramme,
} from '../syllabus';
import { findInstituteOfferings } from '../syllabus-web';

export interface TrackFieldsValue {
  level: 'school' | 'university';
  programme: string;
  year: string;
  stream: string;
  branch: string;
  specialisation: string;
  institute: string;
  country: string;
}

interface TrackFieldsProps {
  value: TrackFieldsValue;
  onChange: (next: TrackFieldsValue) => void;
  idPrefix?: string;
}

const COUNTRIES = ['India', 'USA', 'UK', 'Canada', 'Australia', 'Singapore', 'UAE'];

const isSeniorGrade = (year: string) =>
  /grade\s*(11|12)\b|class\s*(11|12)\b|\b(xi|xii)\b/i.test(year || '');

const dedupe = (items: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = String(item || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(String(item).trim());
  }
  return out;
};

/**
 * Free-text student track fields, used by the boot setup and settings.
 * Every field accepts any value. Typing an institute looks up the courses,
 * boards and grades it offers, and shows them as quick picks. Suggestions
 * only help typing; nothing is locked.
 */
export const TrackFields: React.FC<TrackFieldsProps> = ({ value, onChange, idPrefix = 'track' }) => {
  const [offerings, setOfferings] = useState<CatalogueOfferings | null>(null);
  const [lookupStage, setLookupStage] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const requestRef = useRef(0);

  const institute = value.institute.replace(/\s+/g, ' ').trim();

  useEffect(() => {
    const requestId = ++requestRef.current;
    if (institute.length < 3) {
      setOfferings(null);
      setLookingUp(false);
      setLookupStage('');
      return;
    }

    let cancelled = false;
    setLookingUp(true);
    setLookupStage(`Looking up courses and grades for ${institute}…`);

    const timer = window.setTimeout(async () => {
      try {
        const result = await findInstituteOfferings(institute, value.country, value.level, (stage) => {
          if (!cancelled && requestRef.current === requestId) setLookupStage(stage);
        });
        if (cancelled || requestRef.current !== requestId) return;
        setOfferings(result);
      } catch {
        if (cancelled || requestRef.current !== requestId) return;
        setOfferings(null);
      } finally {
        if (!cancelled && requestRef.current === requestId) {
          setLookingUp(false);
          setLookupStage('');
        }
      }
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [institute, value.country, value.level]);

  const update = (patch: Partial<TrackFieldsValue>) => onChange({ ...value, ...patch });

  const setYear = (year: string) => {
    const patch: Partial<TrackFieldsValue> = { year };
    if (value.level === 'school' && isSeniorGrade(year) && !value.stream) {
      patch.stream = SCHOOL_STREAMS[0];
    }
    update(patch);
  };

  const setLevel = (level: 'school' | 'university') => {
    if (level === value.level) {
      update({});
      return;
    }
    onChange({
      ...value,
      level,
      programme: level === 'school' ? 'CBSE' : 'BTech',
      year: level === 'school' ? 'Grade 9' : 'Semester 1',
      stream: '',
      branch: level === 'university' ? 'CSE' : '',
      specialisation: level === 'university' ? 'Core' : '',
      institute: '',
    });
  };

  const setProgramme = (programme: string) => {
    const branchList = branchesFor(programme);
    if (branchList.length > 0) {
      if (!value.branch || !branchList.includes(value.branch)) {
        const firstBranch = branchList[0];
        update({
          programme,
          branch: firstBranch,
          specialisation: specialisationsFor(firstBranch)[0] || '',
        });
        return;
      }
      update({ programme });
      return;
    }
    // A known non-branch programme (BSc, MBA, NEET...) has no engineering branch.
    if (UNIVERSITY_PROGRAMMES.includes(programme)) {
      update({ programme, branch: '', specialisation: '' });
      return;
    }
    update({ programme });
  };

  const setBranch = (branch: string) => {
    const specList = specialisationsFor(branch);
    update({ branch, specialisation: specList[0] || '' });
  };

  const chooseProgramme = (programme: CatalogueProgramme) => {
    const branchList = programme.branches.length > 0 ? programme.branches : branchesFor(programme.name);
    const nextBranch = branchList.length > 0 ? (branchList.includes(value.branch) ? value.branch : branchList[0]) : '';
    const nextSpec = nextBranch ? (specialisationsFor(nextBranch)[0] || '') : '';
    const nextYear = programme.years.length > 0 && !programme.years.includes(value.year) ? programme.years[0] : value.year;
    update({
      programme: programme.name,
      branch: nextBranch,
      specialisation: nextSpec,
      year: nextYear || value.year,
    });
  };

  const offeredProgramme = useMemo(() => {
    if (!offerings || offerings.kind !== 'university') return undefined;
    const key = (value.programme || '').trim().toLowerCase();
    if (!key) return undefined;
    return offerings.programmes.find((p) => p.name.trim().toLowerCase() === key);
  }, [offerings, value.programme]);

  const branches = dedupe([
    ...(offeredProgramme?.branches || []),
    ...branchesFor(value.programme),
  ]);
  const specialisations = specialisationsFor(value.branch);
  const seniorGrade = isSeniorGrade(value.year);
  const streamValue = SCHOOL_STREAMS.includes(value.stream) ? value.stream : SCHOOL_STREAMS[0];

  const boardOptions = dedupe([
    ...(offerings?.kind === 'school' ? offerings.boards : []),
    ...SCHOOL_BOARDS,
  ]);
  const gradeOptions = dedupe([
    ...(offerings?.kind === 'school' ? offerings.grades : []),
    ...SCHOOL_GRADES,
  ]);
  const programmeOptions = dedupe([
    ...(offerings?.kind === 'university' ? offerings.programmes.map((p) => p.name) : []),
    ...UNIVERSITY_PROGRAMMES,
    ...EXAM_SUGGESTIONS,
  ]);
  const yearOptions = dedupe([
    ...(offeredProgramme?.years || []),
    ...(offerings?.kind === 'university' && !offeredProgramme
      ? offerings.programmes.flatMap((p) => p.years)
      : []),
    ...UNIVERSITY_YEARS,
  ]);

  const chipClass = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
      active
        ? 'glass text-cyan-500 border-cyan-500/40'
        : 'glass-soft theme-subtext border-transparent hover:text-cyan-500'
    }`;

  const showChips = !!offerings && !lookingUp;
  const schoolBoards = offerings?.kind === 'school' ? offerings.boards : [];
  const schoolGrades = offerings?.kind === 'school' ? offerings.grades : [];
  const universityProgrammes = offerings?.kind === 'university' ? offerings.programmes : [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="field-label">Level</label>
          <div className="flex gap-2 p-1 rounded-2xl glass-soft">
            {[
              { id: 'school', label: 'School (6-12)' },
              { id: 'university', label: 'University / Exam' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setLevel(option.id as 'school' | 'university')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                  value.level === option.id ? 'glass text-cyan-500' : 'text-zinc-500 hover:text-cyan-500'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="field-label">Country</label>
          <select
            value={value.country}
            onChange={(e) => update({ country: e.target.value })}
            className="theme-input"
          >
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <label className="field-label" htmlFor={`${idPrefix}-institute`}>Board / University / Institute</label>
        <input
          id={`${idPrefix}-institute`}
          list={`${idPrefix}-institutes`}
          type="text"
          value={value.institute}
          onChange={(e) => update({ institute: e.target.value })}
          className="theme-input"
          placeholder="e.g. CBSE, Anna University, Delhi University, IIT Madras, UPSC"
        />
        <datalist id={`${idPrefix}-institutes`}>
          {INSTITUTE_SUGGESTIONS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <p className="text-[11px] theme-subtext">
          Type any board, university, college or exam. IntelliSheet-AI looks up the official courses, boards and grades on offer, then builds your syllabus from official pages.
        </p>
      </div>

      {lookingUp && (
        <div className="flex items-center gap-3 rounded-2xl glass-soft px-4 py-3 text-xs theme-subtext" role="status" aria-live="polite">
          <span className="h-4 w-4 shrink-0 rounded-full border-2 border-cyan-500/30 border-t-cyan-500 animate-spin" />
          <span>{lookupStage || `Looking up courses and grades for ${institute}…`}</span>
        </div>
      )}

      {showChips && offerings?.kind === 'school' && (schoolBoards.length > 0 || schoolGrades.length > 0) && (
        <div className="space-y-3 rounded-2xl glass-soft p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold theme-heading">Boards</span>
            {schoolBoards.length === 0 && <span className="text-[11px] theme-subtext">Not listed on the pages found. Type the board below.</span>}
            {schoolBoards.map((board) => (
              <button
                key={board}
                type="button"
                aria-pressed={value.programme === board}
                onClick={() => update({ programme: board })}
                className={chipClass(value.programme === board)}
              >
                {board}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold theme-heading">Grades offered</span>
            {schoolGrades.length === 0 && <span className="text-[11px] theme-subtext">Not listed on the pages found. Type the grade below.</span>}
            {schoolGrades.map((grade) => (
              <button
                key={grade}
                type="button"
                aria-pressed={value.year === grade}
                onClick={() => setYear(grade)}
                className={chipClass(value.year === grade)}
              >
                {grade}
              </button>
            ))}
          </div>
          {offerings.note && offerings.source === 'catalogue' && (
            <p className="text-[11px] theme-subtext">{offerings.note}</p>
          )}
          {offerings.sources && offerings.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] theme-subtext">
              <span className="font-semibold">Official source links:</span>
              {offerings.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-500 hover:underline break-all"
                >
                  {src.title || src.url}
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {showChips && offerings?.kind === 'university' && (
        <div className="space-y-3 rounded-2xl glass-soft p-4">
          {universityProgrammes.length > 0 ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold theme-heading">Courses offered</span>
                {universityProgrammes.map((programme) => (
                  <button
                    key={programme.name}
                    type="button"
                    aria-pressed={value.programme === programme.name}
                    onClick={() => chooseProgramme(programme)}
                    className={chipClass(value.programme === programme.name)}
                  >
                    {programme.name}
                  </button>
                ))}
              </div>
              {offeredProgramme && offeredProgramme.branches.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold theme-heading">Branches</span>
                  {offeredProgramme.branches.map((branch) => (
                    <button
                      key={branch}
                      type="button"
                      aria-pressed={value.branch === branch}
                      onClick={() => setBranch(branch)}
                      className={chipClass(value.branch === branch)}
                    >
                      {branch}
                    </button>
                  ))}
                </div>
              )}
              {offeredProgramme && offeredProgramme.years.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold theme-heading">Semesters / Years</span>
                  {offeredProgramme.years.map((year) => (
                    <button
                      key={year}
                      type="button"
                      aria-pressed={value.year === year}
                      onClick={() => update({ year })}
                      className={chipClass(value.year === year)}
                    >
                      {year}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-[11px] theme-subtext">
              {offerings.note || 'No official course list was found online. Type your course, branch and semester below.'}
            </p>
          )}
          {offerings.source === 'catalogue' && offerings.note && universityProgrammes.length > 0 && (
            <p className="text-[11px] theme-subtext">{offerings.note}</p>
          )}
          {offerings.sources && offerings.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] theme-subtext">
              <span className="font-semibold">Official source links:</span>
              {offerings.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-500 hover:underline break-all"
                >
                  {src.title || src.url}
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {value.level === 'school' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="field-label" htmlFor={`${idPrefix}-board`}>Board</label>
            <input
              id={`${idPrefix}-board`}
              list={`${idPrefix}-boards`}
              type="text"
              value={value.programme}
              onChange={(e) => update({ programme: e.target.value })}
              className="theme-input"
              placeholder="e.g. CBSE, ICSE, State Board, IB"
            />
            <datalist id={`${idPrefix}-boards`}>
              {boardOptions.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>

          <div className="space-y-2">
            <label className="field-label" htmlFor={`${idPrefix}-grade`}>Grade</label>
            <input
              id={`${idPrefix}-grade`}
              list={`${idPrefix}-grades`}
              type="text"
              value={value.year}
              onChange={(e) => setYear(e.target.value)}
              className="theme-input"
              placeholder="e.g. Grade 10, Class 12"
            />
            <datalist id={`${idPrefix}-grades`}>
              {gradeOptions.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>

          {seniorGrade && (
            <div className="space-y-2 sm:col-span-2">
              <label className="field-label">Stream</label>
              <select value={streamValue} onChange={(e) => update({ stream: e.target.value })} className="theme-input">
                {SCHOOL_STREAMS.map((s) => <option key={s} value={s}>{s}</option>)}
                {value.stream && !SCHOOL_STREAMS.includes(value.stream) && (
                  <option value={value.stream}>{value.stream}</option>
                )}
              </select>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="field-label" htmlFor={`${idPrefix}-programme`}>Degree / Course / Exam</label>
            <input
              id={`${idPrefix}-programme`}
              list={`${idPrefix}-programmes`}
              type="text"
              value={value.programme}
              onChange={(e) => setProgramme(e.target.value)}
              className="theme-input"
              placeholder="e.g. BTech, MBBS, BSc Nursing, JEE Main, NEET"
            />
            <datalist id={`${idPrefix}-programmes`}>
              {programmeOptions.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div className="space-y-2">
            <label className="field-label" htmlFor={`${idPrefix}-year`}>Year / Semester</label>
            <input
              id={`${idPrefix}-year`}
              list={`${idPrefix}-years`}
              type="text"
              value={value.year}
              onChange={(e) => update({ year: e.target.value })}
              className="theme-input"
              placeholder="e.g. Semester 5, Year 2, 2026 attempt"
            />
            <datalist id={`${idPrefix}-years`}>
              {yearOptions.map((y) => (
                <option key={y} value={y} />
              ))}
            </datalist>
          </div>

          <div className="space-y-2">
            <label className="field-label" htmlFor={`${idPrefix}-branch`}>Branch / Subject</label>
            <input
              id={`${idPrefix}-branch`}
              list={`${idPrefix}-branches`}
              type="text"
              value={value.branch}
              onChange={(e) => setBranch(e.target.value)}
              className="theme-input"
              placeholder="e.g. CSE, Mechanical, General"
            />
            {branches.length > 0 && (
              <datalist id={`${idPrefix}-branches`}>
                {branches.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            )}
          </div>

          {specialisations.length > 0 && (
            <div className="space-y-2">
              <label className="field-label">Specialisation</label>
              <select
                value={specialisations.includes(value.specialisation) ? value.specialisation : specialisations[0]}
                onChange={(e) => update({ specialisation: e.target.value })}
                className="theme-input"
              >
                {specialisations.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TrackFields;
