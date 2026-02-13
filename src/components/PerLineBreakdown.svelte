<script>
  let { lineAvgs = [], numNodes } = $props();
</script>

{#if lineAvgs && lineAvgs.length > 1}
  <div class="breakdown">
    <div class="title">Per-Line Breakdown</div>
    <div class="cards">
      {#each lineAvgs as l}
        <div class="card">
          <div class="line-label">Line {l.line}</div>
          <div class="kills" title="Average drones killed by this defense line per trial">{l.avgKills.toFixed(1)} kills</div>
          <div class="alive" title="Average nodes still operational after all waves">{l.avgAlive.toFixed(1)}/{numNodes} alive</div>
          <div class="rounds" title="Average rounds of ammunition fired by this line">{l.avgRoundsFired.toFixed(0)} rds</div>
        </div>
      {/each}
    </div>
  </div>
{/if}

<style>
  .breakdown {
    margin-bottom: 16px;
    background: var(--bg-surface);
    border-radius: 6px;
    border: 1px solid var(--border-subtle);
    padding: 12px;
  }
  .title {
    font-size: 12px;
    color: var(--text-label);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    margin-bottom: 8px;
  }
  .cards {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .card {
    flex: 1 1 100px;
    background: rgba(var(--bg-card-rgb), 0.5);
    border-radius: 4px;
    padding: 8px 10px;
    border: 1px solid var(--border-faint);
  }
  .line-label {
    font-size: 13px;
    color: var(--accent-blue);
    font-weight: 600;
    margin-bottom: 4px;
  }
  .kills {
    font-size: 12px;
    color: var(--text-heading);
  }
  .alive {
    font-size: 12px;
    color: var(--text-muted);
  }
  .rounds {
    font-size: 12px;
    color: var(--text-dim);
  }
</style>
