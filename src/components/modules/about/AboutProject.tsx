import React from 'react';
import { 
  Info, 
  ShieldCheck, 
  Camera, 
  GitFork, 
  Cpu, 
  AlertTriangle, 
  Terminal, 
  Database, 
  CheckCircle2,
  FileCode2,
  BookOpen
} from 'lucide-react';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';

export const AboutProject: React.FC = () => {
  return (
    <div className="space-y-6 max-w-5xl">
      {/* Title & Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <Info className="w-6 h-6 text-cyan-400" />
              About Smart Railway Safety Monitoring System
            </h1>
            <DemoBadge label="ACADEMIC PROTOTYPE" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Comprehensive architectural specification, module breakdowns, and academic disclaimer.
          </p>
        </div>
      </div>

      {/* Mandatory Academic Disclaimer Banner */}
      <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 shadow-glow-amber text-xs font-mono text-amber-200 space-y-1.5 leading-relaxed">
        <div className="flex items-center gap-2 font-bold text-sm text-amber-300">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          IMPORTANT ACADEMIC DEMONSTRATION DISCLAIMER
        </div>
        <p>
          This application is a <strong>student engineering prototype and demonstration model</strong> developed for educational and experimental evaluation.
          It is <strong>NOT a safety-critical certified railway interlocking system</strong> (such as SIL-4, CENELEC EN 50128, or Indian Railways Kavach / TCAS).
          All telemetry, video bounding-box overlays, radar sweeps, and train speed positions on this interface represent high-fidelity mock data and simulated physics.
        </p>
      </div>

      {/* 3 Core Modules Deep-Dive */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-slate-100 font-mono flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-cyan-400" />
          Three Primary Architectural Modules
        </h3>

        {/* Module 1 */}
        <GlassCard className="p-5 space-y-2 border-cyan-500/20">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-cyan-300 flex items-center gap-2">
              <Camera className="w-4 h-4" />
              Module 1: Railway Track Obstacle Detection
            </h4>
            <Badge variant="info">Vision AI</Badge>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Positioned at railway signals to monitor track clearance boundaries. In our prototype, two independent feeds are utilized:
            an <strong>Android phone camera</strong> (representing remote high-angle signal mast monitoring) and a <strong>laptop webcam</strong> (representing junction crossover inspection).
            Simulated computer-vision inference categorizes humans (lineworkers or trespassers), animals (stray cattle), and stationary track debris (fallen boulders or wooden sleepers).
            <strong> Crucial design rule:</strong> Scheduled moving trains are not flagged as obstacles; detection is strictly dedicated to unapproved foreign objects present on running tracks.
          </p>
        </GlassCard>

        {/* Module 2 */}
        <GlassCard className="p-5 space-y-2 border-purple-500/20">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-purple-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Module 2: Railway Level Crossing / Gate Monitoring
            </h4>
            <Badge variant="purple">PIR + Servo Ultrasonic</Badge>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Addresses accidental trapping of vehicles and pedestrians at manual level crossings.
            When the gatekeeper lowers the gate to <strong>CLOSED</strong> status, the <strong>PIR HC-SR501</strong> motion sensor is primed.
            Upon motion detection, the <strong>HC-SR04 ultrasonic sensor</strong> mounted on an <strong>MG90S 180° servo motor</strong> executes a semi-circular radar sweep
            to calculate distance and polar position of trapped obstacles.
            <strong> Sensor Clarification:</strong> PIR registers infrared heat movement and ultrasonic calculates acoustic echo time of flight;
            neither sensor alone performs biological categorization, ensuring realistic physical sensor claims. The gate is strictly manual without unauthorized auto-actuation.
          </p>
        </GlassCard>

        {/* Module 3 */}
        <GlassCard className="p-5 space-y-2 border-blue-500/20">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-blue-300 flex items-center gap-2">
              <GitFork className="w-4 h-4" />
              Module 3: Train Collision Warning Telemetry
            </h4>
            <Badge variant="info">Opposing Sim</Badge>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Software-based kinetic demonstration of two trains (Train A Eastbound and Train B Westbound) traveling along a shared single-track block.
            Dynamic physics algorithms compute closing velocity, separation distance, and estimated time-to-meet.
            Graduated thresholds transition state smoothly from <strong>SAFE (&gt;15km)</strong> to <strong>CAUTION (&le;15km)</strong> and <strong>COLLISION RISK (&le;6km)</strong>,
            triggering acoustic alarms and automated emergency braking advisories.
          </p>
        </GlassCard>
      </div>

      {/* Backend Integration Roadmap */}
      <GlassCard className="p-5 space-y-3 border-slate-700/50">
        <h4 className="font-bold text-sm text-slate-100 font-mono flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-400" />
          Planned Backend & Hardware Integration Roadmap
        </h4>
        <p className="text-xs text-slate-400 leading-relaxed">
          The frontend has been built with clean TypeScript interfaces, state hooks, and decoupled handlers.
          Future implementation stages can connect seamlessly without UI redesign:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-cyan-400 font-bold block mb-1">Flask / FastAPI REST</span>
            <p className="text-slate-400 text-[11px]">
              Microservices for sensor telemetry endpoints (`/api/gate`, `/api/cameras`, `/api/trains`).
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-purple-400 font-bold block mb-1">SQLite / PostgreSQL</span>
            <p className="text-slate-400 text-[11px]">
              Structured audit logging for detection history, incident acknowledgements, and gate cycles.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-emerald-400 font-bold block mb-1">YOLOv8 Edge Vision</span>
            <p className="text-slate-400 text-[11px]">
              Lightweight PyTorch model feeding bounding box coordinates and classification tags over WebSockets.
            </p>
          </div>
        </div>
      </GlassCard>
    </div>
  );
};
