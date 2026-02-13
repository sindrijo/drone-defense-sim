<script>
  let { data = [], height = 100, bins = 20, label = '' } = $props();

  let width = $state(320);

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

  let barW = $derived((width - 40) / bins);
</script>

{#if histogram}
  <div bind:clientWidth={width}>
    <div class="label">{label}</div>
    <svg width="100%" {height} style="display:block">
      {#each histogram.counts as count, i}
        {@const barH = histogram.maxCount > 0 ? (count / histogram.maxCount) * (height - 30) : 0}
        <rect
          x={30 + i * barW}
          y={height - 20 - barH}
          width={Math.max(barW - 1, 1)}
          height={barH}
          fill="rgba(74,164,74,{0.4 + (count / histogram.maxCount) * 0.6})"
          rx="1"
        />
      {/each}
      <line x1="30" y1={height - 20} x2={30 + bins * barW} y2={height - 20} stroke="rgba(74,124,74,0.3)" stroke-width="1" />
      <text x="30" y={height - 4} font-size="10" fill="#5a7a5a" font-family="var(--mono)">
        {(histogram.min * 100).toFixed(0)}%
      </text>
      <text x={30 + bins * barW} y={height - 4} font-size="10" fill="#5a7a5a" font-family="var(--mono)" text-anchor="end">
        {(histogram.max * 100).toFixed(0)}%
      </text>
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
