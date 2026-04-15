import React, { useState, useRef, useEffect } from 'react';
import ParticleCanvas, { ShapeType, CursorType } from './components/ParticleCanvas';
import { Circle, Square, Triangle, Infinity as InfinityIcon, Type, MousePointer2, Wind, Wand2, Palette, RotateCcw, Maximize2, Zap, Gauge, Shield, Waves, Layers, History, Activity, ChevronLeft, ChevronRight, X, Plus, Volume2, VolumeX, Music, Image as ImageIcon, Upload } from 'lucide-react';
import { motion, AnimatePresence, useMotionValue, useSpring } from 'motion/react';
import { audioEngine } from './lib/audio';

// --- Math Helper for Sensible Ranges ---
const mapRangeExp = (val: number, inMin: number, inMax: number, outMin: number, outMax: number, exponent: number = 2) => {
  const pct = (val - inMin) / (inMax - inMin);
  return outMin + (outMax - outMin) * Math.pow(pct, exponent);
};

const mapRange = (val: number, inMin: number, inMax: number, outMin: number, outMax: number) => {
  return ((val - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
};

// --- Premium UI Components ---
const SpringSlider = ({ label, icon, value, onChange, format = (v: number) => Math.round(v) }: any) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const handlePointer = (e: React.PointerEvent | PointerEvent) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    let percent = (e.clientX - rect.left) / rect.width;
    percent = Math.max(0, Math.min(1, percent));
    onChange(percent * 100);
  };

  const active = isDragging || isHovered;

  return (
    <div className="w-full" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
      <div className={`flex justify-between items-center mb-2.5 text-xs font-bold tracking-wide transition-colors duration-200 ${active ? 'text-white' : 'text-white/50'}`}>
        <div className="flex items-center gap-2">
          {icon && <span className={active ? 'text-white' : 'text-white/40'}>{icon}</span>}
          <span>{label}</span>
        </div>
        <span className={`tabular-nums bg-white/5 px-2 py-1 rounded-md border border-white/5 ${active ? 'text-white bg-white/20 border-white/20' : 'text-white/80'}`}>{format(value)}</span>
      </div>
      <div
        ref={trackRef}
        onPointerDown={(e) => {
          setIsDragging(true);
          handlePointer(e);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (isDragging) handlePointer(e);
        }}
        onPointerUp={(e) => {
          setIsDragging(false);
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        className="h-8 flex items-center cursor-ew-resize relative touch-none group"
      >
        {/* Track Background */}
        <div className="absolute w-full h-2 bg-white/5 rounded-full overflow-hidden shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]">
          {/* Fill */}
          <motion.div
            animate={{ width: `${value}%` }}
            transition={{ type: 'spring', stiffness: 800, damping: 40 }}
            className={`h-full rounded-full ${active ? 'bg-gradient-to-r from-white/50 to-white shadow-[0_0_10px_rgba(255,255,255,0.5)]' : 'bg-white/50'}`}
          />
        </div>
        {/* Draggable Thumb */}
        <motion.div
          animate={{
            left: `${value}%`,
            scale: active ? 1.2 : 0.8,
            opacity: active ? 1 : 0.5,
          }}
          transition={{
            left: { type: 'spring', stiffness: 800, damping: 40 },
            scale: { type: 'spring', stiffness: 500, damping: 30 },
          }}
          className="absolute w-5 h-5 rounded-full bg-white -translate-x-1/2 pointer-events-none shadow-[0_2px_10px_rgba(0,0,0,0.5),0_0_15px_rgba(255,255,255,0.8)] border-2 border-black/10 flex items-center justify-center"
        >
          {active && <div className="w-1.5 h-1.5 bg-black rounded-full" />}
        </motion.div>
      </div>
    </div>
  );
};

const GridSelect = ({ options, value, onChange }: any) => (
  <div className="grid grid-cols-2 gap-2">
    {options.map((opt: any) => (
      <button
        key={opt.value}
        onClick={() => onChange(opt.value)}
        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
          value === opt.value
            ? 'bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.3)]'
            : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
        }`}
      >
        {opt.label}
      </button>
    ))}
  </div>
);

const MultiColorPicker = ({ label, colors, onChange }: any) => {
  const addColor = () => {
    if (colors.length < 5) onChange([...colors, '#ffffff']);
  };
  const removeColor = (index: number) => {
    if (colors.length > 1) onChange(colors.filter((_: any, i: number) => i !== index));
  };
  const updateColor = (index: number, val: string) => {
    const newColors = [...colors];
    newColors[index] = val;
    onChange(newColors);
  };
  const moveColor = (index: number, dir: number) => {
    if (index + dir < 0 || index + dir >= colors.length) return;
    const newColors = [...colors];
    const temp = newColors[index];
    newColors[index] = newColors[index + dir];
    newColors[index + dir] = temp;
    onChange(newColors);
  };

  return (
    <div className="flex flex-col gap-3">
      <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">{label}</span>
      <div className="flex flex-col gap-2">
        {colors.map((c: string, i: number) => (
          <div key={i} className="flex items-center gap-2 bg-white/5 p-1.5 rounded-xl border border-white/10">
            <div className="relative w-8 h-8 rounded-lg shadow-[0_0_0_1px_rgba(255,255,255,0.2)] overflow-hidden shrink-0">
              <input type="color" value={c} onChange={(e) => updateColor(i, e.target.value)} className="absolute -inset-2 w-12 h-12 cursor-pointer z-10 opacity-0" />
              <div className="w-full h-full" style={{ backgroundColor: c }} />
            </div>
            <div className="flex-1 font-mono text-xs text-white/60 uppercase">{c}</div>
            <div className="flex items-center gap-1">
              <button onClick={() => moveColor(i, -1)} disabled={i === 0} className="p-1.5 text-white/40 hover:text-white disabled:opacity-30 hover:bg-white/10 rounded-md transition-colors"><ChevronLeft size={14}/></button>
              <button onClick={() => moveColor(i, 1)} disabled={i === colors.length - 1} className="p-1.5 text-white/40 hover:text-white disabled:opacity-30 hover:bg-white/10 rounded-md transition-colors"><ChevronRight size={14}/></button>
              <div className="w-px h-4 bg-white/10 mx-1" />
              <button onClick={() => removeColor(i)} disabled={colors.length <= 1} className="p-1.5 text-white/40 hover:text-red-400 disabled:opacity-30 hover:bg-white/10 rounded-md transition-colors"><X size={14}/></button>
            </div>
          </div>
        ))}
        {colors.length < 5 && (
          <button onClick={addColor} className="w-full py-2 rounded-xl border border-dashed border-white/20 flex items-center justify-center gap-2 text-xs font-bold text-white/50 hover:text-white hover:border-white/50 hover:bg-white/5 transition-all">
            <Plus size={14} /> Add Color
          </button>
        )}
      </div>
    </div>
  );
};

export default function App() {
  const [shape, setShape] = useState<ShapeType>('infinity');
  const [cursorType, setCursorType] = useState<CursorType>('vortex');
  const [customText, setCustomText] = useState('HELLO');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [hoveredShape, setHoveredShape] = useState<string | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.menu-container')) {
        setActiveMenu(null);
      }
    };
    if (activeMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeMenu]);

  // Local State (0-100 scale for intuitive UI)
  const [globalScale, setGlobalScale] = useState(31); // ~1.0
  const [particleCount, setParticleCount] = useState(30); // ~800
  const [cursorRadius, setCursorRadius] = useState(49); // ~75
  const [repelStrength, setRepelStrength] = useState(25); // ~7
  const [returnSpeed, setReturnSpeed] = useState(21); // ~0.010
  const [friction, setFriction] = useState(0); // 0.50
  const [wobbleAmount, setWobbleAmount] = useState(32); // 5
  const [particleSize, setParticleSize] = useState(21); // ~0.7
  const [trailFade, setTrailFade] = useState(70); // 0.25 (100 - 70 = 30 on slider)
  const [blendMode, setBlendMode] = useState('lighter');
  const [baseColors, setBaseColors] = useState<string[]>(['#00f0ff', '#0055ff', '#ff00aa']);
  const [interactColors, setInteractColors] = useState<string[]>(['#ffea00', '#ff0055']);
  const [bgColor, setBgColor] = useState<string>('#000000');
  const [bgType, setBgType] = useState<string>('galaxy');
  const [isMuted, setIsMuted] = useState(true);
  const [soundscape, setSoundscape] = useState(0);
  const [masterVol, setMasterVol] = useState(50);
  const [musicVol, setMusicVol] = useState(30);
  const [beatVol, setBeatVol] = useState(30);
  const [hoverVol, setHoverVol] = useState(30);
  const [clickVol, setClickVol] = useState(30);
  const [isAdjustingRadius, setIsAdjustingRadius] = useState(false);
  const [isTooltipDismissed, setIsTooltipDismissed] = useState(false);

  const actualCursorRadius = mapRangeExp(cursorRadius, 0, 100, 10, 400, 2.5);

  useEffect(() => {
    const handleInteraction = () => setIsTooltipDismissed(true);
    window.addEventListener('mousedown', handleInteraction);
    window.addEventListener('touchstart', handleInteraction);
    window.addEventListener('keydown', handleInteraction);
    return () => {
      window.removeEventListener('mousedown', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
    };
  }, []);

  const mouseX = useMotionValue(-1000);
  const mouseY = useMotionValue(-1000);
  const springConfig = { damping: 25, stiffness: 250, mass: 0.5 };
  
  const cursorSize = useSpring(actualCursorRadius * 2, springConfig);

  useEffect(() => {
    cursorSize.set(actualCursorRadius * 2);
    setIsAdjustingRadius(true);
    const timeout = setTimeout(() => setIsAdjustingRadius(false), 800);
    return () => clearTimeout(timeout);
  }, [actualCursorRadius, cursorSize]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [mouseX, mouseY]);

  useEffect(() => { audioEngine.setSoundscape(soundscape); }, [soundscape]);
  useEffect(() => { audioEngine.setVolume('master', masterVol); }, [masterVol]);
  useEffect(() => { audioEngine.setVolume('music', musicVol); }, [musicVol]);
  useEffect(() => { audioEngine.setVolume('beat', beatVol); }, [beatVol]);
  useEffect(() => { audioEngine.setVolume('hover', hoverVol); }, [hoverVol]);
  useEffect(() => { audioEngine.setVolume('click', clickVol); }, [clickVol]);

  const handleReset = () => {
    setGlobalScale(31);
    setParticleCount(30);
    setCursorRadius(49);
    setRepelStrength(25);
    setReturnSpeed(21);
    setFriction(0);
    setWobbleAmount(32);
    setParticleSize(21);
    setTrailFade(70);
    setBlendMode('lighter');
    setBaseColors(['#00f0ff', '#0055ff', '#ff00aa']);
    setInteractColors(['#ffea00', '#ff0055']);
    setBgColor('#000000');
    setBgType('galaxy');
    setShape('infinity');
    setCursorType('vortex');
    setSoundscape(0);
    setMasterVol(50);
    setMusicVol(30);
    setBeatVol(30);
    setHoverVol(30);
    setClickVol(30);
  };

  const shapes: { id: ShapeType; icon: React.ReactNode; label: string }[] = [
    { id: 'circle', icon: <Circle size={24} />, label: 'Circle' },
    { id: 'square', icon: <Square size={24} />, label: 'Square' },
    { id: 'triangle', icon: <Triangle size={24} />, label: 'Triangle' },
    { id: 'infinity', icon: <InfinityIcon size={24} />, label: 'Infinity' },
    { id: 'text', icon: <Type size={24} />, label: 'Text' },
    { id: 'image', icon: <ImageIcon size={24} />, label: 'Image' },
  ];

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black text-white font-sans selection:bg-white/20 cursor-none">
      
      {/* Radius Indicator (Only visible when adjusting) */}
      <motion.div
        className="fixed top-0 left-0 rounded-full border-2 border-white/40 border-dashed pointer-events-none z-40 mix-blend-screen flex items-center justify-center transition-opacity duration-300"
        style={{
          x: mouseX,
          y: mouseY,
          width: cursorSize,
          height: cursorSize,
          translateX: '-50%',
          translateY: '-50%',
          opacity: isAdjustingRadius ? 0.6 : 0,
        }}
      />

      {/* Instant Main Dot */}
      <motion.div
        className="fixed top-0 left-0 w-2 h-2 rounded-full bg-white pointer-events-none z-50 mix-blend-screen shadow-[0_0_12px_rgba(255,255,255,1)]"
        style={{
          x: mouseX,
          y: mouseY,
          translateX: '-50%',
          translateY: '-50%',
        }}
      />

      <ParticleCanvas
        shape={shape}
        cursorType={cursorType}
        customText={customText}
        imageUrl={imageUrl}
        particleCount={Math.round(mapRangeExp(particleCount, 0, 100, 100, 8000, 2))}
        cursorRadius={actualCursorRadius}
        repelStrength={mapRangeExp(repelStrength, 0, 100, 1, 100, 2)}
        returnSpeed={mapRangeExp(returnSpeed, 0, 100, 0.001, 0.2, 2)}
        friction={mapRangeExp(friction, 0, 100, 0.5, 0.99, 0.5)}
        wobbleAmount={mapRangeExp(wobbleAmount, 0, 100, 0, 50, 2)}
        particleSize={mapRangeExp(particleSize, 0, 100, 0.5, 10, 2.5)}
        trailFade={mapRangeExp(trailFade, 0, 100, 0.01, 0.5, 2)}
        blendMode={blendMode}
        globalScale={mapRange(globalScale, 0, 100, 0.1, 3.0)}
        baseColors={baseColors}
        interactColors={interactColors}
        bgColor={bgColor}
        bgType={bgType}
      />

      {/* Zen Top Navigation Chips */}
      <div className="absolute top-8 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 p-1.5 bg-white/5 backdrop-blur-2xl border border-white/10 rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.3)] menu-container">
        {[
          { id: 'cursor', label: 'Cursor', icon: <MousePointer2 size={14} /> },
          { id: 'motion', label: 'Motion', icon: <Wind size={14} /> },
          { id: 'particles', label: 'Particles', icon: <Layers size={14} /> },
          { id: 'color', label: 'Color', icon: <Palette size={14} /> },
          { id: 'audio', label: 'Audio', icon: <Music size={14} /> },
        ].map((menu) => {
          const isActive = activeMenu === menu.id;
          return (
            <div key={menu.id} className="relative">
              <motion.button
                onClick={() => setActiveMenu(isActive ? null : menu.id)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                style={{
                  backgroundColor: isActive ? '#ffffff' : 'transparent',
                  color: isActive ? '#000000' : 'rgba(255,255,255,0.7)',
                  boxShadow: isActive ? '0 0 20px rgba(255,255,255,0.4)' : 'none'
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold tracking-wide transition-colors duration-300 hover:text-white`}
              >
                {menu.icon}
                {menu.label}
              </motion.button>

              <AnimatePresence>
                {isActive && (
                  <motion.div
                    initial={{ opacity: 0, y: 15, scale: 0.95, filter: 'blur(10px)' }}
                    animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: 10, scale: 0.95, filter: 'blur(5px)' }}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="absolute top-full mt-4 left-1/2 -translate-x-1/2 w-[280px] bg-[#0f0f0f]/80 backdrop-blur-3xl border border-white/10 rounded-3xl p-6 shadow-[0_32px_64px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)] origin-top cursor-default"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {menu.id === 'cursor' && (
                      <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-3">
                          <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Behavior</span>
                          <GridSelect
                            value={cursorType}
                            onChange={setCursorType}
                            options={[
                              { label: 'Repel', value: 'repel' },
                              { label: 'Attract', value: 'attract' },
                              { label: 'Vortex', value: 'vortex' },
                              { label: 'Box', value: 'box' },
                            ]}
                          />
                        </div>
                        <SpringSlider icon={<Maximize2 size={14} />} label="Radius" value={cursorRadius} onChange={setCursorRadius} format={(v: number) => mapRangeExp(v, 0, 100, 10, 400, 2.5).toFixed(0)} />
                        <SpringSlider icon={<Zap size={14} />} label="Force" value={repelStrength} onChange={setRepelStrength} format={(v: number) => mapRangeExp(v, 0, 100, 1, 100, 2).toFixed(0)} />
                      </div>
                    )}

                    {menu.id === 'motion' && (
                      <div className="flex flex-col gap-5">
                        <SpringSlider icon={<Gauge size={14} />} label="Speed" value={returnSpeed} onChange={setReturnSpeed} format={(v: number) => mapRangeExp(v, 0, 100, 0.001, 0.2, 2).toFixed(3)} />
                        <SpringSlider icon={<Shield size={14} />} label="Friction" value={friction} onChange={setFriction} format={(v: number) => mapRangeExp(v, 0, 100, 0.5, 0.99, 0.5).toFixed(2)} />
                        <SpringSlider icon={<Waves size={14} />} label="Wobble" value={wobbleAmount} onChange={setWobbleAmount} format={(v: number) => mapRangeExp(v, 0, 100, 0, 50, 2).toFixed(0)} />
                        <SpringSlider icon={<History size={14} />} label="Trails" value={100 - trailFade} onChange={(v: number) => setTrailFade(100 - v)} format={(v: number) => mapRangeExp(100 - v, 0, 100, 0.01, 0.5, 2).toFixed(2)} />
                      </div>
                    )}

                    {menu.id === 'particles' && (
                      <div className="flex flex-col gap-5">
                        <SpringSlider icon={<Maximize2 size={14} />} label="Overall Scale" value={globalScale} onChange={setGlobalScale} format={(v: number) => mapRange(v, 0, 100, 0.1, 3.0).toFixed(1) + 'x'} />
                        <SpringSlider icon={<Layers size={14} />} label="Count" value={particleCount} onChange={setParticleCount} format={(v: number) => `${Math.round(mapRangeExp(v, 0, 100, 100, 8000, 2))}`} />
                        <SpringSlider icon={<Activity size={14} />} label="Particle Size" value={particleSize} onChange={setParticleSize} format={(v: number) => mapRangeExp(v, 0, 100, 0.5, 10, 2.5).toFixed(1)} />
                      </div>
                    )}

                    {menu.id === 'color' && (
                      <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-3">
                          <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Presets</span>
                          <div className="grid grid-cols-4 gap-2">
                            {[
                              { name: 'Cyber', base: ['#00f0ff', '#0055ff', '#ff00aa'], interact: ['#ffea00', '#ff0055'] },
                              { name: 'Toxic', base: ['#39ff14', '#00ffcc', '#000000'], interact: ['#ffffff', '#39ff14'] },
                              { name: 'Lava', base: ['#ff4500', '#ff8c00', '#8b0000'], interact: ['#ffff00', '#ff4500'] },
                              { name: 'Ghost', base: ['#ffffff', '#e0e0e0', '#a0a0a0'], interact: ['#00ffff', '#ffffff'] },
                            ].map((preset, i) => (
                              <button
                                key={i}
                                onClick={() => {
                                  setBaseColors(preset.base);
                                  setInteractColors(preset.interact);
                                }}
                                className="h-8 rounded-lg border border-white/10 hover:border-white/50 transition-colors overflow-hidden flex"
                              >
                                {preset.base.map((c, j) => (
                                  <div key={j} className="flex-1 h-full" style={{ backgroundColor: c }} />
                                ))}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="h-px bg-white/10 my-1" />

                        <MultiColorPicker label="Base Gradient" colors={baseColors} onChange={setBaseColors} />
                        <MultiColorPicker label="Interact Gradient" colors={interactColors} onChange={setInteractColors} />
                        
                        <div className="h-px bg-white/10 my-1" />
                        
                        <div className="flex flex-col gap-3">
                          <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Blend Mode</span>
                          <GridSelect
                            value={blendMode}
                            onChange={setBlendMode}
                            options={[
                              { label: 'Normal', value: 'source-over' },
                              { label: 'Glow', value: 'lighter' },
                              { label: 'Screen', value: 'screen' },
                              { label: 'Multiply', value: 'multiply' },
                              { label: 'Difference', value: 'difference' },
                            ]}
                          />
                        </div>
                        
                        <div className="flex flex-col gap-3">
                          <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Background Style</span>
                          <GridSelect
                            value={bgType}
                            onChange={setBgType}
                            options={[
                              { label: 'Solid', value: 'solid' },
                              { label: 'Waves', value: 'waves' },
                              { label: 'Galaxy', value: 'galaxy' },
                            ]}
                          />
                        </div>
                        
                        <div className="flex flex-col gap-3">
                          <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Background Color</span>
                          <div className="relative w-8 h-8 rounded-full shadow-[0_0_0_2px_rgba(255,255,255,0.1)] hover:shadow-[0_0_0_2px_rgba(255,255,255,0.5)] transition-all">
                            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10" />
                            <div className="w-full h-full rounded-full" style={{ backgroundColor: bgColor }} />
                          </div>
                        </div>
                      </div>
                    )}
                    {menu.id === 'audio' && (
                      <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-3">
                          <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Soundscape</span>
                          <GridSelect
                            value={soundscape}
                            onChange={setSoundscape}
                            options={[
                              { label: 'Ethereal', value: 0 },
                              { label: 'Deep Space', value: 1 },
                              { label: 'Crystal Cave', value: 2 },
                              { label: 'Neon Cyber', value: 3 },
                              { label: 'Lo-Fi Zen', value: 4 },
                            ]}
                          />
                        </div>
                        <div className="h-px bg-white/10 my-1" />
                        <SpringSlider icon={<Volume2 size={14} />} label="Master Volume" value={masterVol} onChange={setMasterVol} format={(v: number) => `${Math.round(v)}%`} />
                        <SpringSlider icon={<Music size={14} />} label="Music Volume" value={musicVol} onChange={setMusicVol} format={(v: number) => `${Math.round(v)}%`} />
                        <SpringSlider icon={<Activity size={14} />} label="Beat Volume" value={beatVol} onChange={setBeatVol} format={(v: number) => `${Math.round(v)}%`} />
                        <SpringSlider icon={<Wind size={14} />} label="Hover Volume" value={hoverVol} onChange={setHoverVol} format={(v: number) => `${Math.round(v)}%`} />
                        <SpringSlider icon={<Zap size={14} />} label="Click Volume" value={clickVol} onChange={setClickVol} format={(v: number) => `${Math.round(v)}%`} />
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
        <div className="w-px h-6 bg-white/20 mx-1" />
        <div className="relative flex items-center justify-center">
          <AnimatePresence>
            {!isTooltipDismissed && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, filter: 'blur(4px)' }}
                className="absolute top-full mt-5 left-1/2 -translate-x-1/2 z-50"
              >
                <motion.div
                  animate={{ y: [0, 4, 0] }}
                  transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                  className="whitespace-nowrap bg-white text-black text-[10px] uppercase tracking-widest font-black py-2 px-4 rounded-xl shadow-[0_10px_30px_rgba(255,255,255,0.4)] pointer-events-none"
                >
                  <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-white rotate-45 rounded-sm" />
                  <span className="relative z-10">Enable Sound ✨</span>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          <motion.button
            onClick={(e) => {
              e.stopPropagation();
              setIsMuted(audioEngine.toggleMasterMute());
              setIsTooltipDismissed(true);
            }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            title={isMuted ? "Unmute Sound" : "Mute Sound"}
            className={`flex items-center justify-center w-8 h-8 rounded-full transition-colors border ${isMuted ? 'bg-white/5 text-white/50 border-white/5 hover:bg-white/15 hover:text-white' : 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.5)]'}`}
          >
            {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </motion.button>
        </div>
        <motion.button
          onClick={handleReset}
          whileHover={{ scale: 1.1, rotate: -45 }}
          whileTap={{ scale: 0.9 }}
          title="Reset to Defaults"
          className="flex items-center justify-center w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition-colors border border-white/5"
        >
          <RotateCcw size={14} />
        </motion.button>
      </div>

      {/* Floating Text Input */}
      <AnimatePresence>
        {shape === 'text' && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            className="absolute bottom-32 left-1/2 -translate-x-1/2 z-20"
          >
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value.toUpperCase())}
              maxLength={10}
              placeholder="TYPE HERE"
              className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl px-6 py-3 text-white text-center text-xl font-black tracking-[0.2em] outline-none focus:border-white/50 focus:bg-white/20 transition-all shadow-[0_8px_32px_rgba(0,0,0,0.3)] placeholder:text-white/30 w-64"
            />
          </motion.div>
        )}
        {shape === 'image' && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            className="absolute bottom-32 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-3"
          >
            <label className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl px-6 py-3 text-white text-center font-bold tracking-wide cursor-pointer hover:bg-white/20 hover:border-white/50 transition-all shadow-[0_8px_32px_rgba(0,0,0,0.3)] flex items-center gap-2">
              <Upload size={18} />
              {imageUrl ? 'CHANGE IMAGE' : 'UPLOAD IMAGE'}
              <input 
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const url = URL.createObjectURL(file);
                    setImageUrl(url);
                  }
                }}
              />
            </label>
            {imageUrl && (
              <button 
                onClick={() => setImageUrl(undefined)}
                className="text-xs text-white/50 hover:text-red-400 transition-colors"
              >
                Remove Image
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Premium Shape Dock */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center">
        <div className="flex items-center gap-3 py-3 px-5 rounded-full bg-[#0f0f0f]/60 border border-white/10 backdrop-blur-2xl shadow-[0_20px_40px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)]">
          {shapes.map((s) => {
            const isActive = shape === s.id;
            return (
              <div
                key={s.id}
                className="relative"
                onMouseEnter={() => setHoveredShape(s.id)}
                onMouseLeave={() => setHoveredShape(null)}
              >
                {/* Tooltip */}
                <AnimatePresence>
                  {hoveredShape === s.id && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.8 }}
                      animate={{ opacity: 1, y: -50, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.8 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      className="absolute top-0 left-1/2 -translate-x-1/2 bg-white text-black py-1.5 px-3 rounded-lg text-xs font-semibold pointer-events-none whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.3)]"
                    >
                      {s.label}
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 rotate-45 w-2 h-2 bg-white" />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Dock Button */}
                <motion.button
                  onClick={() => setShape(s.id)}
                  whileHover={{ scale: 1.2, y: -8 }}
                  whileTap={{ scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                  className={`relative flex items-center justify-center w-14 h-14 rounded-full cursor-pointer border-none bg-transparent z-10 ${isActive ? 'text-black' : 'text-white/50'}`}
                >
                  {/* Sliding Active Indicator */}
                  {isActive && (
                    <motion.div
                      layoutId="activeShape"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                      className="absolute inset-0 bg-white rounded-full -z-10 shadow-[0_8px_20px_rgba(255,255,255,0.4)]"
                    />
                  )}
                  {/* Glowing Aura behind active item */}
                  {isActive && (
                    <motion.div
                      layoutId="activeShapeGlow"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                      className="absolute -inset-2 bg-white/20 rounded-full blur-md -z-20"
                    />
                  )}
                  {s.icon}
                </motion.button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
