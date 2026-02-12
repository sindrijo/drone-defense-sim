import { useState, useCallback, useRef, useEffect } from "react";

const DEFAULT_PARAMS = {
  // Defense line
  numNodes: 16,
  lineLength: 2000, // meters
  nodeEffectiveRange: 120, // meters (.22LR effective range)
  nodeDetectionRange: 350, // meters (acoustic detection)
  nodeCostUSD: 4500,
  nodeRelocateInterval: 60, // minutes
  nodeRelocateDistance: 75, // meters

  // Weapon
  roundsPerBurst: 12,
  burstDuration: 2.4, // seconds
  singleRoundPHit: 0.18, // P(hit) per round at avg engagement range
  ammoCapacity: 400,
  ammoPerRound: 0.08, // USD

  // Sensor performance
  acousticDetectionProb: 0.92,
  opticalAcquireProb: 0.85,
  classificationAccuracy: 0.90, // P(correct classification as drone)
  falsePositiveRate: 0.03, // P(bird classified as drone)

  // Timing
  detectionTime: 0.35, // seconds
  trackHandoffTime: 1.2,
  opticalAcquireTime: 0.8,
  weaponSlewFireTime: 0.5,

  // Attack scenario
  numDrones: 8,
  droneSpeed: 45, // m/s
  droneSpacing: 50, // meters between drones in wave
  droneCostUSD: 600,
  attackWaves: 1,
  attackFrontWidth: 1500, // meters - how wide the attack spreads across

  // Environment
  windSpeed: 3, // m/s - degrades acoustic detection
  visibility: 1.0, // 0-1, degrades optical
  ambientNoise: 0.3, // 0-1, degrades acoustic

  // Simulation
  numTrials: 500,
};

