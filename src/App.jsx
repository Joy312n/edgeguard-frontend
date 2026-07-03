import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Activity, ShieldCheck, AlertTriangle, Cpu, ActivitySquare, Settings2, Database, Wifi } from 'lucide-react';

function App() {
  const [sensors, setSensors] = useState({
    air_temperature: 300.0,
    process_temperature: 310.0,
    rotational_speed: 1500.0,
    torque: 40.0,
    tool_wear: 15.0
  });

  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  
  const [isSimulating, setIsSimulating] = useState(false);
  const socketRef = useRef(null);

  const sensorConfig = [
    { key: 'air_temperature', label: 'Air Temp', min: 290, max: 310, step: 0.1 },
    { key: 'process_temperature', label: 'Process Temp', min: 300, max: 320, step: 0.1 },
    { key: 'rotational_speed', label: 'RPM', min: 1100, max: 2900, step: 10 },
    { key: 'torque', label: 'Torque', min: 10, max: 80, step: 0.5 },
    { key: 'tool_wear', label: 'Tool Wear', min: 0, max: 260, step: 1 }
  ];

  // --- WEBSOCKET CONNECTION ---
  useEffect(() => {
    socketRef.current = io('http://localhost:5000');
    
    socketRef.current.on('telemetry_update', (data) => {
      setSensors(data.sensors);
      setPrediction(data.prediction);
      
      const now = new Date();
      const timeString = `${now.getHours()}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
      setHistory(prev => [...prev, { time: timeString, rpm: data.sensors.rotational_speed, torque: data.sensors.torque, temp: data.sensors.process_temperature }].slice(-30));
    });

    return () => socketRef.current.disconnect();
  }, []);

  const toggleSimulation = () => {
    const nextState = !isSimulating;
    setIsSimulating(nextState);
    socketRef.current.emit('toggle_simulation', nextState);
    if (!nextState) setHistory([]);
  };

  // --- MANUAL API SYNC ---
  const runDiagnostic = async () => {
    if (isSimulating) return; 
    
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('http://localhost:5000/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sensors),
      });
      const data = await response.json();
      
      if (data.success) {
        setPrediction(data);
        const now = new Date();
        const timeString = `${now.getHours()}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
        setHistory(prev => [...prev, { time: timeString, rpm: sensors.rotational_speed, torque: sensors.torque, temp: sensors.process_temperature }].slice(-30));
      } else {
        setError(data.error || "Edge inference failed.");
      }
    } catch (err) {
      setError("Cannot connect to Edge Node. Is the backend running?");
    }
    setLoading(false);
  };

  useEffect(() => { runDiagnostic(); }, []);

  const handleSensorChange = (key, value) => {
    if (isSimulating) return;
    setSensors(prev => ({ ...prev, [key]: parseFloat(value) }));
  };

  // SVG Gauge Math
  const healthScore = prediction ? prediction.health_score : 100;
  const radius = 84; 
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (healthScore / 100) * circumference;

  const getHealthTheme = (score) => {
    if (score > 80) return { color: 'text-green-500', stroke: 'stroke-green-500', bg: 'bg-green-500/10', glow: 'drop-shadow-[0_0_15px_rgba(34,197,94,0.5)]' };
    if (score > 40) return { color: 'text-yellow-500', stroke: 'stroke-yellow-500', bg: 'bg-yellow-500/10', glow: 'drop-shadow-[0_0_15px_rgba(234,179,8,0.5)]' };
    return { color: 'text-red-500', stroke: 'stroke-red-500', bg: 'bg-red-500/10', glow: 'drop-shadow-[0_0_15px_rgba(239,68,68,0.5)]' };
  };

  const theme = getHealthTheme(healthScore);

  return (
    <div className="flex h-screen w-full bg-[#0a0a0a] text-neutral-100 font-sans selection:bg-blue-500/30 overflow-hidden">
      
      {/* SIDEBAR */}
      <aside className="w-64 bg-neutral-950/50 backdrop-blur-xl border-r border-neutral-800 flex flex-col shrink-0 z-10">
        <div className="p-5">
          <div className="flex items-center gap-2 mb-1">
            <Cpu className="text-blue-500 w-5 h-5" />
            <h1 className="text-lg font-bold tracking-tight text-white">
              EdgeGuard <span className="text-blue-500">AI</span>
            </h1>
          </div>
          <p className="text-[9px] text-neutral-400 uppercase tracking-widest font-semibold ml-7">
            Tata Tech · Vehicle Edge
          </p>
        </div>
        
        <nav className="flex-1 px-3 space-y-1 mt-4">
          <a href="#" className="flex items-center gap-3 px-3 py-2.5 bg-blue-600/10 text-blue-400 rounded-xl border border-blue-500/20 text-sm font-medium transition-colors">
            <ActivitySquare className="w-4 h-4" /> Live Dashboard
          </a>
          <a href="#" className="flex items-center gap-3 px-3 py-2.5 text-neutral-400 hover:bg-neutral-800/50 hover:text-white rounded-xl text-sm transition-colors">
            <Database className="w-4 h-4" /> Edge Logs
          </a>
        </nav>
        
        <div className="p-4 border-t border-neutral-800/50">
          <div className="flex items-center gap-3 bg-neutral-900 px-3 py-2.5 rounded-xl border border-neutral-800">
            <div className={`w-2 h-2 rounded-full animate-pulse ${error ? 'bg-red-500 shadow-[0_0_8px_#ef4444]' : 'bg-green-500 shadow-[0_0_8px_#22c55e]'}`}></div>
            <span className="text-[11px] font-medium text-neutral-300 tracking-wide">
              Edge Node: <span className={error ? 'text-red-400' : 'text-green-400'}>{error ? 'OFFLINE' : 'ONLINE'}</span>
            </span>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col p-4 md:p-6 relative overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-[100px] pointer-events-none"></div>

        {/* HEADER */}
        <header className="flex justify-between items-end mb-4 shrink-0">
          <div>
            <h2 className="text-2xl font-semibold text-white tracking-tight">Fleet Overview: Unit #742</h2>
            <p className="text-neutral-400 mt-1 text-xs flex items-center gap-2">
              <Activity className="w-3 h-3 text-blue-500" />
              Real-time AI inference running locally on edge hardware.
            </p>
          </div>
          
          <div className="flex gap-3">
            <button 
              onClick={toggleSimulation}
              className={`px-5 py-2.5 text-sm font-semibold rounded-xl transition-all flex items-center gap-2 border ${
                isSimulating 
                  ? 'bg-green-500/10 text-green-400 border-green-500/50 shadow-[0_0_15px_rgba(34,197,94,0.2)]' 
                  : 'bg-neutral-900 text-neutral-400 border-neutral-700 hover:bg-neutral-800'
              }`}
            >
              <Wifi className={`w-4 h-4 ${isSimulating ? 'animate-pulse text-green-400' : ''}`} />
              {isSimulating ? 'Streaming Telemetry...' : 'Start Live Data Stream'}
            </button>

            <button 
              onClick={runDiagnostic}
              disabled={loading || isSimulating}
              className="px-5 py-2.5 text-sm bg-white text-black hover:bg-blue-50 font-semibold rounded-xl transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:shadow-[0_0_25px_rgba(255,255,255,0.2)] disabled:opacity-30 disabled:hover:shadow-none flex items-center gap-2"
            >
              {loading ? <span className="animate-spin text-lg leading-none">⟳</span> : <Cpu className="w-4 h-4" />}
              Force Edge Sync
            </button>
          </div>
        </header>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4" />
            {error}
          </div>
        )}

        {/* STRICT GRID SYSTEM
          min-h-0 prevents flex children from expanding beyond viewport height 
        */}
        <div className="flex-1 flex flex-col gap-4 min-h-0">
          
          {/* ROW 1: HEALTH & XAI (Fixed Height: 320px) */}
          <div className="flex-[0_0_auto] grid grid-cols-12 gap-4 h-[320px]">
            
            {/* HEALTH SCORE */}
            <div className="col-span-12 lg:col-span-4 bg-neutral-900/40 border border-neutral-800 rounded-2xl p-5 flex flex-col items-center justify-center relative overflow-hidden backdrop-blur-md">
              <div className={`absolute inset-0 opacity-20 ${theme.bg} blur-3xl rounded-full pointer-events-none`}></div>
              <h3 className="text-xs font-medium text-neutral-400 w-full text-left uppercase tracking-wider mb-2 z-10 absolute top-5 left-5">Overall Health</h3>
              
              <div className={`relative w-48 h-48 mt-4 flex flex-col items-center justify-center z-10 ${prediction ? theme.glow : ''}`}>
                <svg className="absolute w-full h-full transform -rotate-90" viewBox="0 0 200 200">
                  <circle cx="100" cy="100" r={radius} stroke="currentColor" strokeWidth="12" fill="transparent" className="text-neutral-800" />
                  <circle 
                    cx="100" cy="100" r={radius} stroke="currentColor" strokeWidth="12" fill="transparent"
                    strokeDasharray={circumference}
                    strokeDashoffset={prediction ? strokeDashoffset : circumference}
                    className={`${theme.stroke} transition-all duration-1000 ease-out`}
                    strokeLinecap="round"
                  />
                </svg>
                
                <div className="absolute flex flex-col items-center justify-center w-36 text-center">
                  <span className="text-5xl font-bold text-white tracking-tighter leading-none">
                    {prediction ? `${healthScore}%` : '--'}
                  </span>
                  <span className={`text-[10px] font-bold uppercase tracking-widest mt-2 leading-tight ${theme.color}`}>
                    {prediction ? prediction.status : 'Awaiting Data'}
                  </span>
                </div>
              </div>
            </div>

            {/* XAI DIAGNOSTICS */}
            <div className="col-span-12 lg:col-span-8 bg-neutral-900/40 border border-neutral-800 rounded-2xl p-4 flex flex-col backdrop-blur-md h-full overflow-hidden min-h-0">
              <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-wider mb-3 shrink-0">Explainable AI (XAI) Diagnostics</h3>
              
              {!prediction ? (
                <div className="flex-1 flex items-center justify-center text-neutral-500 text-sm">
                  Awaiting inference results from edge model...
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 h-full min-h-0">
                  
                  {/* FACTORS LIST */}
                  <div className="bg-neutral-950/50 rounded-xl p-3 border border-neutral-800/80 flex flex-col overflow-hidden min-h-0">
                    <h4 className="text-[10px] text-neutral-500 uppercase tracking-widest mb-2 font-semibold flex items-center gap-1.5 shrink-0">
                      <ActivitySquare className="w-3 h-3" /> Top Contributing Factors
                    </h4>
                    
                    {/* The overflow-y-auto strict wrapper */}
                    <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar min-h-0">
                      {prediction.top_factors.length === 0 ? (
                        <div className="flex items-center gap-2 text-green-400 bg-green-500/5 p-3 rounded-lg border border-green-500/10">
                          <ShieldCheck className="w-5 h-5 shrink-0" />
                          <p className="text-xs">All parameters operating within optimal margins.</p>
                        </div>
                      ) : (
                        <ul className="space-y-2 pb-1">
                          {prediction.top_factors.map((factor, idx) => (
                            <li key={idx} className="bg-neutral-900/80 p-3 rounded-lg border border-neutral-800 flex flex-col gap-1.5 relative overflow-hidden shrink-0">
                              <div 
                                className="absolute bottom-0 left-0 h-[2px] bg-blue-500/50" 
                                style={{ width: `${(factor.weight * 100) * 2}%` }} 
                              />
                              <div className="flex justify-between items-start">
                                <span className="capitalize font-semibold text-xs text-neutral-200">
                                  {factor.feature.replace('_', ' ')}
                                </span>
                                <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded border uppercase tracking-wider ${
                                  factor.severity === 'critical' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                                }`}>
                                  {factor.severity}
                                </span>
                              </div>
                              <p className="text-neutral-400 text-[10px] leading-snug">
                                {factor.reason}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[9px] text-neutral-500 font-mono">Weight:</span>
                                <div className="flex-1 h-1.5 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
                                  <div 
                                    className={`h-full ${factor.severity === 'critical' ? 'bg-red-500' : 'bg-yellow-500'}`}
                                    style={{ width: `${(factor.weight * 100) * 2}%` }}
                                  />
                                </div>
                                <span className="text-[9px] text-neutral-400 font-mono w-6 text-right">
                                  {factor.weight.toFixed(2)}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* ACTIONS LIST */}
                  <div className="bg-neutral-950/50 rounded-xl p-3 border border-neutral-800/80 flex flex-col overflow-hidden min-h-0">
                    <h4 className="text-[10px] text-neutral-500 uppercase tracking-widest mb-2 font-semibold flex items-center gap-1.5 shrink-0">
                      <Settings2 className="w-3 h-3" /> Prescriptive Actions
                    </h4>
                    
                    <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar min-h-0">
                      <ul className="space-y-2 pb-1">
                        {prediction.recommendations.map((rec, idx) => {
                          const isCritical = rec.includes('🚨') || rec.includes('⚙️ CRITICAL');
                          const isWarning = rec.includes('🌡️') || rec.includes('⚙️ ABRASION');
                          return (
                            <li key={idx} className={`flex gap-2 text-xs items-start p-2.5 rounded-lg border shrink-0 ${
                              isCritical ? 'bg-red-500/5 border-red-500/10 text-red-200' : 
                              isWarning ? 'bg-yellow-500/5 border-yellow-500/10 text-yellow-200' : 
                              'bg-neutral-900/50 border-transparent text-neutral-300'
                            }`}>
                              <span className={isCritical ? 'text-red-400 mt-0.5' : isWarning ? 'text-yellow-400 mt-0.5' : 'text-blue-500 mt-0.5'}>
                                {prediction.status === 'Healthy' ? '✓' : '→'}
                              </span>
                              <span className="leading-tight font-medium">{rec}</span>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  </div>

                </div>
              )}
            </div>
          </div>

          {/* ROW 2: CHART (Adaptive Height) */}
          <div className="flex-1 bg-neutral-900/40 border border-neutral-800 rounded-2xl p-4 md:p-5 backdrop-blur-md min-h-0 flex flex-col">
            <div className="flex justify-between items-center mb-3 shrink-0">
              <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Edge Buffer (Live Telemetry)</h3>
              <span className={`text-[9px] font-mono flex items-center gap-1.5 ${isSimulating ? 'text-green-400' : 'text-neutral-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isSimulating ? 'bg-green-500 animate-pulse' : 'bg-neutral-600'}`}></span>
                {isSimulating ? 'STREAMING' : 'IDLE'}
              </span>
            </div>
            
            <div className="flex-1 w-full min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                  <XAxis dataKey="time" stroke="#525252" fontSize={10} tickMargin={8} />
                  <YAxis yAxisId="left" stroke="#3b82f6" fontSize={10} domain={['auto', 'auto']} tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(1)}k` : v} />
                  <YAxis yAxisId="right" orientation="right" stroke="#ef4444" fontSize={10} domain={['auto', 'auto']} />
                  <Tooltip contentStyle={{ backgroundColor: '#0a0a0a', borderColor: '#262626', borderRadius: '8px', fontSize: '11px', padding: '8px' }} itemStyle={{ color: '#e5e5e5' }} />
                  <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '5px' }} />
                  
                  <Line yAxisId="left" type="monotone" name="RPM" dataKey="rpm" stroke="#3b82f6" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line yAxisId="right" type="monotone" name="Temp (K)" dataKey="temp" stroke="#ef4444" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line yAxisId="right" type="monotone" name="Torque" dataKey="torque" stroke="#eab308" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ROW 3: SLIDERS (Fixed Height) */}
          <div className="flex-[0_0_auto] bg-neutral-900/40 border border-neutral-800 rounded-2xl p-4 md:p-5 backdrop-blur-md">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Edge Hardware Simulation</h3>
              <span className={`text-[9px] px-2.5 py-1 rounded-full border tracking-wide font-mono ${isSimulating ? 'text-green-400 bg-green-500/10 border-green-500/20' : 'text-blue-400 bg-blue-500/10 border-blue-500/20'}`}>
                {isSimulating ? 'SYSTEM CONTROLLED' : 'MANUAL OVERRIDE ACTIVE'}
              </span>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {sensorConfig.map((sensor) => (
                <div key={sensor.key} className={`p-3 rounded-xl border flex flex-col transition-colors ${isSimulating ? 'bg-neutral-900/30 border-neutral-800/50 opacity-70' : 'bg-neutral-950/50 border-neutral-800 group hover:border-neutral-700'}`}>
                  <div className="flex justify-between items-center mb-2.5">
                    <span className="text-[10px] text-neutral-400 uppercase tracking-widest font-medium truncate pr-2">{sensor.label}</span>
                    <span className={`text-xs font-bold font-mono px-1.5 py-0.5 rounded shrink-0 ${isSimulating ? 'text-green-400 bg-green-500/10' : 'text-white bg-neutral-900'}`}>
                      {sensors[sensor.key]}
                    </span>
                  </div>
                  <input 
                    type="range" 
                    min={sensor.min} max={sensor.max} step={sensor.step}
                    value={sensors[sensor.key]}
                    onChange={(e) => handleSensorChange(sensor.key, e.target.value)}
                    disabled={isSimulating}
                    className={`w-full h-1 rounded-lg appearance-none outline-none ${isSimulating ? 'bg-neutral-800 cursor-not-allowed accent-green-500' : 'bg-neutral-800 cursor-pointer accent-blue-500'}`}
                  />
                  <div className="flex justify-between text-[8px] text-neutral-600 mt-2 font-mono font-medium">
                    <span>{sensor.min}</span>
                    <span>{sensor.max}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </main>
      
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #262626; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #404040; }
      `}} />
    </div>
  );
}

export default App;