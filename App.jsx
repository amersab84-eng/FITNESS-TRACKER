import React, { useEffect, useMemo, useState } from 'react';
import {
  Dumbbell,
  Scale,
  BarChart3,
  Save,
  Footprints,
  TrendingUp,
  Trash2,
  Plus,
} from 'lucide-react';

const STORAGE_KEY = 'amer_fitness_tracker_v1';

const sessionOptions = [
  'Rest', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms',
  'Chest + Triceps', 'Back + Biceps', 'Shoulders + Arms',
  'Run', 'Bike', 'Soccer', 'Other'
];

const extraActivityOptions = [
  'None', 'Walk', 'Run 6km', 'Run 10km', 'Bike Ride', 'Soccer', 'Stretching', 'Recovery Walk', 'Other'
];

const equipmentOptions = ['Machine', 'Dumbbell', 'Barbell', 'Cable', 'Bodyweight', 'Other'];

const sessionTemplates = {
  'Chest': [
    { exercise: 'Incline Press', equipment: 'Machine', sets: 3 },
    { exercise: 'Flat Press', equipment: 'Machine', sets: 3 },
    { exercise: 'Fly', equipment: 'Machine', sets: 3 },
  ],
  'Back': [
    { exercise: 'NG Pulldown', equipment: 'Machine', sets: 3 },
    { exercise: 'Iso Low Row', equipment: 'Machine', sets: 3 },
    { exercise: 'Single-Arm Lat Pulldown', equipment: 'Cable', sets: 3 },
  ],
  'Legs': [
    { exercise: 'Pendulum', equipment: 'Machine', sets: 3 },
    { exercise: 'Ham Curls', equipment: 'Machine', sets: 3 },
    { exercise: 'Leg Extensions', equipment: 'Machine', sets: 4 },
    { exercise: 'Standing Calf Raises', equipment: 'Machine', sets: 3 },
  ],
  'Shoulders': [
    { exercise: 'Shoulder Press', equipment: 'Machine', sets: 3 },
    { exercise: 'Lateral Raises', equipment: 'Dumbbell', sets: 4 },
    { exercise: 'Rear Delts', equipment: 'Machine', sets: 3 },
  ],
  'Arms': [
    { exercise: 'Cable Bar Curls', equipment: 'Cable', sets: 3 },
    { exercise: 'Hammer Curls', equipment: 'Dumbbell', sets: 4 },
    { exercise: 'Preacher Curls', equipment: 'Barbell', sets: 3 },
    { exercise: 'Rope Pushdown', equipment: 'Cable', sets: 4 },
    { exercise: 'Overhead Rope', equipment: 'Cable', sets: 3 },
  ],
  'Chest + Triceps': [
    { exercise: 'Incline Press', equipment: 'Machine', sets: 3 },
    { exercise: 'Flat Press', equipment: 'Machine', sets: 3 },
    { exercise: 'Fly', equipment: 'Machine', sets: 3 },
    { exercise: 'Rope Pushdown', equipment: 'Cable', sets: 4 },
    { exercise: 'Overhead Rope', equipment: 'Cable', sets: 3 },
  ],
  'Back + Biceps': [
    { exercise: 'NG Pulldown', equipment: 'Machine', sets: 3 },
    { exercise: 'Iso Low Row', equipment: 'Machine', sets: 3 },
    { exercise: 'Single-Arm Lat Pulldown', equipment: 'Cable', sets: 3 },
    { exercise: 'Incline Curls', equipment: 'Dumbbell', sets: 3 },
    { exercise: 'Hammer Curls', equipment: 'Dumbbell', sets: 4 },
  ],
  'Shoulders + Arms': [
    { exercise: 'Shoulder Press', equipment: 'Machine', sets: 3 },
    { exercise: 'Lateral Raises', equipment: 'Dumbbell', sets: 4 },
    { exercise: 'Rear Delts', equipment: 'Machine', sets: 3 },
    { exercise: 'Cable Bar Curls', equipment: 'Cable', sets: 3 },
    { exercise: 'Hammer Curls', equipment: 'Dumbbell', sets: 4 },
    { exercise: 'Rope Pushdown', equipment: 'Cable', sets: 4 },
    { exercise: 'Overhead Rope', equipment: 'Cable', sets: 3 },
  ],
};

const defaultTargets = {
  trainingCalories: 2200,
  restCalories: 2000,
  protein: 210,
  carbs: 155,
  fat: 60,
  steps: 12000,
};