// --- SIMULATION ENGINE ---
function runSimulation(params) {
  const results = [];
  const p = { ...params };

  // Wind degrades acoustic detection
  const windPenalty = Math.max(0, 1 - p.windSpeed * 0.06);
  const noisePenalty = Math.max(0, 1 - p.ambientNoise * 0.4);
  const effectiveAcousticProb = p.acousticDetectionProb * windPenalty * noisePenalty;
  const effectiveOpticalProb = p.opticalAcquireProb * p.visibility;

  // Effective detection range also degrades
  const effectiveDetectionRange = p.nodeDetectionRange * windPenalty * noisePenalty;

  for (let trial = 0; trial < p.numTrials; trial++) {
    // Place nodes along line with small random offset
    const nodes = [];
    const spacing = p.lineLength / (p.numNodes - 1 || 1);
    for (let i = 0; i < p.numNodes; i++) {
      const relocateOffset = (Math.random() - 0.5) * p.nodeRelocateDistance * 2;
      nodes.push({
        x: i * spacing + (Math.random() - 0.5) * spacing * 0.1,
        y: relocateOffset,
        ammo: p.ammoCapacity,
        engaged: false,
        kills: 0,
        roundsFired: 0,
        engagements: 0,
      });
    }

    // Generate drones crossing the line
    const totalDrones = p.numDrones * p.attackWaves;
    const drones = [];
    for (let w = 0; w < p.attackWaves; w++) {
      for (let d = 0; d < p.numDrones; d++) {
        const xPos =
          (p.lineLength - p.attackFrontWidth) / 2 +
          (p.attackFrontWidth / (p.numDrones - 1 || 1)) * d +
          (Math.random() - 0.5) * p.droneSpacing;
        drones.push({
          x: Math.max(0, Math.min(p.lineLength, xPos)),
          speed: p.droneSpeed * (0.85 + Math.random() * 0.3),
          alive: true,
          wave: w,
          detected: false,
          classified: false,
          classifiedCorrectly: true,
          engagedBy: [],
        });
      }
    }

    // Simulate each drone crossing
    let dronesKilled = 0;
    let totalRoundsFired = 0;
    let birdsTargeted = 0;

    for (const drone of drones) {
      if (!drone.alive) continue;

      // Find nodes that can potentially engage this drone
      const engagingNodes = [];
      for (let ni = 0; ni < nodes.length; ni++) {
        const node = nodes[ni];
        const dist = Math.abs(drone.x - node.x);

        if (dist > effectiveDetectionRange) continue;
        if (node.ammo <= 0) continue;

        // Detection chain (each step is probabilistic)
        const detected = Math.random() < effectiveAcousticProb;
        if (!detected) continue;

        // Time budget: can we complete the chain before drone exits range?
        const totalReactionTime =
          p.detectionTime + p.trackHandoffTime + p.opticalAcquireTime + p.weaponSlewFireTime;
        const timeInRange = (Math.min(dist, p.nodeEffectiveRange) * 2) / drone.speed;

        if (totalReactionTime > timeInRange + 1.0) continue; // +1s grace for partial engagement

        // Optical acquisition
        const opticalLock = Math.random() < effectiveOpticalProb;
        if (!opticalLock) continue;

        // Classification - is it a drone?
        const classifiedAsDrone = Math.random() < p.classificationAccuracy;
        if (!classifiedAsDrone) continue;

        engagingNodes.push(ni);
      }

      // Each engaging node fires a burst
      for (const ni of engagingNodes) {
        const node = nodes[ni];
        const dist = Math.abs(drone.x - node.x);

        // Range-adjusted hit probability (degrades with distance)
        const rangeFactor = Math.max(0.3, 1 - (dist / p.nodeEffectiveRange) * 0.5);
        const adjustedPHit = p.singleRoundPHit * rangeFactor * p.visibility;

        const roundsToFire = Math.min(p.roundsPerBurst, node.ammo);
        node.ammo -= roundsToFire;
        node.roundsFired += roundsToFire;
        node.engagements++;
        totalRoundsFired += roundsToFire;
        drone.engagedBy.push(ni);

        // Each round is an independent hit trial
        for (let r = 0; r < roundsToFire; r++) {
          if (!drone.alive) break;
          if (Math.random() < adjustedPHit) {
            drone.alive = false;
            dronesKilled++;
            node.kills++;
            break;
          }
        }

        if (!drone.alive) break;
      }
    }

    // False positive engagements (birds etc)
    let falseEngagements = 0;
    for (const node of nodes) {
      // Each node has some chance of false engagement per time period
      if (Math.random() < p.falsePositiveRate * 3) {
        falseEngagements++;
        const wastedRounds = Math.min(Math.floor(p.roundsPerBurst * 0.5), node.ammo);
        node.ammo -= wastedRounds;
        node.roundsFired += wastedRounds;
        totalRoundsFired += wastedRounds;
      }
    }

    const ammoRemaining = nodes.reduce((s, n) => s + n.ammo, 0);
    const totalAmmo = p.numNodes * p.ammoCapacity;

    results.push({
      dronesKilled,
      totalDrones,
      dronesSurvived: totalDrones - dronesKilled,
      killRate: dronesKilled / totalDrones,
      totalRoundsFired,
      roundsPerKill: dronesKilled > 0 ? totalRoundsFired / dronesKilled : Infinity,
      ammoExpended: ((totalAmmo - ammoRemaining) / totalAmmo) * 100,
      falseEngagements,
      nodeStats: nodes.map((n) => ({
        kills: n.kills,
        roundsFired: n.roundsFired,
        ammoRemaining: n.ammo,
        engagements: n.engagements,
      })),
      costPerKill:
        dronesKilled > 0 ? (totalRoundsFired * p.ammoPerRound) / dronesKilled : Infinity,
      exchangeRatio:
        dronesKilled > 0
          ? (dronesKilled * p.droneCostUSD) / (totalRoundsFired * p.ammoPerRound)
          : 0,
    });
  }

  // Aggregate statistics
  const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const pct = (arr, p) => {
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * p)];
  };

  const killRates = results.map((r) => r.killRate);
  const roundsPerKill = results.filter((r) => r.roundsPerKill < Infinity).map((r) => r.roundsPerKill);
  const exchangeRatios = results.filter((r) => r.exchangeRatio > 0).map((r) => r.exchangeRatio);

  return {
    trials: results,
    summary: {
      avgKillRate: avg(killRates),
      medianKillRate: pct(killRates, 0.5),
      p10KillRate: pct(killRates, 0.1),
      p90KillRate: pct(killRates, 0.9),
      avgRoundsPerKill: roundsPerKill.length > 0 ? avg(roundsPerKill) : Infinity,
      avgExchangeRatio: exchangeRatios.length > 0 ? avg(exchangeRatios) : 0,
      avgFalseEngagements: avg(results.map((r) => r.falseEngagements)),
      avgAmmoExpended: avg(results.map((r) => r.ammoExpended)),
      avgDronesKilled: avg(results.map((r) => r.dronesKilled)),
      avgDronesSurvived: avg(results.map((r) => r.dronesSurvived)),
      totalSystemCost: params.numNodes * params.nodeCostUSD,
      costPerKillAmmo:
        roundsPerKill.length > 0 ? avg(roundsPerKill) * params.ammoPerRound : Infinity,
      zeroLeakTrials: results.filter((r) => r.dronesSurvived === 0).length,
      zeroLeakRate: results.filter((r) => r.dronesSurvived === 0).length / results.length,
    },
    killRateDistribution: killRates,
  };
}

