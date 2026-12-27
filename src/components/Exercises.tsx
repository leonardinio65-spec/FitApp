import React, { useState } from 'react';
import { Pin, Plus, Search, Edit2, Trash2, Save, X } from 'lucide-react';
import { useWorkoutStore } from '../useWorkoutStore';
import { MuscleGroup } from '../types';
import { cn } from './Layout';
import { BackupCard } from './BackupCard';

export function ExercisesView() {
  const { exercises, togglePinExercise, addExercise, updateExercise, deleteExercise, bodyWeight, updateBodyWeight } = useWorkoutStore();
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const [newName, setNewName] = useState('');
  const [newMuscleGroup, setNewMuscleGroup] = useState<MuscleGroup>('Chest');
  const [newNotes, setNewNotes] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editMuscleGroup, setEditMuscleGroup] = useState<MuscleGroup>('Chest');
  const [editNotes, setEditNotes] = useState('');
  const [exerciseToDelete, setExerciseToDelete] = useState<string | null>(null);

  const filteredExercises = exercises.filter(ex => 
    ex.name.toLowerCase().includes(search.toLowerCase()) || 
    ex.muscleGroup.toLowerCase().includes(search.toLowerCase())
  );

  const handleAdd = () => {
    if (!newName) return;
    addExercise({
      name: newName,
      muscleGroup: newMuscleGroup,
      notes: newNotes,
      isPinned: false
    });
    setIsAdding(false);
    setNewName('');
    setNewNotes('');
  };

  const startEditing = (ex: any) => {
    setEditingId(ex.id);
    setEditName(ex.name);
    setEditMuscleGroup(ex.muscleGroup);
    setEditNotes(ex.notes || '');
    setExerciseToDelete(null);
  };

  const handleSaveEdit = () => {
    if (!editingId || !editName) return;
    updateExercise(editingId, {
      name: editName,
      muscleGroup: editMuscleGroup,
      notes: editNotes
    });
    setEditingId(null);
  };

  return (
    <div className="p-6 space-y-8 pb-32 max-w-lg mx-auto">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Exercises</h1>
          <p className="text-gray-400 text-sm">Manage your exercise library.</p>
        </div>
        <button 
          onClick={() => setIsAdding(!isAdding)}
          className="bg-[#39FF14] text-black p-3 rounded-xl hover:bg-[#32e612] transition-colors"
        >
          <Plus className="w-6 h-6" />
        </button>
      </header>

      <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Current Body Weight</h2>
          <p className="text-xs text-gray-500 mt-1">Used for bodyweight exercise volume calculations.</p>
        </div>
        <div className="flex items-center gap-2">
          <input 
            type="number" 
            value={bodyWeight}
            onChange={(e) => updateBodyWeight(parseFloat(e.target.value) || 0)}
            className="w-20 bg-[#0A0A0A] border border-white/10 rounded-xl p-3 text-white text-center font-mono focus:outline-none focus:border-[#39FF14]"
          />
          <span className="text-gray-400 font-mono">kg</span>
        </div>
      </section>

      <BackupCard />

      {isAdding && (
        <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-[#39FF14]/50 space-y-4 animate-in fade-in slide-in-from-top-4">
          <h2 className="text-lg font-bold text-white">New Exercise</h2>
          
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Name</label>
            <input 
              type="text" 
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#39FF14]"
              placeholder="e.g. Incline Dumbbell Press"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Muscle Group</label>
            <select 
              value={newMuscleGroup}
              onChange={(e) => setNewMuscleGroup(e.target.value as MuscleGroup)}
              className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#39FF14] appearance-none"
            >
              <option value="Chest">Chest</option>
              <option value="Back">Back</option>
              <option value="Legs">Legs</option>
              <option value="Shoulders">Shoulders</option>
              <option value="Arms">Arms</option>
              <option value="Core">Core</option>
              <option value="Cardio">Cardio</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">Notes (Optional)</label>
            <input 
              type="text" 
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#39FF14]"
              placeholder="e.g. Focus on stretch"
            />
          </div>

          <div className="flex gap-4 pt-4">
            <button 
              onClick={() => setIsAdding(false)}
              className="flex-1 bg-white/10 text-white py-4 rounded-xl font-bold hover:bg-white/20 transition-colors"
            >
              CANCEL
            </button>
            <button 
              onClick={handleAdd}
              disabled={!newName}
              className="flex-1 bg-[#39FF14] text-black py-4 rounded-xl font-bold hover:bg-[#32e612] disabled:opacity-50 transition-colors"
            >
              SAVE
            </button>
          </div>
        </section>
      )}

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
        <input 
          type="text" 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search exercises..."
          className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl py-4 pl-12 pr-4 text-white focus:outline-none focus:border-[#00FFFF] transition-colors"
        />
      </div>

      <div className="space-y-3">
        {filteredExercises.map(ex => (
          <div key={ex.id} className="bg-[#1A1A1A] border border-white/5 rounded-xl p-4 transition-colors">
            {editingId === ex.id ? (
              <div className="space-y-4 animate-in fade-in">
                <div className="space-y-2">
                  <input 
                    type="text" 
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#39FF14]"
                    placeholder="Exercise Name"
                  />
                </div>
                <div className="space-y-2">
                  <select 
                    value={editMuscleGroup}
                    onChange={(e) => setEditMuscleGroup(e.target.value as MuscleGroup)}
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#39FF14] appearance-none"
                  >
                    <option value="Chest">Chest</option>
                    <option value="Back">Back</option>
                    <option value="Legs">Legs</option>
                    <option value="Shoulders">Shoulders</option>
                    <option value="Arms">Arms</option>
                    <option value="Core">Core</option>
                    <option value="Cardio">Cardio</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <input 
                    type="text" 
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#39FF14]"
                    placeholder="Notes (Optional)"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <button 
                    onClick={() => setEditingId(null)}
                    className="flex-1 bg-white/10 text-white py-3 rounded-xl font-bold hover:bg-white/20 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleSaveEdit}
                    disabled={!editName}
                    className="flex-1 bg-[#39FF14] text-black py-3 rounded-xl font-bold hover:bg-[#32e612] disabled:opacity-50 transition-colors"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-center group">
                <div className="flex-1 pr-4">
                  <h3 className="text-white font-bold text-lg">{ex.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] bg-white/10 text-gray-300 px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold">
                      {ex.muscleGroup}
                    </span>
                    {ex.notes && <span className="text-xs text-gray-500 truncate max-w-[200px]">{ex.notes}</span>}
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {exerciseToDelete === ex.id ? (
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => {
                          deleteExercise(ex.id);
                          setExerciseToDelete(null);
                        }}
                        className="px-3 py-1 bg-red-500/20 text-red-500 hover:bg-red-500/30 rounded-lg text-xs font-bold transition-colors"
                      >
                        Confirm
                      </button>
                      <button 
                        onClick={() => setExerciseToDelete(null)}
                        className="px-3 py-1 bg-white/10 text-white hover:bg-white/20 rounded-lg text-xs font-bold transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button 
                        onClick={() => startEditing(ex)}
                        className="p-2 text-gray-500 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
                        title="Edit Exercise"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => setExerciseToDelete(ex.id)}
                        className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-colors"
                        title="Delete Exercise"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => togglePinExercise(ex.id)}
                        className={cn(
                          "p-2 rounded-xl transition-colors",
                          ex.isPinned 
                            ? "bg-[#39FF14]/20 text-[#39FF14] hover:bg-[#39FF14]/30" 
                            : "bg-white/5 text-gray-500 hover:bg-white/10 hover:text-white"
                        )}
                        title={ex.isPinned ? "Unpin from Dashboard" : "Pin to Dashboard"}
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
