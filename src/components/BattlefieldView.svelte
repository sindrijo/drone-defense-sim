<script>
  let { params, trialData = null } = $props();

  let containerWidth = $state(700);
  let svgWidth = $derived(containerWidth);
  const topPad = 30;
  const botPad = 30;
  const margin = 30;

  let spacing = $derived(params.lineLength / (params.numNodes - 1 || 1));
  let scale = $derived((svgWidth - margin * 2) / params.lineLength);
  let lineGap = $derived(params.lineSpacing * scale);
  let height = $derived(Math.max(topPad + botPad + (params.numLines - 1) * lineGap + 60, 200));
  let trial = $derived(trialData?.sampleTrial);

  function lineY(lineIdx) {
    return topPad + 40 + lineIdx * lineGap;
  }
  function staggerOffset(lineIdx) {
    return lineIdx % 2 === 1 ? spacing * 0.5 * scale : 0;
  }
</script>

<div class="battlefield" bind:clientWidth={containerWidth}>
  <div class="title">
    Defense in Depth — {params.numLines} line{params.numLines > 1 ? 's' : ''} × {params.numNodes} nodes
  </div>
  <svg width={svgWidth} {height} class="svg">
    <!-- Drone approach -->
    <text x={svgWidth / 2} y="14" font-size="10" fill="var(--node-destroyed-stroke)" font-family="var(--mono)" text-anchor="middle">← DRONE APPROACH →</text>

    <!-- Defense lines -->
    {#each Array(params.numLines) as _, lineIdx}
      {@const y = lineY(lineIdx)}
      {@const offset = staggerOffset(lineIdx)}
      {@const lineStats = trial?.nodeLineStats?.[lineIdx]}

      <line x1={margin} y1={y} x2={svgWidth - margin} y2={y} stroke="rgba(var(--green-rgb), 0.2)" stroke-width="1" stroke-dasharray="4,4"><title>Defense line position</title></line>
      <text x="8" y={y + 4} font-size="9" fill="var(--node-active)" font-family="var(--mono)">L{lineIdx + 1}</text>

      {#each Array(params.numNodes) as _, i}
        {@const x = margin + offset + i * spacing * scale}
        {#if x <= svgWidth - margin}
          {@const killed = trial && lineIdx < trial.nodeLineStats.length && i >= trial.nodeLineStats[lineIdx].alive}
          <circle cx={x} cy={y} r={params.nodeDetectionRange * scale} fill="none" stroke="rgba(var(--amber-rgb), 0.25)" stroke-width="0.5" stroke-dasharray="3,3"><title>Acoustic detection range</title></circle>
          <circle cx={x} cy={y} r={params.nodeEffectiveRange * scale} fill="rgba(var(--green-rgb), 0.04)" stroke="var(--weapon-range-stroke)" stroke-width="0.5"><title>Weapon effective range</title></circle>
          <rect x={x - 2.5} y={y - 2.5} width="5" height="5" fill={killed ? 'var(--node-destroyed)' : 'var(--node-active)'} rx="1" stroke={killed ? 'var(--node-destroyed-stroke)' : 'var(--node-active-stroke)'} stroke-width="0.7"><title>{killed ? 'Destroyed defense node' : 'Active defense node'}</title></rect>
        {/if}
      {/each}
    {/each}

    <!-- Drone indicators -->
    {#if trial}
      {#each Array(Math.min(params.numDrones, 30)) as _, i}
        {@const xPos = (params.lineLength - params.attackFrontWidth) / 2 + (params.attackFrontWidth / (params.numDrones - 1 || 1)) * i}
        {@const x = margin + Math.max(0, Math.min(params.lineLength, xPos)) * scale}
        {@const killed = i < (trial.waveResults[0]?.dronesKilled ?? 0)}
        {#if killed}
          <g><title>Destroyed drone</title>
          <line x1={x - 3} y1={topPad - 2} x2={x + 3} y2={topPad + 4} stroke="var(--drone-destroyed)" stroke-width="1.2" />
          <line x1={x + 3} y1={topPad - 2} x2={x - 3} y2={topPad + 4} stroke="var(--drone-destroyed)" stroke-width="1.2" />
          </g>
        {:else}
          <polygon points="{x},{topPad - 4} {x + 4},{topPad + 2} {x - 4},{topPad + 2}" fill="var(--drone-live)" stroke="var(--drone-live-stroke)" stroke-width="0.5"><title>Live drone — penetrated defenses</title></polygon>
        {/if}
      {/each}
    {/if}

    <!-- Scale -->
    <line x1={margin} y1={height - 12} x2={margin + 100 * scale} y2={height - 12} stroke="var(--node-active)" stroke-width="1" />
    <text x={margin} y={height - 16} font-size="9" fill="var(--node-active)" font-family="var(--mono)">100m</text>
  </svg>
</div>

<style>
  .battlefield {
    margin-bottom: 16px;
  }
  .title {
    font-size: 12px;
    color: var(--text-label);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-family: var(--mono);
    margin-bottom: 6px;
  }
  .svg {
    background: rgba(var(--bg-surface-rgb), 0.6);
    border-radius: 6px;
    border: 1px solid rgba(var(--green-rgb), 0.2);
    display: block;
  }
</style>
