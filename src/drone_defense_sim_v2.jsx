import { useState, useCallback, useEffect } from "react";

const DEFAULT_PARAMS = {
  // Defense line
  numNodes: 16,
  numLines: 1,
  lineSpacing: 200, // meters between defense lines
  lineLength: 2000,
  nodeEffectiveRange: 120,
  nodeDetectionRange: 350,
  nodeCostUSD: 4500,

  // Weapon
  roundsPerBurst: 12,
  singleRoundPHit: 0.18,
  ammoCapacity: 400,
  ammoPerRound: 0.08,

  // Sensor performance
  acousticDetectionProb: 0.92,
  opticalAcquireProb: 0.85,
  classificationAccuracy: 0.90,
  falsePositiveRate: 0.03,

  // Timing
  detectionTime: 0.35,
  trackHandoffTime: 1.2,
  opticalAcquireTime: 0.8,
  weaponSlewFireTime: 0.5,

  // Attack scenario
  numDrones: 8,
  droneSpeed: 45,
  droneSpacing: 50,
  droneCostUSD: 600,
  attackWaves: 3,
  waveCooldown: 60, // seconds between waves
  attackFrontWidth: 1500,
  droneNodeKillProb: 0.15, // P(leaking drone destroys a node it passes)

  // Environment
  windSpeed: 3,
  windDirection: 0, // 0=headwind (into drones), 90=crosswind, 180=tailwind
  visibility: 1.0,
  ambientNoise: 0.3,

  // Simulation
  numTrials: 500,
};

