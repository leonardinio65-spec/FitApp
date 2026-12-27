import React, { useState, useEffect } from 'react';
import { Play, Square, Plus, Timer, Trash2, Save, FileText } from 'lucide-react';
import { useWorkoutStore } from '../useWorkoutStore';
import { Exercise, SetType, RunType, WorkoutSet, WorkoutTemplate } from '../types';
import { cn } from './Layout';
import { v4 as uuidv4 } from 'uuid';

export function WorkoutSessionView() {
  const [view, setView] = useState<'log' | 'plan'>('log');

  return (
    <div className="p-4 space-y-6 pb-32 max-w-lg mx-auto">
      <div className="flex bg-[#1A1A1A] p-1 rounded-xl">
        <button
          onClick={() => setView('log')}
          className={cn(
            "flex-1 py-2 text-sm font-bold rounded-lg transition-colors",
            view === 'log' ? "bg-[#39FF14] text-black" : "text-gray-400 hover:text-white"
          )}
        >
          Log Training
        </button>
        <button
          onClick={() => setView('plan')}
          className={cn(
            "flex-1 py-2 text-sm font-bold rounded-lg transition-colors",
            view === 'plan' ? "bg-[#39FF14] text-black" : "text-gray-400 hover:text-white"
          )}
        >
          Training Plan
        </button>
      </div>

      {view === 'log' ? <LogTrainingView /> : <TrainingPlanView />}
    </div>
  );
}

