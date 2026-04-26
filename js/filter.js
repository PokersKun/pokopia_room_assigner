const Filter = (() => {
  function apply(pokemonList, filters) {
    return pokemonList.filter(p => {
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const matchName = p.name.toLowerCase().includes(q);
        const matchPokopia = p.pokopia_num.includes(q);
        const matchDex = p.national_dex.includes(q);
        if (!matchName && !matchPokopia && !matchDex) return false;
      }
      if (filters.location) {
        if (!p.locations.some(l => l.name === filters.location)) return false;
      }
      if (filters.specialty) {
        if (!p.specialties.some(s => s.name === filters.specialty)) return false;
      }
      if (filters.time) {
        if (!p.time[filters.time]) return false;
      }
      if (filters.weather) {
        if (!p.weather[filters.weather]) return false;
      }
      if (filters.pokedex === "registered" && !Store.isPokedexRegistered(p.id)) {
        return false;
      }
      if (filters.pokedex === "unregistered" && Store.isPokedexRegistered(p.id)) {
        return false;
      }
      return true;
    });
  }

  let searchTimer = null;

  function setup() {
    document.getElementById("search-input").addEventListener("input", (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        Store.setFilter("search", e.target.value.trim());
      }, 200);
    });

    document.getElementById("filter-location").addEventListener("change", (e) => {
      Store.setFilter("location", e.target.value);
    });

    document.getElementById("filter-specialty").addEventListener("change", (e) => {
      Store.setFilter("specialty", e.target.value);
    });

    document.getElementById("filter-time").addEventListener("change", (e) => {
      Store.setFilter("time", e.target.value);
    });

    document.getElementById("filter-weather").addEventListener("change", (e) => {
      Store.setFilter("weather", e.target.value);
    });

    document.getElementById("filter-pokedex").addEventListener("change", (e) => {
      Store.setFilter("pokedex", e.target.value);
    });

    document.getElementById("show-assigned").addEventListener("change", (e) => {
      Store.setFilter("showAssigned", e.target.checked);
    });
  }

  return { apply, setup };
})();