// --- SIMULATION ENGINE ---
function runSimulation(params) {
  const results = [];
  const p = { ...params };

  // Wind effects on environment
  const windRad = (p.windDirection * Math.PI) / 180;
  // Headwind component (0°=full headwind on drones, 180°=full tailwind)
  const headwindComponent = Math.cos(windRad); // +1 = headwind, -1 = tailwind
  // Crosswind component (affects maneuverability and bullet drift)
  const crosswindComponent = Math.abs(Math.sin(windRad));

  // Wind degrades acoustic detection (crosswind is worst for mic arrays)
  const windAcousticPenalty = Math.max(0, 1 - p.windSpeed * 0.04 * (0.6 + 0.4 * crosswindComponent));
  // Headwind actually helps acoustic detection (sound carries toward mics), tailwind hurts
  const windDirectionAcousticBonus = 1 + headwindComponent * p.windSpeed * 0.015;
  const noisePenalty = Math.max(0, 1 - p.ambientNoise * 0.4);
  const effectiveAcousticProb = Math.min(1, p.acousticDetectionProb * windAcousticPenalty * windDirectionAcousticBonus * noisePenalty);
  const effectiveOpticalProb = p.opticalAcquireProb * p.visibility;
  const effectiveDetectionRange = p.nodeDetectionRange * windAcousticPenalty * windDirectionAcousticBonus * noisePenalty;

  // Drone speed adjustment from wind
  // Headwind slows drones, tailwind speeds them up
  const droneSpeedAdjust = -headwindComponent * p.windSpeed * 0.6; // drones lose ~60% of headwind speed
  const effectiveDroneSpeed = Math.max(10, p.droneSpeed + droneSpeedAdjust);

  // Crosswind degrades drone stability → easier or harder to hit
  // High crosswind makes drones jitter (harder to fly straight, but also harder to predict)
  // Net effect: slight accuracy penalty for shooter, slight speed penalty for drone
  const crosswindDroneSpeedPenalty = 1 - crosswindComponent * p.windSpeed * 0.01;
  const crosswindAccuracyPenalty = 1 - crosswindComponent * p.windSpeed * 0.02; // bullet drift
  const finalDroneSpeed = effectiveDroneSpeed * crosswindDroneSpeedPenalty;

  for (let trial = 0; trial < p.numTrials; trial++) {
    // Build all defense lines
    const allLines = [];
    const spacing = p.lineLength / (p.numNodes - 1 || 1);
    for (let line = 0; line < p.numLines; line++) {
      const nodes = [];
      // Stagger: offset each line by half the node spacing
      const staggerOffset = line % 2 === 1 ? spacing * 0.5 : 0;
      for (let i = 0; i < p.numNodes; i++) {
        nodes.push({
          x: i * spacing + staggerOffset + (Math.random() - 0.5) * spacing * 0.05,
          lineIdx: line,
          alive: true,
          ammo: p.ammoCapacity,
          kills: 0,
          roundsFired: 0,
          engagements: 0,
          destroyedByDrone: false,
        });
      }
      allLines.push(nodes);
    }

    let totalDronesLaunched = 0;
    let totalDronesKilled = 0;
    let totalDronesPenetrated = 0;
    let totalRoundsFired = 0;
    let totalNodesDestroyed = 0;
    let totalFalseEngagements = 0;
    const waveResults = [];

    // Process each attack wave
    for (let wave = 0; wave < p.attackWaves; wave++) {
      // Generate drones for this wave
      const drones = [];
      for (let d = 0; d < p.numDrones; d++) {
        const xPos =
          (p.lineLength - p.attackFrontWidth) / 2 +
          (p.attackFrontWidth / (p.numDrones - 1 || 1)) * d +
          (Math.random() - 0.5) * p.droneSpacing;
        drones.push({
          x: Math.max(0, Math.min(p.lineLength, xPos)),
          speed: finalDroneSpeed * (0.85 + Math.random() * 0.3),
          alive: true,
          killedAtLine: -1,
          engagedBy: [],
        });
      }

      totalDronesLaunched += drones.length;
      let waveKills = 0;
      let waveRounds = 0;
      let waveNodeLosses = 0;

      // Each drone must pass through each defense line in order
      for (const drone of drones) {
        for (let lineIdx = 0; lineIdx < p.numLines; lineIdx++) {
          if (!drone.alive) break;

          const lineNodes = allLines[lineIdx];
          const engagingNodeIndices = [];

          for (let ni = 0; ni < lineNodes.length; ni++) {
            const node = lineNodes[ni];
            if (!node.alive || node.ammo <= 0) continue;

            const dist = Math.abs(drone.x - node.x);
            if (dist > effectiveDetectionRange) continue;

            // Detection chain
            if (Math.random() > effectiveAcousticProb) continue;

            // Time budget check
            const totalReactionTime = p.detectionTime + p.trackHandoffTime + p.opticalAcquireTime + p.weaponSlewFireTime;
            const closestApproach = Math.min(dist, p.nodeEffectiveRange);
            const timeInRange = (closestApproach * 2) / drone.speed;
            if (totalReactionTime > timeInRange + 1.5) continue;

            // Optical acquisition
            if (Math.random() > effectiveOpticalProb) continue;

            // Classification
            if (Math.random() > p.classificationAccuracy) continue;

            engagingNodeIndices.push(ni);
          }

          // Engagement
          for (const ni of engagingNodeIndices) {
            if (!drone.alive) break;
            const node = lineNodes[ni];
            if (!node.alive || node.ammo <= 0) continue;

            const dist = Math.abs(drone.x - node.x);
            const rangeFactor = Math.max(0.3, 1 - (dist / p.nodeEffectiveRange) * 0.5);
            const adjustedPHit = p.singleRoundPHit * rangeFactor * p.visibility * crosswindAccuracyPenalty;

            const roundsToFire = Math.min(p.roundsPerBurst, node.ammo);
            node.ammo -= roundsToFire;
            node.roundsFired += roundsToFire;
            node.engagements++;
            totalRoundsFired += roundsToFire;
            waveRounds += roundsToFire;

            for (let r = 0; r < roundsToFire; r++) {
              if (!drone.alive) break;
              if (Math.random() < adjustedPHit) {
                drone.alive = false;
                drone.killedAtLine = lineIdx;
                totalDronesKilled++;
                waveKills++;
                node.kills++;
              }
            }
          }

          // If drone survived this line, chance it destroys a node it passed near
          if (drone.alive) {
            const nearNodes = lineNodes.filter(
              (n) => n.alive && Math.abs(drone.x - n.x) < p.nodeEffectiveRange * 0.5
            );
            for (const node of nearNodes) {
              if (Math.random() < p.droneNodeKillProb) {
                node.alive = false;
                node.destroyedByDrone = true;
                totalNodesDestroyed++;
                waveNodeLosses++;
                break; // drone can only kill one node (it's destroyed or expended doing so... or not, let's say it keeps going)
              }
            }
          }
        }

        if (drone.alive) {
          totalDronesPenetrated++;
        }
      }

      // False engagements this wave (per surviving node across all lines)
      let waveFalse = 0;
      for (const line of allLines) {
        for (const node of line) {
          if (!node.alive) continue;
          if (Math.random() < p.falsePositiveRate * 2) {
            waveFalse++;
            const wastedRounds = Math.min(Math.floor(p.roundsPerBurst * 0.5), node.ammo);
            node.ammo -= wastedRounds;
            node.roundsFired += wastedRounds;
            totalRoundsFired += wastedRounds;
            waveRounds += wastedRounds;
          }
        }
      }
      totalFalseEngagements += waveFalse;

      const aliveNodes = allLines.flat().filter((n) => n.alive).length;
      const totalNodes = p.numNodes * p.numLines;

      waveResults.push({
        wave: wave + 1,
        dronesLaunched: p.numDrones,
        dronesKilled: waveKills,
        dronesPenetrated: p.numDrones - waveKills,
        roundsFired: waveRounds,
        nodesLost: waveNodeLosses,
        nodesRemaining: aliveNodes,
        nodeHealthPct: (aliveNodes / totalNodes) * 100,
        falseEngagements: waveFalse,
      });
    }

    const totalNodes = p.numNodes * p.numLines;
    const nodesAlive = allLines.flat().filter((n) => n.alive).length;
    const totalAmmo = totalNodes * p.ammoCapacity;
    const ammoRemaining = allLines.flat().reduce((s, n) => s + (n.alive ? n.ammo : 0), 0);

    results.push({
      totalDronesLaunched,
      totalDronesKilled,
      totalDronesPenetrated,
      killRate: totalDronesKilled / totalDronesLaunched,
      totalRoundsFired,
      roundsPerKill: totalDronesKilled > 0 ? totalRoundsFired / totalDronesKilled : Infinity,
      ammoExpendedPct: ((totalAmmo - ammoRemaining) / totalAmmo) * 100,
      totalNodesDestroyed,
      nodeAttritionPct: (totalNodesDestroyed / totalNodes) * 100,
      nodesAlive,
      totalFalseEngagements,
      waveResults,
      costPerKillAmmo: totalDronesKilled > 0 ? (totalRoundsFired * p.ammoPerRound) / totalDronesKilled : Infinity,
      exchangeRatio:
        totalDronesKilled > 0
          ? (totalDronesKilled * p.droneCostUSD) / (totalRoundsFired * p.ammoPerRound + totalNodesDestroyed * p.nodeCostUSD)
          : 0,
      nodeLineStats: allLines.map((line, li) => ({
        line: li,
        alive: line.filter((n) => n.alive).length,
        total: line.length,
        kills: line.reduce((s, n) => s + n.kills, 0),
        roundsFired: line.reduce((s, n) => s + n.roundsFired, 0),
      })),
    });
  }

  // Aggregation
  const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const pct = (arr, p) => {
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * p)];
  };

  const killRates = results.map((r) => r.killRate);
  const roundsPerKill = results.filter((r) => r.roundsPerKill < Infinity).map((r) => r.roundsPerKill);
  const exchangeRatios = results.filter((r) => r.exchangeRatio > 0).map((r) => r.exchangeRatio);
  const nodeAttrition = results.map((r) => r.nodeAttritionPct);

  // Per-wave averages
  const numWaves = p.attackWaves;
  const waveAvgs = [];
  for (let w = 0; w < numWaves; w++) {
    const waveData = results.map((r) => r.waveResults[w]).filter(Boolean);
    if (waveData.length === 0) continue;
    waveAvgs.push({
      wave: w + 1,
      avgKillRate: avg(waveData.map((d) => d.dronesKilled / d.dronesLaunched)),
      avgNodesRemaining: avg(waveData.map((d) => d.nodesRemaining)),
      avgNodesLost: avg(waveData.map((d) => d.nodesLost)),
      avgRoundsFired: avg(waveData.map((d) => d.roundsFired)),
      avgNodeHealth: avg(waveData.map((d) => d.nodeHealthPct)),
      avgPenetrated: avg(waveData.map((d) => d.dronesPenetrated)),
    });
  }

  // Per-line averages
  const lineAvgs = [];
  for (let l = 0; l < p.numLines; l++) {
    const lineData = results.map((r) => r.nodeLineStats[l]).filter(Boolean);
    if (lineData.length === 0) continue;
    lineAvgs.push({
      line: l + 1,
      avgAlive: avg(lineData.map((d) => d.alive)),
      avgKills: avg(lineData.map((d) => d.kills)),
      avgRoundsFired: avg(lineData.map((d) => d.roundsFired)),
    });
  }

  return {
    trials: results,
    summary: {
      avgKillRate: avg(killRates),
      medianKillRate: pct(killRates, 0.5),
      p10KillRate: pct(killRates, 0.1),
      p90KillRate: pct(killRates, 0.9),
      avgRoundsPerKill: roundsPerKill.length > 0 ? avg(roundsPerKill) : Infinity,
      avgExchangeRatio: exchangeRatios.length > 0 ? avg(exchangeRatios) : 0,
      avgFalseEngagements: avg(results.map((r) => r.totalFalseEngagements)),
      avgAmmoExpended: avg(results.map((r) => r.ammoExpendedPct)),
      avgDronesKilled: avg(results.map((r) => r.totalDronesKilled)),
      avgDronesPenetrated: avg(results.map((r) => r.totalDronesPenetrated)),
      avgNodeAttrition: avg(nodeAttrition),
      avgNodesDestroyed: avg(results.map((r) => r.totalNodesDestroyed)),
      totalSystemCost: p.numNodes * p.numLines * p.nodeCostUSD,
      totalNodes: p.numNodes * p.numLines,
      costPerKillAmmo: roundsPerKill.length > 0 ? avg(roundsPerKill) * p.ammoPerRound : Infinity,
      zeroLeakTrials: results.filter((r) => r.totalDronesPenetrated === 0).length,
      zeroLeakRate: results.filter((r) => r.totalDronesPenetrated === 0).length / results.length,
      effectiveDroneSpeed: finalDroneSpeed,
    },
    killRateDistribution: killRates,
    waveAvgs,
    lineAvgs,
  };
}

