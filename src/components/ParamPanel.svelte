<script>
  import ParamSlider from './ParamSlider.svelte';
  import WindIndicator from './WindIndicator.svelte';
  import ReorderableList from './ReorderableList.svelte';

  let { params = $bindable(), summary = null } = $props();
  let activeTab = $state('defense');

  const tabs = [
    ['defense', 'Defense'],
    ['weapon', 'Weapon'],
    ['sensors', 'Sensors'],
    ['threat', 'Threat'],
    ['environment', 'Environment'],
  ];

  const defenseSliders = [
    { key: 'numLines', label: 'Defense Lines', param: 'numLines', min: 1, max: 5, step: 1, unit: 'x', description: 'Number of staggered defense lines with overlapping coverage' },
    { key: 'numNodes', label: 'Nodes per Line', param: 'numNodes', min: 4, max: 32, step: 1, unit: 'x', description: 'Number of defense nodes in each line' },
    { key: 'lineLength', label: 'Line Length', param: 'lineLength', min: 500, max: 5000, step: 100, unit: 'm', description: 'Total lateral extent of each defense line' },
    { key: 'lineSpacing', label: 'Line Spacing', param: 'lineSpacing', min: 10, max: 500, step: 10, unit: 'm', description: 'Distance between defense lines' },
    { key: 'nodeDetectionRange', label: 'Detection Range', param: 'nodeDetectionRange', min: 10, max: 600, step: 5, unit: 'm', description: 'Acoustic sensor detection radius per node' },
    { key: 'nodeEffectiveRange', label: 'Effective Range', param: 'nodeEffectiveRange', min: 10, max: 250, step: 5, unit: 'm', description: 'Max range at which a node can engage a drone' },
    { key: 'nodeCostUSD', label: 'Node Cost', param: 'nodeCostUSD', min: 1000, max: 10000, step: 250, unit: '$', description: 'Unit cost of one defense node' },
  ];

  const weaponSliders = [
    { key: 'roundsPerBurst', label: 'Rounds per Burst', param: 'roundsPerBurst', min: 3, max: 25, step: 1, unit: 'x', description: 'Rounds fired per engagement burst' },
    { key: 'singleRoundPHit', label: 'P(Hit) per Round', param: 'singleRoundPHit', min: 0.05, max: 0.40, step: 0.01, unit: '%', description: 'Probability a single round hits the target' },
    { key: 'ammoCapacity', label: 'Ammo Capacity', param: 'ammoCapacity', min: 50, max: 1000, step: 50, unit: 'rds', description: 'Total ammunition per node' },
    { key: 'ammoPerRound', label: 'Ammo Cost', param: 'ammoPerRound', min: 0.03, max: 0.30, step: 0.01, unit: '$/rd', description: 'Cost per round of ammunition' },
  ];

  const sensorsSliders = [
    { key: 'acousticDetectionProb', label: 'Acoustic Detection', param: 'acousticDetectionProb', min: 0.5, max: 1.0, step: 0.01, unit: '%', description: 'Base probability of acoustic array detecting a drone' },
    { key: 'opticalAcquireProb', label: 'Optical Acquire', param: 'opticalAcquireProb', min: 0.4, max: 1.0, step: 0.01, unit: '%', description: 'Probability of optically acquiring a detected target' },
    { key: 'classificationAccuracy', label: 'Classification', param: 'classificationAccuracy', min: 0.5, max: 1.0, step: 0.01, unit: '%', description: 'Accuracy of friend-or-foe classification' },
    { key: 'falsePositiveRate', label: 'False Positive Rate', param: 'falsePositiveRate', min: 0.0, max: 0.15, step: 0.01, unit: '%', description: 'Rate of false target classifications wasting engagement time' },
    { key: 'detectionTime', label: 'Detection Time', param: 'detectionTime', min: 0.1, max: 1.0, step: 0.05, unit: 's', description: 'Time for acoustic array to register a target' },
    { key: 'trackHandoffTime', label: 'Track Handoff', param: 'trackHandoffTime', min: 0.3, max: 3.0, step: 0.1, unit: 's', description: 'Time to hand off track from acoustic to optical sensor' },
    { key: 'opticalAcquireTime', label: 'Optical Acquire Time', param: 'opticalAcquireTime', min: 0.2, max: 2.0, step: 0.1, unit: 's', description: 'Time for optical/IR sensor to lock onto target' },
    { key: 'weaponSlewFireTime', label: 'Weapon Slew+Fire', param: 'weaponSlewFireTime', min: 0.1, max: 1.5, step: 0.1, unit: 's', description: 'Time for weapon to slew to target and fire a burst' },
  ];

  const threatSliders = [
    { key: 'numDrones', label: 'Drones per Wave', param: 'numDrones', min: 1, max: 40, step: 1, unit: 'x', description: 'Number of attacking drones in each wave' },
    { key: 'attackWaves', label: 'Attack Waves', param: 'attackWaves', min: 1, max: 10, step: 1, unit: 'x', description: 'Number of successive attack waves' },
    { key: 'droneSpeed', label: 'Drone Speed', param: 'droneSpeed', min: 15, max: 80, step: 5, unit: 'm/s', description: 'Base FPV drone approach speed before wind' },
    { key: 'attackFrontWidth', label: 'Attack Front Width', param: 'attackFrontWidth', min: 200, max: 4000, step: 100, unit: 'm', description: 'Lateral spread of the drone attack formation' },
    { key: 'droneCostUSD', label: 'Drone Cost', param: 'droneCostUSD', min: 200, max: 2000, step: 50, unit: '$', description: 'Unit cost of one attacking drone' },
    { key: 'droneNodeKillProb', label: 'P(Drone kills node)', param: 'droneNodeKillProb', min: 0.0, max: 0.50, step: 0.01, unit: '%', description: 'Probability a leaking drone destroys a nearby node' },
  ];

  const environmentSliders = [
    { key: 'windSpeed', label: 'Wind Speed', param: 'windSpeed', min: 0, max: 15, step: 1, unit: 'm/s', description: 'Wind speed affecting drone velocity and accuracy' },
    { key: 'windDirection', label: 'Wind Direction', param: 'windDirection', min: 0, max: 360, step: 15, unit: '°', description: '0°=headwind (into drones), 90°=crosswind, 180°=tailwind' },
    { key: 'visibility', label: 'Visibility', param: 'visibility', min: 0.2, max: 1.0, step: 0.05, unit: '%', description: 'Multiplier on optical acquire and hit probability' },
    { key: 'ambientNoise', label: 'Ambient Noise', param: 'ambientNoise', min: 0.0, max: 0.9, step: 0.05, unit: '%', description: 'Reduces acoustic detection probability' },
  ];
