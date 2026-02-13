<script>
  let { data = [], bins = 20, label = '' } = $props();

  let width = $state(320);
  let height = $state(100);

  let histogram = $derived.by(() => {
    if (!data || data.length === 0) return null;
    let min = Infinity, max = -Infinity;
    for (const v of data) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const range = max - min || 1;
    const binWidth = range / bins;
    const counts = new Array(bins).fill(0);
    for (const v of data) {
      const idx = Math.min(Math.floor((v - min) / binWidth), bins - 1);
      counts[idx]++;
    }
    const maxCount = Math.max(...counts);
    return { counts, maxCount, min, max };
  });

  const padLeft = 45;
  const padBottom = 20;
  const padTop = 10;
  let barW = $derived((width - padLeft - 10) / bins);
  let chartH = $derived(height - padTop - padBottom);

  let ticks = $derived.by(() => {
    if (!histogram || histogram.maxCount <= 0) return [];
    const max = histogram.maxCount;
    const rough = max / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const nice = [1, 2, 5, 10].find(n => n * mag >= rough) * mag;
    const result = [];
    for (let v = 0; v <= max; v += nice) result.push(v);
    if (result[result.length - 1] < max) result.push(result[result.length - 1] + nice);
    return result;
  });

  let tickMax = $derived(ticks.length > 0 ? ticks[ticks.length - 1] : 1);
</script>

{#if histogram}
  <div class="wrapper" bind:clientWidth={width}>
    <div class="label" title="Distribution of kill rates across all simulation trials">{label}</div>
    <div class="svg-wrap" bind:clientHeight={height}>
    <svg width="100%" height="100%" style="display:block">
      <!-- Y-axis label -->
      <text
        x="12" y={padTop + chartH / 2}
        font-size="10" fill="var(--text-dim)" font-family="var(--mono)"
        text-anchor="middle"
        transform="rotate(-90, 12, {padTop + chartH / 2})"
      >Trials<title>Number of simulation trials in each bin</title></text>

      <!-- Y-axis ticks and grid lines -->
      {#each ticks as tick}
        {@const y = padTop + chartH - (tick / tickMax) * chartH}
        <line x1={padLeft} y1={y} x2={padLeft + bins * barW} y2={y} stroke="rgba(var(--green-rgb), 0.15)" stroke-width="1" />
        <text x={padLeft - 4} y={y + 3} font-size="10" fill="var(--text-dim)" font-family="var(--mono)" text-anchor="end">
          {tick}
        </text>
      {/each}

      <!-- Bars -->
      {#each histogram.counts as count, i}
        {@const barH = tickMax > 0 ? (count / tickMax) * chartH : 0}
        <rect
          x={padLeft + i * barW}
          y={padTop + chartH - barH}
          width={Math.max(barW - 1, 1)}
          height={barH}
          fill="rgba(var(--green-bright-rgb),{0.4 + (count / histogram.maxCount) * 0.6})"
          rx="1"
        />
      {/each}

      <!-- X-axis baseline -->
      <line x1={padLeft} y1={padTop + chartH} x2={padLeft + bins * barW} y2={padTop + chartH} stroke="rgba(var(--green-rgb), 0.3)" stroke-width="1" />
      <text x={padLeft} y={height - 4} font-size="10" fill="var(--text-dim)" font-family="var(--mono)">
        {(histogram.min * 100).toFixed(0)}%
      </text>
      <text x={padLeft + bins * barW} y={height - 4} font-size="10" fill="var(--text-dim)" font-family="var(--mono)" text-anchor="end">
        {(histogram.max * 100).toFixed(0)}%
      </text>
    </svg>
    </div>
  </div>
{/if}

<style>
  .wrapper {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .svg-wrap {
    flex: 1;
    min-height: 0;
  }
  .label {
    font-size: 12px;
    color: var(--text-label);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-family: var(--mono);
    margin-bottom: 6px;
  }
</style>
