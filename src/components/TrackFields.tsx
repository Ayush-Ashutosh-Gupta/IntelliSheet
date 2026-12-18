import React from 'react';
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
} from '../syllabus';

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

/**
 * Free-text student track fields, used by the boot setup and settings.
 * Every field accepts any value; suggestions only help typing.
 */
export const TrackFields: React.FC<TrackFieldsProps> = ({ value, onChange, idPrefix = 'track' }) => {
  const update = (patch: Partial<TrackFieldsValue>) => onChange({ ...value, ...patch });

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

  const branches = branchesFor(value.programme);
  const specialisations = specialisationsFor(value.branch);
  const seniorGrade = isSeniorGrade(value.year);
  const streamValue = SCHOOL_STREAMS.includes(value.stream) ? value.stream : SCHOOL_STREAMS[0];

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
          Type any board, university, college or exam. The app searches the web for the official syllabus pages and builds your syllabus from them.
        </p>
      </div>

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
              {SCHOOL_BOARDS.map((b) => (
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
              onChange={(e) => update({ year: e.target.value })}
              className="theme-input"
              placeholder="e.g. Grade 10, Class 12"
            />
            <datalist id={`${idPrefix}-grades`}>
              {SCHOOL_GRADES.map((g) => (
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
              {[...UNIVERSITY_PROGRAMMES, ...EXAM_SUGGESTIONS].map((p) => (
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
              {UNIVERSITY_YEARS.map((y) => (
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