const defaultState = {
  targets: defaultTargets,
  dailyLogs: {},
  weeklyMeasures: [],
  exerciseLogs: [],
};

const tabs = ['dashboard', 'daily', 'exercise', 'weekly', 'settings'];

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState, ...JSON.parse(raw) } : defaultState;
  } catch {
    return defaultState;
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function startOfWeek(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function formatNumber(value, digits = 1) {
  if (value === '' || value == null || Number.isNaN(Number(value))) return '-';
  return Number(value).toFixed(digits);
}

function getSessionType(session) {
  return session === 'Rest' ? 'rest' : 'training';
}

function compareExerciseRows(logs) {
  const sorted = [...logs].sort((a, b) => {
    const da = `${a.date}-${a.createdAt || 0}`;
    const db = `${b.date}-${b.createdAt || 0}`;
    return da.localeCompare(db);
  });

  const historyMap = {};

  return sorted.map((row) => {
    const key = `${row.session}|${row.exercise}|${row.equipment}|set${row.setNumber}`;
    const previous = historyMap[key] || [];

    const currentWeight = Number(row.weight || 0);
    const currentReps = Number(row.reps || 0);
    const currentVolume = currentWeight * currentReps;

    let lastRow = null;
    let bestRow = null;
    let status = 'First';

    if (previous.length > 0) {
      lastRow = previous[previous.length - 1];
      bestRow = previous.reduce((best, item) => {
        if (!best) return item;
        if (item.weight > best.weight) return item;
        if (item.weight === best.weight && item.reps > best.reps) return item;
        if (item.weight === best.weight && item.reps === best.reps && item.volume > best.volume) return item;
        return best;
      }, null);

      const beatsBest = currentWeight > bestRow.weight ||
        (currentWeight === bestRow.weight && currentReps > bestRow.reps) ||
        (currentWeight === bestRow.weight && currentReps === bestRow.reps && currentVolume > bestRow.volume);

      const beatsLast = currentWeight > lastRow.weight ||
        (currentWeight === lastRow.weight && currentReps > lastRow.reps) ||
        (currentWeight === lastRow.weight && currentReps === lastRow.reps && currentVolume > lastRow.volume);

      const belowLast = currentWeight < lastRow.weight ||
        (currentWeight === lastRow.weight && currentReps < lastRow.reps) ||
        (currentWeight === lastRow.weight && currentReps === lastRow.reps && currentVolume < lastRow.volume);

      if (beatsBest) status = 'PB';
      else if (beatsLast) status = 'Above Last';
      else if (belowLast) status = 'Below Last';
      else status = 'Match';
    }

    historyMap[key] = [...previous, { weight: currentWeight, reps: currentReps, volume: currentVolume }];

    return {
      ...row,
      volume: currentVolume,
      lastVolume: lastRow ? lastRow.volume : null,
      bestVolume: bestRow ? bestRow.volume : null,
      lastWeight: lastRow ? lastRow.weight : null,
      lastReps: lastRow ? lastRow.reps : null,
      bestWeight: bestRow ? bestRow.weight : null,
      bestReps: bestRow ? bestRow.reps : null,
      status,
    };
  });
}

function StatusPill({ status }) {
  const cls = {
    PB: 'pill pill-purple',
    'Above Last': 'pill pill-green',
    'Below Last': 'pill pill-red',
    Match: 'pill pill-gray',
    First: 'pill pill-outline',
  }[status || 'First'];

  return <span className={cls}>{status || 'First'}</span>;
}

function SelectField({ value, onChange, options }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
    </select>
  );
}

function CardSection({ title, icon, children, subtitle }) {
  const Icon = icon;
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title-row">
            {Icon ? <Icon size={18} /> : null}
            <h3>{title}</h3>
          </div>
          {subtitle ? <p className="subtext">{subtitle}</p> : null}
        </div>
      </div>
      <div className="card-body">{children}</div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [state, setState] = useState(loadState());
  const [dailyDate, setDailyDate] = useState(todayStr());
  const [templatePreview, setTemplatePreview] = useState([]);
  const [exerciseForm, setExerciseForm] = useState({
    date: todayStr(),
    session: 'Back',
    exercise: '',
    equipment: 'Machine',
    setNumber: '1',
    weight: '',
    reps: '',
    notes: '',
  });
  const [measureForm, setMeasureForm] = useState({
    weekStart: startOfWeek(todayStr()),
    avgWeight: '', waist: '', chest: '', arm: '', thigh: '', frontPinch: '', sidePinch: '',
  });

  useEffect(() => saveState(state), [state]);

  const dailyEntry = state.dailyLogs[dailyDate] || {
    date: dailyDate,
    session: 'Rest',
    extraActivity: 'None',
    calories: '', protein: '', carbs: '', fat: '', steps: '', weight: '', note: '',
  };

  const computedExerciseLogs = useMemo(() => compareExerciseRows(state.exerciseLogs), [state.exerciseLogs]);

  const weeklyAverages = useMemo(() => {
    const groups = {};
    Object.values(state.dailyLogs).forEach((row) => {
      const ws = startOfWeek(row.date);
      groups[ws] ||= [];
      groups[ws].push(row);
    });

    return Object.entries(groups)
      .map(([weekStart, rows]) => {
        const avg = (field) => {
          const vals = rows.map((r) => Number(r[field] || 0)).filter((v) => !Number.isNaN(v) && v > 0);
          if (!vals.length) return null;
          return vals.reduce((a, b) => a + b, 0) / vals.length;
        };
        return {
          weekStart,
          avgWeight: avg('weight'),
          avgCalories: avg('calories'),
          avgProtein: avg('protein'),
          avgCarbs: avg('carbs'),
          avgFat: avg('fat'),
          avgSteps: avg('steps'),
        };
      })
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  }, [state.dailyLogs]);

  const recentDailyRows = useMemo(() => {
    return Object.values(state.dailyLogs).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  }, [state.dailyLogs]);

  const updateDaily = (field, value) => {
    setState((prev) => ({
      ...prev,
      dailyLogs: {
        ...prev.dailyLogs,
        [dailyDate]: { ...dailyEntry, [field]: value },
      },
    }));
  };

  const addExerciseLog = () => {
    if (!exerciseForm.exercise || !exerciseForm.weight || !exerciseForm.reps) return;
    const row = {
      ...exerciseForm,
      createdAt: Date.now(),
      weight: Number(exerciseForm.weight),
      reps: Number(exerciseForm.reps),
      setNumber: Number(exerciseForm.setNumber),
    };
    setState((prev) => ({ ...prev, exerciseLogs: [...prev.exerciseLogs, row] }));
    setExerciseForm((f) => ({ ...f, weight: '', reps: '', notes: '', setNumber: String(Number(f.setNumber) + 1) }));
  };

  const loadSessionTemplate = (sessionName) => {
    const template = sessionTemplates[sessionName] || [];
    setTemplatePreview(template);
    if (template.length > 0) {
      setExerciseForm((prev) => ({
        ...prev,
        session: sessionName,
        exercise: template[0].exercise,
        equipment: template[0].equipment,
        setNumber: '1',
      }));
    }
  };

  const removeExerciseLog = (createdAt) => {
    setState((prev) => ({ ...prev, exerciseLogs: prev.exerciseLogs.filter((r) => r.createdAt !== createdAt) }));
  };

  const addWeeklyMeasure = () => {
    setState((prev) => {
      const others = prev.weeklyMeasures.filter((m) => m.weekStart !== measureForm.weekStart);
      return { ...prev, weeklyMeasures: [...others, measureForm].sort((a, b) => a.weekStart.localeCompare(b.weekStart)) };
    });
  };

  const targetCalories = getSessionType(dailyEntry.session) === 'training' ? state.targets.trainingCalories : state.targets.restCalories;

  const colorClass = (value, target, higherIsBetter = true) => {
    const num = Number(value || 0);
    if (!num) return '';
    const met = higherIsBetter ? num >= target : num <= target;
    return met ? 'ok' : 'bad';
  };

  return (
    <div className="app-shell">
      <div className="container">
        <header className="topbar">
          <div>
            <h1>Fitness Tracker</h1>
            <p>Daily log, weekly check-ins, and session-by-session exercise tracking.</p>
          </div>
          <div className="autosave"><Save size={16} /> Auto-saves locally</div>
        </header>

        <div className="tabs">
          {tabs.map((tab) => (
            <button key={tab} className={activeTab === tab ? 'tab active' : 'tab'} onClick={() => setActiveTab(tab)}>
              {tab === 'daily' ? 'Daily Log' : tab === 'exercise' ? 'Exercise Log' : tab === 'weekly' ? 'Weekly Check-In' : tab === 'dashboard' ? 'Dashboard' : 'Targets'}
            </button>
          ))}
        </div>

        {activeTab === 'dashboard' && (
          <>
            <div className="stats-grid">
              <CardSection title="14-Day Avg Calories" icon={TrendingUp}><div className="big-stat">{formatNumber(recentDailyRows.reduce((a, r) => a + Number(r.calories || 0), 0) / Math.max(recentDailyRows.filter(r => Number(r.calories || 0) > 0).length, 1), 0)}</div></CardSection>
              <CardSection title="Latest Weight" icon={Scale}><div className="big-stat">{recentDailyRows.filter(r => Number(r.weight || 0) > 0).slice(-1)[0]?.weight || '-'}</div></CardSection>
              <CardSection title="14-Day Avg Steps" icon={Footprints}><div className="big-stat">{formatNumber(recentDailyRows.reduce((a, r) => a + Number(r.steps || 0), 0) / Math.max(recentDailyRows.filter(r => Number(r.steps || 0) > 0).length, 1), 0)}</div></CardSection>
              <CardSection title="Exercise Sets Logged" icon={Dumbbell}><div className="big-stat">{state.exerciseLogs.length}</div></CardSection>
            </div>

            <div className="two-col">
              <CardSection title="Last 14 Days">
                <div className="list14">
                  {recentDailyRows.map((r) => (
                    <div key={r.date} className="row14">
                      <div className="strong">{r.date.slice(5)}</div>
                      <div>{r.weight || '-'} kg</div>
                      <div>{r.calories || '-'} cal</div>
                      <div>{r.steps || '-'} steps</div>
                      <div className="muted">{r.session || '-'}</div>
                    </div>
                  ))}
                </div>
              </CardSection>

              <CardSection title="Quick Log">
                <div className="form-grid">
                  <div><label>Date</label><input className="input" type="date" value={dailyDate} onChange={(e) => setDailyDate(e.target.value)} /></div>
                  <div><label>Session</label><SelectField value={dailyEntry.session} onChange={(v) => updateDaily('session', v)} options={sessionOptions} /></div>
                  <div><label>Extra Activity</label><SelectField value={dailyEntry.extraActivity || 'None'} onChange={(v) => updateDaily('extraActivity', v)} options={extraActivityOptions} /></div>
                  <div><label>Weight</label><input className="input" type="number" value={dailyEntry.weight} onChange={(e) => updateDaily('weight', e.target.value)} /></div>
                  <div><label>Calories</label><input className="input" type="number" value={dailyEntry.calories} onChange={(e) => updateDaily('calories', e.target.value)} /></div>
                  <div><label>Protein</label><input className="input" type="number" value={dailyEntry.protein} onChange={(e) => updateDaily('protein', e.target.value)} /></div>
                  <div><label>Carbs</label><input className="input" type="number" value={dailyEntry.carbs} onChange={(e) => updateDaily('carbs', e.target.value)} /></div>
                  <div><label>Fat</label><input className="input" type="number" value={dailyEntry.fat} onChange={(e) => updateDaily('fat', e.target.value)} /></div>
                  <div className="span2"><label>Steps</label><input className="input" type="number" value={dailyEntry.steps} onChange={(e) => updateDaily('steps', e.target.value)} /></div>
                </div>
              </CardSection>
            </div>
          </>
        )}

        {activeTab === 'daily' && (
          <>
            <div className="three-col">
              <div className="span2">
                <CardSection title="Daily Entry" icon={Scale}>
                  <div className="form-grid">
                    <div><label>Date</label><input className="input" type="date" value={dailyDate} onChange={(e) => setDailyDate(e.target.value)} /></div>
                    <div><label>Session</label><SelectField value={dailyEntry.session} onChange={(v) => updateDaily('session', v)} options={sessionOptions} /></div>
                    <div><label>Extra Activity</label><SelectField value={dailyEntry.extraActivity || 'None'} onChange={(v) => updateDaily('extraActivity', v)} options={extraActivityOptions} /></div>
                    <div><label>Weight</label><input className="input" type="number" value={dailyEntry.weight} onChange={(e) => updateDaily('weight', e.target.value)} /></div>
                    <div><label>Calories</label><input className={`input ${colorClass(dailyEntry.calories, targetCalories, false)}`} type="number" value={dailyEntry.calories} onChange={(e) => updateDaily('calories', e.target.value)} /></div>
                    <div><label>Protein</label><input className={`input ${colorClass(dailyEntry.protein, state.targets.protein, true)}`} type="number" value={dailyEntry.protein} onChange={(e) => updateDaily('protein', e.target.value)} /></div>
                    <div><label>Carbs</label><input className={`input ${colorClass(dailyEntry.carbs, state.targets.carbs, false)}`} type="number" value={dailyEntry.carbs} onChange={(e) => updateDaily('carbs', e.target.value)} /></div>
                    <div><label>Fat</label><input className={`input ${colorClass(dailyEntry.fat, state.targets.fat, false)}`} type="number" value={dailyEntry.fat} onChange={(e) => updateDaily('fat', e.target.value)} /></div>
                    <div><label>Steps</label><input className={`input ${colorClass(dailyEntry.steps, state.targets.steps, true)}`} type="number" value={dailyEntry.steps} onChange={(e) => updateDaily('steps', e.target.value)} /></div>
                    <div className="span2"><label>Note</label><input className="input" value={dailyEntry.note} onChange={(e) => updateDaily('note', e.target.value)} placeholder="How the day went..." /></div>
                  </div>
                </CardSection>
              </div>

              <CardSection title="Today Summary">
                <div className="summary-list">
                  <div><span>Calories target</span><strong>{targetCalories}</strong></div>
                  <div><span>Protein target</span><strong>{state.targets.protein} g</strong></div>
                  <div><span>Carbs target</span><strong>{state.targets.carbs} g</strong></div>
                  <div><span>Fat target</span><strong>{state.targets.fat} g</strong></div>
                  <div><span>Steps target</span><strong>{state.targets.steps}</strong></div>
                </div>
              </CardSection>
            </div>

            <CardSection title="Weekly Averages" icon={BarChart3}>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Week Start</th>
                      <th>Avg Weight</th>
                      <th>Avg Calories</th>
                      <th>Avg Protein</th>
                      <th>Avg Carbs</th>
                      <th>Avg Fat</th>
                      <th>Avg Steps</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weeklyAverages.map((w) => (
                      <tr key={w.weekStart}>
                        <td>{w.weekStart}</td>
                        <td>{formatNumber(w.avgWeight, 1)}</td>
                        <td>{formatNumber(w.avgCalories, 0)}</td>
                        <td>{formatNumber(w.avgProtein, 0)}</td>
                        <td>{formatNumber(w.avgCarbs, 0)}</td>
                        <td>{formatNumber(w.avgFat, 0)}</td>
                        <td>{formatNumber(w.avgSteps, 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardSection>
          </>
        )}

        {activeTab === 'exercise' && (
          <div className="three-col">
            <CardSection title="Add Exercise Set" icon={Dumbbell}>
              <div className="form-grid single-col">
                <div><label>Load Template</label><SelectField value={exerciseForm.session} onChange={(v) => { setExerciseForm({ ...exerciseForm, session: v }); loadSessionTemplate(v); }} options={sessionOptions.filter((s) => s !== 'Rest')} /></div>
                {templatePreview.length > 0 && (
                  <div className="template-box">
                    <div className="template-title">Session Template</div>
                    <div className="template-list">
                      {templatePreview.map((item, idx) => (
                        <div key={`${item.exercise}-${idx}`} className="template-row">
                          <span>{item.exercise}</span>
                          <span>{item.equipment} • {item.sets} sets</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div><label>Date</label><input className="input" type="date" value={exerciseForm.date} onChange={(e) => setExerciseForm({ ...exerciseForm, date: e.target.value })} /></div>
                <div><label>Exercise</label><input className="input" value={exerciseForm.exercise} onChange={(e) => setExerciseForm({ ...exerciseForm, exercise: e.target.value })} placeholder="e.g. Iso Low Row" /></div>
                <div><label>Equipment</label><SelectField value={exerciseForm.equipment} onChange={(v) => setExerciseForm({ ...exerciseForm, equipment: v })} options={equipmentOptions} /></div>
                <div className="three-inline">
                  <div><label>Set #</label><input className="input" value={exerciseForm.setNumber} onChange={(e) => setExerciseForm({ ...exerciseForm, setNumber: e.target.value })} /></div>
                  <div><label>Weight</label><input className="input" value={exerciseForm.weight} onChange={(e) => setExerciseForm({ ...exerciseForm, weight: e.target.value })} /></div>
                  <div><label>Reps</label><input className="input" value={exerciseForm.reps} onChange={(e) => setExerciseForm({ ...exerciseForm, reps: e.target.value })} /></div>
                </div>
                <div><label>Notes</label><input className="input" value={exerciseForm.notes} onChange={(e) => setExerciseForm({ ...exerciseForm, notes: e.target.value })} placeholder="Machine, grip, notes..." /></div>
                <button className="btn" onClick={addExerciseLog}><Plus size={16} /> Add Set</button>
              </div>
            </CardSection>

            <div className="span2">
              <CardSection title="Exercise History" subtitle="Progress compares the same session + exercise + equipment + set number across different days, using weight first, then reps, then volume.">
                <div className="table-wrap tall">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th><th>Session</th><th>Exercise</th><th>Eqpt</th><th>Set</th><th>Wt</th><th>Reps</th><th>Vol</th><th>Last</th><th>Best</th><th>Last W×R</th><th>Best W×R</th><th>Status</th><th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...computedExerciseLogs].reverse().map((row) => (
                        <tr key={row.createdAt} className={row.status === 'PB' ? 'row-purple' : row.status === 'Above Last' ? 'row-green' : row.status === 'Below Last' ? 'row-red' : ''}>
                          <td>{row.date}</td>
                          <td>{row.session}</td>
                          <td>{row.exercise}</td>
                          <td>{row.equipment}</td>
                          <td>{row.setNumber}</td>
                          <td>{row.weight}</td>
                          <td>{row.reps}</td>
                          <td>{formatNumber(row.volume, 0)}</td>
                          <td>{formatNumber(row.lastVolume, 0)}</td>
                          <td>{formatNumber(row.bestVolume, 0)}</td>
                          <td>{row.lastWeight != null ? `${row.lastWeight} × ${row.lastReps}` : '-'}</td>
                          <td>{row.bestWeight != null ? `${row.bestWeight} × ${row.bestReps}` : '-'}</td>
                          <td><StatusPill status={row.status} /></td>
                          <td><button className="icon-btn" onClick={() => removeExerciseLog(row.createdAt)}><Trash2 size={16} /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardSection>
            </div>
          </div>
        )}

        {activeTab === 'weekly' && (
          <div className="three-col">
            <CardSection title="Weekly Check-In">
              <div className="form-grid single-col">
                <div><label>Week Start</label><input className="input" type="date" value={measureForm.weekStart} onChange={(e) => setMeasureForm({ ...measureForm, weekStart: e.target.value })} /></div>
                {[
                  ['avgWeight', 'Avg Weight'], ['waist', 'Waist'], ['chest', 'Chest'], ['arm', 'Arm'], ['thigh', 'Thigh'], ['frontPinch', 'Front Pinch'], ['sidePinch', 'Side Pinch'],
                ].map(([key, label]) => (
                  <div key={key}><label>{label}</label><input className="input" value={measureForm[key]} onChange={(e) => setMeasureForm({ ...measureForm, [key]: e.target.value })} /></div>
                ))}
                <button className="btn" onClick={addWeeklyMeasure}>Save Check-In</button>
              </div>
            </CardSection>

            <div className="span2">
              <CardSection title="Weekly Measurement History">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Week Start</th><th>Avg Wt</th><th>Waist</th><th>Chest</th><th>Arm</th><th>Thigh</th><th>Front Pinch</th><th>Side Pinch</th>
                      </tr>
                    </thead>
                    <tbody>
                      {state.weeklyMeasures.map((m) => (
                        <tr key={m.weekStart}>
                          <td>{m.weekStart}</td><td>{m.avgWeight || '-'}</td><td>{m.waist || '-'}</td><td>{m.chest || '-'}</td><td>{m.arm || '-'}</td><td>{m.thigh || '-'}</td><td>{m.frontPinch || '-'}</td><td>{m.sidePinch || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardSection>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <CardSection title="Targets">
            <div className="form-grid settings-grid">
              {[
                ['trainingCalories', 'Training Calories'], ['restCalories', 'Rest Calories'], ['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat'], ['steps', 'Steps'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label>{label}</label>
                  <input className="input" type="number" value={state.targets[key]} onChange={(e) => setState((prev) => ({ ...prev, targets: { ...prev.targets, [key]: Number(e.target.value) } }))} />
                </div>
              ))}
            </div>
          </CardSection>
        )}
      </div>
    </div>
  );
}
