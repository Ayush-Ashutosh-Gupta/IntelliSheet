import React from 'react';
import {
  BRANCHES,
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

/**
 * The three levels of the student track, used by the boot setup and settings.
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
    onChange({
      ...value,
      programme,
      branch: branchList.length ? value.branch || branchList[0] : '',
      specialisation: branchList.length ? (value.specialisation || specialisationsFor(value.branch || branchList[0])[0] || '') : '',
    });
  };

  const setBranch = (branch: string) => {
    const specList = specialisationsFor(branch);
    update({ branch, specialisation: specList[0] || '' });
  };

  const branches = branchesFor(value.programme);
  const specialisations = specialisationsFor(value.branch);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="field-label">Level</label>
          <div className="flex gap-2 p-1 rounded-2xl glass-soft">
            {[
              { id: 'school', label: 'School (6-12)' },
              { id: 'university', label: 'University' },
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
        <label className="field-label" htmlFor={`${idPrefix}-institute`}>Institute name</label>
        <input
          id={`${idPrefix}-institute`}
          list={`${idPrefix}-institutes`}
          type="text"
          value={value.institute}
          onChange={(e) => update({ institute: e.target.value })}
          className="theme-input"
          placeholder="Start typing your school, board, university or college"
        />
        <datalist id={`${idPrefix}-institutes`}>
          {INSTITUTE_SUGGESTIONS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <p className="text-[11px] theme-subtext">
          Pick a suggestion or type any name. The AI uses it to match the real syllabus.
        </p>
      </div>

      {value.level === 'school' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="field-label">Grade</label>
            <select value={value.year} onChange={(e) => update({ year: e.target.value })} className="theme-input">
              {SCHOOL_GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <label className="field-label">Board</label>
            <select value={value.programme} onChange={(e) => update({ programme: e.target.value })} className="theme-input">
              {SCHOOL_BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>

          {(value.year === 'Grade 11' || value.year === 'Grade 12') && (
            <div className="space-y-2 sm:col-span-2">
              <label className="field-label">Stream</label>
              <select value={value.stream || SCHOOL_STREAMS[0]} onChange={(e) => update({ stream: e.target.value })} className="theme-input">
                {SCHOOL_STREAMS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="field-label">Programme</label>
            <select value={value.programme} onChange={(e) => setProgramme(e.target.value)} className="theme-input">
              {UNIVERSITY_PROGRAMMES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <input
              type="text"
              value={UNIVERSITY_PROGRAMMES.includes(value.programme) ? '' : value.programme}
              onChange={(e) => update({ programme: e.target.value })}
              className="theme-input mt-2"
              placeholder="Other programme (type here)"
            />
          </div>

          <div className="space-y-2">
            <label className="field-label">Year / Semester</label>
            <select value={value.year} onChange={(e) => update({ year: e.target.value })} className="theme-input">
              {UNIVERSITY_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          {branches.length > 0 && (
            <div className="space-y-2">
              <label className="field-label">Branch</label>
              <select value={value.branch || branches[0]} onChange={(e) => setBranch(e.target.value)} className="theme-input">
                {branches.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
          )}

          {specialisations.length > 0 && (
            <div className="space-y-2">
              <label className="field-label">Specialisation</label>
              <select
                value={value.specialisation || specialisations[0]}
                onChange={(e) => update({ specialisation: e.target.value })}
                className="theme-input"
              >
                {specialisations.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}

          {branches.length > 0 && !BRANCHES[value.programme] && null}
        </div>
      )}
    </div>
  );
};

export default TrackFields;
