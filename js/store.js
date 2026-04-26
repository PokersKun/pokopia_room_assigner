const STORAGE_KEY = "pokopia_room_assigner_state";

const Store = (() => {
  let state = {
    rooms: {
      count: 6,
      maxPerRoom: 5,
      assignments: {},
    },
    checkedIn: {},
    pokedex: {},
    filters: {
      search: "",
      location: "",
      specialty: "",
      time: "",
      weather: "",
      pokedex: "",
      showAssigned: true,
    },
  };

  let saveTimer = null;
  let cloudMode = false;

  function getDefault() {
    return {
      rooms: { count: 24, maxPerRoom: 12, assignments: {} },
      checkedIn: {},
      pokedex: {},
      filters: {
        search: "",
        location: "",
        specialty: "",
        time: "",
        weather: "",
        pokedex: "",
        showAssigned: true,
      },
    };
  }

  function sanitizeFlagMap(flagMap, validIds) {
    const sanitized = {};
    if (!flagMap || typeof flagMap !== "object") return sanitized;

    for (const [pokemonId, value] of Object.entries(flagMap)) {
      if (validIds.has(pokemonId) && value) {
        sanitized[pokemonId] = true;
      }
    }

    return sanitized;
  }

  function loadAssignments(assignments) {
    const validIds = new Set(POKEMON_DATA.pokemon.map(p => p.id));
    for (const roomIdx of Object.keys(assignments)) {
      assignments[roomIdx] = assignments[roomIdx].filter(id => validIds.has(id));
      if (assignments[roomIdx].length === 0) {
        delete assignments[roomIdx];
      }
    }
    for (const roomIdx of Object.keys(assignments)) {
      if (parseInt(roomIdx) >= state.rooms.count) {
        delete assignments[roomIdx];
      }
    }
    return assignments;
  }

  function load() {
    try {
      const defaults = getDefault();
      const validIds = new Set(POKEMON_DATA.pokemon.map(p => p.id));
      state.rooms.count = defaults.rooms.count;
      state.rooms.maxPerRoom = defaults.rooms.maxPerRoom;
      state.rooms.assignments = loadAssignments(defaults.rooms.assignments);
      state.checkedIn = { ...defaults.checkedIn };
      state.pokedex = { ...defaults.pokedex };

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.rooms) {
          state.rooms.count = saved.rooms.count || 24;
          state.rooms.maxPerRoom = saved.rooms.maxPerRoom || 12;
          state.rooms.assignments = loadAssignments(saved.rooms.assignments || {});
        }
        state.checkedIn = sanitizeFlagMap(saved.checkedIn, validIds);
        state.pokedex = sanitizeFlagMap(saved.pokedex, validIds);
      }
    } catch (e) {
      console.warn("Failed to load saved state:", e);
    }
  }

  function enableCloudMode() {
    cloudMode = true;
    clearTimeout(saveTimer);
    localStorage.removeItem(STORAGE_KEY);
    // Reset state to defaults
    const defaults = getDefault();
    state.rooms.count = defaults.rooms.count;
    state.rooms.maxPerRoom = defaults.rooms.maxPerRoom;
    state.rooms.assignments = {};
    state.checkedIn = {};
    state.pokedex = {};
  }

  function save() {
    if (cloudMode) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          rooms: state.rooms,
          checkedIn: state.checkedIn,
          pokedex: state.pokedex,
        }));
      } catch (e) {
        console.warn("Failed to save state:", e);
      }
    }, 300);
  }

  function emit() {
    document.dispatchEvent(new CustomEvent("state-changed"));
  }

  function getRoomCount() { return state.rooms.count; }
  function getMaxPerRoom() { return state.rooms.maxPerRoom; }
  function getAssignments() { return state.rooms.assignments; }
  function getFilters() { return state.filters; }

  function getRoomForPokemon(pokemonId) {
    for (const [roomIdx, ids] of Object.entries(state.rooms.assignments)) {
      if (ids.includes(pokemonId)) return parseInt(roomIdx);
    }
    return null;
  }

  function getRoomAssignments(roomIdx) {
    return state.rooms.assignments[roomIdx] || [];
  }

  function isRoomFull(roomIdx) {
    return getRoomAssignments(roomIdx).length >= state.rooms.maxPerRoom;
  }

  function assignPokemon(pokemonId, roomIdx) {
    // Remove from previous room if any
    unassignPokemon(pokemonId, true);
    if (isRoomFull(roomIdx)) return false;
    if (!state.rooms.assignments[roomIdx]) {
      state.rooms.assignments[roomIdx] = [];
    }
    state.rooms.assignments[roomIdx].push(pokemonId);
    save();
    emit();
    return true;
  }

  function unassignPokemon(pokemonId, silent) {
    delete state.checkedIn[pokemonId];
    for (const roomIdx of Object.keys(state.rooms.assignments)) {
      const arr = state.rooms.assignments[roomIdx];
      const idx = arr.indexOf(pokemonId);
      if (idx !== -1) {
        arr.splice(idx, 1);
        if (arr.length === 0) delete state.rooms.assignments[roomIdx];
        if (!silent) { save(); emit(); }
        return true;
      }
    }
    if (!silent) { save(); emit(); }
    return false;
  }

  function updateRoomConfig(count, maxPerRoom) {
    state.rooms.count = count;
    state.rooms.maxPerRoom = maxPerRoom;
    // Remove rooms that no longer exist
    for (const roomIdx of Object.keys(state.rooms.assignments)) {
      if (parseInt(roomIdx) >= count) {
        delete state.rooms.assignments[roomIdx];
      }
    }
    // Trim rooms that exceed new max
    for (const roomIdx of Object.keys(state.rooms.assignments)) {
      if (state.rooms.assignments[roomIdx].length > maxPerRoom) {
        state.rooms.assignments[roomIdx] = state.rooms.assignments[roomIdx].slice(0, maxPerRoom);
      }
    }
    save();
    emit();
  }

  function setFilter(key, value) {
    state.filters[key] = value;
    emit();
  }

  function resetAll() {
    state.rooms.assignments = {};
    state.checkedIn = {};
    save();
    emit();
  }

  function importState(data) {
    if (!data || !data.rooms) throw new Error("无效的数据格式");
    const validIds = new Set(POKEMON_DATA.pokemon.map(p => p.id));
    state.rooms.count = data.rooms.count || state.rooms.count;
    state.rooms.maxPerRoom = data.rooms.maxPerRoom || state.rooms.maxPerRoom;
    state.rooms.assignments = {};
    if (data.rooms.assignments) {
      for (const [roomIdx, ids] of Object.entries(data.rooms.assignments)) {
        if (parseInt(roomIdx) >= state.rooms.count) continue;
        const valid = ids.filter(id => validIds.has(id)).slice(0, state.rooms.maxPerRoom);
        if (valid.length > 0) {
          state.rooms.assignments[roomIdx] = valid;
        }
      }
    }
    state.checkedIn = sanitizeFlagMap(data.checkedIn, validIds);
    state.pokedex = sanitizeFlagMap(data.pokedex, validIds);
    save();
    emit();
  }

  function exportState() {
    return {
      version: 2,
      exported_at: new Date().toISOString(),
      rooms: JSON.parse(JSON.stringify(state.rooms)),
      checkedIn: JSON.parse(JSON.stringify(state.checkedIn)),
      pokedex: JSON.parse(JSON.stringify(state.pokedex)),
    };
  }

  function isCheckedIn(pokemonId) {
    return !!state.checkedIn[pokemonId];
  }

  function toggleCheckedIn(pokemonId) {
    if (state.checkedIn[pokemonId]) {
      delete state.checkedIn[pokemonId];
    } else {
      state.checkedIn[pokemonId] = true;
    }
    save();
    emit();
  }

  function getCheckedInCount() {
    return Object.keys(state.checkedIn).length;
  }

  function isPokedexRegistered(pokemonId) {
    return !!state.pokedex[pokemonId];
  }

  function togglePokedexRegistered(pokemonId) {
    if (state.pokedex[pokemonId]) {
      delete state.pokedex[pokemonId];
    } else {
      state.pokedex[pokemonId] = true;
    }
    save();
    emit();
  }

  function getPokedexCount() {
    return Object.keys(state.pokedex).length;
  }

  function getAssignedCount() {
    let count = 0;
    for (const ids of Object.values(state.rooms.assignments)) {
      count += ids.length;
    }
    return count;
  }

  return {
    load, save, enableCloudMode, getRoomCount, getMaxPerRoom, getAssignments, getFilters,
    getRoomForPokemon, getRoomAssignments, isRoomFull,
    assignPokemon, unassignPokemon, updateRoomConfig,
    setFilter, resetAll, importState, exportState, getAssignedCount,
    isCheckedIn, toggleCheckedIn, getCheckedInCount,
    isPokedexRegistered, togglePokedexRegistered, getPokedexCount,
  };
})();
