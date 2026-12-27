import React, { useState, useMemo } from 'react';
import { format, subDays, subMonths, subYears } from 'date-fns';
import { WorkoutSession, Exercise } from '../types';
import { Activity, Moon, ActivitySquare, ChevronDown, ChevronUp, Clock, Flame, Mountain, Trash2 } from 'lucide-react';
import { useWorkoutStore } from '../useWorkoutStore';

interface HistoryProps {
  sessions: WorkoutSession[];
  exercises: Exercise[];
}

type TimeFilter = 'all' | 'week' | 'month' | 'year';

export function History({ sessions, exercises }: HistoryProps) {
  const { deleteSession } = useWorkoutStore();
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);

  const filteredSessions = useMemo(() => {
    const now = new Date();
    let cutoffDate = new Date(0);

    if (timeFilter === 'week') {
      cutoffDate = subDays(now, 7);
    } else if (timeFilter === 'month') {
      cutoffDate = subMonths(now, 1);
    } else if (timeFilter === 'year') {
      cutoffDate = subYears(now, 1);
    }

    return sessions
      .filter(s => s.timestamp >= cutoffDate.getTime())
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [sessions, timeFilter]);

  const toggleSession = (id: string) => {
    setExpandedSessionId(prev => prev === id ? null : id);
  };

  return (
    <div className="p-6 space-y-8 pb-32">
      <header className="flex flex-col space-y-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">History</h1>
          <p className="text-gray-400 text-sm">Review your past workouts and metrics.</p>
        </div>
        
        {/* Time Filters */}
        <div className="flex bg-[#1A1A1A] p-1 rounded-xl border border-white/5 w-fit">
          {(['all', 'week', 'month', 'year'] as TimeFilter[]).map((filter) => (
            <button
              key={filter}
              onClick={() => setTimeFilter(filter)}
              className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors capitalize ${
                timeFilter === filter
                  ? 'bg-[#39FF14] text-black'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {filter === 'all' ? 'All Time' : `Last ${filter}`}
            </button>
          ))}
        </div>
      </header>

      {filteredSessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
          <Activity className="w-12 h-12 text-gray-600" />
          <p className="text-gray-400">No workouts recorded in this period.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSessions.map((session) => {
            const totalVolume = session.sets.reduce((sum, set) => sum + (set.volume || 0), 0);
            const isExpanded = expandedSessionId === session.id;
            
            // Group sets by exercise
            const groupedSets: Record<string, typeof session.sets> = {};
            session.sets.forEach(set => {
              if (!groupedSets[set.exerciseId]) {
                groupedSets[set.exerciseId] = [];
              }
              groupedSets[set.exerciseId].push(set);
            });
            
            return (
              <div key={session.id} className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5 transition-colors">
                <div 
                  className="flex justify-between items-start mb-4 cursor-pointer group"
                  onClick={() => toggleSession(session.id)}
                >
                  <div>
                    <h3 className="text-lg font-bold text-white group-hover:text-[#39FF14] transition-colors flex items-center gap-2">
                      {session.name}
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </h3>
                    <p className="text-sm text-gray-500 font-mono">
                      {format(new Date(session.timestamp), 'MMM dd, yyyy')}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-xl font-bold font-mono text-[#00FFFF]">{Math.round(totalVolume).toLocaleString()}</span>
                      <p className="text-[10px] uppercase tracking-wider text-gray-500">Volume</p>
                    </div>
                    {sessionToDelete === session.id ? (
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => {
                            deleteSession(session.id);
                            setSessionToDelete(null);
                          }}
                          className="px-3 py-1 bg-red-500/20 text-red-500 hover:bg-red-500/30 rounded-lg text-xs font-bold transition-colors"
                        >
                          Confirm
                        </button>
                        <button 
                          onClick={() => setSessionToDelete(null)}
                          className="px-3 py-1 bg-white/10 text-white hover:bg-white/20 rounded-lg text-xs font-bold transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setSessionToDelete(session.id);
                        }}
                        className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                        title="Delete workout"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div className="bg-[#0A0A0A] rounded-lg p-2 flex items-center justify-center gap-2">
                    <Moon className="w-4 h-4 text-[#00FFFF]" />
                    <span className="text-xs font-mono text-gray-300">{session.sleepHours}h</span>
                  </div>
                  <div className="bg-[#0A0A0A] rounded-lg p-2 flex items-center justify-center gap-2">
                    <ActivitySquare className="w-4 h-4 text-[#FF00FF]" />
                    <span className="text-xs font-mono text-gray-300">{session.prePainLevel}/10</span>
                  </div>
                  <div className="bg-[#0A0A0A] rounded-lg p-2 flex items-center justify-center gap-2">
                    <Activity className="w-4 h-4 text-[#39FF14]" />
                    <span className="text-xs font-mono text-gray-300">{session.sets.length} sets</span>
                  </div>
                </div>

                {!isExpanded && (
                  <div className="text-xs text-gray-400 line-clamp-2">
                    {Array.from(new Set(session.sets.map(s => exercises.find(e => e.id === s.exerciseId)?.name))).filter(Boolean).join(', ')}
                  </div>
                )}

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="mt-6 space-y-6 border-t border-white/5 pt-6">
                    {Object.entries(groupedSets).map(([exerciseId, sets]) => {
                      const exercise = exercises.find(e => e.id === exerciseId);
                      if (!exercise) return null;

                      const isCardio = exercise.muscleGroup === 'Cardio';

                      return (
                        <div key={exerciseId} className="space-y-3">
                          <h4 className="text-sm font-bold text-white flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-[#39FF14]"></span>
                            {exercise.name}
                          </h4>
                          
                          {isCardio ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {sets.map((set, idx) => (
                                <div key={set.id} className="bg-[#0A0A0A] rounded-lg p-3 border border-white/5 flex flex-col gap-2">
                                  <div className="flex justify-between items-center">
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Set {idx + 1}</span>
                                    {set.runType && (
                                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white">
                                        {set.runType}
                                      </span>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-2 gap-2 mt-1">
                                    {set.distance !== undefined && (
                                      <div className="flex items-center gap-1.5 text-sm">
                                        <Activity className="w-3.5 h-3.5 text-[#00FFFF]" />
                                        <span className="font-mono text-white">{set.distance} km</span>
                                      </div>
                                    )}
                                    {set.time !== undefined && (
                                      <div className="flex items-center gap-1.5 text-sm">
                                        <Clock className="w-3.5 h-3.5 text-[#FF00FF]" />
                                        <span className="font-mono text-white">{set.time} min</span>
                                      </div>
                                    )}
                                    {set.calories !== undefined && (
                                      <div className="flex items-center gap-1.5 text-sm">
                                        <Flame className="w-3.5 h-3.5 text-[#FF4500]" />
                                        <span className="font-mono text-white">{set.calories} kcal</span>
                                      </div>
                                    )}
                                    {set.elevation !== undefined && (
                                      <div className="flex items-center gap-1.5 text-sm">
                                        <Mountain className="w-3.5 h-3.5 text-[#9400D3]" />
                                        <span className="font-mono text-white">{set.elevation} m</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-sm">
                                <thead>
                                  <tr className="text-gray-500 border-b border-white/5">
                                    <th className="pb-2 font-medium">Set</th>
                                    <th className="pb-2 font-medium">Type</th>
                                    <th className="pb-2 font-medium">Weight</th>
                                    <th className="pb-2 font-medium">Reps</th>
                                    <th className="pb-2 font-medium">RPE</th>
                                    <th className="pb-2 font-medium text-right">E1RM</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sets.map((set, idx) => (
                                    <tr key={set.id} className="border-b border-white/5 last:border-0">
                                      <td className="py-2 text-gray-400">{idx + 1}</td>
                                      <td className="py-2">
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                                          set.setType === 'Warm-up' ? 'bg-blue-500/20 text-blue-400' :
                                          set.setType === 'Failure' ? 'bg-red-500/20 text-red-400' :
                                          'bg-green-500/20 text-green-400'
                                        }`}>
                                          {set.setType || 'Work'}
                                        </span>
                                      </td>
                                      <td className="py-2 font-mono text-white">{set.weight} kg</td>
                                      <td className="py-2 font-mono text-white">{set.reps}</td>
                                      <td className="py-2 font-mono text-gray-400">{set.rpe || '-'}</td>
                                      <td className="py-2 font-mono text-[#00FFFF] text-right">{Math.round(set.estimated1RM || 0)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
