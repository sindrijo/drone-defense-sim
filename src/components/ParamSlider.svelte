<script>
  let { label, value = $bindable(), min, max, step, unit = '', description = '' } = $props();

  let displayValue = $derived.by(() => {
    if (unit === '%') {
      const pct = value * 100;
      return pct % 1 !== 0 ? pct.toFixed(1) : pct.toFixed(0);
    }
    return typeof value === 'number' && value % 1 !== 0 ? value.toFixed(2) : value;
  });
</script>

<label class="slider">
  <span class="label-text" title={description || undefined}>{label}</span>
  <input type="range" {min} {max} {step} bind:value={value} />
  <span class="value">
    {displayValue}
    {#if unit}<span class="unit">{unit}</span>{/if}
  </span>
</label>

<style>
  .slider {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 0;
  }
  .label-text {
    flex: 0 0 160px;
    font-size: 12px;
    color: var(--accent-blue);
    font-family: var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  input[type='range'] {
    flex: 1 1 auto;
    min-width: 0;
    accent-color: var(--node-active);
    height: 4px;
    cursor: pointer;
  }
  .value {
    flex: 0 0 60px;
    text-align: right;
    font-size: 14px;
    color: var(--text-value);
    font-family: var(--mono);
    font-weight: 600;
    white-space: nowrap;
  }
  .unit {
    color: var(--text-label);
    font-size: 12px;
    margin-left: 2px;
  }
</style>
