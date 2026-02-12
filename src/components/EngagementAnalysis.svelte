<script>
  let { summary, params, waveAvgs = [] } = $props();
</script>

{#if summary}
  {@const s = summary}
  <div class="analysis">
    <div class="title">Engagement Analysis</div>
    <p>
      <strong class="red">{params.numDrones * params.attackWaves} drones</strong> in {params.attackWaves} wave{params.attackWaves > 1 ? 's' : ''} attack a{' '}
      <strong class="green">{params.numLines}-deep × {params.numNodes}-wide</strong> defense ({s.totalNodes} total nodes, ${(s.totalSystemCost / 1000).toFixed(0)}k).
      Median kill rate: <strong class={s.medianKillRate > 0.8 ? 'bright' : 'yellow'}>{(s.medianKillRate * 100).toFixed(1)}%</strong>.
      Average <strong class="red">{s.avgDronesPenetrated.toFixed(1)}</strong> drones penetrate all lines.
    </p>
    <p>
      Exchange ratio: <strong class={s.avgExchangeRatio > 20 ? 'bright' : 'yellow'}>{s.avgExchangeRatio.toFixed(0)}:1</strong> (including node losses at ${params.nodeCostUSD}/node).
      {#if s.avgNodeAttrition > 0}
        Node attrition averages <strong class={s.avgNodeAttrition < 15 ? 'green' : 'orange'}>{s.avgNodeAttrition.toFixed(1)}%</strong> —
        {#if s.avgNodeAttrition < 10}
          sustainable, mule resupply can replace losses.
        {:else if s.avgNodeAttrition < 25}
          significant but manageable with reserves.
        {:else}
          heavy losses, the line degrades dangerously across waves.
        {/if}
      {/if}
    </p>
    {#if waveAvgs && waveAvgs.length > 1}
      <p>
        Wave 1 kill rate: <strong class="green">{(waveAvgs[0].avgKillRate * 100).toFixed(0)}%</strong>.
        Final wave kill rate: <strong class={waveAvgs[waveAvgs.length - 1].avgKillRate < waveAvgs[0].avgKillRate * 0.7 ? 'hot-red' : 'green'}>
          {(waveAvgs[waveAvgs.length - 1].avgKillRate * 100).toFixed(0)}%
        </strong>.
        {#if waveAvgs[waveAvgs.length - 1].avgKillRate < waveAvgs[0].avgKillRate * 0.8}
          Significant degradation — the attacker's attrition strategy is working. More depth or reserves needed.
        {:else}
          The line maintains effectiveness across waves — attrition is manageable.
        {/if}
      </p>
    {/if}
  </div>
{/if}

<style>
  .analysis {
    margin-top: 14px;
    background: var(--bg-surface);
    border-radius: 6px;
    border: 1px solid var(--border-subtle);
    padding: 14px;
    font-size: 11px;
    line-height: 1.7;
    color: var(--text-muted);
  }
  .title {
    font-size: 10px;
    color: var(--text-label);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    margin-bottom: 8px;
    font-weight: 700;
  }
  p {
    margin: 0 0 8px;
  }
  p:last-child {
    margin-bottom: 0;
  }
  strong.red { color: var(--accent-red-soft); }
  strong.green { color: var(--text-heading); }
  strong.bright { color: var(--accent-green-bright); }
  strong.yellow { color: var(--accent-yellow); }
  strong.orange { color: var(--accent-orange); }
  strong.hot-red { color: var(--accent-red); }
</style>
