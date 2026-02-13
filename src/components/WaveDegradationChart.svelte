<script>
  let { waveAvgs = [], totalNodes = 0 } = $props();

  let width = $state(320);
  const h = 130;
  const pad = { l: 52, r: 100, t: 10, b: 25 };
  let plotW = $derived(width - pad.l - pad.r);
  let plotH = h - pad.t - pad.b;

  let n = $derived(waveAvgs.length);
  let xStep = $derived(plotW / (n - 1 || 1));

  let killRates = $derived(waveAvgs.map((w) => w.avgKillRate));
  let healthRates = $derived(waveAvgs.map((w) => w.avgNodeHealth / 100));

  function makePath(data) {
    return data.map((v, i) => `${i === 0 ? 'M' : 'L'}${pad.l + i * xStep},${pad.t + plotH * (1 - v)}`).join(' ');
  }

  let killPath = $derived(makePath(killRates));
  let healthPath = $derived(makePath(healthRates));

  const gridLines = [0, 0.25, 0.5, 0.75, 1];
</script>

{#if waveAvgs && waveAvgs.length >= 2}
  <div bind:clientWidth={width}>
    <div class="label" title="How kill rate and node survival change across successive attack waves">Wave-over-Wave Degradation</div>
    <svg width="100%" height={h} style="display:block">
      <!-- Grid -->
      {#each gridLines as v}
        <line x1={pad.l} y1={pad.t + plotH * (1 - v)} x2={pad.l + plotW} y2={pad.t + plotH * (1 - v)} stroke="rgba(var(--green-rgb), 0.15)" stroke-width="1" />
        <text x={pad.l - 10} y={pad.t + plotH * (1 - v) + 3} font-size="8" fill="var(--chart-grid-label)" font-family="var(--mono)" text-anchor="end">{(v * 100).toFixed(0)}%</text>
      {/each}

      <!-- Kill rate line -->
      <path d={killPath} fill="none" stroke="var(--accent-green)" stroke-width="2" />
      {#each killRates as v, i}
        <circle cx={pad.l + i * xStep} cy={pad.t + plotH * (1 - v)} r="3" fill="var(--accent-green)" />
      {/each}

      <!-- Node health line -->
      <path d={healthPath} fill="none" stroke="var(--chart-health)" stroke-width="2" stroke-dasharray="4,3" />
      {#each healthRates as v, i}
        <circle cx={pad.l + i * xStep} cy={pad.t + plotH * (1 - v)} r="3" fill="var(--chart-health)" />
      {/each}

      <!-- X labels -->
      {#each waveAvgs as w, i}
        <text x={pad.l + i * xStep} y={h - 4} font-size="8" fill="var(--text-dim)" font-family="var(--mono)" text-anchor="middle">W{w.wave}</text>
      {/each}

      <!-- Legend (right margin) -->
      <line x1={pad.l + plotW + 14} y1={pad.t + plotH / 2 - 6} x2={pad.l + plotW + 29} y2={pad.t + plotH / 2 - 6} stroke="var(--accent-green)" stroke-width="2" />
      <text x={pad.l + plotW + 33} y={pad.t + plotH / 2 - 3} font-size="8" fill="var(--text-label)" font-family="var(--mono)">Kill Rate<title>Percentage of drones destroyed in each wave</title></text>
      <line x1={pad.l + plotW + 14} y1={pad.t + plotH / 2 + 8} x2={pad.l + plotW + 29} y2={pad.t + plotH / 2 + 8} stroke="var(--chart-health)" stroke-width="2" stroke-dasharray="4,3" />
      <text x={pad.l + plotW + 33} y={pad.t + plotH / 2 + 11} font-size="8" fill="var(--text-label)" font-family="var(--mono)">Node Health<title>Percentage of defense nodes still operational after each wave</title></text>
    </svg>
  </div>
{/if}

<style>
  .label {
    font-size: 12px;
    color: var(--text-label);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-family: var(--mono);
    margin-bottom: 6px;
  }
</style>