// --- UI COMPONENTS ---
function ParamSlider({ label, paramKey, min, max, step, unit, params, setParams, description }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 2 }}>
        <label style={{ fontSize: 11, color: "#8fa4b8", fontFamily: "var(--mono)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          {label}
        </label>
        <span style={{ fontSize: 13, color: "#e8f0e4", fontFamily: "var(--mono)", fontWeight: 600 }}>
          {typeof params[paramKey] === "number" && params[paramKey] % 1 !== 0 ? params[paramKey].toFixed(2) : params[paramKey]}
          {unit && <span style={{ color: "#6b7f6b", fontSize: 10, marginLeft: 3 }}>{unit}</span>}
        </span>
      </div>
      {description && <div style={{ fontSize: 9, color: "#5a6f7a", marginBottom: 3, fontStyle: "italic" }}>{description}</div>}
      <input type="range" min={min} max={max} step={step} value={params[paramKey]}
        onChange={(e) => setParams({ ...params, [paramKey]: parseFloat(e.target.value) })}
        style={{ width: "100%", accentColor: "#4a7c4a", height: 4, cursor: "pointer" }} />
    </div>
  );
}

function StatBox({ label, value, unit, color, subtext }) {
  return (
    <div style={{ background: "rgba(20,30,20,0.7)", border: "1px solid rgba(74,124,74,0.3)", borderRadius: 6, padding: "10px 12px", minWidth: 110, flex: "1 1 110px" }}>
      <div style={{ fontSize: 9, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "var(--mono)", marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: color || "#b8d4a8", fontFamily: "var(--mono)", lineHeight: 1 }}>
        {value}{unit && <span style={{ fontSize: 10, color: "#6b8f6b", marginLeft: 3 }}>{unit}</span>}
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
  for (const v of data) { const idx = Math.min(Math.floor((v - min) / binWidth), bins - 1); histogram[idx]++; }
  const maxCount = Math.max(...histogram);
  const barW = (width - 40) / bins;
  return (
    <div>
      <div style={{ fontSize: 10, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "var(--mono)", marginBottom: 6 }}>{label}</div>
      <svg width={width} height={height} style={{ display: "block" }}>
        {histogram.map((count, i) => {
          const barH = maxCount > 0 ? (count / maxCount) * (height - 30) : 0;
          return <rect key={i} x={30 + i * barW} y={height - 20 - barH} width={Math.max(barW - 1, 1)} height={barH} fill={`rgba(74,164,74,${0.4 + (count / maxCount) * 0.6})`} rx={1} />;
        })}
        <text x={30} y={height - 4} fontSize={8} fill="#5a7a5a" fontFamily="var(--mono)">{(min * 100).toFixed(0)}%</text>
        <text x={width - 30} y={height - 4} fontSize={8} fill="#5a7a5a" fontFamily="var(--mono)" textAnchor="end">{(max * 100).toFixed(0)}%</text>
      </svg>
    </div>
  );
}

function WaveDegradationChart({ waveAvgs, totalNodes, width }) {
  if (!waveAvgs || waveAvgs.length < 2) return null;
  const h = 130;
  const pad = { l: 40, r: 20, t: 10, b: 25 };
  const plotW = width - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;
  const n = waveAvgs.length;

  const killRates = waveAvgs.map((w) => w.avgKillRate);
  const healthRates = waveAvgs.map((w) => w.avgNodeHealth / 100);

  const xStep = plotW / (n - 1 || 1);

  const makePath = (data) =>
    data.map((v, i) => `${i === 0 ? "M" : "L"}${pad.l + i * xStep},${pad.t + plotH * (1 - v)}`).join(" ");

  return (
    <div>
      <div style={{ fontSize: 10, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "var(--mono)", marginBottom: 6 }}>
        Wave-over-Wave Degradation
      </div>
      <svg width={width} height={h} style={{ display: "block" }}>
        {/* Grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line x1={pad.l} y1={pad.t + plotH * (1 - v)} x2={pad.l + plotW} y2={pad.t + plotH * (1 - v)} stroke="rgba(74,124,74,0.15)" strokeWidth={1} />
            <text x={pad.l - 4} y={pad.t + plotH * (1 - v) + 3} fontSize={8} fill="#4a6a4a" fontFamily="var(--mono)" textAnchor="end">{(v * 100).toFixed(0)}%</text>
          </g>
        ))}

        {/* Kill rate line */}
        <path d={makePath(killRates)} fill="none" stroke="#4aa44a" strokeWidth={2} />
        {killRates.map((v, i) => (
          <circle key={`k${i}`} cx={pad.l + i * xStep} cy={pad.t + plotH * (1 - v)} r={3} fill="#4aa44a" />
        ))}

        {/* Node health line */}
        <path d={makePath(healthRates)} fill="none" stroke="#a4844a" strokeWidth={2} strokeDasharray="4,3" />
        {healthRates.map((v, i) => (
          <circle key={`h${i}`} cx={pad.l + i * xStep} cy={pad.t + plotH * (1 - v)} r={3} fill="#a4844a" />
        ))}

        {/* X labels */}
        {waveAvgs.map((w, i) => (
          <text key={`xl${i}`} x={pad.l + i * xStep} y={h - 4} fontSize={8} fill="#5a7a5a" fontFamily="var(--mono)" textAnchor="middle">W{w.wave}</text>
        ))}

        {/* Legend */}
        <line x1={width - 140} y1={12} x2={width - 125} y2={12} stroke="#4aa44a" strokeWidth={2} />
        <text x={width - 122} y={15} fontSize={8} fill="#6b8f6b" fontFamily="var(--mono)">Kill Rate</text>
        <line x1={width - 140} y1={24} x2={width - 125} y2={24} stroke="#a4844a" strokeWidth={2} strokeDasharray="4,3" />
        <text x={width - 122} y={27} fontSize={8} fill="#6b8f6b" fontFamily="var(--mono)">Node Health</text>
      </svg>
    </div>
  );
}

function WindIndicator({ speed, direction }) {
  const r = 22;
  const cx = 28;
  const cy = 28;
  const rad = (direction * Math.PI) / 180;
  // Arrow shows direction wind is coming FROM (so drones face into it at 0°)
  const ax = cx + Math.sin(rad) * r * 0.7;
  const ay = cy - Math.cos(rad) * r * 0.7;
  const bx = cx - Math.sin(rad) * r * 0.7;
  const by = cy + Math.cos(rad) * r * 0.7;

  const label = direction < 45 ? "Headwind" : direction < 135 ? "Crosswind" : direction < 225 ? "Tailwind" : direction < 315 ? "Crosswind" : "Headwind";
  const droneEffect = direction < 45 ? "Slows drones" : direction < 135 ? "Drifts drones" : direction < 225 ? "Speeds drones" : direction < 315 ? "Drifts drones" : "Slows drones";

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, background: "rgba(20,30,20,0.5)", borderRadius: 6, padding: "6px 10px", border: "1px solid rgba(74,124,74,0.15)" }}>
      <svg width={56} height={56}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(74,124,74,0.2)" strokeWidth={1} />
        <text x={cx} y={8} fontSize={7} fill="#4a6a4a" fontFamily="var(--mono)" textAnchor="middle">N</text>
        {/* Wind arrow */}
        <line x1={ax} y1={ay} x2={bx} y2={by} stroke="#6ca4c4" strokeWidth={2} />
        <circle cx={ax} cy={ay} r={2.5} fill="#6ca4c4" />
        {/* Drone approach (always from top) */}
        <line x1={cx} y1={cy - r + 4} x2={cx} y2={cy} stroke="rgba(200,80,80,0.4)" strokeWidth={1} strokeDasharray="2,2" />
        <polygon points={`${cx},${cy - r + 8} ${cx - 3},${cy - r + 4} ${cx + 3},${cy - r + 4}`} fill="rgba(200,80,80,0.4)" />
      </svg>
      <div>
        <div style={{ fontSize: 11, color: "#8fb8c8", fontFamily: "var(--mono)" }}>{speed} m/s {label}</div>
        <div style={{ fontSize: 9, color: "#5a7a7a" }}>{droneEffect}</div>
      </div>
    </div>
  );
}

