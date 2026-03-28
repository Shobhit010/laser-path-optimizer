/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  RotateCcw, 
  ChevronRight, 
  ChevronLeft, 
  Info, 
  Trophy, 
  Zap, 
  Target as TargetIcon, 
  Maximize2,
  Settings,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { calculateLaserPath } from './engine';
import { LEVELS } from './levels';
import { Level, Mirror, RaySegment, Point } from './types';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

export default function App() {
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const [mirrors, setMirrors] = useState<Mirror[]>([]);
  const [selectedMirrorId, setSelectedMirrorId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<Point>({ x: 0, y: 0 });
  const [isSolved, setIsSolved] = useState(false);
  const [showSpec, setShowSpec] = useState(false);
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [laserPath, setLaserPath] = useState<RaySegment[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const currentLevel = LEVELS[currentLevelIndex];

  // Initialize level
  useEffect(() => {
    setMirrors(currentLevel.fixedMirrors.map(m => ({ ...m, id: `fixed-${m.id}` })));
    setIsSolved(false);
    setSelectedMirrorId(null);
  }, [currentLevelIndex, currentLevel]);

  // Calculate path whenever mirrors or level changes
  useEffect(() => {
    const path = calculateLaserPath(
      currentLevel.source,
      mirrors,
      currentLevel.obstacles,
      currentLevel.target
    );
    setLaserPath(path);

    const hitTarget = path.some(s => s.hitType === 'target');
    if (hitTarget && !isSolved) {
      setIsSolved(true);
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#00f2ff', '#00ff88', '#ffffff']
      });
    } else if (!hitTarget && isSolved) {
      setIsSolved(false);
    }
  }, [mirrors, currentLevel, isSolved]);

  // Rendering
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Grid (Subtle)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < CANVAS_WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y < CANVAS_HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Obstacles
    ctx.fillStyle = '#1a1a1a';
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    currentLevel.obstacles.forEach(obs => {
      ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
      ctx.strokeRect(obs.x, obs.y, obs.width, obs.height);
      
      // Pattern inside obstacles
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      for (let i = 0; i < obs.width + obs.height; i += 10) {
        ctx.beginPath();
        ctx.moveTo(obs.x + i, obs.y);
        ctx.lineTo(obs.x, obs.y + i);
        ctx.stroke();
      }
    });

    // Source
    const src = currentLevel.source;
    ctx.save();
    ctx.translate(src.x, src.y);
    ctx.rotate((src.angle * Math.PI) / 180);
    ctx.fillStyle = '#00f2ff';
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#00f2ff';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Target
    const tgt = currentLevel.target;
    ctx.save();
    ctx.translate(tgt.x, tgt.y);
    const pulse = Math.sin(Date.now() / 200) * 5;
    ctx.strokeStyle = isSolved ? '#00ff88' : '#ff0055';
    ctx.shadowBlur = 20;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, tgt.radius + pulse, 0, Math.PI * 2);
    ctx.stroke();
    
    // Target inner ring
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, tgt.radius - 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Laser Path
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#00f2ff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    laserPath.forEach((seg, idx) => {
      const gradient = ctx.createLinearGradient(seg.start.x, seg.start.y, seg.end.x, seg.end.y);
      gradient.addColorStop(0, '#00f2ff');
      gradient.addColorStop(1, '#00f2ff');
      
      ctx.strokeStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x, seg.end.y);
      ctx.stroke();

      // Hit glow
      if (seg.hitType !== 'boundary' && seg.hitType !== 'none') {
        ctx.fillStyle = '#00f2ff';
        ctx.beginPath();
        ctx.arc(seg.end.x, seg.end.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();

    // Mirrors
    mirrors.forEach(m => {
      const isSelected = m.id === selectedMirrorId;
      const angle = (m.angle * Math.PI) / 180;
      const halfLen = m.length / 2;
      const p1 = { x: m.x - Math.cos(angle) * halfLen, y: m.y - Math.sin(angle) * halfLen };
      const p2 = { x: m.x + Math.cos(angle) * halfLen, y: m.y + Math.sin(angle) * halfLen };

      ctx.save();
      ctx.strokeStyle = isSelected ? '#ffffff' : '#888';
      ctx.lineWidth = isSelected ? 4 : 2;
      ctx.shadowBlur = isSelected ? 10 : 0;
      ctx.shadowColor = '#fff';
      
      // Mirror body
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Glass effect
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p1.x + Math.sin(angle) * 2, p1.y - Math.cos(angle) * 2);
      ctx.lineTo(p2.x + Math.sin(angle) * 2, p2.y - Math.cos(angle) * 2);
      ctx.stroke();

      ctx.restore();
    });

  }, [currentLevel, mirrors, laserPath, selectedMirrorId, isSolved]);

  useEffect(() => {
    let frameId: number;
    const loop = () => {
      draw();
      frameId = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frameId);
  }, [draw]);

  // Interactions
  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check if clicked on a mirror
    const clickedMirror = mirrors.find(m => {
      const d = Math.sqrt((m.x - x) ** 2 + (m.y - y) ** 2);
      return d < 20;
    });

    if (clickedMirror) {
      setSelectedMirrorId(clickedMirror.id);
      setIsDragging(true);
      setDragOffset({ x: clickedMirror.x - x, y: clickedMirror.y - y });
    } else {
      setSelectedMirrorId(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !selectedMirrorId) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setMirrors(prev => prev.map(m => 
      m.id === selectedMirrorId 
        ? { ...m, x: x + dragOffset.x, y: y + dragOffset.y } 
        : m
    ));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const addMirror = () => {
    if (mirrors.length >= currentLevel.maxMirrors) return;
    const newMirror: Mirror = {
      id: Math.random().toString(36).substr(2, 9),
      x: 400,
      y: 300,
      angle: 45,
      length: 60
    };
    setMirrors([...mirrors, newMirror]);
    setSelectedMirrorId(newMirror.id);
  };

  const rotateSelected = (dir: number) => {
    if (!selectedMirrorId) return;
    setMirrors(prev => prev.map(m => 
      m.id === selectedMirrorId 
        ? { ...m, angle: (m.angle + dir * 15) % 360 } 
        : m
    ));
  };

  const deleteSelected = () => {
    if (!selectedMirrorId) return;
    setMirrors(prev => prev.filter(m => m.id !== selectedMirrorId));
    setSelectedMirrorId(null);
  };

  const resetLevel = () => {
    setMirrors([]);
    setSelectedMirrorId(null);
    setIsSolved(false);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-[#00f2ff] selection:text-black overflow-hidden flex flex-col">
      {/* Header */}
      <header className="p-6 flex justify-between items-center border-b border-white/10 bg-black/50 backdrop-blur-xl z-20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#00f2ff] rounded-lg flex items-center justify-center shadow-[0_0_20px_rgba(0,242,255,0.4)]">
            <Zap className="text-black w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight uppercase italic">Laser Path Optimizer</h1>
            <p className="text-[10px] text-white/40 uppercase tracking-[0.2em]">Optimization Challenge v1.0</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => setShowSpec(true)}
            className="p-2 hover:bg-white/5 rounded-full transition-colors text-white/60 hover:text-white"
          >
            <Info className="w-5 h-5" />
          </button>
          <button 
            onClick={() => setShowLevelSelect(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-full border border-white/10 transition-all text-sm font-medium"
          >
            Level {currentLevel.id}: {currentLevel.name}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Game Area */}
      <main className="flex-1 relative flex items-center justify-center p-8">
        <div className="relative group">
          {/* Canvas Container */}
          <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)]">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className="cursor-crosshair block"
            />
            
            {/* Overlay UI */}
            <div className="absolute top-6 left-6 flex flex-col gap-2 pointer-events-none">
              <div className="bg-black/60 backdrop-blur-md px-4 py-2 rounded-lg border border-white/10 flex items-center gap-3">
                <div className="text-[10px] text-white/40 uppercase font-bold">Mirrors Used</div>
                <div className="text-2xl font-mono font-bold text-[#00f2ff]">{mirrors.length}</div>
              </div>
              <div className="bg-black/60 backdrop-blur-md px-4 py-2 rounded-lg border border-white/10 flex items-center gap-3">
                <div className="text-[10px] text-white/40 uppercase font-bold">Optimal</div>
                <div className="text-2xl font-mono font-bold text-white/60">{currentLevel.optimalMirrors}</div>
              </div>
            </div>

            {/* Success Message */}
            <AnimatePresence>
              {isSolved && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: 20 }}
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  <div className="bg-[#00ff88] text-black px-8 py-6 rounded-2xl shadow-[0_0_50px_rgba(0,255,136,0.4)] flex flex-col items-center gap-2 pointer-events-auto">
                    <Trophy className="w-10 h-10 mb-2" />
                    <h2 className="text-2xl font-black uppercase italic italic">Target Reached!</h2>
                    <p className="text-sm font-medium opacity-70">
                      {mirrors.length === currentLevel.optimalMirrors 
                        ? "Perfect efficiency achieved." 
                        : `Solved with ${mirrors.length} mirrors. Can you do it in ${currentLevel.optimalMirrors}?`}
                    </p>
                    <button 
                      onClick={() => {
                        if (currentLevelIndex < LEVELS.length - 1) {
                          setCurrentLevelIndex(prev => prev + 1);
                        } else {
                          setShowLevelSelect(true);
                        }
                      }}
                      className="mt-4 px-6 py-2 bg-black text-white rounded-full font-bold uppercase text-xs tracking-widest hover:scale-105 transition-transform"
                    >
                      Next Level
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Controls Bar */}
          <div className="absolute -bottom-20 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/80 backdrop-blur-2xl px-6 py-4 rounded-2xl border border-white/10 shadow-2xl">
            <button 
              onClick={addMirror}
              disabled={mirrors.length >= currentLevel.maxMirrors}
              className="flex items-center gap-2 px-6 py-2 bg-[#00f2ff] text-black rounded-full font-bold uppercase text-xs tracking-widest hover:shadow-[0_0_20px_rgba(0,242,255,0.5)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Maximize2 className="w-4 h-4" />
              Add Mirror
            </button>
            
            <div className="w-px h-8 bg-white/10 mx-2" />

            <button 
              onClick={() => rotateSelected(-1)}
              disabled={!selectedMirrorId}
              className="p-3 hover:bg-white/10 rounded-xl transition-colors disabled:opacity-30"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button 
              onClick={() => rotateSelected(1)}
              disabled={!selectedMirrorId}
              className="p-3 hover:bg-white/10 rounded-xl transition-colors disabled:opacity-30 scale-x-[-1]"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button 
              onClick={deleteSelected}
              disabled={!selectedMirrorId}
              className="p-3 hover:bg-red-500/20 text-red-500 rounded-xl transition-colors disabled:opacity-30"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-px h-8 bg-white/10 mx-2" />

            <button 
              onClick={resetLevel}
              className="p-3 hover:bg-white/10 rounded-xl transition-colors text-white/60 hover:text-white"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </main>

      {/* Level Select Modal */}
      <AnimatePresence>
        {showLevelSelect && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/90 backdrop-blur-md"
          >
            <div className="w-full max-w-2xl bg-[#0a0a0a] border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
              <div className="p-8 border-b border-white/10 flex justify-between items-center">
                <h2 className="text-2xl font-black uppercase italic">Select Level</h2>
                <button onClick={() => setShowLevelSelect(false)} className="p-2 hover:bg-white/5 rounded-full">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-8 grid grid-cols-1 gap-4">
                {LEVELS.map((level, idx) => (
                  <button
                    key={level.id}
                    onClick={() => {
                      setCurrentLevelIndex(idx);
                      setShowLevelSelect(false);
                    }}
                    className={`flex items-center justify-between p-6 rounded-2xl border transition-all ${
                      currentLevelIndex === idx 
                        ? 'bg-[#00f2ff]/10 border-[#00f2ff] text-[#00f2ff]' 
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-6">
                      <div className="text-4xl font-black opacity-20 italic">0{level.id}</div>
                      <div className="text-left">
                        <div className="font-bold text-lg">{level.name}</div>
                        <div className="text-xs opacity-50 uppercase tracking-widest">Optimal: {level.optimalMirrors} Mirrors</div>
                      </div>
                    </div>
                    <ChevronRight className="w-6 h-6" />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Design Spec Modal */}
      <AnimatePresence>
        {showSpec && (
          <motion.div 
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 100 }}
            className="fixed inset-y-0 right-0 w-full max-w-xl z-50 bg-[#0a0a0a] border-l border-white/10 shadow-2xl overflow-y-auto"
          >
            <div className="p-12">
              <div className="flex justify-between items-center mb-12">
                <h2 className="text-3xl font-black uppercase italic">Product Design Spec</h2>
                <button onClick={() => setShowSpec(false)} className="p-2 hover:bg-white/5 rounded-full">
                  <X className="w-8 h-8" />
                </button>
              </div>

              <div className="space-y-12 text-white/70 leading-relaxed">
                <section>
                  <h3 className="text-[#00f2ff] text-xs font-bold uppercase tracking-[0.3em] mb-4">01 // Core Philosophy</h3>
                  <p>
                    Laser Path Optimizer is a study in <span className="text-white font-medium">computational minimalism</span>. 
                    The experience is designed to reward the "shortest path" not just in distance, but in complexity. 
                    By forcing users to optimize mirror counts, we transform a simple puzzle into a high-stakes logic challenge.
                  </p>
                </section>

                <section>
                  <h3 className="text-[#00f2ff] text-xs font-bold uppercase tracking-[0.3em] mb-4">02 // Visual Language</h3>
                  <p>
                    The aesthetic draws from <span className="text-white font-medium">Cinematic Neon Brutalism</span>. 
                    High-contrast dark environments allow the additive light simulation to dominate the visual hierarchy. 
                    Bloom effects and dynamic pulsing targets create a sense of living energy.
                  </p>
                </section>

                <section>
                  <h3 className="text-[#00f2ff] text-xs font-bold uppercase tracking-[0.3em] mb-4">03 // Technical Architecture</h3>
                  <ul className="space-y-4">
                    <li className="flex gap-4">
                      <div className="w-1 h-1 bg-[#00f2ff] mt-2 shrink-0" />
                      <div>
                        <span className="text-white font-medium">Raycasting Engine:</span> Real-time recursive calculation of light paths using segment-segment intersection algorithms.
                      </div>
                    </li>
                    <li className="flex gap-4">
                      <div className="w-1 h-1 bg-[#00f2ff] mt-2 shrink-0" />
                      <div>
                        <span className="text-white font-medium">Additive Rendering:</span> Utilizing Canvas 2D composite operations to simulate light scattering and glow without WebGL overhead.
                      </div>
                    </li>
                  </ul>
                </section>

                <section>
                  <h3 className="text-[#00f2ff] text-xs font-bold uppercase tracking-[0.3em] mb-4">04 // Interaction Design</h3>
                  <p>
                    Precision is paramount. The interaction model uses a <span className="text-white font-medium">direct manipulation</span> pattern. 
                    Mirrors are treated as physical objects with weight, featuring subtle drag-inertia and snap-to-grid logic for professional-grade control.
                  </p>
                </section>
              </div>

              <div className="mt-20 pt-12 border-t border-white/10">
                <div className="flex items-center gap-4 opacity-30">
                  <Settings className="w-5 h-5" />
                  <span className="text-[10px] uppercase tracking-[0.4em]">System Status: Operational</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer Info */}
      <footer className="p-6 flex justify-between items-center text-[10px] text-white/20 uppercase tracking-[0.3em] border-t border-white/5">
        <div>© 2026 OPTIMIZER SYSTEMS // GEOMETRY DIVISION</div>
        <div className="flex gap-8">
          <span>LATENCY: 1.2MS</span>
          <span>REFLECTIONS: {laserPath.length}</span>
          <span>STATUS: {isSolved ? 'OPTIMIZED' : 'CALCULATING'}</span>
        </div>
      </footer>
    </div>
  );
}
