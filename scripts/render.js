(function () {
  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatSource(source) {
    var mapping = {
      json: "JSON file",
      localStorage: "localStorage",
      seed: "bundled starter data"
    };
    return mapping[source] || source;
  }

  function renderSourceStatus(element, state) {
    var sourceCopy =
      "<strong>Data source:</strong> " +
      formatSource(state.sources.catalog) +
      " catalog, " +
      formatSource(state.sources.inventory) +
      " inventory, and " +
      formatSource(state.sources.usageLog) +
      " usage log." +
      (window.location.protocol === "file:"
        ? " You opened this app directly from disk, so it is using bundled data plus localStorage. Run a tiny local server if you want automatic loading from the editable files in /data."
        : " Local edits are stored in your browser first. Use Save JSON Files or Download Backup when you want file copies.");
    var autosaveVisible = state.autosave && state.autosave.message;
    var autosaveLabel = autosaveVisible ? state.autosave.message : "Saved";

    element.innerHTML =
      '<div class="source-bar-shell">' +
        '<div class="source-bar-copy">' + sourceCopy + "</div>" +
        '<div class="autosave-indicator' + (autosaveVisible ? " is-visible" : "") + '"' +
          (autosaveVisible ? ' role="status" aria-live="polite"' : ' aria-hidden="true"') + ">" +
          '<span class="autosave-dot"></span>' +
          escapeHtml(autosaveLabel) +
        "</div>" +
      "</div>";
  }

  function renderStats(element, summary) {
    var stats = [
      { label: "Total Catalog Items", value: summary.totalCatalogItems, tone: "neutral" },
      { label: "Owned SKUs", value: summary.ownedSkus, tone: "accent" },
      { label: "Total Rolls Owned", value: summary.totalRollsOwned, tone: "accent" },
      { label: "Open Rolls", value: summary.openRolls, tone: "neutral" },
      { label: "Low-Stock Items", value: summary.lowStockItems, tone: summary.lowStockItems > 0 ? "danger" : "neutral" },
      { label: "Total Grams Used", value: summary.totalGramsUsed + " g", tone: "neutral" }
    ];

    element.innerHTML = stats.map(function (stat) {
      return (
        '<article class="stat-card stat-card--' + escapeHtml(stat.tone) + '">' +
          '<div class="stat-eyebrow"></div>' +
          '<div class="stat-label">' + escapeHtml(stat.label) + "</div>" +
          '<div class="stat-value">' + escapeHtml(stat.value) + "</div>" +
        "</article>"
      );
    }).join("");
  }

  function renderStatusBanner(element, status) {
    if (!status || !status.message) {
      element.hidden = true;
      element.className = "status-banner";
      element.innerHTML = "";
      return;
    }

    element.hidden = false;
    element.className = "status-banner" + (status.type ? " is-" + status.type : "");
    element.innerHTML = status.message;
  }

  function renderFamilyOptions(selectElement, families, currentValue) {
    var options = ['<option value="all">All families</option>'].concat(families.map(function (family) {
      var selected = family.value === currentValue ? ' selected' : "";
      return '<option value="' + escapeHtml(family.value) + '"' + selected + ">" + escapeHtml(family.label) + "</option>";
    }));

    selectElement.innerHTML = options.join("");
  }

  function renderTabs(element, currentView, counts) {
    var views = Object.keys(window.BambuFilters.VIEWS).map(function (key) {
      return window.BambuFilters.VIEWS[key];
    });

    element.innerHTML = views.map(function (view) {
      var activeClass = currentView === view.id ? " is-active" : "";
      var count = counts && typeof counts[view.id] === "number" ? " <span>(" + escapeHtml(counts[view.id]) + ")</span>" : "";
      return '<button class="tab-button' + activeClass + '" data-view="' + escapeHtml(view.id) + '" type="button">' + escapeHtml(view.label) + count + "</button>";
    }).join("");
  }

  function renderActiveFilters(element, filters) {
    var chips = [];

    if (filters.search) {
      chips.push('Search: "' + escapeHtml(filters.search) + '"');
    }
    if (filters.family !== "all") {
      chips.push(window.BambuFilters.familyLabel(filters.family));
    }
    if (filters.ownedOnly) {
      chips.push("Owned only");
    }
    if (filters.openOnly) {
      chips.push("Open only");
    }
    if (filters.lowOnly) {
      chips.push("Low only");
    }
    if (filters.amsOnly) {
      chips.push("AMS only");
    }

    element.innerHTML = chips.map(function (chip) {
      return '<span class="active-filter">' + chip + "</span>";
    }).join("");
  }

  function renderResultsHeader(headingElement, metaElement, pillsElement, state) {
    var view = window.BambuFilters.VIEWS[state.view];
    headingElement.textContent = view.label;
    metaElement.textContent =
      window.BambuFilters.describeView(state.view, state.visibleItems.length) + " shown";

    pillsElement.innerHTML = [
      '<span class="result-pill"><strong>' + escapeHtml(state.visibleItems.length) + "</strong> visible</span>",
      '<span class="result-pill"><strong>' + escapeHtml(state.items.length) + "</strong> total catalog</span>"
    ].join("");
  }

  function swatchStyle(item) {
    if (String(item.swatch).indexOf("gradient") !== -1) {
      return item.swatch;
    }
    return item.swatch || item.hex;
  }

  function actionLabel(item) {
    return item.owned ? "Edit Inventory" : "Add to Inventory";
  }

  function materialCardClasses(item) {
    var classes = [];
    var material = String(item.material || "").toLowerCase();
    var tags = Array.isArray(item.tags) ? item.tags.join(" ").toLowerCase() : "";

    if (material.indexOf("matte") !== -1) {
      classes.push("is-matte");
    }

    if (
      material.indexOf("silk") !== -1 ||
      material.indexOf("galaxy") !== -1 ||
      material.indexOf("sparkle") !== -1 ||
      tags.indexOf("sparkle") !== -1 ||
      tags.indexOf("metallic") !== -1
    ) {
      classes.push("is-shimmer");
    }

    if (material.indexOf("glow") !== -1) {
      classes.push("is-glow");
    }

    if (
      material.indexOf("translucent") !== -1 ||
      material.indexOf("clear") !== -1 ||
      tags.indexOf("translucent") !== -1
    ) {
      classes.push("is-translucent");
    }

    if (
      material.indexOf("cf") !== -1 ||
      material.indexOf("carbon") !== -1 ||
      tags.indexOf("carbon") !== -1
    ) {
      classes.push("is-carbon");
    }

    if (item.family === "support" || material.indexOf("support") !== -1 || material.indexOf("pva") !== -1) {
      classes.push("is-support");
    }

    return classes;
  }

  function metricBlock(label, value) {
    return '<div class="metric"><span class="metric-label">' + escapeHtml(label) + '</span><span class="metric-value">' + escapeHtml(value) + "</span></div>";
  }

  function renderProductLink(item) {
    if (!item.productUrl) {
      return "";
    }

    return '<a class="card-link is-quiet" data-external-link="true" href="' + escapeHtml(item.productUrl) + '" target="_blank" rel="noreferrer noopener">View on Bambu</a>';
  }

  function renderCard(item) {
    var classes = ["filament-card"].concat(materialCardClasses(item));
    if (item.owned) {
      classes.push("is-owned");
    }
    if (!item.owned) {
      classes.push("is-muted");
      classes.push("is-catalog-only");
    }
    if (item.lowStock) {
      classes.push("is-low");
    }

    var statusBadges = [];
    if (item.lowStock) {
      statusBadges.push('<span class="card-status is-low">Low stock</span>');
    } else if (item.owned && item.openQty > 0) {
      statusBadges.push('<span class="card-status is-open">Open spool</span>');
    } else if (item.owned) {
      statusBadges.push('<span class="card-status is-owned">In inventory</span>');
    } else {
      statusBadges.push('<span class="card-status is-catalog">Catalog only</span>');
    }

    if (item.wishlist && !item.owned) {
      statusBadges.push('<span class="card-status is-wishlist">Wishlist</span>');
    }

    if (!item.active) {
      statusBadges.push('<span class="card-status is-archived">Archived</span>');
    }

    var remainingFillClass = item.lowStock ? "remaining-fill is-low" : "remaining-fill";
    var wishlistClass = item.wishlist ? "wishlist-button is-active" : "wishlist-button";
    var swatchLabel = item.color;
    var cardMetaLine =
      '<div class="card-meta-line">' +
        '<span>' + escapeHtml(window.BambuFilters.familyLabel(item.family)) + "</span>" +
        '<span>' + escapeHtml(item.amsCompatible ? "AMS compatible" : "Manual feed") + "</span>" +
      "</div>";
    var usageSummary = "";
    if (item.lastProject) {
      usageSummary =
        '<div class="usage-summary">' +
          '<span class="section-label">Latest usage</span>' +
          '<strong>' + escapeHtml(item.lastProject) + "</strong>" +
          '<span>' + escapeHtml(item.lastUsedDate) + " • " + escapeHtml(item.totalGramsUsed) + " g total</span>" +
        "</div>";
    } else if (item.owned) {
      usageSummary =
        '<div class="usage-summary is-muted">' +
          '<span class="section-label">Latest usage</span>' +
          "<strong>No usage logged yet</strong>" +
          "<span>Log the next print to start tracking grams used.</span>" +
        "</div>";
    }

    var noteText = item.notes || item.catalogNotes || "";
    var noteBlock = "";
    if (item.lowStock || noteText) {
      noteBlock =
        '<div class="card-notes">' +
          '<span class="section-label">' + (item.lowStock ? "Low-stock note" : "Notes") + "</span>" +
          "<p>" +
            (item.lowStock
              ? "<strong>Low stock alert.</strong> Remaining spool estimate is at or below the " + escapeHtml(item.lowThreshold) + "% threshold." + (noteText ? " " + escapeHtml(noteText) : "")
              : escapeHtml(noteText)) +
          "</p>" +
        "</div>";
    }

    var usageDisabled = item.owned ? "" : " disabled";
    var usageButtonLabel = item.owned ? "Log Usage" : "Log Usage After Adding";
    var productLink = renderProductLink(item);

    var remainingSection = item.owned
      ? (
        '<div class="remaining-meter">' +
          '<div class="remaining-head">' +
            '<span class="section-label">Spool status</span>' +
            '<div class="remaining-inline"><strong>' + escapeHtml(item.remainingPct) + '%</strong><span>Alert at ' + escapeHtml(item.lowThreshold) + '%</span></div>' +
          "</div>" +
          '<div class="remaining-bar"><div class="' + remainingFillClass + '" style="width:' + escapeHtml(item.remainingPct) + '%;"></div></div>' +
          '<div class="remaining-foot">' +
            '<span>' + escapeHtml(item.openQty) + " open roll" + (item.openQty === 1 ? "" : "s") + "</span>" +
            '<span>' + escapeHtml(item.usageCount) + " usage log" + (item.usageCount === 1 ? "" : "s") + "</span>" +
          "</div>" +
        "</div>"
      )
      : (
        '<div class="remaining-meter is-empty">' +
          '<span class="section-label">Inventory status</span>' +
          "<p>Add this filament to inventory to track remaining spool percentage and low-stock alerts.</p>" +
        "</div>"
      );

    return (
      '<article class="' + classes.join(" ") + '" data-id="' + escapeHtml(item.id) + '">' +
        '<div class="card-head">' +
          '<div class="card-title-wrap">' +
            '<div class="card-status-row">' + statusBadges.join("") + "</div>" +
            "<h3>" + escapeHtml(item.material) + "</h3>" +
            '<p class="card-color-line">' + escapeHtml(item.color) + " • " + escapeHtml(item.brand) + "</p>" +
            cardMetaLine +
          "</div>" +
          '<button class="' + wishlistClass + '" type="button" data-action="wishlist" data-id="' + escapeHtml(item.id) + '" aria-label="Toggle wishlist">★</button>' +
        "</div>" +
        '<div class="card-overview">' +
          '<div class="swatch-row">' +
            '<div class="swatch-stack">' +
              '<div class="swatch-chip" style="background:' + escapeHtml(swatchStyle(item)) + ';"></div>' +
              '<span class="swatch-label">' + escapeHtml(swatchLabel) + "</span>" +
            "</div>" +
            (productLink ? '<div class="swatch-side">' + productLink + "</div>" : "") +
          "</div>" +
        "</div>" +
        '<div class="metric-grid">' +
          metricBlock("Qty", item.qty) +
          metricBlock("Open", item.openQty) +
          metricBlock("Used", item.totalGramsUsed + " g") +
        "</div>" +
        remainingSection +
        ((usageSummary || noteBlock) ? '<div class="card-detail-stack">' + usageSummary + noteBlock + "</div>" : "") +
        '<div class="card-actions">' +
          '<button class="card-action is-primary" data-action="edit" data-id="' + escapeHtml(item.id) + '" type="button">' + escapeHtml(actionLabel(item)) + "</button>" +
          '<button class="card-action is-secondary" data-action="usage" data-id="' + escapeHtml(item.id) + '" type="button"' + usageDisabled + ">" + escapeHtml(usageButtonLabel) + "</button>" +
        "</div>" +
      "</article>"
    );
  }

  function renderCards(gridElement, emptyElement, items, view) {
    if (!items.length) {
      gridElement.innerHTML = "";
      emptyElement.classList.add("is-visible");
      if (view === "wishlist") {
        emptyElement.innerHTML =
          "<strong>No wishlist items yet.</strong><br>" +
          "Star promising catalog colors while you browse, and this view becomes a clean shortlist for your next order.";
      } else if (view === "low") {
        emptyElement.innerHTML =
          "<strong>No low-stock items right now.</strong><br>" +
          "Everything with open rolls is sitting above its configured warning threshold.";
      } else if (view === "inventory") {
        emptyElement.innerHTML =
          "<strong>No owned items match the current filters.</strong><br>" +
          "Clear a few filters, or switch to Full Catalog to add more materials into your working inventory.";
      } else {
        emptyElement.innerHTML =
          "<strong>No matching entries.</strong><br>" +
          "Try a broader search, reset the filters, or browse another view to jump back into the master catalog.";
      }
      return;
    }

    emptyElement.classList.remove("is-visible");
    emptyElement.innerHTML = "";
    gridElement.innerHTML = items.map(renderCard).join("");
  }

  window.BambuRender = {
    renderSourceStatus: renderSourceStatus,
    renderStatusBanner: renderStatusBanner,
    renderStats: renderStats,
    renderFamilyOptions: renderFamilyOptions,
    renderTabs: renderTabs,
    renderActiveFilters: renderActiveFilters,
    renderResultsHeader: renderResultsHeader,
    renderCards: renderCards
  };
}());
