<script>
  import { onMount } from 'svelte';
  import { DEFAULT_PARAMS, runSimulation } from './lib/simulation.js';
  import BattlefieldView from './components/BattlefieldView.svelte';
  import ResultsDashboard from './components/ResultsDashboard.svelte';
  import Histogram from './components/Histogram.svelte';
  import WaveDegradationChart from './components/WaveDegradationChart.svelte';
  import PerLineBreakdown from './components/PerLineBreakdown.svelte';
  import ParamPanel from './components/ParamPanel.svelte';
  import EngagementAnalysis from './components/EngagementAnalysis.svelte';


  let params = $state({ ...DEFAULT_PARAMS });
  let results = $state(null);
  let running = $state(false);

  function runSim() {
    running = true;
    setTimeout(() => {
      results = runSimulation(params);
      running = false;
    }, 50);
  }

  onMount(() => {
    runSim();
  });
</script>

<div class="run-panel">
  <label class="trials-slider">
    <span class="trials-label">Trials</span>
    <input type="range" min={100} max={2000} step={100} bind:value={params.numTrials} />
    <span class="trials-value">{params.numTrials}</span>
  </label>
  <button class="run-btn" onclick={runSim} disabled={running}>
    {running ? '⟳ Running...' : `▶ Run`}
  </button>
</div>

<div class="app">
  <!-- Header -->
  <div class="header">
    <div class="header-row">
      <div class="status-dot" class:running></div>
      <h1>Drone Defense Line Simulator v2</h1>
    </div>
    <div class="subtitle">
      Monte Carlo · Defense in depth · Node attrition · Wind dynamics · Multi-wave degradation
    </div>
  </div>

  <BattlefieldView {params} trialData={results} />

  <ResultsDashboard summary={results?.summary} {params} />

  <!-- Charts row -->
  <div class="charts-row">
    <div class="chart-card">
      <Histogram data={results?.killRateDistribution} width={320} height={100} bins={25} label="Kill Rate Distribution" />
    </div>
    <div class="chart-card">
      <WaveDegradationChart waveAvgs={results?.waveAvgs} totalNodes={params.numNodes * params.numLines} width={320} />
      {#if results?.waveAvgs && results.waveAvgs.length < 2}
        <div class="chart-hint">Set attack waves ≥ 2 to see degradation over time</div>
      {/if}
    </div>
  </div>

  <PerLineBreakdown lineAvgs={results?.lineAvgs} numNodes={params.numNodes} />

  <ParamPanel bind:params summary={results?.summary} />

  <EngagementAnalysis summary={results?.summary} {params} waveAvgs={results?.waveAvgs} />

  <div class="footer">
    v2 · Multi-line defense · Node attrition · Wind direction model · Wave degradation · Parameters notional
  </div>
</div>

<style>
  .app {
    max-width: 900px;
    margin: 0 auto;
  }

  .header {
    margin-bottom: 18px;
    border-bottom: 1px solid var(--border);
    padding-bottom: 12px;
  }
  .header-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 4px;
  }
  .status-dot {
    width: 8px;
    height: 8px;
    background: var(--accent-green);
    border-radius: 50%;
    box-shadow: 0 0 8px var(--accent-green);
  }
  .status-dot.running {
    background: var(--accent-orange);
    box-shadow: 0 0 8px var(--accent-orange);
  }
  h1 {
    font-size: 15px;
    font-weight: 700;
    color: var(--text-heading);
    margin: 0;
    letter-spacing: 0.15em;
    text-transform: uppercase;
  }
  .subtitle {
    font-size: 10px;
    color: var(--text-dim);
    margin-left: 18px;
  }

  .charts-row {
    display: flex;
    gap: 12px;
    margin-bottom: 16px;
    flex-wrap: wrap;
  }
  .chart-card {
    flex: 1 1 320px;
    background: var(--bg-surface);
    border-radius: 6px;
    border: 1px solid var(--border-subtle);
    padding: 12px;
  }
  .chart-hint {
    font-size: 10px;
    color: var(--text-dim);
    text-align: center;
    margin-top: 10px;
  }

  .run-panel {
    position: fixed;
    left: calc(50% + 470px);
    top: 50%;
    transform: translateY(-50%);
    width: 160px;
    padding: 14px;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
    z-index: 10;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  @media (max-width: 1200px) {
    .run-panel {
      left: auto;
      top: auto;
      right: 16px;
      bottom: 16px;
      transform: none;
      width: auto;
      flex-direction: row;
      align-items: end;
    }
  }

  .trials-slider {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 100%;
  }
  .trials-label {
    font-size: 10px;
    color: #8fa4b8;
    font-family: var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .trials-slider input[type='range'] {
    width: 100%;
    accent-color: #4a7c4a;
    height: 4px;
    cursor: pointer;
  }
  .trials-value {
    font-size: 12px;
    color: var(--text-value);
    font-family: var(--mono);
    font-weight: 600;
    text-align: center;
  }

  @media (max-width: 1200px) {
    .trials-slider {
      flex-direction: row;
      align-items: center;
      gap: 6px;
      width: auto;
    }
    .trials-value {
      min-width: 36px;
    }
  }

  .run-btn {
    padding: 9px 18px;
    font-size: 12px;
    font-family: var(--mono);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2em;
    background: rgba(74, 164, 74, 0.25);
    color: var(--text-heading);
    border: 1px solid rgba(74, 164, 74, 0.4);
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;
  }
  .run-btn:disabled {
    background: rgba(74, 124, 74, 0.2);
    color: var(--text-dim);
    border-color: rgba(74, 124, 74, 0.2);
    cursor: wait;
  }

  .footer {
    margin-top: 14px;
    font-size: 9px;
    color: #3a5a3a;
    text-align: center;
  }
</style>