</script>

<div class="param-panel">
<div class="tabs">
  {#each tabs as [key, label]}
    <button class="tab" class:active={activeTab === key} onclick={() => (activeTab = key)}>
      {label}
    </button>
  {/each}
</div>

<div class="panel">
  {#if activeTab === 'defense'}
    <ReorderableList items={defenseSliders}>
      {#snippet row(item)}
        <ParamSlider label={item.label} bind:value={params[item.param]}
          min={item.min} max={item.max} step={item.step}
          unit={item.unit} description={item.description} />
      {/snippet}
    </ReorderableList>
  {:else if activeTab === 'weapon'}
    <ReorderableList items={weaponSliders}>
      {#snippet row(item)}
        <ParamSlider label={item.label} bind:value={params[item.param]}
          min={item.min} max={item.max} step={item.step}
          unit={item.unit} description={item.description} />
      {/snippet}
    </ReorderableList>
  {:else if activeTab === 'sensors'}
    <ReorderableList items={sensorsSliders}>
      {#snippet row(item)}
        <ParamSlider label={item.label} bind:value={params[item.param]}
          min={item.min} max={item.max} step={item.step}
          unit={item.unit} description={item.description} />
      {/snippet}
    </ReorderableList>
  {:else if activeTab === 'threat'}
    <ReorderableList items={threatSliders}>
      {#snippet row(item)}
        <ParamSlider label={item.label} bind:value={params[item.param]}
          min={item.min} max={item.max} step={item.step}
          unit={item.unit} description={item.description} />
      {/snippet}
    </ReorderableList>
  {:else if activeTab === 'environment'}
    <WindIndicator speed={params.windSpeed} direction={params.windDirection} />
    <ReorderableList items={environmentSliders}>
      {#snippet row(item)}
        <ParamSlider label={item.label} bind:value={params[item.param]}
          min={item.min} max={item.max} step={item.step}
          unit={item.unit} description={item.description} />
      {/snippet}
    </ReorderableList>
    {#if summary}
      <div class="wind-note">
        Effective drone speed after wind: <strong>{summary.effectiveDroneSpeed.toFixed(1)} m/s</strong>
        {#if summary.effectiveDroneSpeed < params.droneSpeed}
          (headwind slowing)
        {:else if summary.effectiveDroneSpeed > params.droneSpeed}
          (tailwind boosting)
        {/if}
      </div>
    {/if}
  {/if}
</div>
</div>

<style>
  .param-panel {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    gap: 10px;
  }
  .tabs {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex-shrink: 0;
  }
  .tab {
    padding: 5px 10px;
    text-align: left;
    font-size: 12px;
    font-family: var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    background: transparent;
    color: var(--text-dim);
    border: 1px solid transparent;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.15s;
  }
  .tab.active {
    background: rgba(var(--green-rgb), 0.3);
    color: var(--text-heading);
    border-color: rgba(var(--green-rgb), 0.4);
  }
  .panel {
    flex: 1 1 auto;
    min-width: 0;
    background: var(--bg-surface);
    border-radius: 6px;
    border: 1px solid var(--border-subtle);
    padding: 14px;
  }
  .wind-note {
    margin-top: 8px;
    padding: 8px 10px;
    background: rgba(var(--bg-card-rgb), 0.4);
    border-radius: 4px;
    font-size: 12px;
    color: var(--text-muted);
  }
  .wind-note strong {
    color: var(--text-heading);
  }
</style>
