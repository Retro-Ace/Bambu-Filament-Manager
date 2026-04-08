(function () {
  var state = {
    catalog: [],
    inventory: [],
    usageLog: [],
    sources: {},
    items: [],
    visibleItems: [],
    view: window.BambuFilters.VIEWS.inventory.id,
    filters: window.BambuFilters.createDefaultFilters(),
    status: null,
    autosave: null
  };

  var elements = {};
  var inventoryModal;
  var usageModal;
  var resetModal;
  var statusClearTimer = 0;
  var autosaveClearTimer = 0;

  function getItemById(id) {
    return state.items.find(function (item) {
      return item.id === id;
    });
  }

  function describeCatalogItem(id) {
    var item = getItemById(id) || state.items.find(function (entry) {
      return entry.id === id;
    }) || state.catalog.find(function (entry) {
      return entry.id === id;
    });

    if (!item) {
      return escapeHtml(id);
    }

    return escapeHtml(item.material + " • " + item.color);
  }

  function syncState() {
    state.items = window.BambuDataStore.mergeData(state.catalog, state.inventory, state.usageLog);
    state.visibleItems = window.BambuFilters.applyFilters(state.items, state.filters, state.view);
  }

  function setStatus(message, type) {
    state.status = message ? {
      message: message,
      type: type || ""
    } : null;
  }

  function clearStatusTimer() {
    if (statusClearTimer) {
      window.clearTimeout(statusClearTimer);
      statusClearTimer = 0;
    }
  }

  function clearAutosaveTimer() {
    if (autosaveClearTimer) {
      window.clearTimeout(autosaveClearTimer);
      autosaveClearTimer = 0;
    }
  }

  function scheduleStatusClear(duration) {
    clearStatusTimer();

    if (!state.status || !state.status.message || !duration) {
      return;
    }

    var expectedMessage = state.status.message;
    statusClearTimer = window.setTimeout(function () {
      if (state.status && state.status.message === expectedMessage) {
        setStatus(null);
        render();
      }
    }, duration);
  }

  function showStatusMessage(message, type, duration) {
    clearAutosaveTimer();
    state.autosave = null;
    setStatus(message, type);
    render();
    scheduleStatusClear(duration);
  }

  function scheduleAutosaveClear(duration) {
    clearAutosaveTimer();

    if (!state.autosave || !state.autosave.message || !duration) {
      return;
    }

    var expectedMessage = state.autosave.message;
    autosaveClearTimer = window.setTimeout(function () {
      if (state.autosave && state.autosave.message === expectedMessage) {
        state.autosave = null;
        render();
      }
    }, duration);
  }

  function persistLocalChanges(nextDatasets, statusOptions) {
    var persisted;

    try {
      persisted = window.BambuDataStore.persistDatasets(nextDatasets);
    } catch (error) {
      setStatus("Auto-save failed. " + escapeHtml(error.message || "Local storage could not be updated."), "danger");
      clearStatusTimer();
      render();
      return false;
    }

    if (Object.prototype.hasOwnProperty.call(persisted, "catalog")) {
      state.catalog = persisted.catalog;
      state.sources.catalog = "localStorage";
    }

    if (Object.prototype.hasOwnProperty.call(persisted, "inventory")) {
      state.inventory = persisted.inventory;
      state.sources.inventory = "localStorage";
    }

    if (Object.prototype.hasOwnProperty.call(persisted, "usageLog")) {
      state.usageLog = persisted.usageLog;
      state.sources.usageLog = "localStorage";
    }

    if (statusOptions && statusOptions.autosaveMessage) {
      state.autosave = {
        message: statusOptions.autosaveMessage
      };
    }

    if (statusOptions && statusOptions.message) {
      setStatus(statusOptions.message, statusOptions.type || "");
    }

    syncState();
    render();
    if (statusOptions && statusOptions.autosaveMessage) {
      scheduleAutosaveClear(statusOptions.autosaveDuration || 1500);
    }
    scheduleStatusClear(statusOptions && statusOptions.duration ? statusOptions.duration : 1800);
    return true;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function render() {
    var summary = window.BambuFilters.summarize(state.items);
    var familyOptions = window.BambuFilters.getFamilyOptions(state.items);
    var viewCounts = window.BambuFilters.countViews(state.items);

    window.BambuRender.renderSourceStatus(elements.sourceStatus, state);
    window.BambuRender.renderStatusBanner(elements.appStatus, state.status);
    window.BambuRender.renderStats(elements.statsGrid, summary);
    window.BambuRender.renderFamilyOptions(elements.familyFilter, familyOptions, state.filters.family);
    window.BambuRender.renderTabs(elements.viewTabs, state.view, viewCounts);
    window.BambuRender.renderActiveFilters(elements.activeFilterRow, state.filters);
    window.BambuRender.renderResultsHeader(elements.resultsHeading, elements.resultsMeta, elements.resultPills, state);
    window.BambuRender.renderCards(elements.catalogGrid, elements.emptyState, state.visibleItems, state.view);
  }

  async function loadAppData() {
    var result = await window.BambuDataStore.loadAll();
    state.catalog = result.catalog;
    state.inventory = result.inventory;
    state.usageLog = result.usageLog;
    state.sources = result.sources;
    syncState();
    render();
  }

  function saveInventoryEntry(payload, options) {
    if (payload.owned && payload.qty < 1) {
      showStatusMessage("Owned filament needs at least one roll in stock before it can be saved.", "warning", 2600);
      return false;
    }

    if (payload.openQty > payload.qty) {
      showStatusMessage("Open roll count cannot be higher than the total roll count.", "warning", 2600);
      return false;
    }

    var qty = Math.max(0, Math.round(payload.qty));
    var openQty = Math.min(qty, Math.max(0, Math.round(payload.openQty)));
    var nextEntry = {
      catalogId: payload.catalogId,
      owned: payload.owned,
      qty: payload.owned ? qty : 0,
      openQty: payload.owned ? openQty : 0,
      remainingPct: payload.owned ? Math.max(0, Math.min(100, Math.round(openQty > 0 ? payload.remainingPct : 100))) : 0,
      lowThreshold: Math.max(0, Math.min(100, Math.round(payload.lowThreshold))),
      notes: payload.notes,
      wishlist: payload.wishlist
    };

    var nextInventory = window.BambuDataStore.upsertInventoryEntry(state.inventory, nextEntry);

    return persistLocalChanges(
      { inventory: nextInventory },
      {
        autosaveMessage: (options && options.autosaveMessage) || "Saved",
        message: options && options.message,
        type: options && options.type,
        duration: options && options.duration,
        autosaveDuration: options && options.autosaveDuration
      }
    );
  }

  function deleteInventoryEntry(catalogId) {
    var nextInventory = state.inventory.filter(function (entry) {
      return entry.catalogId !== catalogId;
    });

    return persistLocalChanges(
      { inventory: nextInventory },
      {
        autosaveMessage: "Entry cleared",
        autosaveDuration: 1600
      }
    );
  }

  function addUsageEntry(payload) {
    if (!payload.project || payload.grams < 1 || !payload.date) {
      showStatusMessage("Enter a project name, grams used, and date before saving the usage log.", "warning", 2600);
      return false;
    }

    var nextUsageLog = window.BambuDataStore.appendUsageEntry(state.usageLog, payload);
    return persistLocalChanges(
      { usageLog: nextUsageLog },
      {
        autosaveMessage: "Usage logged",
        autosaveDuration: 1600
      }
    );
  }

  function toggleWishlist(id) {
    var item = getItemById(id);
    if (!item) {
      return;
    }

    saveInventoryEntry({
      catalogId: id,
      owned: item.owned,
      qty: item.qty,
      openQty: item.openQty,
      remainingPct: item.owned ? item.remainingPct : 0,
      lowThreshold: item.lowThreshold,
      notes: item.notes,
      wishlist: !item.wishlist
    }, {
      autosaveMessage: item.wishlist ? "Wishlist removed" : "Wishlist saved",
      autosaveDuration: 1400
    });
  }

  function clearFilters() {
    state.filters = window.BambuFilters.createDefaultFilters();
    elements.searchInput.value = "";
    elements.ownedOnlyFilter.checked = false;
    elements.openOnlyFilter.checked = false;
    elements.lowOnlyFilter.checked = false;
    elements.amsOnlyFilter.checked = false;
    clearStatusTimer();
    setStatus(null);
    syncState();
    render();
  }

  async function handleImport(event) {
    try {
      var summary = await window.BambuDataStore.importJsonFiles(event.target.files);
      event.target.value = "";
      await loadAppData();
      showStatusMessage(
        "Imported <strong>" + summary.importedKinds.join(", ") + "</strong>. " +
        "Catalog: " + summary.counts.catalog + ", inventory: " + summary.counts.inventory + ", usage: " + summary.counts.usageLog + "."
        ,
        "",
        2600
      );
    } catch (error) {
      event.target.value = "";
      showStatusMessage("Import failed. " + escapeHtml(error.message || "Make sure the files are valid JSON and named like catalog, inventory, or usage."), "danger");
    }
  }

  async function handleSaveJson() {
    try {
      var result = await window.BambuDataStore.saveSourceFiles({
        catalog: state.catalog,
        inventory: state.inventory,
        usageLog: state.usageLog
      });

      if (result.mode === "directory") {
        showStatusMessage("Saved editable JSON files into <strong>" + escapeHtml(result.name) + "</strong>.", "", 2600);
      } else {
        showStatusMessage("This browser could not write directly to a folder here, so a single backup JSON download was created.", "warning", 2800);
      }
    } catch (error) {
      showStatusMessage("Saving JSON files was cancelled or failed.", "warning", 2200);
    }
  }

  async function handleReset() {
    window.BambuDataStore.resetLocalData();
    await loadAppData();
    showStatusMessage("Reset local browser changes and reloaded the base datasets.", "warning", 2400);
    return true;
  }

  function bindEvents() {
    elements.searchInput.addEventListener("input", function (event) {
      state.filters.search = event.target.value.trim();
      syncState();
      render();
    });

    elements.familyFilter.addEventListener("change", function (event) {
      state.filters.family = event.target.value;
      syncState();
      render();
    });

    [
      ["ownedOnlyFilter", "ownedOnly"],
      ["openOnlyFilter", "openOnly"],
      ["lowOnlyFilter", "lowOnly"],
      ["amsOnlyFilter", "amsOnly"]
    ].forEach(function (pair) {
      elements[pair[0]].addEventListener("change", function (event) {
        state.filters[pair[1]] = event.target.checked;
        syncState();
        render();
      });
    });

    elements.viewTabs.addEventListener("click", function (event) {
      var button = event.target.closest("[data-view]");
      if (!button) {
        return;
      }

      state.view = button.dataset.view;
      syncState();
      render();
    });

    elements.catalogGrid.addEventListener("click", function (event) {
      if (event.target.closest("[data-external-link]")) {
        return;
      }

      var actionButton = event.target.closest("[data-action]");
      if (!actionButton) {
        var card = event.target.closest("[data-id]");
        if (card) {
          var clickedItem = getItemById(card.dataset.id);
          if (clickedItem) {
            inventoryModal.open(clickedItem);
          }
        }
        return;
      }

      var id = actionButton.dataset.id;
      var item = getItemById(id);
      if (!item) {
        return;
      }

      if (actionButton.dataset.action === "edit") {
        inventoryModal.open(item);
      } else if (actionButton.dataset.action === "usage") {
        usageModal.open(item);
      } else if (actionButton.dataset.action === "wishlist") {
        toggleWishlist(id);
      }
    });

    elements.clearFiltersButton.addEventListener("click", clearFilters);
    elements.backupDataButton.addEventListener("click", function () {
      window.BambuDataStore.downloadBackupBundle({
        catalog: state.catalog,
        inventory: state.inventory,
        usageLog: state.usageLog
      });
      showStatusMessage("Downloaded a combined local backup JSON with catalog, inventory, and usage data.", "", 2400);
    });
    elements.saveJsonButton.addEventListener("click", handleSaveJson);
    elements.resetDataButton.addEventListener("click", function () {
      resetModal.open();
    });
    elements.importDataButton.addEventListener("click", function () {
      elements.importFileInput.click();
    });
    elements.importFileInput.addEventListener("change", handleImport);

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        inventoryModal.close();
        usageModal.close();
        resetModal.close();
      }
    });
  }

  function cacheElements() {
    elements = {
      sourceStatus: document.getElementById("sourceStatus"),
      statsGrid: document.getElementById("statsGrid"),
      familyFilter: document.getElementById("familyFilter"),
      viewTabs: document.getElementById("viewTabs"),
      activeFilterRow: document.getElementById("activeFilterRow"),
      appStatus: document.getElementById("appStatus"),
      resultsHeading: document.getElementById("resultsHeading"),
      resultsMeta: document.getElementById("resultsMeta"),
      resultPills: document.getElementById("resultPills"),
      catalogGrid: document.getElementById("catalogGrid"),
      emptyState: document.getElementById("emptyState"),
      searchInput: document.getElementById("searchInput"),
      ownedOnlyFilter: document.getElementById("ownedOnlyFilter"),
      openOnlyFilter: document.getElementById("openOnlyFilter"),
      lowOnlyFilter: document.getElementById("lowOnlyFilter"),
      amsOnlyFilter: document.getElementById("amsOnlyFilter"),
      clearFiltersButton: document.getElementById("clearFiltersButton"),
      backupDataButton: document.getElementById("backupDataButton"),
      importDataButton: document.getElementById("importDataButton"),
      saveJsonButton: document.getElementById("saveJsonButton"),
      resetDataButton: document.getElementById("resetDataButton"),
      importFileInput: document.getElementById("importFileInput")
    };
  }

  function setupModals() {
    inventoryModal = window.BambuModals.setupInventoryModal({
      overlay: document.getElementById("inventoryModalOverlay"),
      title: document.getElementById("inventoryModalTitle"),
      subtitle: document.getElementById("inventoryModalSubtitle"),
      closeButton: document.getElementById("closeInventoryModalButton"),
      form: document.getElementById("inventoryForm"),
      deleteButton: document.getElementById("deleteInventoryEntryButton"),
      onSave: saveInventoryEntry,
      onDelete: deleteInventoryEntry
    });

    usageModal = window.BambuModals.setupUsageModal({
      overlay: document.getElementById("usageModalOverlay"),
      title: document.getElementById("usageModalTitle"),
      subtitle: document.getElementById("usageModalSubtitle"),
      closeButton: document.getElementById("closeUsageModalButton"),
      cancelButton: document.getElementById("cancelUsageButton"),
      form: document.getElementById("usageForm"),
      onSave: addUsageEntry
    });

    resetModal = window.BambuModals.setupConfirmModal({
      overlay: document.getElementById("resetModalOverlay"),
      closeButton: document.getElementById("closeResetModalButton"),
      cancelButton: document.getElementById("cancelResetButton"),
      confirmButton: document.getElementById("confirmResetButton"),
      onConfirm: handleReset
    });
  }

  async function init() {
    try {
      cacheElements();
      setupModals();
      bindEvents();
      await loadAppData();
    } catch (error) {
      clearStatusTimer();
      setStatus("The app could not finish booting. " + escapeHtml(error.message || "Unknown error") + ".", "danger");
      render();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
}());