// --- UI COMPONENTS ---

function ParamSlider({ label, paramKey, min, max, step, unit, params, setParams, description }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 2 }}>
        <label style={{ fontSize: 11, color: "#8fa4b8", fontFamily: "'IBM Plex Mono', monospace", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          {label}
        </label>
        <span style={{ fontSize: 13, color: "#e8f0e4", fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600 }}>
          {typeof params[paramKey] === "number" && params[paramKey] % 1 !== 0
            ? params[paramKey].toFixed(2)
            : params[paramKey]}
          {unit && <span style={{ color: "#6b7f6b", fontSize: 10, marginLeft: 3 }}>{unit}</span>}
        </span>
      </div>
      {description && (
        <div style={{ fontSize: 9, color: "#5a6f7a", marginBottom: 3, fontStyle: "italic" }}>{description}</div>
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={params[paramKey]}
        onChange={(e) => setParams({ ...params, [paramKey]: parseFloat(e.target.value) })}
        style={{ width: "100%", accentColor: "#4a7c4a", height: 4, cursor: "pointer" }}
      />
    </div>
  );
}

function StatBox({ label, value, unit, color, subtext }) {
  return (
    <div
      style={{
        background: "rgba(20,30,20,0.7)",
        border: "1px solid rgba(74,124,74,0.3)",
        borderRadius: 6,
        padding: "10px 12px",
        minWidth: 120,
        flex: "1 1 120px",
      }}
    >
      <div style={{ fontSize: 9, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "'IBM Plex Mono', monospace", marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || "#b8d4a8", fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1 }}>
        {value}
        {unit && <span style={{ fontSize: 11, color: "#6b8f6b", marginLeft: 3 }}>{unit}</span>}
      </div>
      {subtext && <div style={{ fontSize: 9, color: "#5a7a5a", marginTop: 3 }}>{subtext}</div>}
    </div>
  );
}

function Histogram({ data, width, height, bins = 20, label }) {
  if (!data || data.length === 0) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const binWidth = range / bins;
  const histogram = new Array(bins).fill(0);
  for (const v of data) {
    const idx = Math.min(Math.floor((v - min) / binWidth), bins - 1);
    histogram[idx]++;
  }
  const maxCount = Math.max(...histogram);
  const barW = (width - 40) / bins;

  return (
    <div>
      <div style={{ fontSize: 10, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "'IBM Plex Mono', monospace", marginBottom: 6 }}>
        {label}
      </div>
      <svg width={width} height={height} style={{ display: "block" }}>
        {histogram.map((count, i) => {
          const barH = maxCount > 0 ? (count / maxCount) * (height - 30) : 0;
          return (
            <rect
              key={i}
              x={30 + i * barW}
              y={height - 20 - barH}
              width={Math.max(barW - 1, 1)}
              height={barH}
              fill={`rgba(74,164,74,${0.4 + (count / maxCount) * 0.6})`}
              rx={1}
            />
          );
        })}
        {/* X axis labels */}
        <text x={30} y={height - 4} fontSize={8} fill="#5a7a5a" fontFamily="'IBM Plex Mono', monospace">
          {(min * 100).toFixed(0)}%
        </text>
        <text x={width - 30} y={height - 4} fontSize={8} fill="#5a7a5a" fontFamily="'IBM Plex Mono', monospace" textAnchor="end">
          {(max * 100).toFixed(0)}%
        </text>
        <text x={width / 2} y={height - 4} fontSize={8} fill="#5a7a5a" fontFamily="'IBM Plex Mono', monospace" textAnchor="middle">
          {((min + max) / 2 * 100).toFixed(0)}%
        </text>
      </svg>
    </div>
  );
}

function BattlefieldView({ params, trialData }) {
  const width = 700;
  const height = 180;
  const margin = 30;

  const spacing = params.lineLength / (params.numNodes - 1 || 1);
  const scale = (width - margin * 2) / params.lineLength;

  // Use first trial for visualization
  const trial = trialData ? trialData.trials[0] : null;

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 10, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "'IBM Plex Mono', monospace", marginBottom: 6 }}>
        Battlefield View — Single Engagement
      </div>
      <svg width={width} height={height} style={{ background: "rgba(10,18,10,0.6)", borderRadius: 6, border: "1px solid rgba(74,124,74,0.2)", display: "block" }}>
        {/* Defense line */}
        <line x1={margin} y1={height / 2} x2={width - margin} y2={height / 2} stroke="rgba(74,124,74,0.3)" strokeWidth={1} strokeDasharray="4,4" />
        <text x={8} y={height / 2 + 3} fontSize={7} fill="#4a7c4a" fontFamily="'IBM Plex Mono', monospace">
          LINE
        </text>

        {/* Drone approach direction */}
        <text x={width / 2} y={16} fontSize={8} fill="#8a4a4a" fontFamily="'IBM Plex Mono', monospace" textAnchor="middle">
          ← DRONE APPROACH →
        </text>
        {[...Array(5)].map((_, i) => (
          <line
            key={`arr${i}`}
            x1={width / 2 - 80 + i * 40}
            y1={28}
            x2={width / 2 - 80 + i * 40}
            y2={height / 2 - 20}
            stroke="rgba(138,74,74,0.15)"
            strokeWidth={1}
            strokeDasharray="2,3"
          />
        ))}

        {/* Node positions with range circles */}
        {Array.from({ length: params.numNodes }, (_, i) => {
          const x = margin + i * spacing * scale;
          const detR = params.nodeDetectionRange * scale;
          const engR = params.nodeEffectiveRange * scale;
          const nodeData = trial?.nodeStats?.[i];
          const hasKill = nodeData?.kills > 0;

          return (
            <g key={`node${i}`}>
              {/* Detection range */}
              <circle cx={x} cy={height / 2} r={Math.min(detR, 80)} fill="none" stroke="rgba(74,124,74,0.1)" strokeWidth={1} />
              {/* Engagement range */}
              <circle cx={x} cy={height / 2} r={Math.min(engR, 50)} fill={hasKill ? "rgba(74,164,74,0.08)" : "rgba(74,124,74,0.05)"} stroke={hasKill ? "rgba(74,164,74,0.3)" : "rgba(74,124,74,0.2)"} strokeWidth={1} />
              {/* Node */}
              <rect x={x - 3} y={height / 2 - 3} width={6} height={6} fill={hasKill ? "#4aa44a" : "#4a7c4a"} rx={1} stroke={hasKill ? "#6cd46c" : "#3a5c3a"} strokeWidth={1} />
              {/* Kill count */}
              {nodeData && nodeData.kills > 0 && (
                <text x={x} y={height / 2 + 16} fontSize={8} fill="#6cd46c" fontFamily="'IBM Plex Mono', monospace" textAnchor="middle">
                  {nodeData.kills}K
                </text>
              )}
            </g>
          );
        })}

        {/* Drone positions (from first trial) */}
        {trial &&
          Array.from({ length: params.numDrones * params.attackWaves }, (_, i) => {
            const drone = trial;
            const xPos =
              (params.lineLength - params.attackFrontWidth) / 2 +
              (params.attackFrontWidth / (params.numDrones - 1 || 1)) * (i % params.numDrones) +
              (Math.random() - 0.5) * params.droneSpacing * 0.3;
            const x = margin + Math.max(0, Math.min(params.lineLength, xPos)) * scale;
            const killed = i < trial.dronesKilled;
            const y = 35 + Math.random() * 15;

            return (
              <g key={`drone${i}`}>
                {killed ? (
                  <>
                    <line x1={x - 4} y1={y - 4} x2={x + 4} y2={y + 4} stroke="#c44" strokeWidth={1.5} />
                    <line x1={x + 4} y1={y - 4} x2={x - 4} y2={y + 4} stroke="#c44" strokeWidth={1.5} />
                  </>
                ) : (
                  <>
                    <polygon points={`${x},${y - 5} ${x + 5},${y + 2} ${x - 5},${y + 2}`} fill="#d44" stroke="#f66" strokeWidth={0.5} />
                    <line x1={x} y1={y + 2} x2={x} y2={height / 2 - 8} stroke="rgba(220,68,68,0.3)" strokeWidth={1} strokeDasharray="2,2" />
                  </>
                )}
              </g>
            );
          })}

        {/* Scale bar */}
        <line x1={margin} y1={height - 10} x2={margin + 100 * scale} y2={height - 10} stroke="#4a7c4a" strokeWidth={1} />
        <text x={margin} y={height - 14} fontSize={7} fill="#4a7c4a" fontFamily="'IBM Plex Mono', monospace">
          100m
        </text>

        {/* Legend */}
        <rect x={width - 130} y={height - 40} width={6} height={6} fill="#4a7c4a" rx={1} />
        <text x={width - 120} y={height - 35} fontSize={7} fill="#6b8f6b" fontFamily="'IBM Plex Mono', monospace">
          Defense Node
        </text>
        <polygon points={`${width - 127},${height - 27} ${width - 122},${height - 20} ${width - 132},${height - 20}`} fill="#d44" />
        <text x={width - 120} y={height - 22} fontSize={7} fill="#8a5a5a" fontFamily="'IBM Plex Mono', monospace">
          Drone (alive)
        </text>
        <line x1={width - 130} y1={height - 11} x2={width - 124} y2={height - 5} stroke="#c44" strokeWidth={1.5} />
        <line x1={width - 124} y1={height - 11} x2={width - 130} y2={height - 5} stroke="#c44" strokeWidth={1.5} />
        <text x={width - 120} y={height - 6} fontSize={7} fill="#8a5a5a" fontFamily="'IBM Plex Mono', monospace">
          Drone (killed)
        </text>
      </svg>
    </div>
  );
}

