const DragDrop = (() => {
  let draggedId = null;
  let lastDragTime = 0;
  let activeCardId = null;

  function getTooltip() {
    return document.getElementById("detail-tooltip");
  }

  function wasDraggingRecently() {
    return Date.now() - lastDragTime < 200;
  }

  function setup() {
    const pool = document.getElementById("pokemon-list");
    const roomsGrid = document.getElementById("rooms-grid");
    const tooltip = getTooltip();

    // === Drag events ===
    document.addEventListener("dragstart", (e) => {
      const card = e.target.closest("[data-id]");
      if (!card) return;
      draggedId = card.dataset.id;
      lastDragTime = Date.now();
      card.classList.add("dragging");
      e.dataTransfer.setData("text/plain", draggedId);
      e.dataTransfer.effectAllowed = "move";
      closeTooltip();
    });

    document.addEventListener("dragend", (e) => {
      const card = e.target.closest("[data-id]");
      if (card) card.classList.remove("dragging");
      draggedId = null;
      lastDragTime = Date.now();
    });

    // === Drop on room ===
    roomsGrid.addEventListener("dragover", (e) => {
      const body = e.target.closest(".room-body");
      if (!body) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const roomIdx = parseInt(body.dataset.room);
      if (!Store.isRoomFull(roomIdx) || Store.getRoomForPokemon(draggedId) === roomIdx) {
        body.closest(".room-panel").classList.add("drag-over");
      }
    });

    roomsGrid.addEventListener("dragleave", (e) => {
      const body = e.target.closest(".room-body");
      if (!body) return;
      const panel = body.closest(".room-panel");
      if (!panel.contains(e.relatedTarget)) {
        panel.classList.remove("drag-over");
      }
    });

    roomsGrid.addEventListener("drop", (e) => {
      e.preventDefault();
      const body = e.target.closest(".room-body");
      if (!body) return;
      body.closest(".room-panel").classList.remove("drag-over");
      const pokemonId = e.dataTransfer.getData("text/plain");
      const roomIdx = parseInt(body.dataset.room);
      draggedId = null;
      lastDragTime = Date.now();
      if (pokemonId) {
        Store.assignPokemon(pokemonId, roomIdx);
      }
    });

    // === Drop back to pool (unassign) ===
    pool.addEventListener("dragover", (e) => {
      if (draggedId && Store.getRoomForPokemon(draggedId) !== null) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }
    });

    pool.addEventListener("drop", (e) => {
      e.preventDefault();
      const pokemonId = e.dataTransfer.getData("text/plain");
      draggedId = null;
      lastDragTime = Date.now();
      if (pokemonId) {
        Store.unassignPokemon(pokemonId);
      }
    });

    // === Check-in / Remove buttons in rooms ===
    roomsGrid.addEventListener("click", (e) => {
      const pokedexBtn = e.target.closest(".pokedex-btn");
      if (pokedexBtn) {
        e.stopPropagation();
        Store.togglePokedexRegistered(pokedexBtn.dataset.pokedex);
        return;
      }
      const checkinBtn = e.target.closest(".checkin-btn");
      if (checkinBtn) {
        e.stopPropagation();
        Store.toggleCheckedIn(checkinBtn.dataset.checkin);
        return;
      }
      const removeBtn = e.target.closest(".remove-btn");
      if (removeBtn) {
        e.stopPropagation();
        Store.unassignPokemon(removeBtn.dataset.id);
      }
    });

    // === Click location image in tooltip -> lightbox ===
    tooltip.addEventListener("click", (e) => {
      const locItem = e.target.closest(".tooltip-loc-item");
      if (locItem) {
        e.stopPropagation();
        const img = locItem.querySelector("img");
        const name = locItem.querySelector("span");
        if (img) openLightbox(img.src, name ? name.textContent : "");
        return;
      }
      // Other clicks inside tooltip: just stop propagation so it doesn't close
      e.stopPropagation();
    });

    // === Click card in pool -> show tooltip ===
    pool.addEventListener("click", (e) => {
      if (wasDraggingRecently()) return;

      const pokedexBtn = e.target.closest(".pokedex-btn");
      if (pokedexBtn) {
        e.stopPropagation();
        Store.togglePokedexRegistered(pokedexBtn.dataset.pokedex);
        return;
      }

      const card = e.target.closest(".pokemon-card");
      if (!card) return;
      e.stopPropagation();

      const pokemonId = card.dataset.id;

      if (activeCardId === pokemonId) {
        closeTooltip();
        return;
      }

      openTooltip(card, pokemonId);
    });

    // === Close tooltip on outside click ===
    document.addEventListener("click", (e) => {
      if (!activeCardId) return;
      if (tooltip.contains(e.target)) return;
      closeTooltip();
    });

    // === Lightbox close ===
    document.getElementById("lightbox").addEventListener("click", () => {
      document.getElementById("lightbox").classList.remove("active");
    });
  }

  function openTooltip(card, pokemonId) {
    closeTooltip();

    const tooltip = getTooltip();
    tooltip.innerHTML = Render.getTooltipContentForId(pokemonId);
    activeCardId = pokemonId;

    const rect = card.getBoundingClientRect();
    tooltip.classList.add("active");

    const tw = tooltip.offsetWidth;
    const th = tooltip.offsetHeight;

    let left = rect.right + 8;
    let top = rect.top;

    if (left + tw > window.innerWidth - 10) {
      left = rect.left - tw - 8;
    }
    if (left < 10) {
      left = Math.max(10, rect.left);
      top = rect.bottom + 8;
    }
    if (top + th > window.innerHeight - 10) {
      top = window.innerHeight - th - 10;
    }
    if (top < 10) top = 10;

    tooltip.style.left = left + "px";
    tooltip.style.top = top + "px";
  }

  function closeTooltip() {
    const tooltip = getTooltip();
    tooltip.classList.remove("active");
    tooltip.innerHTML = "";
    activeCardId = null;
  }

  function openLightbox(src, title) {
    const lightbox = document.getElementById("lightbox");
    document.getElementById("lightbox-img").src = src.replace(/\/\d+px-/, "/300px-");
    document.getElementById("lightbox-title").textContent = title;
    lightbox.classList.add("active");
  }

  return { setup, closeTooltip };
})();
