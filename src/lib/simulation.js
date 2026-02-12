export const DEFAULT_PARAMS = {
  // Defense line
  numNodes: 16,
  numLines: 1,
  lineSpacing: 200,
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
  waveCooldown: 60,
  attackFrontWidth: 1500,
  droneNodeKillProb: 0.15,

  // Environment
  windSpeed: 3,
  windDirection: 0,
  visibility: 1.0,
  ambientNoise: 0.3,

  // Simulation
  numTrials: 1000,
};

function avg(arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function pct(arr, p) {
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * p)];
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

function computeEnvironment(p) {
  const windRad = (p.windDirection * Math.PI) / 180;
  const headwindComponent = Math.cos(windRad);
  const crosswindComponent = Math.abs(Math.sin(windRad));

  const windAcousticPenalty = Math.max(0, 1 - p.windSpeed * 0.04 * (0.6 + 0.4 * crosswindComponent));
  const windDirectionAcousticBonus = 1 + headwindComponent * p.windSpeed * 0.015;
  const noisePenalty = Math.max(0, 1 - p.ambientNoise * 0.4);
  const effectiveAcousticProb = Math.min(1, p.acousticDetectionProb * windAcousticPenalty * windDirectionAcousticBonus * noisePenalty);
  const effectiveOpticalProb = p.opticalAcquireProb * p.visibility;
  const effectiveDetectionRange = p.nodeDetectionRange * windAcousticPenalty * windDirectionAcousticBonus * noisePenalty;

  const droneSpeedAdjust = -headwindComponent * p.windSpeed * 0.6;
  const effectiveDroneSpeed = Math.max(10, p.droneSpeed + droneSpeedAdjust);
  const crosswindDroneSpeedPenalty = 1 - crosswindComponent * p.windSpeed * 0.01;
  const crosswindAccuracyPenalty = 1 - crosswindComponent * p.windSpeed * 0.02;
  const finalDroneSpeed = effectiveDroneSpeed * crosswindDroneSpeedPenalty;

  return {
    effectiveAcousticProb,
    effectiveOpticalProb,
    effectiveDetectionRange,
    crosswindAccuracyPenalty,
    finalDroneSpeed,
  };
}

function runSingleTrial(p, env) {
  const allLines = [];
  const spacing = p.lineLength / (p.numNodes - 1 || 1);
  for (let line = 0; line < p.numLines; line++) {
    const nodes = [];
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

  for (let wave = 0; wave < p.attackWaves; wave++) {
    const drones = [];
    for (let d = 0; d < p.numDrones; d++) {
      const xPos =
        (p.lineLength - p.attackFrontWidth) / 2 +
        (p.attackFrontWidth / (p.numDrones - 1 || 1)) * d +
        (Math.random() - 0.5) * p.droneSpacing;
      drones.push({
        x: Math.max(0, Math.min(p.lineLength, xPos)),
        speed: env.finalDroneSpeed * (0.85 + Math.random() * 0.3),
        alive: true,
        killedAtLine: -1,
        engagedBy: [],
      });
    }

    totalDronesLaunched += drones.length;
    let waveKills = 0;
    let waveRounds = 0;
    let waveNodeLosses = 0;

    for (const drone of drones) {
      for (let lineIdx = 0; lineIdx < p.numLines; lineIdx++) {
        if (!drone.alive) break;

        const lineNodes = allLines[lineIdx];
        const engagingNodeIndices = [];

        for (let ni = 0; ni < lineNodes.length; ni++) {
          const node = lineNodes[ni];
          if (!node.alive || node.ammo <= 0) continue;

          const dist = Math.abs(drone.x - node.x);
          if (dist > env.effectiveDetectionRange) continue;

          if (Math.random() > env.effectiveAcousticProb) continue;

          const totalReactionTime = p.detectionTime + p.trackHandoffTime + p.opticalAcquireTime + p.weaponSlewFireTime;
          const closestApproach = Math.min(dist, p.nodeEffectiveRange);
          const timeInRange = (closestApproach * 2) / drone.speed;
          if (totalReactionTime > timeInRange + 1.5) continue;

          if (Math.random() > env.effectiveOpticalProb) continue;
          if (Math.random() > p.classificationAccuracy) continue;

          engagingNodeIndices.push(ni);
        }

        for (const ni of engagingNodeIndices) {
          if (!drone.alive) break;
          const node = lineNodes[ni];
          if (!node.alive || node.ammo <= 0) continue;

          const dist = Math.abs(drone.x - node.x);
          const rangeFactor = Math.max(0.3, 1 - (dist / p.nodeEffectiveRange) * 0.5);
          const adjustedPHit = p.singleRoundPHit * rangeFactor * p.visibility * env.crosswindAccuracyPenalty;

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
              break;
            }
          }
        }
      }

      if (drone.alive) {
        totalDronesPenetrated++;
      }
    }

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

  return {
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
  };
}

function aggregateTrials(results, p, env) {
  const killRates = results.map((r) => r.killRate);
  const roundsPerKill = results.filter((r) => r.roundsPerKill < Infinity).map((r) => r.roundsPerKill);
  const exchangeRatios = results.filter((r) => r.exchangeRatio > 0).map((r) => r.exchangeRatio);
  const nodeAttrition = results.map((r) => r.nodeAttritionPct);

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
      effectiveDroneSpeed: env.finalDroneSpeed,
    },
    killRateDistribution: killRates,
    waveAvgs,
    lineAvgs,
  };
}

export async function runSimulationAsync(params, onProgress) {
  const p = { ...params };
  const env = computeEnvironment(p);
  const results = [];
  let lastYield = performance.now();

  onProgress(0);

  for (let trial = 0; trial < p.numTrials; trial++) {
    results.push(runSingleTrial(p, env));

    if (trial % 64 === 0) {
      const now = performance.now();
      if (now - lastYield > 16) {
        onProgress(trial / p.numTrials);
        await nextFrame();
        lastYield = performance.now();
      }
    }
  }

  onProgress(1);
  return aggregateTrials(results, p, env);
}

export async function runArtificialDelayAsync(params, onProgress) {
  onProgress(0);
  let progress = 0;
  while (progress < 0.9) {
    const step = 0.05 + Math.random() * 0.15;
    progress = Math.min(0.9, progress + step);
    onProgress(progress);
    await new Promise((r) => setTimeout(r, 100 + Math.random() * 300));
  }
  const result = runSimulation(params);
  onProgress(1);
  return result;
}

export function runSimulation(params) {
  const p = { ...params };
  const env = computeEnvironment(p);
  const results = [];

  for (let trial = 0; trial < p.numTrials; trial++) {
    results.push(runSingleTrial(p, env));
  }

  return aggregateTrials(results, p, env);
}