// --- MAIN APP ---
export default function DroneDefenseSim() {
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [results, setResults] = useState(null);
  const [running, setRunning] = useState(false);
  const [activeTab, setActiveTab] = useState("defense");

  const runSim = useCallback(() => {
    setRunning(true);
    setTimeout(() => {
      const r = runSimulation(params);
      setResults(r);
      setRunning(false);
    }, 50);
  }, [params]);

  useEffect(() => {
    runSim();
  }, []);

  const s = results?.summary;

  const tabStyle = (tab) => ({
    padding: "6px 14px",
    fontSize: 10,
    fontFamily: "'IBM Plex Mono', monospace",
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    background: activeTab === tab ? "rgba(74,124,74,0.3)" : "transparent",
    color: activeTab === tab ? "#b8d4a8" : "#5a7a5a",
    border: activeTab === tab ? "1px solid rgba(74,124,74,0.4)" : "1px solid transparent",
    borderRadius: 4,
    cursor: "pointer",
    transition: "all 0.15s",
  });

  const paramSections = {
    defense: (
      <>
        <ParamSlider label="Number of Nodes" paramKey="numNodes" min={4} max={32} step={1} params={params} setParams={setParams} />
        <ParamSlider label="Line Length" paramKey="lineLength" min={500} max={5000} step={100} unit="m" params={params} setParams={setParams} />
        <ParamSlider label="Effective Range (.22LR)" paramKey="nodeEffectiveRange" min={50} max={250} step={10} unit="m" params={params} setParams={setParams} />
        <ParamSlider label="Detection Range (Acoustic)" paramKey="nodeDetectionRange" min={100} max={600} step={25} unit="m" params={params} setParams={setParams} />
        <ParamSlider label="Node Cost" paramKey="nodeCostUSD" min={1000} max={10000} step={250} unit="$" params={params} setParams={setParams} />
      </>
    ),
    weapon: (
      <>
        <ParamSlider label="Rounds per Burst" paramKey="roundsPerBurst" min={3} max={25} step={1} params={params} setParams={setParams} />
        <ParamSlider label="P(Hit) per Round" paramKey="singleRoundPHit" min={0.05} max={0.40} step={0.01} params={params} setParams={setParams} description="At average engagement range" />
        <ParamSlider label="Ammo Capacity" paramKey="ammoCapacity" min={50} max={1000} step={50} unit="rds" params={params} setParams={setParams} />
        <ParamSlider label="Ammo Cost" paramKey="ammoPerRound" min={0.03} max={0.30} step={0.01} unit="$/rd" params={params} setParams={setParams} />
        <ParamSlider label="Burst Duration" paramKey="burstDuration" min={0.5} max={5.0} step={0.1} unit="s" params={params} setParams={setParams} />
      </>
    ),
    sensors: (
      <>
        <ParamSlider label="Acoustic Detection Prob" paramKey="acousticDetectionProb" min={0.5} max={1.0} step={0.01} params={params} setParams={setParams} />
        <ParamSlider label="Optical Acquire Prob" paramKey="opticalAcquireProb" min={0.4} max={1.0} step={0.01} params={params} setParams={setParams} />
        <ParamSlider label="Classification Accuracy" paramKey="classificationAccuracy" min={0.5} max={1.0} step={0.01} params={params} setParams={setParams} description="P(correctly ID as drone)" />
        <ParamSlider label="False Positive Rate" paramKey="falsePositiveRate" min={0.0} max={0.15} step={0.01} params={params} setParams={setParams} description="P(bird → misclassified as drone)" />
        <ParamSlider label="Detection Time" paramKey="detectionTime" min={0.1} max={1.0} step={0.05} unit="s" params={params} setParams={setParams} />
        <ParamSlider label="Track Handoff Time" paramKey="trackHandoffTime" min={0.3} max={3.0} step={0.1} unit="s" params={params} setParams={setParams} />
        <ParamSlider label="Optical Acquire Time" paramKey="opticalAcquireTime" min={0.2} max={2.0} step={0.1} unit="s" params={params} setParams={setParams} />
      </>
    ),
    threat: (
      <>
        <ParamSlider label="Drones per Wave" paramKey="numDrones" min={1} max={30} step={1} params={params} setParams={setParams} />
        <ParamSlider label="Attack Waves" paramKey="attackWaves" min={1} max={5} step={1} params={params} setParams={setParams} />
        <ParamSlider label="Drone Speed" paramKey="droneSpeed" min={15} max={80} step={5} unit="m/s" params={params} setParams={setParams} />
        <ParamSlider label="Attack Front Width" paramKey="attackFrontWidth" min={200} max={4000} step={100} unit="m" params={params} setParams={setParams} />
        <ParamSlider label="Drone Cost" paramKey="droneCostUSD" min={200} max={2000} step={50} unit="$" params={params} setParams={setParams} />
        <ParamSlider label="Drone Spacing" paramKey="droneSpacing" min={10} max={200} step={10} unit="m" params={params} setParams={setParams} />
      </>
    ),
    environment: (
      <>
        <ParamSlider label="Wind Speed" paramKey="windSpeed" min={0} max={15} step={1} unit="m/s" params={params} setParams={setParams} description="Degrades acoustic detection" />
        <ParamSlider label="Visibility" paramKey="visibility" min={0.2} max={1.0} step={0.05} params={params} setParams={setParams} description="1.0 = clear, 0.2 = heavy fog" />
        <ParamSlider label="Ambient Noise" paramKey="ambientNoise" min={0.0} max={0.9} step={0.05} params={params} setParams={setParams} description="0 = quiet field, 0.9 = urban/battle" />
        <ParamSlider label="Simulation Trials" paramKey="numTrials" min={100} max={2000} step={100} params={params} setParams={setParams} />
      </>
    ),
  };

  return (
    <div
      style={{
        background: "linear-gradient(145deg, #0a120a 0%, #0f1a0f 40%, #0a140e 100%)",
        minHeight: "100vh",
        color: "#c8dcc8",
        fontFamily: "'IBM Plex Mono', 'Courier New', monospace",
        padding: "20px 16px",
      }}
    >
      {/* Header */}
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <div style={{ marginBottom: 20, borderBottom: "1px solid rgba(74,124,74,0.3)", paddingBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <div style={{ width: 8, height: 8, background: running ? "#d4a44a" : "#4aa44a", borderRadius: "50%", boxShadow: running ? "0 0 8px #d4a44a" : "0 0 8px #4aa44a" }} />
            <h1 style={{ fontSize: 16, fontWeight: 700, color: "#b8d4a8", margin: 0, letterSpacing: "0.15em", textTransform: "uppercase" }}>
              Drone Defense Line Simulator
            </h1>
          </div>
          <div style={{ fontSize: 10, color: "#5a7a5a", marginLeft: 18 }}>
            Monte Carlo analysis · Distributed autonomous .22LR defense network
          </div>
        </div>

        {/* Battlefield visualization */}
        <BattlefieldView params={params} trialData={results} />

        {/* Results dashboard */}
        {s && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
            <StatBox
              label="Kill Rate"
              value={`${(s.avgKillRate * 100).toFixed(1)}`}
              unit="%"
              color={s.avgKillRate > 0.8 ? "#6cd46c" : s.avgKillRate > 0.5 ? "#d4c44a" : "#d46c4a"}
              subtext={`P10: ${(s.p10KillRate * 100).toFixed(0)}% — P90: ${(s.p90KillRate * 100).toFixed(0)}%`}
            />
            <StatBox
              label="Zero Leak"
              value={`${(s.zeroLeakRate * 100).toFixed(0)}`}
              unit="%"
              color={s.zeroLeakRate > 0.7 ? "#6cd46c" : s.zeroLeakRate > 0.3 ? "#d4c44a" : "#d46c4a"}
              subtext={`${s.zeroLeakTrials}/${params.numTrials} trials`}
            />
            <StatBox
              label="Rds / Kill"
              value={s.avgRoundsPerKill < 999 ? s.avgRoundsPerKill.toFixed(0) : "—"}
              color="#b8d4a8"
              subtext={`$${s.costPerKillAmmo < 999 ? s.costPerKillAmmo.toFixed(2) : "—"} ammo/kill`}
            />
            <StatBox
              label="Exchange Ratio"
              value={s.avgExchangeRatio > 0 ? `${s.avgExchangeRatio.toFixed(0)}` : "—"}
              unit=":1"
              color={s.avgExchangeRatio > 50 ? "#6cd46c" : "#b8d4a8"}
              subtext="$ destroyed / $ spent (ammo)"
            />
            <StatBox
              label="System Cost"
              value={`$${(s.totalSystemCost / 1000).toFixed(0)}k`}
              color="#8fa4b8"
              subtext={`$${params.nodeCostUSD.toLocaleString()} × ${params.numNodes} nodes`}
            />
            <StatBox
              label="Ammo Used"
              value={`${s.avgAmmoExpended.toFixed(1)}`}
              unit="%"
              color={s.avgAmmoExpended < 30 ? "#6cd46c" : s.avgAmmoExpended < 60 ? "#d4c44a" : "#d46c4a"}
              subtext={`${s.avgFalseEngagements.toFixed(1)} false engagements`}
            />
          </div>
        )}

        {/* Kill rate histogram */}
        {results && (
          <div style={{ marginBottom: 20, background: "rgba(10,18,10,0.5)", borderRadius: 6, border: "1px solid rgba(74,124,74,0.15)", padding: 12 }}>
            <Histogram
              data={results.killRateDistribution}
              width={Math.min(700, 700)}
              height={100}
              bins={25}
              label="Kill Rate Distribution across trials"
            />
          </div>
        )}

        {/* Controls */}
        <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
          {[
            ["defense", "Defense Line"],
            ["weapon", "Weapon"],
            ["sensors", "Sensors"],
            ["threat", "Threat"],
            ["environment", "Environment"],
          ].map(([key, label]) => (
            <button key={key} onClick={() => setActiveTab(key)} style={tabStyle(key)}>
              {label}
            </button>
          ))}
        </div>

        <div
          style={{
            background: "rgba(10,18,10,0.5)",
            borderRadius: 6,
            border: "1px solid rgba(74,124,74,0.15)",
            padding: 16,
            marginBottom: 16,
          }}
        >
          {paramSections[activeTab]}
        </div>

        <button
          onClick={runSim}
          disabled={running}
          style={{
            width: "100%",
            padding: "12px 0",
            fontSize: 12,
            fontFamily: "'IBM Plex Mono', monospace",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.2em",
            background: running ? "rgba(74,124,74,0.2)" : "rgba(74,164,74,0.25)",
            color: running ? "#5a7a5a" : "#b8d4a8",
            border: `1px solid ${running ? "rgba(74,124,74,0.2)" : "rgba(74,164,74,0.4)"}`,
            borderRadius: 6,
            cursor: running ? "wait" : "pointer",
            transition: "all 0.2s",
          }}
        >
          {running ? "⟳ Running Simulation..." : `▶ Run ${params.numTrials} Trials`}
        </button>

        {/* Analysis summary */}
        {s && (
          <div
            style={{
              marginTop: 16,
              background: "rgba(10,18,10,0.5)",
              borderRadius: 6,
              border: "1px solid rgba(74,124,74,0.15)",
              padding: 16,
              fontSize: 11,
              lineHeight: 1.7,
              color: "#8fa8a0",
            }}
          >
            <div style={{ fontSize: 10, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8, fontWeight: 700 }}>
              Engagement Analysis
            </div>
            <p style={{ margin: "0 0 8px 0" }}>
              Against <strong style={{ color: "#d4a4a4" }}>{params.numDrones * params.attackWaves} drones</strong> attacking across a{" "}
              <strong style={{ color: "#c8dcc8" }}>{params.attackFrontWidth}m</strong> front at{" "}
              <strong style={{ color: "#c8dcc8" }}>{params.droneSpeed} m/s</strong>, the{" "}
              <strong style={{ color: "#b8d4a8" }}>{params.numNodes}-node</strong> defense line achieves a median kill rate of{" "}
              <strong style={{ color: s.medianKillRate > 0.8 ? "#6cd46c" : "#d4c44a" }}>
                {(s.medianKillRate * 100).toFixed(1)}%
              </strong>
              . On average <strong style={{ color: "#b8d4a8" }}>{s.avgDronesKilled.toFixed(1)}</strong> drones are destroyed and{" "}
              <strong style={{ color: "#d4a4a4" }}>{s.avgDronesSurvived.toFixed(1)}</strong> penetrate the line.
            </p>
            <p style={{ margin: "0 0 8px 0" }}>
              Each kill costs approximately <strong style={{ color: "#b8d4a8" }}>{s.avgRoundsPerKill < 999 ? s.avgRoundsPerKill.toFixed(0) : "∞"} rounds</strong>{" "}
              (${s.costPerKillAmmo < 999 ? s.costPerKillAmmo.toFixed(2) : "—"} in ammo) to destroy a ${params.droneCostUSD} drone — an exchange ratio of{" "}
              <strong style={{ color: s.avgExchangeRatio > 50 ? "#6cd46c" : "#d4c44a" }}>{s.avgExchangeRatio.toFixed(0)}:1</strong> in the defender's favor.
            </p>
            <p style={{ margin: 0 }}>
              {s.zeroLeakRate > 0.9
                ? "The line is highly effective — over 90% of engagements result in zero penetration."
                : s.zeroLeakRate > 0.5
                ? "The line stops most attacks completely, but some drones leak through in adverse conditions. Consider increasing node density or effective range."
                : s.zeroLeakRate > 0.2
                ? "Significant leakage. The defense line is porous — more nodes, better sensors, or a second line would improve performance."
                : "The defense line is largely ineffective against this threat profile. Fundamental changes needed — more nodes, closer spacing, or longer-range effectors."}
            </p>
          </div>
        )}

        <div style={{ marginTop: 16, fontSize: 9, color: "#3a5a3a", textAlign: "center" }}>
          Simplified Monte Carlo model · Independent engagement trials · No temporal sequencing · Parameters are notional
        </div>
      </div>
    </div>
  );
}
