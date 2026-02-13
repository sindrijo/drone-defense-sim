<script>
  import { onMount } from 'svelte';
  import { DEFAULT_PARAMS, runSimulationAsync } from './lib/simulation.js';
  import BattlefieldView from './components/BattlefieldView.svelte';
  import ResultsDashboard from './components/ResultsDashboard.svelte';
  import Histogram from './components/Histogram.svelte';
  import WaveDegradationChart from './components/WaveDegradationChart.svelte';
  import PerLineBreakdown from './components/PerLineBreakdown.svelte';
  import ParamPanel from './components/ParamPanel.svelte';
  import EngagementAnalysis from './components/EngagementAnalysis.svelte';


  let params = $state({ ...DEFAULT_PARAMS });
  let results = $state.raw(null);
  let running = $state(false);
  let progress = $state(0);
  let abortController = null;
  let debug = new URLSearchParams(window.location.search).has('debug');

  const themes = [
    { id: 'default', label: 'Default' },
    { id: 'contrast', label: 'Contrast' },
    { id: 'amber', label: 'Amber' },
    { id: 'phosphor', label: 'Phosphor' },
    { id: 'slate', label: 'Slate' },
  ];
  const initialTheme = new URLSearchParams(window.location.search).get('theme') || 'default';
  let currentTheme = $state(initialTheme);
  if (initialTheme !== 'default') document.documentElement.dataset.theme = initialTheme;

  function setTheme(id) {
    currentTheme = id;
    if (id === 'default') {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = id;
    }
    const url = new URL(window.location);
    if (id === 'default') {
      url.searchParams.delete('theme');
    } else {
      url.searchParams.set('theme', id);
    }
    history.replaceState(null, '', url);
  }

  async function runSim() {
    abortController = new AbortController();
    running = true;
    progress = 0;
    try {
      const r = await runSimulationAsync(params, (p) => { progress = p; }, abortController.signal);
      if (r !== null) results = r;
    } catch (e) {
      console.error('Simulation failed:', e);
    } finally {
      abortController = null;
      running = false;
    }
  }

  onMount(() => {
    runSim();
  });
</script>

