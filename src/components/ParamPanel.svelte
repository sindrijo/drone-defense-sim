<script>
  import ParamSlider from './ParamSlider.svelte';
  import WindIndicator from './WindIndicator.svelte';

  let { params = $bindable(), summary = null } = $props();
  let activeTab = $state('defense');

  const tabs = [
    ['defense', 'Defense'],
    ['weapon', 'Weapon'],
    ['sensors', 'Sensors'],
    ['threat', 'Threat'],
    ['environment', 'Environment'],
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
    <ParamSlider label="Nodes per Line" bind:value={params.numNodes} min={4} max={32} step={1} unit="x" description="Number of defense nodes in each line" />
    <ParamSlider label="Line Spacing" bind:value={params.lineSpacing} min={50} max={500} step={25} unit="m" description="Distance between defense lines" />
    <ParamSlider label="Line Length" bind:value={params.lineLength} min={500} max={5000} step={100} unit="m" description="Total lateral extent of each defense line" />
    <ParamSlider label="Effective Range" bind:value={params.nodeEffectiveRange} min={50} max={250} step={10} unit="m" description="Max range at which a node can engage a drone" />
    <ParamSlider label="Detection Range" bind:value={params.nodeDetectionRange} min={100} max={600} step={25} unit="m" description="Acoustic sensor detection radius per node" />
    <ParamSlider label="Node Cost" bind:value={params.nodeCostUSD} min={1000} max={10000} step={250} unit="$" description="Unit cost of one defense node" />
    <ParamSlider label="Defense Lines" bind:value={params.numLines} min={1} max={5} step={1} unit="x" description="Number of staggered defense lines with overlapping coverage" />
  {:else if activeTab === 'weapon'}
    <ParamSlider label="Rounds per Burst" bind:value={params.roundsPerBurst} min={3} max={25} step={1} unit="x" description="Rounds fired per engagement burst" />
    <ParamSlider label="P(Hit) per Round" bind:value={params.singleRoundPHit} min={0.05} max={0.40} step={0.01} unit="%" description="Probability a single round hits the target" />
    <ParamSlider label="Ammo Capacity" bind:value={params.ammoCapacity} min={50} max={1000} step={50} unit="rds" description="Total ammunition per node" />
    <ParamSlider label="Ammo Cost" bind:value={params.ammoPerRound} min={0.03} max={0.30} step={0.01} unit="$/rd" description="Cost per round of ammunition" />
  {:else if activeTab === 'sensors'}
    <ParamSlider label="Acoustic Detection" bind:value={params.acousticDetectionProb} min={0.5} max={1.0} step={0.01} unit="%" description="Base probability of acoustic array detecting a drone" />
    <ParamSlider label="Optical Acquire" bind:value={params.opticalAcquireProb} min={0.4} max={1.0} step={0.01} unit="%" description="Probability of optically acquiring a detected target" />
    <ParamSlider label="Classification" bind:value={params.classificationAccuracy} min={0.5} max={1.0} step={0.01} unit="%" description="Accuracy of friend-or-foe classification" />
    <ParamSlider label="False Positive Rate" bind:value={params.falsePositiveRate} min={0.0} max={0.15} step={0.01} unit="%" description="Rate of false target classifications wasting engagement time" />
    <ParamSlider label="Detection Time" bind:value={params.detectionTime} min={0.1} max={1.0} step={0.05} unit="s" description="Time for acoustic array to register a target" />
    <ParamSlider label="Track Handoff" bind:value={params.trackHandoffTime} min={0.3} max={3.0} step={0.1} unit="s" description="Time to hand off track from acoustic to optical sensor" />
    <ParamSlider label="Optical Acquire Time" bind:value={params.opticalAcquireTime} min={0.2} max={2.0} step={0.1} unit="s" description="Time for optical/IR sensor to lock onto target" />
    <ParamSlider label="Weapon Slew+Fire" bind:value={params.weaponSlewFireTime} min={0.1} max={1.5} step={0.1} unit="s" description="Time for weapon to slew to target and fire a burst" />
  {:else if activeTab === 'threat'}
    <ParamSlider label="Drones per Wave" bind:value={params.numDrones} min={1} max={40} step={1} unit="x" description="Number of attacking drones in each wave" />
    <ParamSlider label="Attack Waves" bind:value={params.attackWaves} min={1} max={10} step={1} unit="x" description="Number of successive attack waves" />
    <ParamSlider label="Drone Speed" bind:value={params.droneSpeed} min={15} max={80} step={5} unit="m/s" description="Base FPV drone approach speed before wind" />
    <ParamSlider label="Attack Front Width" bind:value={params.attackFrontWidth} min={200} max={4000} step={100} unit="m" description="Lateral spread of the drone attack formation" />
    <ParamSlider label="Drone Cost" bind:value={params.droneCostUSD} min={200} max={2000} step={50} unit="$" description="Unit cost of one attacking drone" />
    <ParamSlider label="P(Drone kills node)" bind:value={params.droneNodeKillProb} min={0.0} max={0.50} step={0.01} unit="%" description="Probability a leaking drone destroys a nearby node" />
  {:else if activeTab === 'environment'}
    <WindIndicator speed={params.windSpeed} direction={params.windDirection} />
    <ParamSlider label="Wind Speed" bind:value={params.windSpeed} min={0} max={15} step={1} unit="m/s" description="Wind speed affecting drone velocity and accuracy" />
    <ParamSlider label="Wind Direction" bind:value={params.windDirection} min={0} max={360} step={15} unit="°" description="0°=headwind (into drones), 90°=crosswind, 180°=tailwind" />
    <ParamSlider label="Visibility" bind:value={params.visibility} min={0.2} max={1.0} step={0.05} unit="%" description="Multiplier on optical acquire and hit probability" />
    <ParamSlider label="Ambient Noise" bind:value={params.ambientNoise} min={0.0} max={0.9} step={0.05} unit="%" description="Reduces acoustic detection probability" />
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
    color: #5a7a5a;
    border: 1px solid transparent;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.15s;
  }
  .tab.active {
    background: rgba(74, 124, 74, 0.3);
    color: var(--text-heading);
    border-color: rgba(74, 124, 74, 0.4);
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
    background: rgba(20, 30, 30, 0.4);
    border-radius: 4px;
    font-size: 12px;
    color: #7a9a9a;
  }
  .wind-note strong {
    color: #b8d4c8;
  }
</style>
