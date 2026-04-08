(function () {
  var STORAGE_KEYS = {
    catalog: "bambu-filament-manager.catalog.v1",
    inventory: "bambu-filament-manager.inventory.v1",
    usageLog: "bambu-filament-manager.usage.v1"
  };

  var FILE_NAMES = {
    catalog: "bambu_catalog.json",
    inventory: "inventory.json",
    usageLog: "usage_log.json"
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function toNumber(value, fallback) {
    var next = Number(value);
    return Number.isFinite(next) ? next : fallback;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function toDateString(value) {
    if (!value) {
      return new Date().toISOString().slice(0, 10);
    }

    var normalized = new Date(value);
    if (Number.isNaN(normalized.getTime())) {
      return new Date().toISOString().slice(0, 10);
    }

    return normalized.toISOString().slice(0, 10);
  }

  function uniqueBy(items, keyName) {
    var map = new Map();

    (Array.isArray(items) ? items : []).forEach(function (item) {
      if (item && item[keyName]) {
        map.set(item[keyName], item);
      }
    });

    return Array.from(map.values());
  }

  function normalizeCatalog(items) {
    return uniqueBy(items, "id").map(function (item) {
      return {
        id: item.id,
        brand: item.brand || "Bambu Lab",
        family: String(item.family || "other").toLowerCase(),
        material: item.material || "Unknown Material",
        color: item.color || "Unknown Color",
        hex: item.hex || item.swatch || "#7a8492",
        swatch: item.swatch || item.hex || "#7a8492",
        amsCompatible: Boolean(item.amsCompatible),
        active: item.active !== false,
        bambuCode: item.bambuCode ? String(item.bambuCode) : "",
        productUrl: item.productUrl || "",
        reorderLabel: item.reorderLabel || "",
        notes: item.notes || "",
        tags: Array.isArray(item.tags) ? item.tags : []
      };
    }).filter(function (item) {
      return Boolean(item.id);
    }).sort(function (a, b) {
      return (a.material + a.color).localeCompare(b.material + b.color);
    });
  }

  function normalizeInventory(items) {
    return uniqueBy(items, "catalogId").map(function (item) {
      var qty = Math.max(0, Math.round(toNumber(item.qty, 0)));
      var openQty = clamp(Math.round(toNumber(item.openQty, 0)), 0, qty);
      var remainingPct = clamp(Math.round(toNumber(item.remainingPct, openQty > 0 ? 65 : 100)), 0, 100);

      return {
        catalogId: item.catalogId,
        owned: Boolean(item.owned),
        qty: qty,
        openQty: openQty,
        remainingPct: remainingPct,
        lowThreshold: clamp(Math.round(toNumber(item.lowThreshold, 20)), 0, 100),
        notes: item.notes || "",
        wishlist: Boolean(item.wishlist)
      };
    }).filter(function (item) {
      return Boolean(item.catalogId);
    }).sort(function (a, b) {
      return a.catalogId.localeCompare(b.catalogId);
    });
  }

  function normalizeUsageLog(items) {
    return (Array.isArray(items) ? items : []).map(function (item) {
      return {
        catalogId: item.catalogId,
        project: item.project || "Untitled project",
        grams: Math.max(0, Math.round(toNumber(item.grams, 0))),
        date: toDateString(item.date)
      };
    }).filter(function (item) {
      return item.catalogId && item.grams > 0;
    }).sort(function (a, b) {
      return a.date.localeCompare(b.date);
    });
  }

  function readLocalStorage(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function writeLocalStorage(key, value) {
    window.localStorage.setItem(key, JSON.stringify(value, null, 2));
  }

  async function fetchJson(path) {
    var response = await fetch(path, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Unable to load " + path);
    }
    return response.json();
  }

  async function loadDataset(kind) {
    var local = readLocalStorage(STORAGE_KEYS[kind]);
    if (local) {
      return {
        data: local,
        source: "localStorage"
      };
    }

    if (window.location.protocol !== "file:") {
      try {
        var fileData = await fetchJson("./data/" + FILE_NAMES[kind]);
        return {
          data: fileData,
          source: "json"
        };
      } catch (error) {
        // Continue to bundled seed data.
      }
    }

    return {
      data: clone(window.BambuSeeds[kind]),
      source: "seed"
    };
  }

  function mergeData(catalog, inventory, usageLog) {
    var catalogMap = new Map();
    var inventoryMap = new Map();
    var usageMap = new Map();

    normalizeCatalog(catalog).forEach(function (item) {
      catalogMap.set(item.id, item);
    });

    normalizeInventory(inventory).forEach(function (entry) {
      inventoryMap.set(entry.catalogId, entry);
    });

    normalizeUsageLog(usageLog).forEach(function (entry) {
      var summary = usageMap.get(entry.catalogId) || {
        totalGramsUsed: 0,
        usageCount: 0,
        lastProject: "",
        lastUsedDate: ""
      };

      summary.totalGramsUsed += entry.grams;
      summary.usageCount += 1;
      if (!summary.lastUsedDate || entry.date >= summary.lastUsedDate) {
        summary.lastUsedDate = entry.date;
        summary.lastProject = entry.project;
      }

      usageMap.set(entry.catalogId, summary);
    });

    inventoryMap.forEach(function (_entry, catalogId) {
      if (!catalogMap.has(catalogId)) {
        catalogMap.set(catalogId, {
          id: catalogId,
          brand: "Unknown",
          family: "unmapped",
          material: "Unmapped Catalog Item",
          color: catalogId,
          hex: "#7a8492",
          swatch: "#7a8492",
          amsCompatible: false,
          active: false,
          bambuCode: "",
          productUrl: "",
          reorderLabel: "",
          notes: "",
          tags: []
        });
      }
    });

    return Array.from(catalogMap.values()).map(function (catalogItem) {
      var inventoryEntry = inventoryMap.get(catalogItem.id) || {
        catalogId: catalogItem.id,
        owned: false,
        qty: 0,
        openQty: 0,
        remainingPct: 0,
        lowThreshold: 20,
        notes: "",
        wishlist: false
      };
      var usageSummary = usageMap.get(catalogItem.id) || {
        totalGramsUsed: 0,
        usageCount: 0,
        lastProject: "",
        lastUsedDate: ""
      };
      var lowStock = inventoryEntry.owned && inventoryEntry.openQty > 0 && inventoryEntry.remainingPct <= inventoryEntry.lowThreshold;

      return {
        id: catalogItem.id,
        brand: catalogItem.brand,
        family: catalogItem.family,
        material: catalogItem.material,
        color: catalogItem.color,
        hex: catalogItem.hex,
        swatch: catalogItem.swatch,
        amsCompatible: catalogItem.amsCompatible,
        active: catalogItem.active,
        bambuCode: catalogItem.bambuCode || "",
        productUrl: catalogItem.productUrl || "",
        reorderLabel: catalogItem.reorderLabel || "",
        catalogNotes: catalogItem.notes || "",
        tags: catalogItem.tags || [],
        owned: inventoryEntry.owned,
        qty: inventoryEntry.qty,
        openQty: inventoryEntry.openQty,
        remainingPct: inventoryEntry.remainingPct,
        lowThreshold: inventoryEntry.lowThreshold,
        notes: inventoryEntry.notes,
        wishlist: inventoryEntry.wishlist,
        lowStock: lowStock,
        totalGramsUsed: usageSummary.totalGramsUsed,
        usageCount: usageSummary.usageCount,
        lastProject: usageSummary.lastProject,
        lastUsedDate: usageSummary.lastUsedDate
      };
    });
  }

  function upsertInventoryEntry(inventory, nextEntry) {
    var nextInventory = normalizeInventory(inventory).filter(function (entry) {
      return entry.catalogId !== nextEntry.catalogId;
    });

    var isMeaningful = nextEntry.owned || nextEntry.wishlist || (nextEntry.notes || "").trim().length > 0;
    if (isMeaningful) {
      nextInventory.push(normalizeInventory([nextEntry])[0]);
    }

    return nextInventory;
  }

  function appendUsageEntry(usageLog, nextEntry) {
    return normalizeUsageLog(usageLog.concat([nextEntry]));
  }

  function saveInventory(inventory) {
    persistDatasets({ inventory: inventory });
  }

  function saveUsageLog(usageLog) {
    persistDatasets({ usageLog: usageLog });
  }

  function saveCatalog(catalog) {
    persistDatasets({ catalog: catalog });
  }

  function persistDatasets(datasets) {
    var persisted = {};

    if (hasOwn(datasets, "catalog")) {
      persisted.catalog = normalizeCatalog(datasets.catalog);
      writeLocalStorage(STORAGE_KEYS.catalog, persisted.catalog);
    }

    if (hasOwn(datasets, "inventory")) {
      persisted.inventory = normalizeInventory(datasets.inventory);
      writeLocalStorage(STORAGE_KEYS.inventory, persisted.inventory);
    }

    if (hasOwn(datasets, "usageLog")) {
      persisted.usageLog = normalizeUsageLog(datasets.usageLog);
      writeLocalStorage(STORAGE_KEYS.usageLog, persisted.usageLog);
    }

    return persisted;
  }

  function resetLocalData() {
    Object.keys(STORAGE_KEYS).forEach(function (key) {
      window.localStorage.removeItem(STORAGE_KEYS[key]);
    });
  }

  function downloadJson(filename, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function downloadBackupBundle(datasets) {
    downloadJson("bambu-filament-manager-backup.json", {
      app: "Bambu Filament Manager",
      exportedAt: new Date().toISOString(),
      catalog: normalizeCatalog(datasets.catalog),
      inventory: normalizeInventory(datasets.inventory),
      usageLog: normalizeUsageLog(datasets.usageLog)
    });
  }

  function validateCrossReferences(catalog, inventory, usageLog) {
    var ids = new Set(normalizeCatalog(catalog).map(function (item) {
      return item.id;
    }));

    var missingInventory = normalizeInventory(inventory).filter(function (entry) {
      return !ids.has(entry.catalogId);
    }).map(function (entry) {
      return entry.catalogId;
    });

    var missingUsage = normalizeUsageLog(usageLog).filter(function (entry) {
      return !ids.has(entry.catalogId);
    }).map(function (entry) {
      return entry.catalogId;
    });

    return {
      missingInventory: missingInventory,
      missingUsage: missingUsage
    };
  }

  async function saveSourceFiles(datasets) {
    if (!window.showDirectoryPicker) {
      downloadBackupBundle(datasets);
      return {
        mode: "download"
      };
    }

    var directory = await window.showDirectoryPicker({ mode: "readwrite" });
    var fileEntries = [
      { name: FILE_NAMES.catalog, data: normalizeCatalog(datasets.catalog) },
      { name: FILE_NAMES.inventory, data: normalizeInventory(datasets.inventory) },
      { name: FILE_NAMES.usageLog, data: normalizeUsageLog(datasets.usageLog) }
    ];

    for (var index = 0; index < fileEntries.length; index += 1) {
      var entry = fileEntries[index];
      var handle = await directory.getFileHandle(entry.name, { create: true });
      var writable = await handle.createWritable();
      await writable.write(JSON.stringify(entry.data, null, 2));
      await writable.close();
    }

    return {
      mode: "directory",
      name: directory.name
    };
  }

  async function importJsonFiles(fileList) {
    var files = Array.from(fileList || []);
    var next = {};
    var importedKinds = [];

    if (!files.length) {
      throw new Error("Select at least one JSON file.");
    }

    for (var index = 0; index < files.length; index += 1) {
      var file = files[index];
      var parsed = JSON.parse(await file.text());
      var lowerName = file.name.toLowerCase();

      if (parsed && !Array.isArray(parsed) && parsed.catalog && parsed.inventory && parsed.usageLog) {
        next.catalog = normalizeCatalog(parsed.catalog);
        next.inventory = normalizeInventory(parsed.inventory);
        next.usageLog = normalizeUsageLog(parsed.usageLog);
        importedKinds = ["catalog", "inventory", "usageLog"];
        continue;
      }

      if (lowerName.indexOf("catalog") !== -1) {
        next.catalog = normalizeCatalog(parsed);
        importedKinds.push("catalog");
      } else if (lowerName.indexOf("inventory") !== -1) {
        next.inventory = normalizeInventory(parsed);
        importedKinds.push("inventory");
      } else if (lowerName.indexOf("usage") !== -1) {
        next.usageLog = normalizeUsageLog(parsed);
        importedKinds.push("usageLog");
      } else {
        throw new Error("Unrecognized JSON file name: " + file.name);
      }
    }

    if (!Object.keys(next).length) {
      throw new Error("No supported datasets were found in the selected files.");
    }

    var current = await loadAll();
    var crossReferences = validateCrossReferences(
      next.catalog || current.catalog,
      next.inventory || current.inventory,
      next.usageLog || current.usageLog
    );

    if (crossReferences.missingInventory.length || crossReferences.missingUsage.length) {
      throw new Error(
        "Import contains catalog references that do not exist. " +
        (crossReferences.missingInventory.length ? "Inventory: " + crossReferences.missingInventory.join(", ") + ". " : "") +
        (crossReferences.missingUsage.length ? "Usage: " + crossReferences.missingUsage.join(", ") + "." : "")
      );
    }

    persistDatasets(next);

    return {
      importedKinds: importedKinds,
      counts: {
        catalog: next.catalog ? next.catalog.length : current.catalog.length,
        inventory: next.inventory ? next.inventory.length : current.inventory.length,
        usageLog: next.usageLog ? next.usageLog.length : current.usageLog.length
      }
    };
  }

  async function loadAll() {
    var catalogResult = await loadDataset("catalog");
    var inventoryResult = await loadDataset("inventory");
    var usageResult = await loadDataset("usageLog");

    return {
      catalog: normalizeCatalog(catalogResult.data),
      inventory: normalizeInventory(inventoryResult.data),
      usageLog: normalizeUsageLog(usageResult.data),
      sources: {
        catalog: catalogResult.source,
        inventory: inventoryResult.source,
        usageLog: usageResult.source
      }
    };
  }

  window.BambuDataStore = {
    loadAll: loadAll,
    mergeData: mergeData,
    upsertInventoryEntry: upsertInventoryEntry,
    appendUsageEntry: appendUsageEntry,
    persistDatasets: persistDatasets,
    saveInventory: saveInventory,
    saveUsageLog: saveUsageLog,
    saveCatalog: saveCatalog,
    resetLocalData: resetLocalData,
    downloadBackupBundle: downloadBackupBundle,
    saveSourceFiles: saveSourceFiles,
    importJsonFiles: importJsonFiles,
    validateCrossReferences: validateCrossReferences
  };
}());
