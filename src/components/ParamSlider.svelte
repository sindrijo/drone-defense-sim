<script>
  let { label, value = $bindable(), min, max, step, unit = '', description = '' } = $props();
</script>

<label class="slider">
  <div class="header">
    <span class="label-text">{label}</span>
    <span class="value">
      {typeof value === 'number' && value % 1 !== 0 ? value.toFixed(2) : value}
      {#if unit}<span class="unit">{unit}</span>{/if}
    </span>
  </div>
  {#if description}
    <div class="description">{description}</div>
  {/if}
  <input type="range" {min} {max} {step} bind:value={value} />
</label>

<style>
  .slider {
    display: block;
    margin-bottom: 10px;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 2px;
  }
  .label-text {
    font-size: 11px;
    color: #8fa4b8;
    font-family: var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .value {
    font-size: 13px;
    color: var(--text-value);
    font-family: var(--mono);
    font-weight: 600;
  }
  .unit {
    color: #6b7f6b;
    font-size: 10px;
    margin-left: 3px;
  }
  .description {
    font-size: 9px;
    color: #5a6f7a;
    margin-bottom: 3px;
    font-style: italic;
  }
  input[type='range'] {
    width: 100%;
    accent-color: #4a7c4a;
    height: 4px;
    cursor: pointer;
  }
</style>
