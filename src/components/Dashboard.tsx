import React, { useMemo, useState } from 'react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts';
import { 
  format, subDays, isAfter, startOfMonth, endOfMonth, eachDayOfInterval, 
  isSameDay, addMonths, subMonths, startOfWeek, endOfWeek, 
  subWeeks, addWeeks 
} from 'date-fns';
import { WorkoutSession, Exercise } from '../types';
import { Activity, Moon, ActivitySquare, Settings2, X, Footprints, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useWorkoutStore } from '../useWorkoutStore';

interface DashboardProps {
  sessions: WorkoutSession[];
  exercises: Exercise[];
}

const COLORS = ['#39FF14', '#00FFFF', '#FF00FF', '#FFFF00', '#FF4500', '#9400D3'];

export function Dashboard({ sessions, exercises }: DashboardProps) {
  const { togglePinExercise } = useWorkoutStore();
  const [isEditingPins, setIsEditingPins] = useState(false);

  // New Dashboard States
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [volumeWeek, setVolumeWeek] = useState(new Date());
  const [summaryMonth, setSummaryMonth] = useState(new Date());
  const [muscleWeek, setMuscleWeek] = useState(new Date());

  const last7DaysSessions = useMemo(() => {
    const sevenDaysAgo = subDays(new Date(), 7).getTime();
    return sessions.filter(s => s.timestamp >= sevenDaysAgo);
  }, [sessions]);

  // 7-Day Summary Stats
  const summaryStats = useMemo(() => {
    if (last7DaysSessions.length === 0) return { volume: 0, avgSleep: 0, avgPain: 0, runningDistance: 0 };
    
    let totalVolume = 0;
    let totalSleep = 0;
    let totalPain = 0;
    let painCount = 0;
    let runningDistance = 0;

    last7DaysSessions.forEach(session => {
      totalSleep += session.sleepHours;
      totalPain += session.prePainLevel;
      if (session.postPainLevel !== undefined) {
        totalPain += session.postPainLevel;
        painCount += 2;
      } else {
        painCount += 1;
      }
      
      session.sets.forEach(set => {
        if (set.type === 'strength' && set.volume) {
          totalVolume += set.volume;
        }
        if (set.type === 'cardio' && set.distance) {
          runningDistance += set.distance;
        }
      });
    });

    return {
      volume: totalVolume,
      avgSleep: totalSleep / last7DaysSessions.length,
      avgPain: painCount > 0 ? totalPain / painCount : 0,
      runningDistance,
    };
  }, [last7DaysSessions]);

  // Pinned Benchmarks Data (Best E1RM over time)
  const pinnedExercises = exercises.filter(e => e.isPinned && e.muscleGroup !== 'Cardio');
  const benchmarkData = useMemo(() => {
    const data: any[] = [];
    [...sessions].sort((a, b) => a.timestamp - b.timestamp).forEach(session => {
      const sessionData: any = {
        date: format(new Date(session.timestamp), 'MMM dd'),
      };
      
      let hasData = false;
      pinnedExercises.forEach(ex => {
        const exSets = session.sets.filter(s => s.exerciseId === ex.id && s.type === 'strength' && s.estimated1RM);
        if (exSets.length > 0) {
          const bestE1RM = Math.max(...exSets.map(s => s.estimated1RM || 0));
          sessionData[ex.name] = Math.round(bestE1RM);
          hasData = true;
        }
      });
      
      if (hasData) {
        data.push(sessionData);
      }
    });

    // Only return data if there's at least one data point for the pinned exercises
    const hasAnyData = data.some(d => Object.keys(d).length > 1);
    return hasAnyData ? data : [];
  }, [sessions, pinnedExercises]);

  // Cardio Analytics Data (Weekly)
  const cardioData = useMemo(() => {
    const weeklyData: Record<string, { distance: number, bestPace: number, timestamp: number }> = {};
    let totalDistance = 0;

    [...sessions].sort((a, b) => a.timestamp - b.timestamp).forEach(session => {
      const cardioSets = session.sets.filter(s => s.type === 'cardio' && s.distance && s.time);
      
      if (cardioSets.length > 0) {
        // Find start of week (Monday)
        const date = new Date(session.timestamp);
        const day = date.getDay();
        const diff = date.getDate() - day + (day === 0 ? -6 : 1);
        const weekStart = new Date(date.setDate(diff));
        weekStart.setHours(0, 0, 0, 0);
        
        const weekKey = weekStart.getTime().toString();

        if (!weeklyData[weekKey]) {
          weeklyData[weekKey] = { distance: 0, bestPace: Infinity, timestamp: weekStart.getTime() };
        }

        let sessionDistance = 0;
        let sessionBestPace = Infinity;
        
        cardioSets.forEach(set => {
          sessionDistance += set.distance || 0;
          if (set.distance && set.time && set.distance > 0) {
            const pace = set.time / set.distance;
            if (pace < sessionBestPace) sessionBestPace = pace;
          }
        });

        totalDistance += sessionDistance;
        weeklyData[weekKey].distance += sessionDistance;
        if (sessionBestPace < weeklyData[weekKey].bestPace) {
          weeklyData[weekKey].bestPace = sessionBestPace;
        }
      }
    });

    const data = Object.values(weeklyData)
      .sort((a, b) => a.timestamp - b.timestamp)
      .map(stats => ({
        week: format(new Date(stats.timestamp), 'MMM dd'),
        distance: Number(stats.distance.toFixed(2)),
        pace: stats.bestPace === Infinity ? 0 : Number(stats.bestPace.toFixed(2)),
      }));

    return { data, totalDistance };
  }, [sessions]);

  // Calendar Graph Data
  const calendarData = useMemo(() => {
    const start = startOfMonth(calendarMonth);
    const end = endOfMonth(calendarMonth);
    const startDayOfWeek = start.getDay(); // 0 is Sunday
    const paddingDays = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; // Monday start
    
    const days = eachDayOfInterval({ start, end });
    
    return { paddingDays, days, start };
  }, [calendarMonth]);

  const getDayColor = (date: Date) => {
    const daySessions = sessions.filter(s => isSameDay(new Date(s.timestamp), date));
    if (daySessions.length === 0) return 'bg-[#2A2A2A]';
    
    let hasStrength = false;
    let hasCardio = false;
    
    daySessions.forEach(s => {
      s.sets.forEach(set => {
        if (set.type === 'strength') hasStrength = true;
        if (set.type === 'cardio') hasCardio = true;
      });
    });
    
    if (hasStrength && hasCardio) return 'bg-gradient-to-br from-blue-500 to-orange-500';
    if (hasStrength) return 'bg-blue-500';
    if (hasCardio) return 'bg-orange-500';
    
    return 'bg-[#2A2A2A]';
  };

  // Training Volume Data (1 Week)
  const volumeWeekData = useMemo(() => {
    const start = startOfWeek(volumeWeek, { weekStartsOn: 1 });
    const end = endOfWeek(volumeWeek, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });
    
    const prevStart = subWeeks(start, 1);
    const prevEnd = subWeeks(end, 1);
    
    let currentTotal = 0;
    let prevTotal = 0;
    
    const chartData = days.map(day => {
      const daySessions = sessions.filter(s => isSameDay(new Date(s.timestamp), day));
      const volume = daySessions.reduce((sum, s) => 
        sum + s.sets.reduce((setSum, set) => setSum + (set.volume || 0), 0)
      , 0);
      currentTotal += volume;
      return {
        date: format(day, 'EEE'),
        volume
      };
    });
    
    sessions.forEach(s => {
      const d = new Date(s.timestamp);
      if (d >= prevStart && d <= prevEnd) {
        prevTotal += s.sets.reduce((sum, set) => sum + (set.volume || 0), 0);
      }
    });
    
    const diff = currentTotal - prevTotal;
    const diffPercent = prevTotal > 0 ? (diff / prevTotal) * 100 : 0;
    
    return { chartData, currentTotal, prevTotal, diff, diffPercent, start, end };
  }, [volumeWeek, sessions]);

  // Weekly Volume Summary (1 Month)
  const monthlyVolumeData = useMemo(() => {
    const start = startOfMonth(summaryMonth);
    const end = endOfMonth(summaryMonth);
    
    const weeks = [];
    let currentWeekStart = startOfWeek(start, { weekStartsOn: 1 });
    while (currentWeekStart <= end) {
      const currentWeekEnd = endOfWeek(currentWeekStart, { weekStartsOn: 1 });
      weeks.push({ start: currentWeekStart, end: currentWeekEnd });
      currentWeekStart = addWeeks(currentWeekStart, 1);
    }
    
    const chartData = weeks.map((week, index) => {
      let volume = 0;
      sessions.forEach(s => {
        const d = new Date(s.timestamp);
        if (d >= week.start && d <= week.end) {
          volume += s.sets.reduce((sum, set) => sum + (set.volume || 0), 0);
        }
      });
      return {
        week: `Week ${index + 1}`,
        volume
      };
    });
    
    return { chartData, start };
  }, [summaryMonth, sessions]);

  // Muscle Load Distribution Data (1 Week)
  const muscleLoadWeekData = useMemo(() => {
    const start = startOfWeek(muscleWeek, { weekStartsOn: 1 });
    const end = endOfWeek(muscleWeek, { weekStartsOn: 1 });
    
    const prevStart = subWeeks(start, 1);
    const prevEnd = subWeeks(end, 1);
    
    const currentCounts: Record<string, number> = {};
    let currentTotal = 0;
    let prevTotal = 0;
    
    sessions.forEach(s => {
      const d = new Date(s.timestamp);
      const isCurrent = d >= start && d <= end;
      const isPrev = d >= prevStart && d <= prevEnd;
      
      if (isCurrent || isPrev) {
        s.sets.forEach(set => {
          if (set.type === 'strength') {
            const ex = exercises.find(e => e.id === set.exerciseId);
            if (ex && ex.muscleGroup !== 'Cardio') {
              if (isCurrent) {
                currentCounts[ex.muscleGroup] = (currentCounts[ex.muscleGroup] || 0) + 1;
                currentTotal++;
              }
              if (isPrev) {
                prevTotal++;
              }
            }
          }
        });
      }
    });
    
    const chartData = Object.entries(currentCounts).map(([name, value]) => ({ name, value }));
    const diff = currentTotal - prevTotal;
    const diffPercent = prevTotal > 0 ? (diff / prevTotal) * 100 : 0;
    
    return { chartData, currentTotal, diff, diffPercent, start, end };
  }, [muscleWeek, sessions, exercises]);

  // Recovery Correlation Data (Sleep vs Avg RPE)
  const recoveryData = useMemo(() => {
    return sessions.map(session => {
      const strengthSets = session.sets.filter(s => s.type === 'strength' && s.rpe);
      const avgRpe = strengthSets.length > 0 
        ? strengthSets.reduce((sum, set) => sum + (set.rpe || 0), 0) / strengthSets.length 
        : 0;
      
      return {
        sleep: session.sleepHours,
        avgRpe: Number(avgRpe.toFixed(1)),
        name: format(new Date(session.timestamp), 'MMM dd'),
      };
    }).filter(d => d.avgRpe > 0);
  }, [sessions]);

  return (
    <div className="p-6 space-y-8 pb-32">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Dashboard</h1>
        <p className="text-gray-400 text-sm">Your performance and recovery insights.</p>
      </header>

      {/* 7-Day Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1A1A1A] rounded-2xl p-4 border border-white/5 flex flex-col items-center justify-center text-center">
          <Activity className="w-6 h-6 text-[#39FF14] mb-2" />
          <span className="text-2xl font-bold font-mono">{Math.round(summaryStats.volume).toLocaleString()}</span>
          <span className="text-[10px] uppercase tracking-wider text-gray-500 mt-1">Vol (7d)</span>
        </div>
        <div className="bg-[#1A1A1A] rounded-2xl p-4 border border-white/5 flex flex-col items-center justify-center text-center">
          <Footprints className="w-6 h-6 text-[#FF4500] mb-2" />
          <span className="text-2xl font-bold font-mono">{summaryStats.runningDistance.toFixed(1)}km</span>
          <span className="text-[10px] uppercase tracking-wider text-gray-500 mt-1">Run (7d)</span>
        </div>
        <div className="bg-[#1A1A1A] rounded-2xl p-4 border border-white/5 flex flex-col items-center justify-center text-center">
          <Moon className="w-6 h-6 text-[#00FFFF] mb-2" />
          <span className="text-2xl font-bold font-mono">{summaryStats.avgSleep.toFixed(1)}h</span>
          <span className="text-[10px] uppercase tracking-wider text-gray-500 mt-1">Avg Sleep</span>
        </div>
        <div className="bg-[#1A1A1A] rounded-2xl p-4 border border-white/5 flex flex-col items-center justify-center text-center">
          <ActivitySquare className="w-6 h-6 text-[#FF00FF] mb-2" />
          <span className="text-2xl font-bold font-mono">{summaryStats.avgPain.toFixed(1)}</span>
          <span className="text-[10px] uppercase tracking-wider text-gray-500 mt-1">Avg Pain</span>
        </div>
      </div>

      {/* Cardio Analytics */}
      {cardioData.data.length > 0 && (
        <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Cardio Analytics</h2>
            <div className="text-right">
              <span className="text-lg font-bold font-mono text-[#00FFFF]">{cardioData.totalDistance.toFixed(2)} km</span>
              <p className="text-[10px] uppercase tracking-wider text-gray-500">Total Distance</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cardioData.data} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                <XAxis dataKey="week" stroke="#666" fontSize={10} tickMargin={10} />
                <YAxis yAxisId="left" stroke="#666" fontSize={10} />
                <YAxis yAxisId="right" orientation="right" stroke="#666" fontSize={10} reversed />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0A0A0A', border: '1px solid #333', borderRadius: '8px' }}
                  itemStyle={{ fontSize: '12px' }}
                  labelStyle={{ color: '#999', marginBottom: '4px' }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                <Line 
                  yAxisId="left"
                  type="monotone" 
                  dataKey="distance" 
                  name="Distance (km)"
                  stroke="#00FFFF" 
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#0A0A0A', strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                />
                <Line 
                  yAxisId="right"
                  type="monotone" 
                  dataKey="pace" 
                  name="Best Pace (min/km)"
                  stroke="#FF00FF" 
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#0A0A0A', strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Pinned Benchmarks */}
      <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Pinned Benchmarks (E1RM)</h2>
          <button 
            onClick={() => setIsEditingPins(!isEditingPins)}
            className="p-2 bg-[#2A2A2A] hover:bg-[#333] rounded-lg transition-colors text-gray-400 hover:text-white"
          >
            {isEditingPins ? <X className="w-4 h-4" /> : <Settings2 className="w-4 h-4" />}
          </button>
        </div>

        {isEditingPins && (
          <div className="mb-6 p-4 bg-[#0A0A0A] rounded-xl border border-white/5">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Select exercises to pin</h3>
            <div className="flex flex-wrap gap-2">
              {exercises.filter(e => e.muscleGroup !== 'Cardio').map(ex => (
                <button
                  key={ex.id}
                  onClick={() => togglePinExercise(ex.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    ex.isPinned 
                      ? 'bg-[#39FF14]/20 text-[#39FF14] border border-[#39FF14]/30' 
                      : 'bg-[#2A2A2A] text-gray-400 border border-transparent hover:bg-[#333]'
                  }`}
                >
                  {ex.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {pinnedExercises.length > 0 && benchmarkData.length > 0 ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={benchmarkData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                <XAxis dataKey="date" stroke="#666" fontSize={10} tickMargin={10} />
                <YAxis stroke="#666" fontSize={10} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0A0A0A', border: '1px solid #333', borderRadius: '8px' }}
                  itemStyle={{ fontSize: '12px' }}
                  labelStyle={{ color: '#999', marginBottom: '4px' }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                {pinnedExercises.map((ex, i) => (
                  <Line 
                    key={ex.id} 
                    type="monotone" 
                    dataKey={ex.name} 
                    stroke={COLORS[i % COLORS.length]} 
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#0A0A0A', strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                    connectNulls={true}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-32 flex items-center justify-center text-gray-500 text-sm">
            {pinnedExercises.length === 0 ? 'Pin exercises to see your progress.' : 'No data available for pinned exercises.'}
          </div>
        )}
      </section>

      {/* Calendar Graph */}
      <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Training Calendar</h2>
          <div className="flex items-center gap-2">
            <button onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))} className="p-1 hover:bg-[#333] rounded">
              <ChevronLeft className="w-4 h-4 text-gray-400" />
            </button>
            <span className="text-sm font-medium text-white w-28 text-center">{format(calendarData.start, 'MMMM yyyy')}</span>
            <button onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))} className="p-1 hover:bg-[#333] rounded">
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        </div>
        <div className="max-w-sm mx-auto">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
              <div key={day} className="text-center text-[10px] text-gray-500 uppercase">{day}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: calendarData.paddingDays }).map((_, i) => (
              <div key={`padding-${i}`} className="aspect-square rounded-sm bg-transparent" />
            ))}
            {calendarData.days.map((day, i) => (
              <div 
                key={i} 
                className={`aspect-square rounded-sm ${getDayColor(day)} border border-white/5 flex items-center justify-center`}
              >
                <span className="text-[11px] font-medium text-white/90">
                  {format(day, 'd')}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-4 mt-4 text-[10px] text-gray-400">
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm bg-blue-500"></div> Gym</div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm bg-orange-500"></div> Cardio</div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm bg-gradient-to-br from-blue-500 to-orange-500"></div> Both</div>
          </div>
        </div>
      </section>

      {/* Training Volume (1 Week) */}
      <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Weekly Volume</h2>
          <div className="flex items-center gap-2">
            <button onClick={() => setVolumeWeek(subWeeks(volumeWeek, 1))} className="p-1 hover:bg-[#333] rounded">
              <ChevronLeft className="w-4 h-4 text-gray-400" />
            </button>
            <span className="text-sm font-medium text-white w-32 text-center">
              {format(volumeWeekData.start, 'MMM d')} - {format(volumeWeekData.end, 'MMM d')}
            </span>
            <button onClick={() => setVolumeWeek(addWeeks(volumeWeek, 1))} className="p-1 hover:bg-[#333] rounded">
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        </div>
        <div className="flex items-end gap-4 mb-4">
          <div className="text-2xl font-bold font-mono text-white">{Math.round(volumeWeekData.currentTotal).toLocaleString()}</div>
          <div className={`flex items-center gap-1 text-sm ${volumeWeekData.diff > 0 ? 'text-green-500' : volumeWeekData.diff < 0 ? 'text-red-500' : 'text-gray-500'}`}>
            {volumeWeekData.diff > 0 ? <TrendingUp className="w-4 h-4" /> : volumeWeekData.diff < 0 ? <TrendingDown className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
            <span>{Math.abs(volumeWeekData.diffPercent).toFixed(1)}% vs last week</span>
          </div>
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={volumeWeekData.chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
              <XAxis dataKey="date" stroke="#666" fontSize={10} tickMargin={10} />
              <YAxis stroke="#666" fontSize={10} />
              <Tooltip 
                cursor={{ fill: '#222' }}
                contentStyle={{ backgroundColor: '#0A0A0A', border: '1px solid #333', borderRadius: '8px' }}
              />
              <Bar dataKey="volume" fill="#39FF14" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Weekly Volume Summary (1 Month) */}
      <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Monthly Volume Summary</h2>
          <div className="flex items-center gap-2">
            <button onClick={() => setSummaryMonth(subMonths(summaryMonth, 1))} className="p-1 hover:bg-[#333] rounded">
              <ChevronLeft className="w-4 h-4 text-gray-400" />
            </button>
            <span className="text-sm font-medium text-white w-28 text-center">{format(monthlyVolumeData.start, 'MMMM yyyy')}</span>
            <button onClick={() => setSummaryMonth(addMonths(summaryMonth, 1))} className="p-1 hover:bg-[#333] rounded">
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyVolumeData.chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
              <XAxis dataKey="week" stroke="#666" fontSize={10} tickMargin={10} />
              <YAxis stroke="#666" fontSize={10} />
              <Tooltip 
                cursor={{ fill: '#222' }}
                contentStyle={{ backgroundColor: '#0A0A0A', border: '1px solid #333', borderRadius: '8px' }}
              />
              <Bar dataKey="volume" fill="#00FFFF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Muscle Load Distribution (1 Week) */}
        <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Muscle Load</h2>
            <div className="flex items-center gap-2">
              <button onClick={() => setMuscleWeek(subWeeks(muscleWeek, 1))} className="p-1 hover:bg-[#333] rounded">
                <ChevronLeft className="w-4 h-4 text-gray-400" />
              </button>
              <span className="text-xs font-medium text-white w-28 text-center">
                {format(muscleLoadWeekData.start, 'MMM d')} - {format(muscleLoadWeekData.end, 'MMM d')}
              </span>
              <button onClick={() => setMuscleWeek(addWeeks(muscleWeek, 1))} className="p-1 hover:bg-[#333] rounded">
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          </div>
          <div className="flex items-end gap-4 mb-4">
            <div className={`flex items-center gap-1 text-xs ${muscleLoadWeekData.diff > 0 ? 'text-green-500' : muscleLoadWeekData.diff < 0 ? 'text-red-500' : 'text-gray-500'}`}>
              {muscleLoadWeekData.diff > 0 ? <TrendingUp className="w-3 h-3" /> : muscleLoadWeekData.diff < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
              <span>{Math.abs(muscleLoadWeekData.diffPercent).toFixed(1)}% vs last week</span>
            </div>
          </div>
          <div className="h-48 w-full">
            {muscleLoadWeekData.chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={muscleLoadWeekData.chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {muscleLoadWeekData.chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0A0A0A', border: '1px solid #333', borderRadius: '8px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500 text-sm">
                No strength training this week.
              </div>
            )}
          </div>
        </section>

        {/* Recovery Correlation */}
        {recoveryData.length > 0 && (
          <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">Sleep vs RPE</h2>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis type="number" dataKey="sleep" name="Sleep (hrs)" stroke="#666" fontSize={10} domain={['dataMin - 1', 'dataMax + 1']} />
                  <YAxis type="number" dataKey="avgRpe" name="Avg RPE" stroke="#666" fontSize={10} domain={[0, 10]} />
                  <Tooltip 
                    cursor={{ strokeDasharray: '3 3' }}
                    contentStyle={{ backgroundColor: '#0A0A0A', border: '1px solid #333', borderRadius: '8px' }}
                  />
                  <Scatter name="Sessions" data={recoveryData} fill="#00FFFF" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