function TrainingPlanView() {
  const { templates, addTemplate, removeTemplate, exercises } = useWorkoutStore();
  const [isCreating, setIsCreating] = useState(false);
  const [planName, setPlanName] = useState('');
  const [selectedExercises, setSelectedExercises] = useState<string[]>([]);

  const handleSave = () => {
    if (!planName || selectedExercises.length === 0) return;
    addTemplate({ name: planName, exerciseIds: selectedExercises });
    setIsCreating(false);
    setPlanName('');
    setSelectedExercises([]);
  };

  if (isCreating) {
    return (
      <div className="space-y-6 animate-in fade-in">
        <h2 className="text-2xl font-bold text-white">Create Plan</h2>
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Plan Name</label>
          <input 
            type="text" 
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#39FF14]"
            placeholder="e.g. Push Day"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Select Exercises</label>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
            {exercises.map(ex => (
              <label key={ex.id} className="flex items-center gap-3 p-3 bg-[#1A1A1A] rounded-xl border border-white/5 cursor-pointer hover:border-white/20">
                <input 
                  type="checkbox" 
                  checked={selectedExercises.includes(ex.id)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedExercises(prev => [...prev, ex.id]);
                    else setSelectedExercises(prev => prev.filter(id => id !== ex.id));
                  }}
                  className="w-5 h-5 accent-[#39FF14]"
                />
                <span className="text-white">{ex.name}</span>
                <span className="text-[10px] text-gray-500 uppercase ml-auto">{ex.muscleGroup}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="flex gap-4">
          <button onClick={() => setIsCreating(false)} className="flex-1 bg-white/10 text-white py-4 rounded-xl font-bold">Cancel</button>
          <button onClick={handleSave} disabled={!planName || selectedExercises.length === 0} className="flex-1 bg-[#39FF14] text-black py-4 rounded-xl font-bold disabled:opacity-50">Save Plan</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button 
        onClick={() => setIsCreating(true)}
        className="w-full bg-[#1A1A1A] border border-dashed border-white/20 hover:border-[#39FF14] text-white py-4 rounded-xl flex justify-center items-center gap-2 transition-colors"
      >
        <Plus className="w-5 h-5" /> Create New Plan
      </button>

      <div className="space-y-4">
        {templates.map(template => (
          <div key={template.id} className="bg-[#1A1A1A] rounded-xl p-4 border border-white/5">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-lg font-bold text-[#39FF14]">{template.name}</h3>
              <button onClick={() => removeTemplate(template.id)} className="text-gray-500 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
            </div>
            <p className="text-sm text-gray-400">
              {template.exerciseIds.map(id => exercises.find(e => e.id === id)?.name).filter(Boolean).join(', ')}
            </p>
          </div>
        ))}
        {templates.length === 0 && <p className="text-gray-500 text-center py-8">No training plans yet.</p>}
      </div>
    </div>
  );
}

function LogTrainingView() {
  const store = useWorkoutStore();
  const { activeSession, startSession, endSession, addSets, removeSet, getPreviousSets, exercises, templates, bodyWeight } = store;

  const [step, setStep] = useState<'pre' | 'active' | 'post'>('pre');
  
  // Pre-workout state
  const [name, setName] = useState('Workout ' + new Date().toLocaleDateString());
  const [workoutDate, setWorkoutDate] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 10);
  });
  const [sleep, setSleep] = useState(7);
  const [readiness, setReadiness] = useState(7);
  const [prePain, setPrePain] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');

  // Active workout state
  const [selectedExercise, setSelectedExercise] = useState<string>(exercises[0]?.id || '');
  
  // Batch logging state for strength
  const [strengthRows, setStrengthRows] = useState<{weight: string, reps: string, rpe: string, type: SetType}[]>([
    { weight: '', reps: '', rpe: '8', type: 'Work' },
    { weight: '', reps: '', rpe: '8', type: 'Work' },
    { weight: '', reps: '', rpe: '8', type: 'Work' }
  ]);

  // Cardio state
  const [distance, setDistance] = useState('');
  const [time, setTime] = useState('');
  const [calories, setCalories] = useState('');
  const [elevation, setElevation] = useState('');
  const [runType, setRunType] = useState<RunType>('Zone 2');

  // Timer state
  const [restTime, setRestTime] = useState(0);
  const [isResting, setIsResting] = useState(false);
  const [pauseDuration, setPauseDuration] = useState(90);

  // Post-workout state
  const [postPain, setPostPain] = useState(0);
  const [fatigue, setFatigue] = useState(5);

  useEffect(() => {
    if (activeSession) setStep('active');
    else setStep('pre');
  }, [activeSession]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isResting && restTime > 0) {
      interval = setInterval(() => setRestTime((prev) => prev - 1), 1000);
    } else if (restTime === 0) {
      setIsResting(false);
    }
    return () => clearInterval(interval);
  }, [isResting, restTime]);

  // Smart data entry
  useEffect(() => {
    if (selectedExercise && step === 'active') {
      const ex = exercises.find(e => e.id === selectedExercise);
      if (ex?.muscleGroup !== 'Cardio') {
        const prevSets = getPreviousSets(selectedExercise);
        if (prevSets.length > 0) {
          const newRows = prevSets.map(s => ({
            weight: s.weight?.toString() || '',
            reps: s.reps?.toString() || '',
            rpe: s.rpe?.toString() || '8',
            type: s.setType || 'Work'
          }));
          setStrengthRows(newRows.length > 0 ? newRows : [{ weight: '', reps: '', rpe: '8', type: 'Work' }]);
        } else {
          setStrengthRows([
            { weight: '', reps: '', rpe: '8', type: 'Work' },
            { weight: '', reps: '', rpe: '8', type: 'Work' },
            { weight: '', reps: '', rpe: '8', type: 'Work' }
          ]);
        }
      }
    }
  }, [selectedExercise, step, getPreviousSets, exercises]);

  const handleStart = () => {
    let workoutName = name;
    if (selectedTemplate) {
      const t = templates.find(t => t.id === selectedTemplate);
      if (t) workoutName = t.name;
    }
    const timestamp = new Date(workoutDate).getTime();
    startSession(workoutName, sleep, readiness, prePain, selectedTemplate, timestamp);
    setStep('active');
  };

  const handleAddStrengthSets = () => {
    const validRows = strengthRows.filter(r => r.weight && r.reps && r.rpe);
    if (validRows.length === 0) return;

    const activeEx = exercises.find(e => e.id === selectedExercise);

    const newSets: WorkoutSet[] = validRows.map(r => {
      const w = parseFloat(r.weight);
      const rep = parseInt(r.reps, 10);
      
      let effectiveWeight = w;
      if (activeEx) {
        const nameLower = activeEx.name.toLowerCase();
        if (nameLower.includes('pull-up') || nameLower.includes('pull up') || nameLower.includes('pullup')) {
          effectiveWeight = w + (bodyWeight * 1.0);
        } else if (nameLower.includes('dip')) {
          effectiveWeight = w + (bodyWeight * 1.0);
        } else if (nameLower.includes('pushup') || nameLower.includes('push-up') || nameLower.includes('push up')) {
          effectiveWeight = w + (bodyWeight * 0.64);
        }
      }

      return {
        id: uuidv4(),
        exerciseId: selectedExercise,
        type: 'strength',
        weight: w,
        reps: rep,
        rpe: parseFloat(r.rpe),
        setType: r.type,
        estimated1RM: effectiveWeight * (1 + rep / 30),
        volume: effectiveWeight * rep
      };
    });

    addSets(newSets);
    setRestTime(pauseDuration);
    setIsResting(true);
  };

  const handleAddCardio = () => {
    if (!distance || !time) return;
    const d = parseFloat(distance);
    const t = parseFloat(time);
    
    addSets([{
      id: uuidv4(),
      exerciseId: selectedExercise,
      type: 'cardio',
      distance: d,
      time: t,
      pace: t / d,
      calories: calories ? parseFloat(calories) : undefined,
      elevation: elevation ? parseFloat(elevation) : undefined,
      runType
    }]);
  };

  const handleEnd = () => setStep('post');
  const handleFinish = () => {
    endSession(postPain, fatigue);
    setStep('pre');
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (step === 'pre') {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Training Plan (Optional)</label>
          <select 
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value)}
            className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#39FF14]"
          >
            <option value="">No Plan (Empty Workout)</option>
            {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Workout Name</label>
          <input 
            type="text" 
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#39FF14]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Date</label>
          <input 
            type="date" 
            value={workoutDate}
            onChange={(e) => setWorkoutDate(e.target.value)}
            className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#39FF14] [color-scheme:dark]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex justify-between">
            <span>Sleep (Hours)</span>
            <span className="text-[#00FFFF]">{sleep}h</span>
          </label>
          <input type="range" min="0" max="12" step="0.5" value={sleep} onChange={(e) => setSleep(parseFloat(e.target.value))} className="w-full accent-[#00FFFF]" />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex justify-between">
            <span>Readiness (1-10)</span>
            <span className="text-[#39FF14]">{readiness}</span>
          </label>
          <input type="range" min="1" max="10" step="1" value={readiness} onChange={(e) => setReadiness(parseInt(e.target.value, 10))} className="w-full accent-[#39FF14]" />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex justify-between">
            <span>Pre-Workout Pain (0-10)</span>
            <span className="text-[#FF00FF]">{prePain}</span>
          </label>
          <input type="range" min="0" max="10" step="1" value={prePain} onChange={(e) => setPrePain(parseInt(e.target.value, 10))} className="w-full accent-[#FF00FF]" />
        </div>

        <button onClick={handleStart} className="w-full bg-[#39FF14] hover:bg-[#32e612] text-black font-bold py-4 rounded-xl flex items-center justify-center gap-2">
          <Play className="w-5 h-5 fill-current" /> START WORKOUT
        </button>
      </div>
    );
  }

  if (step === 'post') {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-white mb-2">Finish Workout</h1>
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex justify-between">
            <span>Post-Workout Pain (0-10)</span>
            <span className="text-[#FF00FF]">{postPain}</span>
          </label>
          <input type="range" min="0" max="10" step="1" value={postPain} onChange={(e) => setPostPain(parseInt(e.target.value, 10))} className="w-full accent-[#FF00FF]" />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex justify-between">
            <span>Subjective Fatigue (1-10)</span>
            <span className="text-[#FFFF00]">{fatigue}</span>
          </label>
          <input type="range" min="1" max="10" step="1" value={fatigue} onChange={(e) => setFatigue(parseInt(e.target.value, 10))} className="w-full accent-[#FFFF00]" />
        </div>
        <button onClick={handleFinish} className="w-full bg-white hover:bg-gray-200 text-black font-bold py-4 rounded-xl flex items-center justify-center gap-2">
          <Square className="w-5 h-5 fill-current" /> SAVE & FINISH
        </button>
      </div>
    );
  }

  const activeEx = exercises.find(e => e.id === selectedExercise);
  const isCardio = activeEx?.muscleGroup === 'Cardio';

  // Filter exercises based on template if one is selected
  const availableExercises = activeSession?.templateId 
    ? exercises.filter(e => templates.find(t => t.id === activeSession.templateId)?.exerciseIds.includes(e.id))
    : exercises;

  return (
    <div className="space-y-6">
      <header className="flex justify-between items-center sticky top-0 bg-[#0A0A0A]/90 backdrop-blur-md py-4 z-10 border-b border-white/5">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#39FF14]">{activeSession?.name}</h1>
        </div>
        <button onClick={handleEnd} className="bg-red-500/20 text-red-500 hover:bg-red-500/30 px-4 py-2 rounded-lg font-bold text-sm">END</button>
      </header>

      {isResting && (
        <div className="bg-[#1A1A1A] border border-[#00FFFF]/30 rounded-xl p-4 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <Timer className="w-6 h-6 text-[#00FFFF]" />
            <span className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Resting</span>
          </div>
          <span className="text-3xl font-mono font-bold text-[#00FFFF]">{formatTime(restTime)}</span>
          <button onClick={() => setIsResting(false)} className="text-xs text-gray-500 hover:text-white underline">Skip</button>
        </div>
      )}

      <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5 space-y-4">
        <div className="flex justify-between items-end gap-2">
          <div className="space-y-2 flex-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Exercise</label>
            <select 
              value={selectedExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#39FF14]"
            >
              <option value="" disabled>Select Exercise</option>
              {availableExercises.map(ex => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              {activeSession?.templateId && <option disabled>--- All Exercises ---</option>}
              {activeSession?.templateId && exercises.filter(e => !availableExercises.includes(e)).map(ex => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
          </div>
          {!isCardio && (
            <div className="space-y-2 w-24">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Pause</label>
              <select 
                value={pauseDuration}
                onChange={(e) => setPauseDuration(parseInt(e.target.value, 10))}
                className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#00FFFF]"
              >
                <option value="60">60s</option>
                <option value="90">90s</option>
                <option value="120">120s</option>
                <option value="180">180s</option>
              </select>
            </div>
          )}
        </div>

        {isCardio ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Distance (km)</label>
                <input type="number" value={distance} onChange={(e) => setDistance(e.target.value)} className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white font-mono" placeholder="5.0" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Time (min)</label>
                <input type="number" value={time} onChange={(e) => setTime(e.target.value)} className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white font-mono" placeholder="25" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Calories</label>
                <input type="number" value={calories} onChange={(e) => setCalories(e.target.value)} className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white font-mono" placeholder="300" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Elevation (m)</label>
                <input type="number" value={elevation} onChange={(e) => setElevation(e.target.value)} className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white font-mono" placeholder="50" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Run Type</label>
              <select value={runType} onChange={(e) => setRunType(e.target.value as RunType)} className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white">
                <option value="Interval">Interval</option>
                <option value="Recovery">Recovery</option>
                <option value="Zone 2">Zone 2</option>
                <option value="Fast Run">Fast Run</option>
              </select>
            </div>
            <button onClick={handleAddCardio} disabled={!distance || !time} className="w-full bg-white/10 hover:bg-white/20 disabled:opacity-50 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2">
              <Plus className="w-5 h-5" /> LOG CARDIO
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-12 gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400 text-center">
              <div className="col-span-3">kg</div>
              <div className="col-span-3">Reps</div>
              <div className="col-span-3">RPE</div>
              <div className="col-span-3">Type</div>
            </div>
            {strengthRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input type="number" value={row.weight} onChange={(e) => { const r = [...strengthRows]; r[idx].weight = e.target.value; setStrengthRows(r); }} className="col-span-3 bg-[#0A0A0A] border border-white/10 rounded-lg p-2 text-white font-mono text-center" placeholder="kg" />
                <input type="number" value={row.reps} onChange={(e) => { const r = [...strengthRows]; r[idx].reps = e.target.value; setStrengthRows(r); }} className="col-span-3 bg-[#0A0A0A] border border-white/10 rounded-lg p-2 text-white font-mono text-center" placeholder="reps" />
                <input type="number" value={row.rpe} onChange={(e) => { const r = [...strengthRows]; r[idx].rpe = e.target.value; setStrengthRows(r); }} className="col-span-3 bg-[#0A0A0A] border border-white/10 rounded-lg p-2 text-white font-mono text-center" placeholder="RPE" />
                <select value={row.type} onChange={(e) => { const r = [...strengthRows]; r[idx].type = e.target.value as SetType; setStrengthRows(r); }} className="col-span-3 bg-[#0A0A0A] border border-white/10 rounded-lg p-1 text-white text-xs">
                  <option value="Warm-up">Warm</option>
                  <option value="Work">Work</option>
                  <option value="Failure">Fail</option>
                </select>
              </div>
            ))}
            <div className="flex gap-2">
              <button onClick={() => setStrengthRows([...strengthRows, { weight: '', reps: '', rpe: '8', type: 'Work' }])} className="flex-1 bg-white/5 hover:bg-white/10 text-white py-3 rounded-xl text-sm font-bold">
                + Add Row
              </button>
              <button onClick={handleAddStrengthSets} className="flex-[2] bg-[#39FF14] hover:bg-[#32e612] text-black py-3 rounded-xl font-bold flex items-center justify-center gap-2">
                <Save className="w-4 h-4" /> LOG SETS
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Today's Sets</h2>
        {activeSession?.sets.length === 0 ? (
          <p className="text-gray-600 text-sm text-center py-8">No sets logged yet.</p>
        ) : (
          <div className="space-y-3">
            {activeSession?.sets.slice().reverse().map((set) => {
              const ex = exercises.find(e => e.id === set.exerciseId);
              return (
                <div key={set.id} className="bg-[#1A1A1A] border border-white/5 rounded-xl p-4 flex justify-between items-center group relative overflow-hidden">
                  <button onClick={() => removeSet(set.id)} className="absolute right-0 top-0 bottom-0 w-12 bg-red-500/20 text-red-500 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-white font-bold">{ex?.name}</span>
                      {set.type === 'strength' ? (
                        <span className={cn("text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold", set.setType === 'Warm-up' ? "bg-gray-500/20 text-gray-400" : set.setType === 'Failure' ? "bg-red-500/20 text-red-500" : "bg-[#39FF14]/20 text-[#39FF14]")}>
                          {set.setType}
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold bg-[#00FFFF]/20 text-[#00FFFF]">
                          {set.runType}
                        </span>
                      )}
                    </div>
                    <div className="text-gray-400 font-mono text-sm">
                      {set.type === 'strength' ? (
                        `${set.weight}kg × ${set.reps} @ RPE ${set.rpe}`
                      ) : (
                        `${set.distance}km in ${set.time}m (${set.pace?.toFixed(2)} min/km)`
                      )}
                    </div>
                  </div>
                  {set.type === 'strength' && (
                    <div className="text-right pr-10 group-hover:pr-12 transition-all">
                      <div className="text-[#00FFFF] font-mono font-bold text-lg">{Math.round(set.estimated1RM || 0)}</div>
                      <div className="text-[10px] uppercase tracking-wider text-gray-500">E1RM</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
