<script>
  let { label, value, unit = '', color = 'var(--text-heading)', subtext = '', tooltip = '' } = $props();
</script>

<div class="stat-box" title={tooltip || null}>
  <div class="label">{label}</div>
  <div class="value" style:color={color}>
    {value}
    {#if unit}<span class="unit">{unit}</span>{/if}
  </div>
  {#if subtext}
    <div class="subtext">{subtext}</div>
  {/if}
</div>

<style>
  .stat-box {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 10px 12px;
    min-width: 110px;
    flex: 1 1 110px;
  }
  .label {
    font-size: 11px;
    color: var(--text-label);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-family: var(--mono);
    margin-bottom: 4px;
  }
  .value {
    font-size: 20px;
    font-weight: 700;
    font-family: var(--mono);
    line-height: 1;
  }
  .unit {
    font-size: 12px;
    color: var(--text-label);
    margin-left: 3px;
  }
  .subtext {
    font-size: 11px;
    color: var(--text-dim);
    margin-top: 3px;
  }
</style>
