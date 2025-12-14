
import React, { useEffect, useState } from 'react';
import { db } from '../services/db';
import { generatePatternInsights, getSmartReminders, runFlareDetective } from '../services/geminiService';
import type { AppState, Reminder, DeepAnalysis, FlareDetectiveReport } from '../types';
import { Sparkles, TrendingUp, TrendingDown, Activity, Bell, Clock, Beaker, Shield, AlertOctagon, RefreshCw, FileText, CheckCircle2, Flame, Copy, X, ArrowRight, ScanLine, Search, Camera, ScanBarcode, Microscope, CalendarHeart, Loader2, Layers, AlertTriangle, Plus, CloudSun, Utensils, Smile, Heart, Sunrise, CloudRain, Sun, HelpCircle, MessageCircle, AlertCircle } from 'lucide-react';
import {
  AreaChart,
  Area,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts';
import { LabManager } from './LabManager';

export const Dashboard: React.FC = () => {
  const [data, setData] = useState<AppState | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [chartData, setChartData] = useState<any[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [analysis, setAnalysis] = useState<DeepAnalysis | null>(null);
  const [showClinicalReport, setShowClinicalReport] = useState(false);
  const [showLabs, setShowLabs] = useState(false);
  const [showDetectiveModal, setShowDetectiveModal] = useState(false);
  const [radarData, setRadarData] = useState<any[]>([]);
  const [streakDays, setStreakDays] = useState(0);
  const [hasSufficientData, setHasSufficientData] = useState(false);
  const [showScoreInfo, setShowScoreInfo] = useState(false);
  const [detectiveReport, setDetectiveReport] = useState<FlareDetectiveReport | null>(null);
  const [isRunningDetective, setIsRunningDetective] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const state = db.getState();
    setData(state);
    setAnalysis(state.currentAnalysis);
    if (state.flareDetectiveReports && state.flareDetectiveReports.length > 0) {
        setDetectiveReport(state.flareDetectiveReports[0]);
    }
    
    if (state.flareLogs.length > 0) {
        setHasSufficientData(true);
    } else {
        setHasSufficientData(false);
    }

    prepareChartData(state);
    calculateMetrics(state);
    
    const smartReminders = await getSmartReminders(state);
    setReminders(smartReminders);
  };

  const prepareChartData = (state: AppState) => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d;
    });

    const data = last7Days.map(date => {
      const dateStr = date.toISOString().split('T')[0];
      const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
      const dayFlares = state.flareLogs.filter(f => f.timestamp.startsWith(dateStr));
      const maxSeverity = dayFlares.reduce((acc, f) => Math.max(acc, f.severity), 0);
      let score = maxSeverity * 20;
      return { name: dayName, score: score };
    });
    setChartData(data);
  };

  const calculateMetrics = (state: AppState) => {
    const recentBehaviors = state.behaviorLogs.slice(0, 30);
    const sleepLogs = recentBehaviors.filter(b => b.type === 'sleep');
    const avgSleep = sleepLogs.length > 0 
        ? sleepLogs.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0) / sleepLogs.length 
        : 7;
    const sleepScore = Math.min(100, (avgSleep / 8) * 100);

    const stressLogs = recentBehaviors.filter(b => b.type === 'stress');
    const avgStress = stressLogs.length > 0
        ? stressLogs.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0) / stressLogs.length
        : 3;
    const stressScore = Math.max(0, 100 - (avgStress * 10));

    const workoutLogs = recentBehaviors.filter(b => b.type === 'workout');
    const avgMove = workoutLogs.length > 0 
        ? workoutLogs.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0) / workoutLogs.length
        : 0;
    const moveScore = Math.min(100, (avgMove / 30) * 100);

    setRadarData([
      { subject: 'Sleep', A: Math.round(sleepScore), fullMark: 100 },
      { subject: 'Stress', A: Math.round(stressScore), fullMark: 100 },
      { subject: 'Diet', A: 85, fullMark: 100 }, 
      { subject: 'Move', A: Math.round(moveScore), fullMark: 100 },
      { subject: 'Hydration', A: 90, fullMark: 100 },
    ]);

    let currentStreak = 0;
    if (state.foodLogs.length > 0 || state.flareLogs.length > 0) {
      currentStreak = 3; 
    }
    setStreakDays(currentStreak);
  };

  const handleGenerateInsights = async () => {
      if (!data) return;
      setLoadingInsights(true);
      try {
          // Re-fetch latest state in case manual updates happened
          const freshState = db.getState();
          const result = await generatePatternInsights(freshState);
          if (result) {
              setAnalysis(result);
              db.saveAnalysis(result);
              // Refresh view with new analysis
              setData(freshState);
          }
      } catch (e) {
          console.error(e);
          alert("Failed to generate insights.");
      } finally {
          setLoadingInsights(false);
      }
  };

  const handleRunDetective = async () => {
      if (!data) return;
      
      const freshState = db.getState();
      const hasLogs = freshState.foodLogs.length > 0 || freshState.behaviorLogs.length > 0;
      
      if (!hasLogs) {
         alert("I need a few logs (Meals or Habits) from the last 3 days to find a smoking gun!");
         return;
      }

      setIsRunningDetective(true);
      try {
          const report = await runFlareDetective(freshState);
          setDetectiveReport(report);
          db.saveFlareDetectiveReport(report);
          setShowDetectiveModal(true);
      } catch (e) {
          console.error(e);
          alert("Detective failed to run.");
      } finally {
          setIsRunningDetective(false);
      }
  };

  const currentScore = hasSufficientData && chartData.length > 0 ? chartData[chartData.length - 1].score : "N/A";
  
  const getWeatherIcon = (status?: string) => {
      switch(status) {
          case 'Sunny': return <Sun className="w-12 h-12 text-amber-400" />;
          case 'Cloudy': return <CloudSun className="w-12 h-12 text-slate-400" />;
          case 'Stormy': return <CloudRain className="w-12 h-12 text-indigo-500" />;
          default: return <Sunrise className="w-12 h-12 text-teal-400" />;
      }
  };
  
  // Count items for UI feedback
  const labCount = data?.user?.labReports?.length || 0;
  const logCount = (data?.foodLogs.length || 0) + (data?.behaviorLogs.length || 0);

  return (
    <div className="space-y-6 pb-20">
       {/* Greeting Narrative (Replaces static header) */}
       <div className="flex justify-between items-start">
          <div className="flex-1 pr-4">
              <h1 className="text-xl font-bold text-slate-800">
                  {analysis?.dailyNarrative ? (
                      <span className="leading-relaxed">{analysis.dailyNarrative}</span>
                  ) : (
                      `Hello, ${data?.user?.name || 'Friend'}. Ready to optimize your biology?`
                  )}
              </h1>
          </div>
          <div className="flex items-center gap-1 bg-white px-3 py-1.5 rounded-full shadow-sm border border-slate-100 flex-shrink-0">
             <Flame className="w-4 h-4 text-orange-500" fill="currentColor" />
             <span className="font-bold text-slate-700">{streakDays}</span>
          </div>
       </div>

       {/* BIO-RHYTHM COMMAND CENTER (New Billion Dollar Feature) */}
       {analysis?.bioWeather && (
         <div className="animate-in fade-in slide-in-from-top-4 duration-500">
           {/* Weather Card */}
           <div className={`rounded-3xl p-6 shadow-xl mb-6 relative overflow-hidden ${
               analysis.bioWeather.status === 'Sunny' ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-orange-200' :
               analysis.bioWeather.status === 'Stormy' ? 'bg-gradient-to-br from-slate-700 to-slate-900 text-white shadow-slate-300' :
               'bg-gradient-to-br from-blue-400 to-indigo-500 text-white shadow-blue-200'
           }`}>
              <div className="flex justify-between items-start relative z-10">
                 <div>
                    <span className="text-xs font-bold uppercase tracking-widest opacity-80">Bio-Weather Forecast</span>
                    <h2 className="text-3xl font-black mt-1 mb-2">{analysis.bioWeather.status}</h2>
                    <p className="font-medium text-lg opacity-90 leading-tight">{analysis.bioWeather.headline}</p>
                 </div>
                 <div className="bg-white/20 p-3 rounded-full backdrop-blur-sm">
                    {getWeatherIcon(analysis.bioWeather.status)}
                 </div>
              </div>
              <p className="mt-4 text-sm opacity-80 border-t border-white/20 pt-3">{analysis.bioWeather.summary}</p>
           </div>
           
           {/* Daily Protocol Grid */}
           {analysis.dailyProtocol && (
               <div className="grid grid-cols-2 gap-3 mb-6">
                   <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                       <div className="flex items-center gap-2 mb-2">
                           <Utensils className="w-4 h-4 text-emerald-500" />
                           <h4 className="font-bold text-slate-700 text-xs uppercase">Eat This</h4>
                       </div>
                       <p className="text-sm font-medium text-slate-600 leading-snug">{analysis.dailyProtocol.nutritionFocus}</p>
                   </div>
                   <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                       <div className="flex items-center gap-2 mb-2">
                           <Activity className="w-4 h-4 text-rose-500" />
                           <h4 className="font-bold text-slate-700 text-xs uppercase">Move Like This</h4>
                       </div>
                       <p className="text-sm font-medium text-slate-600 leading-snug">{analysis.dailyProtocol.movement}</p>
                   </div>
                   <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                       <div className="flex items-center gap-2 mb-2">
                           <Heart className="w-4 h-4 text-pink-500" />
                           <h4 className="font-bold text-slate-700 text-xs uppercase">Self Care</h4>
                       </div>
                       <p className="text-sm font-medium text-slate-600 leading-snug">{analysis.dailyProtocol.selfCare}</p>
                   </div>
                   <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                       <div className="flex items-center gap-2 mb-2">
                           <Smile className="w-4 h-4 text-amber-500" />
                           <h4 className="font-bold text-slate-700 text-xs uppercase">Mindset</h4>
                       </div>
                       <p className="text-sm font-medium text-slate-600 leading-snug">{analysis.dailyProtocol.mindset}</p>
                   </div>
               </div>
           )}
         </div>
       )}

       {/* Wellness Score Card */}
       <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl shadow-slate-300 relative overflow-hidden">
           <div className="absolute top-0 right-0 w-64 h-64 bg-teal-500/20 rounded-full blur-3xl -mr-16 -mt-16" />
           <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/20 rounded-full blur-3xl -ml-10 -mb-10" />
           
           <div className="relative z-10">
               <div className="flex justify-between items-start mb-6">
                   <div>
                       <div className="flex items-center gap-2 mb-1">
                           <h2 className="text-slate-300 text-sm font-medium uppercase tracking-wider">Inflammation Score</h2>
                           <button onClick={() => setShowScoreInfo(!showScoreInfo)} className="text-slate-400 hover:text-white"><HelpCircle className="w-4 h-4" /></button>
                       </div>
                       {showScoreInfo && (
                           <div className="mb-3 bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/20 text-xs text-slate-200">
                               <p className="mb-1"><strong>0 = No Inflammation</strong></p>
                               <p className="mb-1"><strong>100 = Severe Inflammation</strong></p>
                           </div>
                       )}
                       <div className="flex items-baseline gap-2">
                           <span className="text-5xl font-bold text-white">{currentScore}</span>
                           {hasSufficientData && <span className="text-slate-400 font-medium">/100</span>}
                       </div>
                   </div>
                   <div className="bg-white/10 backdrop-blur-md p-2 rounded-xl">
                       <Activity className="w-6 h-6 text-teal-400" />
                   </div>
               </div>

               <div className="h-32 w-full -ml-2">
                   {hasSufficientData ? (
                       <ResponsiveContainer width="100%" height="100%">
                           <AreaChart data={chartData}>
                               <defs>
                                   <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                                       <stop offset="5%" stopColor="#2dd4bf" stopOpacity={0.3}/>
                                       <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0}/>
                                   </linearGradient>
                               </defs>
                               <Tooltip contentStyle={{backgroundColor: '#1e293b', border: 'none', borderRadius: '8px'}} itemStyle={{color: '#2dd4bf', fontWeight: 'bold'}} labelStyle={{color: '#94a3b8'}} />
                               <Area type="monotone" dataKey="score" stroke="#2dd4bf" strokeWidth={3} fillOpacity={1} fill="url(#colorScore)" />
                           </AreaChart>
                       </ResponsiveContainer>
                   ) : (
                       <div className="h-full flex flex-col items-center justify-center text-slate-500 border border-dashed border-slate-700 rounded-xl">
                           <Activity className="w-6 h-6 mb-2 opacity-50" />
                           <p className="text-xs">Log a flare to see trends</p>
                       </div>
                   )}
               </div>
               
               <div className="flex gap-3 mt-2">
                  <button 
                     onClick={handleGenerateInsights}
                     disabled={loadingInsights}
                     className="flex-1 bg-white text-slate-900 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-100 transition-colors"
                  >
                      {loadingInsights ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-purple-600" />}
                      {loadingInsights ? `Analyzing ${labCount} Labs...` : "Update Forecast"}
                  </button>
                  <button 
                     onClick={handleRunDetective}
                     disabled={isRunningDetective}
                     className="flex-1 bg-white/10 text-white backdrop-blur-md py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-white/20 transition-colors border border-white/10"
                  >
                      {isRunningDetective ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                      Find Triggers
                  </button>
               </div>
           </div>
       </div>

       {/* Smart Reminders */}
       {reminders.length > 0 && (
           <div className="space-y-3">
               <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide flex items-center gap-2">
                   <Bell className="w-4 h-4 text-indigo-500" /> Smart Reminders
               </h3>
               {reminders.map(rem => (
                   <div key={rem.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-start gap-3">
                       <div className={`p-2 rounded-full flex-shrink-0 ${rem.priority === 'high' ? 'bg-rose-100 text-rose-500' : 'bg-indigo-100 text-indigo-500'}`}>
                           {rem.type === 'weather' ? <Clock className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                       </div>
                       <div>
                           <p className="text-sm font-medium text-slate-700">{rem.text}</p>
                           <p className="text-xs text-slate-400 mt-1 capitalize">{rem.type} • {rem.priority} Priority</p>
                       </div>
                   </div>
               ))}
           </div>
       )}
       
       {/* Quick Actions Grid */}
       <div className="grid grid-cols-2 gap-4">
           <button onClick={() => setShowLabs(true)} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-3 hover:border-indigo-200 transition-all group">
               <div className="bg-indigo-50 p-3 rounded-full group-hover:scale-110 transition-transform"><Microscope className="w-6 h-6 text-indigo-600" /></div>
               <span className="font-bold text-slate-700 text-sm">Lab Vault</span>
           </button>
           <button onClick={() => setShowClinicalReport(true)} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-3 hover:border-teal-200 transition-all group">
               <div className="bg-teal-50 p-3 rounded-full group-hover:scale-110 transition-transform"><FileText className="w-6 h-6 text-teal-600" /></div>
               <span className="font-bold text-slate-700 text-sm">Doctor Report</span>
           </button>
       </div>

       {/* Analysis Result */}
       {analysis && (
           <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6">
               <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                   <h3 className="font-bold text-slate-800 flex items-center gap-2"><Sparkles className="w-5 h-5 text-purple-500" /> Daily Bio-Twin</h3>
                   <span className="text-xs text-slate-400">{new Date(analysis.timestamp).toLocaleDateString()}</span>
               </div>
               
               {analysis.cycleAnalysis && analysis.cycleAnalysis.currentPhase !== 'Unknown' && (
                   <div className="bg-gradient-to-r from-pink-50 to-rose-50 p-4 rounded-2xl border border-pink-100">
                        <div className="flex justify-between items-start mb-2">
                            <h4 className="font-bold text-rose-800 flex items-center gap-2 text-sm"><CalendarHeart className="w-4 h-4 text-rose-500" /> Hormonal Forecast</h4>
                            <span className="text-[10px] bg-white px-2 py-0.5 rounded-full text-rose-600 font-bold uppercase tracking-wide">{analysis.cycleAnalysis.currentPhase} Phase</span>
                        </div>
                        <p className="text-xs text-rose-700 mb-2 font-medium">{analysis.cycleAnalysis.hormonalContext}</p>
                        <p className="text-xs text-slate-600">{analysis.cycleAnalysis.specificAdvice}</p>
                   </div>
               )}
               
               {analysis.stackingTriggers && analysis.stackingTriggers.length > 0 && (
                   <div className="space-y-3">
                       <h4 className="font-bold text-slate-700 text-sm uppercase tracking-wide flex items-center gap-2"><Layers className="w-4 h-4 text-orange-500" /> Stacking Triggers Detected</h4>
                       {analysis.stackingTriggers.map((stack, i) => (
                           <div key={i} className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                               <div className="bg-white px-2 py-1 rounded-md text-xs font-bold text-slate-600 border border-slate-200 shadow-sm">{stack.triggerA}</div>
                               <Plus className="w-3 h-3 text-slate-400" />
                               <div className="bg-white px-2 py-1 rounded-md text-xs font-bold text-slate-600 border border-slate-200 shadow-sm">{stack.triggerB}</div>
                               <ArrowRight className="w-4 h-4 text-rose-500" />
                               <div className="flex-1 text-xs text-rose-600 font-bold text-right leading-tight">{stack.combinedEffect}</div>
                           </div>
                       ))}
                   </div>
               )}

               <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                        <PolarGrid stroke="#e2e8f0" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 10, fontWeight: 'bold' }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar name="User" dataKey="A" stroke="#6366f1" strokeWidth={2} fill="#6366f1" fillOpacity={0.3} />
                        </RadarChart>
                    </ResponsiveContainer>
               </div>
           </div>
       )}
       
       {showLabs && <LabManager onClose={() => { setShowLabs(false); loadData(); }} />}
       
       {showClinicalReport && analysis?.clinicalSummary && (
           <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
               <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 relative">
                   <button onClick={() => setShowClinicalReport(false)} className="absolute top-4 right-4 p-2 bg-slate-100 rounded-full hover:bg-slate-200"><X className="w-4 h-4" /></button>
                   <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2"><FileText className="w-5 h-5 text-teal-600" /> Clinical Summary</h2>
                   <div className="bg-slate-50 p-4 rounded-xl text-sm leading-relaxed text-slate-700 font-medium mb-6 whitespace-pre-wrap border border-slate-100">{analysis.clinicalSummary}</div>
                   <button className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-slate-800"><Copy className="w-4 h-4" /> Copy to Clipboard</button>
               </div>
           </div>
       )}

       {/* Detective Report Modal */}
       {showDetectiveModal && detectiveReport && (
           <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
               <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
                   <div className="bg-amber-400 p-6 relative">
                       <button onClick={() => setShowDetectiveModal(false)} className="absolute top-4 right-4 p-2 bg-white/20 rounded-full hover:bg-white/40 text-white"><X className="w-5 h-5" /></button>
                       <div className="flex items-center gap-3 text-white">
                           <div className="bg-white/20 p-2 rounded-xl"><Search className="w-6 h-6" /></div>
                           <div>
                               <h2 className="text-xl font-black">Detective Report</h2>
                               <p className="text-amber-100 text-sm font-medium">Investigation Complete</p>
                           </div>
                       </div>
                   </div>
                   
                   <div className="p-6">
                        {detectiveReport.spikeDetected ? (
                           <div className="mb-6 flex items-start gap-3 bg-rose-50 p-4 rounded-xl border border-rose-100">
                               <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
                               <div>
                                   <h4 className="font-bold text-rose-700 text-sm">Flare Spike Detected</h4>
                                   <p className="text-xs text-rose-600 mt-1">We found a correlation between your symptoms and recent logs.</p>
                               </div>
                           </div>
                        ) : (
                            <div className="mb-6 flex items-start gap-3 bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                               <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                               <div>
                                   <h4 className="font-bold text-emerald-700 text-sm">No Major Spike</h4>
                                   <p className="text-xs text-emerald-600 mt-1">We analyzed your logs but didn't find a strong flare signal. Here is what we found anyway:</p>
                               </div>
                           </div>
                        )}

                        <div className="space-y-4">
                            <div>
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">The Verdict</h4>
                                <p className="text-slate-700 font-medium leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                                    "{detectiveReport.conclusion}"
                                </p>
                            </div>

                            {detectiveReport.suspects && detectiveReport.suspects.length > 0 && (
                                <div>
                                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Top Suspects</h4>
                                    <div className="space-y-2">
                                        {detectiveReport.suspects.map((suspect, i) => (
                                            <div key={i} className="flex items-center justify-between bg-white border border-slate-200 p-3 rounded-xl shadow-sm">
                                                <div className="flex items-center gap-3">
                                                    <span className="bg-slate-100 text-slate-500 w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold">{i + 1}</span>
                                                    <div>
                                                        <p className="font-bold text-slate-800 text-sm">{suspect.name}</p>
                                                        <p className="text-[10px] text-slate-400">{suspect.reason.substring(0, 40)}...</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-xs font-bold text-amber-600">{suspect.confidence}%</div>
                                                    <div className="text-[10px] text-slate-400">Probability</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        
                        <button onClick={() => setShowDetectiveModal(false)} className="w-full mt-6 bg-slate-900 text-white py-3 rounded-xl font-bold">
                            Close Case
                        </button>
                   </div>
               </div>
           </div>
       )}
    </div>
  );
};
