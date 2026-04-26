document.addEventListener("DOMContentLoaded", () => {
  // Load saved state
  Store.load();

  // Render filters (once)
  Render.renderFilters();

  // Sync config inputs with saved state
  Render.renderConfigInputs();

  // Initial render
  Render.renderPokemonPool();
  Render.renderRooms();
  Render.renderStats();

  // Setup interactions
  Filter.setup();
  DragDrop.setup();
  IO.setup();

  // Cloud sync (activated by ?psk=pokers)
  Cloud.init();

  // Room config
  document.getElementById("apply-config").addEventListener("click", () => {
    const count = parseInt(document.getElementById("room-count").value) || 6;
    const max = parseInt(document.getElementById("room-max").value) || 5;
    Store.updateRoomConfig(
      Math.max(1, Math.min(50, count)),
      Math.max(1, Math.min(50, max))
    );
  });

  // State change listener
  document.addEventListener("state-changed", () => {
    DragDrop.closeTooltip();
    Render.renderPokemonPool();
    Render.renderRooms();
    Render.renderStats();
  });
});
