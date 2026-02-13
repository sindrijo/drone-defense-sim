<script>
  let { items, row } = $props();

  let order = $state([]);
  let dragIdx = $state(null);
  let overIdx = $state(null);

  // Reset order when the set of keys changes (e.g. tab switch)
  $effect(() => {
    const keys = items.map(i => i.key);
    const prev = order;
    if (keys.length !== prev.length || keys.some(k => !prev.includes(k))) {
      order = keys;
    }
  });

  let orderedItems = $derived(
    order.map(k => items.find(i => i.key === k)).filter(Boolean)
  );

  function onDragStart(e, idx) {
    dragIdx = idx;
    e.dataTransfer.effectAllowed = 'move';
    // Firefox requires setData for drag to work
    e.dataTransfer.setData('text/plain', '');
  }

  function onDragOver(e, idx) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    overIdx = idx;
  }

  function onDrop(e, idx) {
    e.preventDefault();
    if (dragIdx != null && dragIdx !== idx) {
      const newOrder = [...order];
      const [moved] = newOrder.splice(dragIdx, 1);
      newOrder.splice(idx, 0, moved);
      order = newOrder;
    }
    dragIdx = null;
    overIdx = null;
  }

  function onDragEnd() {
    dragIdx = null;
    overIdx = null;
  }
</script>

<div class="reorderable-list" class:drag-active={dragIdx != null}>
  {#each orderedItems as item, idx (item.key)}
    <div
      class="reorderable-row"
      class:dragging={dragIdx === idx}
      class:drop-above={overIdx === idx && dragIdx != null && dragIdx !== idx}
      ondragover={(e) => onDragOver(e, idx)}
      ondrop={(e) => onDrop(e, idx)}
      role="listitem"
    >
      <span
        class="grab-handle"
        title="Drag to reorder"
        draggable="true"
        ondragstart={(e) => onDragStart(e, idx)}
        ondragend={onDragEnd}
      >⠿</span>
      <div class="row-content">
        {@render row(item)}
      </div>
    </div>
  {/each}
</div>

<style>
  .reorderable-list {
    display: flex;
    flex-direction: column;
    gap: 0;
  }
  .reorderable-row {
    display: flex;
    align-items: center;
    gap: 4px;
    transition: opacity 0.15s;
  }
  .reorderable-row.dragging {
    opacity: 0.35;
  }
  .reorderable-row.drop-above .row-content {
    border-left: 2px solid var(--node-active);
    padding-left: 4px;
  }
  .grab-handle {
    flex: 0 0 auto;
    cursor: grab;
    color: var(--text-dim);
    font-size: 14px;
    line-height: 1;
    user-select: none;
    padding: 2px 2px 2px 0;
  }
  .reorderable-row.dragging .grab-handle {
    cursor: grabbing;
  }
  .drag-active .reorderable-row:not(.dragging) .grab-handle {
    opacity: 0;
  }
  .row-content {
    flex: 1 1 auto;
    min-width: 0;
  }
</style>
