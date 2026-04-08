(function () {
  var VIEWS = {
    inventory: {
      id: "inventory",
      label: "Inventory"
    },
    catalog: {
      id: "catalog",
      label: "Full Catalog"
    },
    wishlist: {
      id: "wishlist",
      label: "Wishlist"
    },
    low: {
      id: "low",
      label: "Low Stock"
    }
  };

  function createDefaultFilters() {
    return {
      search: "",
      family: "all",
      ownedOnly: false,
      openOnly: false,
      lowOnly: false,
      amsOnly: false
    };
  }

  function familyLabel(value) {
    var mapping = {
      pla: "PLA",
      petg: "PETG",
      tpu: "TPU",
      asa: "ASA",
      abs: "ABS",
      support: "Support",
      engineering: "Engineering",
      unmapped: "Unmapped",
      other: "Other"
    };

    return mapping[value] || value.toUpperCase();
  }

  function getFamilyOptions(items) {
    var seen = new Set();
    items.forEach(function (item) {
      if (item.family) {
        seen.add(item.family);
      }
    });

    return Array.from(seen).sort().map(function (family) {
      return {
        value: family,
        label: familyLabel(family)
      };
    });
  }

  function filterByView(item, view) {
    if (view === VIEWS.inventory.id) {
      return item.owned;
    }

    if (view === VIEWS.wishlist.id) {
      return item.wishlist && !item.owned;
    }

    if (view === VIEWS.low.id) {
      return item.lowStock;
    }

    return true;
  }

  function filterBySearch(item, value) {
    if (!value) {
      return true;
    }

    var haystack = [
      item.brand,
      item.family,
      item.material,
      item.color,
      item.notes,
      item.catalogNotes,
      Array.isArray(item.tags) ? item.tags.join(" ") : ""
    ].join(" ").toLowerCase();

    return haystack.indexOf(value.toLowerCase()) !== -1;
  }

  function applyFilters(items, filters, view) {
    return items.filter(function (item) {
      if (!filterByView(item, view)) {
        return false;
      }

      if (!filterBySearch(item, filters.search)) {
        return false;
      }

      if (filters.family !== "all" && item.family !== filters.family) {
        return false;
      }

      if (filters.ownedOnly && !item.owned) {
        return false;
      }

      if (filters.openOnly && item.openQty < 1) {
        return false;
      }

      if (filters.lowOnly && !item.lowStock) {
        return false;
      }

      if (filters.amsOnly && !item.amsCompatible) {
        return false;
      }

      return true;
    }).sort(function (a, b) {
      if (a.owned !== b.owned) {
        return a.owned ? -1 : 1;
      }

      if (a.lowStock !== b.lowStock) {
        return a.lowStock ? -1 : 1;
      }

      return (a.material + a.color).localeCompare(b.material + b.color);
    });
  }

  function summarize(items) {
    return items.reduce(function (summary, item) {
      summary.totalCatalogItems += 1;
      summary.totalGramsUsed += item.totalGramsUsed;

      if (item.owned) {
        summary.ownedSkus += 1;
        summary.totalRollsOwned += item.qty;
        summary.openRolls += item.openQty;
      }

      if (item.lowStock) {
        summary.lowStockItems += 1;
      }

      if (item.wishlist && !item.owned) {
        summary.wishlistItems += 1;
      }

      return summary;
    }, {
      totalCatalogItems: 0,
      ownedSkus: 0,
      totalRollsOwned: 0,
      openRolls: 0,
      lowStockItems: 0,
      totalGramsUsed: 0,
      wishlistItems: 0
    });
  }

  function countViews(items) {
    return items.reduce(function (counts, item) {
      counts.catalog += 1;

      if (item.owned) {
        counts.inventory += 1;
      }

      if (item.wishlist && !item.owned) {
        counts.wishlist += 1;
      }

      if (item.lowStock) {
        counts.low += 1;
      }

      return counts;
    }, {
      inventory: 0,
      catalog: 0,
      wishlist: 0,
      low: 0
    });
  }

  function describeView(view, count) {
    if (view === VIEWS.inventory.id) {
      return count + " owned catalog item" + (count === 1 ? "" : "s");
    }

    if (view === VIEWS.wishlist.id) {
      return count + " wishlist item" + (count === 1 ? "" : "s");
    }

    if (view === VIEWS.low.id) {
      return count + " low-stock item" + (count === 1 ? "" : "s");
    }

    return count + " catalog item" + (count === 1 ? "" : "s");
  }

  window.BambuFilters = {
    VIEWS: VIEWS,
    createDefaultFilters: createDefaultFilters,
    getFamilyOptions: getFamilyOptions,
    applyFilters: applyFilters,
    summarize: summarize,
    countViews: countViews,
    familyLabel: familyLabel,
    describeView: describeView
  };
}());
