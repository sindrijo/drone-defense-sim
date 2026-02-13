<script>
  import StatBox from './StatBox.svelte';

  let { summary, params } = $props();
</script>

{#if summary}
  {@const s = summary}
  <div class="grid">
    <StatBox
      label="Kill Rate"
      value={(s.avgKillRate * 100).toFixed(1)}
      unit="%"
      color={s.avgKillRate > 0.8 ? 'var(--accent-green-bright)' : s.avgKillRate > 0.5 ? 'var(--accent-yellow)' : 'var(--accent-red)'}
      subtext={`P10: ${(s.p10KillRate * 100).toFixed(0)}% — P90: ${(s.p90KillRate * 100).toFixed(0)}%`}
      tooltip="Percentage of incoming drones destroyed across all waves (P10/P90 = 10th/90th percentile)"
    />
    <StatBox
      label="Zero Leak"
      value={(s.zeroLeakRate * 100).toFixed(0)}
      unit="%"
      color={s.zeroLeakRate > 0.7 ? 'var(--accent-green-bright)' : s.zeroLeakRate > 0.3 ? 'var(--accent-yellow)' : 'var(--accent-red)'}
      subtext={`${s.zeroLeakTrials}/${params.numTrials} trials`}
      tooltip="Fraction of trials where zero drones penetrated all defense lines"
    />
    <StatBox
      label="Avg Penetrated"
      value={s.avgDronesPenetrated.toFixed(1)}
      color="var(--accent-red-soft)"
      subtext={`of ${params.numDrones * params.attackWaves} total`}
      tooltip="Mean number of drones that passed through every defense line"
    />
    <StatBox
      label="Rds / Kill"
      value={s.avgRoundsPerKill < 999 ? s.avgRoundsPerKill.toFixed(0) : '—'}
      color="var(--text-heading)"
      subtext={`$${s.costPerKillAmmo < 999 ? s.costPerKillAmmo.toFixed(2) : '—'}/kill`}
      tooltip="Average rounds of ammunition fired per drone killed"
    />
    <StatBox
      label="Exchange Ratio"
      value={s.avgExchangeRatio > 0 ? s.avgExchangeRatio.toFixed(0) : '—'}
      unit=":1"
      color={s.avgExchangeRatio > 20 ? 'var(--accent-green-bright)' : 'var(--text-heading)'}
      subtext="Incl. node losses"
      tooltip="Cost-efficiency ratio: value of enemy drones destroyed per dollar of friendly losses (nodes + ammo)"
    />
    <StatBox
      label="Node Attrition"
      value={s.avgNodeAttrition.toFixed(1)}
      unit="%"
      color={s.avgNodeAttrition < 10 ? 'var(--accent-green-bright)' : s.avgNodeAttrition < 30 ? 'var(--accent-yellow)' : 'var(--accent-red)'}
      subtext={`${s.avgNodesDestroyed.toFixed(1)} of ${s.totalNodes} destroyed`}
      tooltip="Percentage of defense nodes destroyed by drone counter-attacks"
    />
    <StatBox
      label="System Cost"
      value={`$${(s.totalSystemCost / 1000).toFixed(0)}k`}
      color="var(--accent-blue)"
      subtext={`${params.numLines}×${params.numNodes} = ${s.totalNodes} nodes`}
      tooltip="Total hardware cost of all deployed defense nodes"
    />
    <StatBox
      label="Ammo Used"
      value={s.avgAmmoExpended.toFixed(1)}
      unit="%"
      color={s.avgAmmoExpended < 30 ? 'var(--accent-green-bright)' : s.avgAmmoExpended < 60 ? 'var(--accent-yellow)' : 'var(--accent-red)'}
      tooltip="Percentage of total ammunition capacity expended across all nodes"
    />
  </div>
{/if}

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 7px;
    margin-bottom: 16px;
  }
</style>
