<script>
  let { speed, direction } = $props();

  let rad = $derived((direction * Math.PI) / 180);
  let r = 22;
  let cx = 28;
  let cy = 28;
  let ax = $derived(cx + Math.sin(rad) * r * 0.7);
  let ay = $derived(cy - Math.cos(rad) * r * 0.7);
  let bx = $derived(cx - Math.sin(rad) * r * 0.7);
  let by = $derived(cy + Math.cos(rad) * r * 0.7);

  let label = $derived(
    direction < 45 ? 'Headwind' :
    direction < 135 ? 'Crosswind' :
    direction < 225 ? 'Tailwind' :
    direction < 315 ? 'Crosswind' : 'Headwind'
  );
  let droneEffect = $derived(
    direction < 45 ? 'Slows drones' :
    direction < 135 ? 'Drifts drones' :
    direction < 225 ? 'Speeds drones' :
    direction < 315 ? 'Drifts drones' : 'Slows drones'
  );
</script>

<div class="wind-indicator">
  <svg width="56" height="56">
    <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(var(--green-rgb), 0.2)" stroke-width="1" />
    <text x={cx} y="8" font-size="7" fill="var(--chart-grid-label)" font-family="var(--mono)" text-anchor="middle">N</text>
    <!-- Wind arrow -->
    <line x1={ax} y1={ay} x2={bx} y2={by} stroke="var(--wind-arrow)" stroke-width="2" />
    <circle cx={ax} cy={ay} r="2.5" fill="var(--wind-arrow)" />
    <!-- Drone approach (always from top) -->
    <line x1={cx} y1={cy - r + 4} x2={cx} y2={cy} stroke="rgba(var(--red-soft-rgb), 0.4)" stroke-width="1" stroke-dasharray="2,2" />
    <polygon points="{cx},{cy - r + 8} {cx - 3},{cy - r + 4} {cx + 3},{cy - r + 4}" fill="rgba(var(--red-soft-rgb), 0.4)" />
  </svg>
  <div class="info">
    <div class="speed">{speed} m/s {label}</div>
    <div class="effect">{droneEffect}</div>
  </div>
</div>

<style>
  .wind-indicator {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
    background: rgba(var(--bg-card-rgb), 0.5);
    border-radius: 6px;
    padding: 6px 10px;
    border: 1px solid var(--border-subtle);
  }
  .speed {
    font-size: 13px;
    color: var(--wind-speed-text);
    font-family: var(--mono);
  }
  .effect {
    font-size: 11px;
    color: var(--wind-effect-text);
  }
</style>