function BattlefieldView({ params, trialData }) {
  const width = 700;
  const lineH = 28;
  const topPad = 30;
  const botPad = 30;
  const height = topPad + botPad + Math.max(params.numLines * lineH + (params.numLines - 1) * 15, 60) + 40;
  const margin = 30;
  const spacing = params.lineLength / (params.numNodes - 1 || 1);
  const scale = (width - margin * 2) / params.lineLength;

  const trial = trialData?.trials?.[0];

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 10, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "var(--mono)", marginBottom: 6 }}>
        Defense in Depth — {params.numLines} line{params.numLines > 1 ? "s" : ""} × {params.numNodes} nodes
      </div>
      <svg width={width} height={height} style={{ background: "rgba(10,18,10,0.6)", borderRadius: 6, border: "1px solid rgba(74,124,74,0.2)", display: "block" }}>
        {/* Drone approach */}
        <text x={width / 2} y={14} fontSize={8} fill="#8a4a4a" fontFamily="var(--mono)" textAnchor="middle">← DRONE APPROACH →</text>

        {/* Defense lines */}
        {Array.from({ length: params.numLines }, (_, lineIdx) => {
          const y = topPad + 20 + lineIdx * (lineH + 15);
          const staggerOffset = lineIdx % 2 === 1 ? spacing * 0.5 * scale : 0;
          const lineStats = trial?.nodeLineStats?.[lineIdx];

          return (
            <g key={`line${lineIdx}`}>
              <line x1={margin} y1={y} x2={width - margin} y2={y} stroke="rgba(74,124,74,0.2)" strokeWidth={1} strokeDasharray="4,4" />
              <text x={8} y={y + 3} fontSize={7} fill="#4a7c4a" fontFamily="var(--mono)">L{lineIdx + 1}</text>

              {Array.from({ length: params.numNodes }, (_, i) => {
                const x = margin + staggerOffset + i * spacing * scale;
                if (x > width - margin) return null;
                const nodeData = lineStats ? { kills: 0, alive: true } : null;
                // Rough alive check from trial
                const killed = trial && lineIdx < trial.nodeLineStats.length &&
                  i >= trial.nodeLineStats[lineIdx].alive;

                return (
                  <g key={`n${lineIdx}-${i}`}>
                    <circle cx={x} cy={y} r={Math.min(params.nodeEffectiveRange * scale, 30)} fill="rgba(74,124,74,0.04)" stroke="rgba(74,124,74,0.12)" strokeWidth={0.5} />
                    <rect x={x - 2.5} y={y - 2.5} width={5} height={5} fill={killed ? "#6a3a3a" : "#4a7c4a"} rx={1}
                      stroke={killed ? "#8a4a4a" : "#3a5c3a"} strokeWidth={0.7} />
                  </g>
                );
              })}

              {lineStats && (
                <text x={width - margin + 6} y={y + 3} fontSize={7} fill="#5a8a5a" fontFamily="var(--mono)">
                  {lineStats.kills}K
                </text>
              )}
            </g>
          );
        })}

        {/* Drone indicators */}
        {trial && Array.from({ length: Math.min(params.numDrones, 30) }, (_, i) => {
          const xPos = (params.lineLength - params.attackFrontWidth) / 2 +
            (params.attackFrontWidth / (params.numDrones - 1 || 1)) * i;
          const x = margin + Math.max(0, Math.min(params.lineLength, xPos)) * scale;
          const killed = i < trial.waveResults[0]?.dronesKilled;
          return (
            <g key={`d${i}`}>
              {killed ? (
                <>
                  <line x1={x - 3} y1={topPad - 2} x2={x + 3} y2={topPad + 4} stroke="#c44" strokeWidth={1.2} />
                  <line x1={x + 3} y1={topPad - 2} x2={x - 3} y2={topPad + 4} stroke="#c44" strokeWidth={1.2} />
                </>
              ) : (
                <polygon points={`${x},${topPad - 4} ${x + 4},${topPad + 2} ${x - 4},${topPad + 2}`} fill="#d44" stroke="#f66" strokeWidth={0.5} />
              )}
            </g>
          );
        })}

        {/* Scale */}
        <line x1={margin} y1={height - 12} x2={margin + 100 * scale} y2={height - 12} stroke="#4a7c4a" strokeWidth={1} />
        <text x={margin} y={height - 16} fontSize={7} fill="#4a7c4a" fontFamily="var(--mono)">100m</text>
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

  useEffect(() => { runSim(); }, []);

  const s = results?.summary;

  const tabStyle = (tab) => ({
    padding: "6px 12px", fontSize: 10, fontFamily: "var(--mono)", textTransform: "uppercase", letterSpacing: "0.08em",
    background: activeTab === tab ? "rgba(74,124,74,0.3)" : "transparent",
    color: activeTab === tab ? "#b8d4a8" : "#5a7a5a",
    border: activeTab === tab ? "1px solid rgba(74,124,74,0.4)" : "1px solid transparent",
    borderRadius: 4, cursor: "pointer", transition: "all 0.15s",
  });

  const paramSections = {
    defense: (
      <>
        <ParamSlider label="Nodes per Line" paramKey="numNodes" min={4} max={32} step={1} params={params} setParams={setParams} />
        <ParamSlider label="Defense Lines" paramKey="numLines" min={1} max={5} step={1} params={params} setParams={setParams} description="Lines staggered for overlapping coverage" />
        <ParamSlider label="Line Spacing" paramKey="lineSpacing" min={50} max={500} step={25} unit="m" params={params} setParams={setParams} description="Distance between defense lines" />
        <ParamSlider label="Line Length" paramKey="lineLength" min={500} max={5000} step={100} unit="m" params={params} setParams={setParams} />
        <ParamSlider label="Effective Range" paramKey="nodeEffectiveRange" min={50} max={250} step={10} unit="m" params={params} setParams={setParams} />
        <ParamSlider label="Detection Range" paramKey="nodeDetectionRange" min={100} max={600} step={25} unit="m" params={params} setParams={setParams} />
        <ParamSlider label="Node Cost" paramKey="nodeCostUSD" min={1000} max={10000} step={250} unit="$" params={params} setParams={setParams} />
      </>
    ),
    weapon: (
      <>
        <ParamSlider label="Rounds per Burst" paramKey="roundsPerBurst" min={3} max={25} step={1} params={params} setParams={setParams} />
        <ParamSlider label="P(Hit) per Round" paramKey="singleRoundPHit" min={0.05} max={0.40} step={0.01} params={params} setParams={setParams} />
        <ParamSlider label="Ammo Capacity" paramKey="ammoCapacity" min={50} max={1000} step={50} unit="rds" params={params} setParams={setParams} />
        <ParamSlider label="Ammo Cost" paramKey="ammoPerRound" min={0.03} max={0.30} step={0.01} unit="$/rd" params={params} setParams={setParams} />
      </>
    ),
    sensors: (
      <>
        <ParamSlider label="Acoustic Detection" paramKey="acousticDetectionProb" min={0.5} max={1.0} step={0.01} params={params} setParams={setParams} />
        <ParamSlider label="Optical Acquire" paramKey="opticalAcquireProb" min={0.4} max={1.0} step={0.01} params={params} setParams={setParams} />
        <ParamSlider label="Classification" paramKey="classificationAccuracy" min={0.5} max={1.0} step={0.01} params={params} setParams={setParams} />
        <ParamSlider label="False Positive Rate" paramKey="falsePositiveRate" min={0.0} max={0.15} step={0.01} params={params} setParams={setParams} />
        <ParamSlider label="Detection Time" paramKey="detectionTime" min={0.1} max={1.0} step={0.05} unit="s" params={params} setParams={setParams} />
        <ParamSlider label="Track Handoff" paramKey="trackHandoffTime" min={0.3} max={3.0} step={0.1} unit="s" params={params} setParams={setParams} />
        <ParamSlider label="Optical Acquire Time" paramKey="opticalAcquireTime" min={0.2} max={2.0} step={0.1} unit="s" params={params} setParams={setParams} />
        <ParamSlider label="Weapon Slew+Fire" paramKey="weaponSlewFireTime" min={0.1} max={1.5} step={0.1} unit="s" params={params} setParams={setParams} />
      </>
    ),
    threat: (
      <>
        <ParamSlider label="Drones per Wave" paramKey="numDrones" min={1} max={40} step={1} params={params} setParams={setParams} />
        <ParamSlider label="Attack Waves" paramKey="attackWaves" min={1} max={10} step={1} params={params} setParams={setParams} />
        <ParamSlider label="Drone Speed" paramKey="droneSpeed" min={15} max={80} step={5} unit="m/s" params={params} setParams={setParams} />
        <ParamSlider label="Attack Front Width" paramKey="attackFrontWidth" min={200} max={4000} step={100} unit="m" params={params} setParams={setParams} />
        <ParamSlider label="Drone Cost" paramKey="droneCostUSD" min={200} max={2000} step={50} unit="$" params={params} setParams={setParams} />
        <ParamSlider label="P(Drone kills node)" paramKey="droneNodeKillProb" min={0.0} max={0.50} step={0.01} params={params} setParams={setParams} description="Probability a leaking drone destroys a nearby node" />
      </>
    ),
    environment: (
      <>
        <WindIndicator speed={params.windSpeed} direction={params.windDirection} />
        <ParamSlider label="Wind Speed" paramKey="windSpeed" min={0} max={15} step={1} unit="m/s" params={params} setParams={setParams} />
        <ParamSlider label="Wind Direction" paramKey="windDirection" min={0} max={360} step={15} unit="°" params={params} setParams={setParams} description="0°=headwind (into drones), 90°=crosswind, 180°=tailwind" />
        <ParamSlider label="Visibility" paramKey="visibility" min={0.2} max={1.0} step={0.05} params={params} setParams={setParams} />
        <ParamSlider label="Ambient Noise" paramKey="ambientNoise" min={0.0} max={0.9} step={0.05} params={params} setParams={setParams} />
        <ParamSlider label="Simulation Trials" paramKey="numTrials" min={100} max={2000} step={100} params={params} setParams={setParams} />
        {s && (
          <div style={{ marginTop: 8, padding: "8px 10px", background: "rgba(20,30,30,0.4)", borderRadius: 4, fontSize: 10, color: "#7a9a9a" }}>
            Effective drone speed after wind: <strong style={{ color: "#b8d4c8" }}>{s.effectiveDroneSpeed.toFixed(1)} m/s</strong>
            {s.effectiveDroneSpeed < params.droneSpeed ? " (headwind slowing)" : s.effectiveDroneSpeed > params.droneSpeed ? " (tailwind boosting)" : ""}
          </div>
        )}
      </>
    ),
  };

  return (
    <div style={{ "--mono": "'IBM Plex Mono', 'Courier New', monospace", background: "linear-gradient(145deg, #0a120a 0%, #0f1a0f 40%, #0a140e 100%)", minHeight: "100vh", color: "#c8dcc8", fontFamily: "var(--mono)", padding: "20px 16px" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 18, borderBottom: "1px solid rgba(74,124,74,0.3)", paddingBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <div style={{ width: 8, height: 8, background: running ? "#d4a44a" : "#4aa44a", borderRadius: "50%", boxShadow: running ? "0 0 8px #d4a44a" : "0 0 8px #4aa44a" }} />
            <h1 style={{ fontSize: 15, fontWeight: 700, color: "#b8d4a8", margin: 0, letterSpacing: "0.15em", textTransform: "uppercase" }}>
              Drone Defense Line Simulator v2
            </h1>
          </div>
          <div style={{ fontSize: 10, color: "#5a7a5a", marginLeft: 18 }}>
            Monte Carlo · Defense in depth · Node attrition · Wind dynamics · Multi-wave degradation
          </div>
        </div>

        <BattlefieldView params={params} trialData={results} />

        {/* Stats */}
        {s && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 16 }}>
            <StatBox label="Kill Rate" value={`${(s.avgKillRate * 100).toFixed(1)}`} unit="%" color={s.avgKillRate > 0.8 ? "#6cd46c" : s.avgKillRate > 0.5 ? "#d4c44a" : "#d46c4a"} subtext={`P10: ${(s.p10KillRate * 100).toFixed(0)}% — P90: ${(s.p90KillRate * 100).toFixed(0)}%`} />
            <StatBox label="Zero Leak" value={`${(s.zeroLeakRate * 100).toFixed(0)}`} unit="%" color={s.zeroLeakRate > 0.7 ? "#6cd46c" : s.zeroLeakRate > 0.3 ? "#d4c44a" : "#d46c4a"} subtext={`${s.zeroLeakTrials}/${params.numTrials} trials`} />
            <StatBox label="Avg Penetrated" value={s.avgDronesPenetrated.toFixed(1)} color="#d4a4a4" subtext={`of ${params.numDrones * params.attackWaves} total`} />
            <StatBox label="Rds / Kill" value={s.avgRoundsPerKill < 999 ? s.avgRoundsPerKill.toFixed(0) : "—"} color="#b8d4a8" subtext={`$${s.costPerKillAmmo < 999 ? s.costPerKillAmmo.toFixed(2) : "—"}/kill`} />
            <StatBox label="Exchange Ratio" value={s.avgExchangeRatio > 0 ? `${s.avgExchangeRatio.toFixed(0)}` : "—"} unit=":1" color={s.avgExchangeRatio > 20 ? "#6cd46c" : "#b8d4a8"} subtext="Incl. node losses" />
            <StatBox label="Node Attrition" value={`${s.avgNodeAttrition.toFixed(1)}`} unit="%" color={s.avgNodeAttrition < 10 ? "#6cd46c" : s.avgNodeAttrition < 30 ? "#d4c44a" : "#d46c4a"} subtext={`${s.avgNodesDestroyed.toFixed(1)} of ${s.totalNodes} destroyed`} />
            <StatBox label="System Cost" value={`$${(s.totalSystemCost / 1000).toFixed(0)}k`} color="#8fa4b8" subtext={`${params.numLines}×${params.numNodes} = ${s.totalNodes} nodes`} />
            <StatBox label="Ammo Used" value={`${s.avgAmmoExpended.toFixed(1)}`} unit="%" color={s.avgAmmoExpended < 30 ? "#6cd46c" : s.avgAmmoExpended < 60 ? "#d4c44a" : "#d46c4a"} />
          </div>
        )}

        {/* Charts row */}
        <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 320px", background: "rgba(10,18,10,0.5)", borderRadius: 6, border: "1px solid rgba(74,124,74,0.15)", padding: 12 }}>
            <Histogram data={results?.killRateDistribution} width={320} height={100} bins={25} label="Kill Rate Distribution" />
          </div>
          <div style={{ flex: "1 1 320px", background: "rgba(10,18,10,0.5)", borderRadius: 6, border: "1px solid rgba(74,124,74,0.15)", padding: 12 }}>
            <WaveDegradationChart waveAvgs={results?.waveAvgs} totalNodes={params.numNodes * params.numLines} width={320} />
            {results?.waveAvgs && results.waveAvgs.length < 2 && (
              <div style={{ fontSize: 10, color: "#5a7a5a", textAlign: "center", marginTop: 10 }}>
                Set attack waves ≥ 2 to see degradation over time
              </div>
            )}
          </div>
        </div>

        {/* Per-line breakdown */}
        {results?.lineAvgs && results.lineAvgs.length > 1 && (
          <div style={{ marginBottom: 16, background: "rgba(10,18,10,0.5)", borderRadius: 6, border: "1px solid rgba(74,124,74,0.15)", padding: 12 }}>
            <div style={{ fontSize: 10, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Per-Line Breakdown</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {results.lineAvgs.map((l) => (
                <div key={l.line} style={{ flex: "1 1 100px", background: "rgba(20,30,20,0.5)", borderRadius: 4, padding: "8px 10px", border: "1px solid rgba(74,124,74,0.1)" }}>
                  <div style={{ fontSize: 11, color: "#8fa4b8", fontWeight: 600, marginBottom: 4 }}>Line {l.line}</div>
                  <div style={{ fontSize: 10, color: "#b8d4a8" }}>{l.avgKills.toFixed(1)} kills</div>
                  <div style={{ fontSize: 10, color: "#8a9a8a" }}>{l.avgAlive.toFixed(1)}/{params.numNodes} alive</div>
                  <div style={{ fontSize: 10, color: "#7a8a7a" }}>{l.avgRoundsFired.toFixed(0)} rds</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: "flex", gap: 5, marginBottom: 10, flexWrap: "wrap" }}>
          {[["defense", "Defense"], ["weapon", "Weapon"], ["sensors", "Sensors"], ["threat", "Threat"], ["environment", "Environment"]].map(([key, label]) => (
            <button key={key} onClick={() => setActiveTab(key)} style={tabStyle(key)}>{label}</button>
          ))}
        </div>

        <div style={{ background: "rgba(10,18,10,0.5)", borderRadius: 6, border: "1px solid rgba(74,124,74,0.15)", padding: 14, marginBottom: 14 }}>
          {paramSections[activeTab]}
        </div>

        <button onClick={runSim} disabled={running} style={{
          width: "100%", padding: "11px 0", fontSize: 12, fontFamily: "var(--mono)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.2em",
          background: running ? "rgba(74,124,74,0.2)" : "rgba(74,164,74,0.25)", color: running ? "#5a7a5a" : "#b8d4a8",
          border: `1px solid ${running ? "rgba(74,124,74,0.2)" : "rgba(74,164,74,0.4)"}`, borderRadius: 6, cursor: running ? "wait" : "pointer",
        }}>
          {running ? "⟳ Running..." : `▶ Run ${params.numTrials} Trials`}
        </button>

        {/* Analysis */}
        {s && (
          <div style={{ marginTop: 14, background: "rgba(10,18,10,0.5)", borderRadius: 6, border: "1px solid rgba(74,124,74,0.15)", padding: 14, fontSize: 11, lineHeight: 1.7, color: "#8fa8a0" }}>
            <div style={{ fontSize: 10, color: "#6b8f6b", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8, fontWeight: 700 }}>Engagement Analysis</div>
            <p style={{ margin: "0 0 8px" }}>
              <strong style={{ color: "#d4a4a4" }}>{params.numDrones * params.attackWaves} drones</strong> in {params.attackWaves} wave{params.attackWaves > 1 ? "s" : ""} attack a{" "}
              <strong style={{ color: "#b8d4a8" }}>{params.numLines}-deep × {params.numNodes}-wide</strong> defense ({s.totalNodes} total nodes, ${(s.totalSystemCost / 1000).toFixed(0)}k).
              Median kill rate: <strong style={{ color: s.medianKillRate > 0.8 ? "#6cd46c" : "#d4c44a" }}>{(s.medianKillRate * 100).toFixed(1)}%</strong>.
              Average <strong style={{ color: "#d4a4a4" }}>{s.avgDronesPenetrated.toFixed(1)}</strong> drones penetrate all lines.
            </p>
            <p style={{ margin: "0 0 8px" }}>
              Exchange ratio: <strong style={{ color: s.avgExchangeRatio > 20 ? "#6cd46c" : "#d4c44a" }}>{s.avgExchangeRatio.toFixed(0)}:1</strong> (including node losses at ${params.nodeCostUSD}/node).
              {s.avgNodeAttrition > 0 && <> Node attrition averages <strong style={{ color: s.avgNodeAttrition < 15 ? "#b8d4a8" : "#d4a44a" }}>{s.avgNodeAttrition.toFixed(1)}%</strong> — {
                s.avgNodeAttrition < 10 ? "sustainable, mule resupply can replace losses." :
                  s.avgNodeAttrition < 25 ? "significant but manageable with reserves." :
                    "heavy losses, the line degrades dangerously across waves."
              }</>}
            </p>
            {results.waveAvgs && results.waveAvgs.length > 1 && (
              <p style={{ margin: 0 }}>
                Wave 1 kill rate: <strong style={{ color: "#b8d4a8" }}>{(results.waveAvgs[0].avgKillRate * 100).toFixed(0)}%</strong>.
                {" "}Final wave kill rate: <strong style={{ color: results.waveAvgs[results.waveAvgs.length - 1].avgKillRate < results.waveAvgs[0].avgKillRate * 0.7 ? "#d46c4a" : "#b8d4a8" }}>
                  {(results.waveAvgs[results.waveAvgs.length - 1].avgKillRate * 100).toFixed(0)}%
                </strong>.
                {results.waveAvgs[results.waveAvgs.length - 1].avgKillRate < results.waveAvgs[0].avgKillRate * 0.8
                  ? " Significant degradation — the attacker's attrition strategy is working. More depth or reserves needed."
                  : " The line maintains effectiveness across waves — attrition is manageable."}
              </p>
            )}
          </div>
        )}

        <div style={{ marginTop: 14, fontSize: 9, color: "#3a5a3a", textAlign: "center" }}>
          v2 · Multi-line defense · Node attrition · Wind direction model · Wave degradation · Parameters notional
        </div>
      </div>
    </div>
  );
}