<div class="app">
  <!-- Header -->
  <div class="header">
    <div class="header-row">
      <div class="status-dot" class:running></div>
      <h1>Drone Defense Line Simulator</h1>
    </div>
    <div class="subtitle">
      <span title="Runs thousands of randomized trials to estimate statistical outcomes">Monte Carlo</span> · <span title="Multiple layered defense lines that drones must pass through sequentially">Defense in depth</span> · <span title="Defense nodes can be destroyed by drones, degrading capability over time">Node attrition</span> · <span title="Wind speed and direction affect drone approach speed and detection">Wind dynamics</span> · <span title="Successive attack waves face a weakened defense as nodes are lost">Multi-wave degradation</span>
    </div>
  </div>

  <ResultsDashboard summary={results?.summary} {params} />

  <!-- Charts row -->
  <div class="charts-row">
    <div class="chart-card">
      <Histogram data={results?.killRateDistribution} bins={25} label="Kill Rate Distribution" />
    </div>
    <div class="chart-card">
      <WaveDegradationChart waveAvgs={results?.waveAvgs} totalNodes={params.numNodes * params.numLines} />
      {#if results?.waveAvgs && results.waveAvgs.length < 2}
        <div class="chart-hint">Set attack waves ≥ 2 to see degradation over time</div>
      {/if}
    </div>
  </div>

  <PerLineBreakdown lineAvgs={results?.lineAvgs} numNodes={params.numNodes} />

  <div class="params-row">
    <ParamPanel bind:params summary={results?.summary} />
    <div class="run-panel">
      <label class="trials-slider">
        <span class="trials-label">Trials</span>
        <input type="range" min={100} max={200000} step={100} bind:value={params.numTrials} />
        <span class="trials-value">{params.numTrials}</span>
      </label>
      <button class="run-btn" class:running onclick={() => running ? abortController?.abort() : runSim()}
        style="--progress: {progress}">
        {running ? '■ Stop' : '▶ Run'}
      </button>
    </div>
  </div>

  <BattlefieldView {params} trialData={results} />

  <EngagementAnalysis summary={results?.summary} {params} waveAvgs={results?.waveAvgs} />

  {#if debug}
  <details class="debug-panel">
    <summary class="debug-title">Debug</summary>
    <div class="debug-section">
      <div class="debug-label">Theme</div>
      <div class="theme-buttons">
        {#each themes as t}
          <button class="theme-btn" class:active={currentTheme === t.id}
            onclick={() => setTheme(t.id)}>{t.label}</button>
        {/each}
      </div>
    </div>
  </details>
  {/if}

  <div class="footer">
    vibecoded with claude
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
    font-size: 12px;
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
    display: flex;
    flex-direction: column;
  }
  .chart-hint {
    font-size: 12px;
    color: var(--text-dim);
    text-align: center;
    margin-top: 10px;
  }

  .params-row {
    display: flex;
    gap: 12px;
    margin-bottom: 16px;
  }

  .run-panel {
    flex: 0 0 140px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
    align-self: stretch;
  }

  .trials-slider {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .trials-label {
    font-size: 12px;
    color: var(--accent-blue);
    font-family: var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .trials-slider input[type='range'] {
    width: 100%;
    accent-color: var(--node-active);
    height: 4px;
    cursor: pointer;
  }
  .trials-value {
    font-size: 14px;
    color: var(--text-value);
    font-family: var(--mono);
    font-weight: 600;
    text-align: center;
  }

  .run-btn {
    margin-top: auto;
    position: relative;
    overflow: hidden;
    padding: 9px 18px;
    font-size: 14px;
    font-family: var(--mono);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2em;
    background: rgba(var(--green-bright-rgb), 0.25);
    color: var(--text-heading);
    border: 1px solid rgba(var(--green-bright-rgb), 0.4);
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;
  }
  .run-btn.running {
    color: var(--text-heading);
    border-color: rgba(var(--amber-rgb), 0.4);
    cursor: pointer;
    background:
      linear-gradient(90deg, rgba(var(--amber-rgb), 0.45) 0%, rgba(var(--amber-rgb), 0.45) 100%)
      no-repeat left / calc(var(--progress) * 100%) 100%,
      rgba(var(--amber-rgb), 0.15);
    transition: background-size 0.15s ease-out;
  }

  .debug-panel {
    margin-top: 16px;
    padding: 10px 14px;
    background: rgba(30, 20, 20, 0.5);
    border: 1px solid rgba(120, 80, 80, 0.3);
    border-radius: 6px;
    font-size: 12px;
    font-family: var(--mono);
    color: #9a7a7a;
  }
  .debug-title {
    cursor: pointer;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-size: 11px;
    color: #8a6a6a;
  }
  .debug-section {
    margin-top: 10px;
  }
  .debug-label {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: #8a6a6a;
    margin-bottom: 6px;
  }
  .theme-buttons {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  .theme-btn {
    padding: 3px 10px;
    font-size: 11px;
    font-family: var(--mono);
    background: rgba(60, 40, 40, 0.5);
    color: #9a7a7a;
    border: 1px solid rgba(120, 80, 80, 0.25);
    border-radius: 10px;
    cursor: pointer;
  }
  .theme-btn:hover {
    background: rgba(80, 50, 50, 0.6);
    color: #b89a9a;
  }
  .theme-btn.active {
    background: rgba(120, 70, 70, 0.5);
    color: #d4a8a8;
    border-color: rgba(160, 100, 100, 0.5);
  }

  .footer {
    margin-top: 14px;
    font-size: 11px;
    color: var(--text-footer);
    text-align: center;
  }
</style>
