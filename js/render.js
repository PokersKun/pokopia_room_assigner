const Render = (() => {
  const meta = POKEMON_DATA.meta;

  function parseSpritePos(spritePos) {
    const parts = spritePos.match(/-?[\d.]+/g) || [0, 0];
    return { x: parseFloat(parts[0]) || 0, y: parseFloat(parts[1]) || 0 };
  }

  function spriteStyle(pokemon, size) {
    const pos = parseSpritePos(pokemon.sprite_pos);
    const px = pos.x * size;
    const py = pos.y * size;
    return `background-position: ${px}px ${py}px; background-size: ${40 * size}px auto;`;
  }

  // Original wiki colors for time/weather
  const TIME_COLORS = { dawn: "#71cee0", day: "#7ec0fa", dusk: "#e79e75", night: "#b5a1e6" };
  const WEATHER_COLORS = { sunny: "#7a92f4", cloudy: "#7a92f4", rainy: "#7a92f4" };

  function buildTooltipContent(pokemon) {
    // Locations section
    let locHtml = "";
    if (pokemon.locations.length > 0) {
      const items = pokemon.locations.map(loc => {
        const img = loc.icon_url ? `<img src="${loc.icon_url}" alt="" loading="lazy">` : "";
        return `<div class="tooltip-loc-item">${img}<span>${loc.name}</span></div>`;
      }).join("");
      locHtml = `
        <div class="tooltip-section">
          <div class="tooltip-label">栖息地</div>
          <div class="tooltip-locations">${items}</div>
        </div>`;
    }

    // Time section with icons and wiki colors
    const timeItems = ["dawn", "day", "dusk", "night"].map(t => {
      const active = pokemon.time[t];
      const iconUrl = meta.time_icon_urls[t];
      const label = meta.time_labels[t];
      const color = TIME_COLORS[t];
      if (active) {
        return `<div class="tooltip-tw-item active" style="background:${color};color:#fff;"><img src="${iconUrl}" alt="${label}">${label}</div>`;
      }
      return `<div class="tooltip-tw-item inactive"><img src="${iconUrl}" alt="${label}">${label}</div>`;
    }).join("");
    const timeHtml = `
      <div class="tooltip-section">
        <div class="tooltip-label">时间</div>
        <div class="tooltip-time-weather">${timeItems}</div>
      </div>`;

    // Weather section with icons and wiki colors
    const weatherItems = ["sunny", "cloudy", "rainy"].map(w => {
      const active = pokemon.weather[w];
      const iconUrl = meta.weather_icon_urls[w];
      const label = meta.weather_labels[w];
      const color = WEATHER_COLORS[w];
      if (active) {
        return `<div class="tooltip-tw-item active" style="background:${color};color:#fff;"><img src="${iconUrl}" alt="${label}">${label}</div>`;
      }
      return `<div class="tooltip-tw-item inactive"><img src="${iconUrl}" alt="${label}">${label}</div>`;
    }).join("");
    const weatherHtml = `
      <div class="tooltip-section">
        <div class="tooltip-label">天气</div>
        <div class="tooltip-time-weather">${weatherItems}</div>
      </div>`;

    return `${locHtml}${timeHtml}${weatherHtml}`;
  }

  function isEventPokemon(pokemon) {
    return pokemon.is_extra === true;
  }

  function createPokedexButton(pokemonId, isRegistered) {
    return `
      <button
        type="button"
        class="pokedex-btn${isRegistered ? " checked" : ""}"
        data-pokedex="${pokemonId}"
        title="${isRegistered ? "取消已收录标记" : "标记为已收录"}"
        aria-label="${isRegistered ? "取消已收录标记" : "标记为已收录"}"
        aria-pressed="${isRegistered ? "true" : "false"}"
      >${isRegistered ? "✓" : ""}</button>
    `;
  }

  function createPoolCard(pokemon) {
    const roomIdx = Store.getRoomForPokemon(pokemon.id);
    const isAssigned = roomIdx !== null;
    const isEvent = isEventPokemon(pokemon);
    const isRegistered = Store.isPokedexRegistered(pokemon.id);

    const card = document.createElement("div");
    card.className =
      "pokemon-card" +
      (isAssigned ? " assigned" : "") +
      (isEvent ? " event" : "") +
      (isRegistered ? " pokedex-registered" : "");
    card.draggable = true;
    card.dataset.id = pokemon.id;

    let roomTag = "";
    if (isAssigned) {
      roomTag = `<span class="tag tag-room">房间 ${roomIdx + 1}</span>`;
    }

    const eventTag = isEvent ? `<span class="tag tag-event">活动图鉴</span>` : "";
    // Specialties (always visible)
    const specTags = pokemon.specialties.map(s => {
      const img = s.icon_url ? `<img src="${s.icon_url}" alt="" loading="lazy">` : "";
      return `<span class="tag tag-specialty">${img}${s.name}</span>`;
    }).join("");

    card.innerHTML = `
      <div class="card-sprite" style="${spriteStyle(pokemon, 48)}"></div>
      <div class="card-body">
        <div class="card-header">
          <span class="card-number">#${pokemon.pokopia_num}</span>
          <span class="card-name">${pokemon.name}</span>
        </div>
        <div class="card-tags">${roomTag}${eventTag}${specTags}</div>
      </div>
      <div class="card-actions">
        ${createPokedexButton(pokemon.id, isRegistered)}
      </div>
    `;

    return card;
  }

  function createRoomCard(pokemon) {
    const isEvent = isEventPokemon(pokemon);
    const checked = Store.isCheckedIn(pokemon.id);
    const isRegistered = Store.isPokedexRegistered(pokemon.id);
    const card = document.createElement("div");
    card.className =
      "room-card" +
      (isEvent ? " event" : "") +
      (checked ? " checked-in" : "") +
      (isRegistered ? " pokedex-registered" : "");
    card.draggable = true;
    card.dataset.id = pokemon.id;

    const eventMark = isEvent ? `<span class="event-dot" title="活动图鉴"></span>` : "";
    const specTags = pokemon.specialties.map(s => {
      const img = s.icon_url ? `<img src="${s.icon_url}" alt="" loading="lazy">` : "";
      return `<span class="tag tag-specialty">${img}${s.name}</span>`;
    }).join("");

    const checkBtn = `<button class="checkin-btn${checked ? " checked" : ""}" data-checkin="${pokemon.id}" title="${checked ? "取消入住" : "标记入住"}">${checked ? "✓" : ""}</button>`;

    card.innerHTML = `
      <div class="card-sprite" style="${spriteStyle(pokemon, 36)}"></div>
      <div class="card-body">
        <div class="card-header">
          ${eventMark}
          <span class="card-number">#${pokemon.pokopia_num}</span>
          <span class="card-name">${pokemon.name}</span>
        </div>
        <div class="card-tags">${specTags}</div>
      </div>
      <div class="room-card-actions">
        ${createPokedexButton(pokemon.id, isRegistered)}
        ${checkBtn}
        <button class="remove-btn" data-id="${pokemon.id}" title="移除">&#x2715;</button>
      </div>
    `;

    return card;
  }

  function renderPokemonPool() {
    const container = document.getElementById("pokemon-list");
    const filters = Store.getFilters();
    const filtered = Filter.apply(POKEMON_DATA.pokemon, filters);

    const frag = document.createDocumentFragment();
    for (const pokemon of filtered) {
      const roomIdx = Store.getRoomForPokemon(pokemon.id);
      if (roomIdx !== null && !filters.showAssigned) continue;
      frag.appendChild(createPoolCard(pokemon));
    }

    container.innerHTML = "";
    container.appendChild(frag);
  }

  function renderRooms() {
    const container = document.getElementById("rooms-grid");
    const count = Store.getRoomCount();
    const maxPerRoom = Store.getMaxPerRoom();
    const pokemonMap = {};
    for (const p of POKEMON_DATA.pokemon) {
      pokemonMap[p.id] = p;
    }

    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const assignments = Store.getRoomAssignments(i);
      const isFull = assignments.length > maxPerRoom;

      const panel = document.createElement("div");
      panel.className = "room-panel" + (isFull ? " room-full" : "");
      panel.dataset.room = i;

      const fillPct = maxPerRoom > 0 ? Math.min(100, (assignments.length / maxPerRoom) * 100) : 0;

      let bodyHtml = "";
      if (assignments.length === 0) {
        bodyHtml = `<div class="room-empty-hint">拖拽宝可梦到这里</div>`;
      } else {
        bodyHtml = assignments.map(id => {
          const p = pokemonMap[id];
          if (!p) return "";
          return createRoomCard(p).outerHTML;
        }).join("");
      }

      // Collect specialty counts for this room
      const specCount = {};
      for (const id of assignments) {
        const p = pokemonMap[id];
        if (!p) continue;
        for (const s of p.specialties) {
          if (!specCount[s.name]) specCount[s.name] = { name: s.name, icon_url: s.icon_url, count: 0 };
          specCount[s.name].count++;
        }
      }
      const specTagsHtml = Object.values(specCount)
        .sort((a, b) => b.count - a.count)
        .map(s => {
          const img = s.icon_url ? `<img src="${s.icon_url}" alt="" loading="lazy">` : "";
          return `<span class="tag tag-specialty">${img}${s.name}<span class="spec-count">${s.count}</span></span>`;
        }).join("");

      const checkedCount = assignments.filter(id => Store.isCheckedIn(id)).length;
      const capacityText = checkedCount > 0
        ? `${checkedCount} 已入住 / ${assignments.length} 分配 / ${maxPerRoom} 上限`
        : `${assignments.length} / ${maxPerRoom}`;

      panel.innerHTML = `
        <div class="room-header">
          <div class="room-header-top">
            <span class="room-title">房间 ${i + 1}</span>
            <span class="room-capacity">${capacityText}</span>
          </div>
          <div class="room-header-tags">${specTagsHtml}</div>
        </div>
        <div class="capacity-bar">
          <div class="capacity-fill${isFull ? " full" : ""}" style="width: ${fillPct}%"></div>
        </div>
        <div class="room-body" data-room="${i}">
          ${bodyHtml}
        </div>
      `;

      frag.appendChild(panel);
    }

    container.innerHTML = "";
    container.appendChild(frag);
  }

  function renderFilters() {
    const enums = POKEMON_DATA.enums;

    const locSelect = document.getElementById("filter-location");
    for (const loc of enums.locations) {
      const opt = document.createElement("option");
      opt.value = loc;
      opt.textContent = loc;
      locSelect.appendChild(opt);
    }

    const specSelect = document.getElementById("filter-specialty");
    for (const spec of enums.specialties) {
      const opt = document.createElement("option");
      opt.value = spec;
      opt.textContent = spec;
      specSelect.appendChild(opt);
    }

    const timeSelect = document.getElementById("filter-time");
    for (const [key, label] of Object.entries(meta.time_labels)) {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = label;
      timeSelect.appendChild(opt);
    }

    const weatherSelect = document.getElementById("filter-weather");
    for (const [key, label] of Object.entries(meta.weather_labels)) {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = label;
      weatherSelect.appendChild(opt);
    }
  }

  function renderStats() {
    const total = POKEMON_DATA.pokemon.length;
    const assigned = Store.getAssignedCount();
    const checkedIn = Store.getCheckedInCount();
    const pokedex = Store.getPokedexCount();
    document.getElementById("pool-stats").textContent =
      `已分配 ${assigned} / ${total}　已入住 ${checkedIn}　已收录 ${pokedex}`;
  }

  function renderConfigInputs() {
    document.getElementById("room-count").value = Store.getRoomCount();
    document.getElementById("room-max").value = Store.getMaxPerRoom();
  }

  // Build a lookup for tooltip content by pokemon ID
  const pokemonById = {};
  for (const p of POKEMON_DATA.pokemon) {
    pokemonById[p.id] = p;
  }

  function getTooltipContentForId(pokemonId) {
    const p = pokemonById[pokemonId];
    return p ? buildTooltipContent(p) : "";
  }

  return { renderPokemonPool, renderRooms, renderFilters, renderStats, renderConfigInputs, getTooltipContentForId };
})();
