(function () {
  function openOverlay(overlay) {
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeOverlay(overlay) {
    overlay.hidden = true;
    if (document.querySelectorAll(".modal-overlay:not([hidden])").length === 0) {
      document.body.style.overflow = "";
    }
  }

  function bindOverlayClose(overlay, closeButton) {
    closeButton.addEventListener("click", function () {
      closeOverlay(overlay);
    });

    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) {
        closeOverlay(overlay);
      }
    });
  }

  function toggleDisabled(fields, disabled) {
    fields.forEach(function (field) {
      field.disabled = disabled;
    });
  }

  function setupInventoryModal(config) {
    var overlay = config.overlay;
    var title = config.title;
    var subtitle = config.subtitle;
    var form = config.form;
    var deleteButton = config.deleteButton;
    var qtyInput = form.elements.inventoryQty;
    var openQtyInput = form.elements.inventoryOpenQty;
    var remainingInput = form.elements.inventoryRemainingPct;
    var lowThresholdInput = form.elements.inventoryLowThreshold;
    var ownedInput = form.elements.inventoryOwned;

    bindOverlayClose(overlay, config.closeButton);

    function syncOwnedState() {
      var owned = ownedInput.checked;
      toggleDisabled([qtyInput, openQtyInput, remainingInput], !owned);

      if (!owned) {
        qtyInput.value = 0;
        openQtyInput.value = 0;
        remainingInput.value = 0;
      } else if (!Number(qtyInput.value)) {
        qtyInput.value = 1;
        openQtyInput.value = Math.min(1, Number(openQtyInput.value || 0));
        remainingInput.value = remainingInput.value || 100;
      }

      openQtyInput.max = qtyInput.value || 0;
      lowThresholdInput.value = lowThresholdInput.value || 20;
    }

    ownedInput.addEventListener("change", syncOwnedState);
    qtyInput.addEventListener("input", function () {
      var qty = Math.max(0, Number(qtyInput.value || 0));
      var openQty = Math.max(0, Number(openQtyInput.value || 0));
      openQtyInput.max = qty;
      if (openQty > qty) {
        openQtyInput.value = qty;
      }
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault();

      var payload = {
        catalogId: form.elements.inventoryCatalogId.value,
        owned: form.elements.inventoryOwned.checked,
        qty: Number(form.elements.inventoryQty.value || 0),
        openQty: Number(form.elements.inventoryOpenQty.value || 0),
        remainingPct: Number(form.elements.inventoryRemainingPct.value || 0),
        lowThreshold: Number(form.elements.inventoryLowThreshold.value || 20),
        notes: form.elements.inventoryNotes.value.trim(),
        wishlist: form.elements.inventoryWishlist.checked
      };

      var result = await Promise.resolve(config.onSave(payload));
      if (result !== false) {
        closeOverlay(overlay);
      }
    });

    deleteButton.addEventListener("click", async function () {
      var catalogId = form.elements.inventoryCatalogId.value;
      var result = await Promise.resolve(config.onDelete(catalogId));
      if (result !== false) {
        closeOverlay(overlay);
      }
    });

    return {
      open: function (item) {
        title.textContent = item.material + " • " + item.color;
        subtitle.textContent = item.brand + " • " + (item.amsCompatible ? "AMS compatible" : "Not AMS compatible");
        form.elements.inventoryCatalogId.value = item.id;
        form.elements.inventoryOwned.checked = item.owned;
        form.elements.inventoryQty.value = item.qty;
        form.elements.inventoryOpenQty.value = item.openQty;
        form.elements.inventoryRemainingPct.value = item.owned ? item.remainingPct : 0;
        form.elements.inventoryLowThreshold.value = item.lowThreshold;
        form.elements.inventoryNotes.value = item.notes || "";
        form.elements.inventoryWishlist.checked = item.wishlist;
        syncOwnedState();
        openOverlay(overlay);
        window.setTimeout(function () {
          (item.owned ? qtyInput : form.elements.inventoryWishlist).focus();
        }, 0);
      },
      close: function () {
        closeOverlay(overlay);
      }
    };
  }

  function setupUsageModal(config) {
    var overlay = config.overlay;
    var title = config.title;
    var subtitle = config.subtitle;
    var form = config.form;

    bindOverlayClose(overlay, config.closeButton);

    config.cancelButton.addEventListener("click", function () {
      closeOverlay(overlay);
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault();

      var payload = {
        catalogId: form.elements.usageCatalogId.value,
        project: form.elements.usageProject.value.trim(),
        grams: Number(form.elements.usageGrams.value || 0),
        date: form.elements.usageDate.value
      };

      var result = await Promise.resolve(config.onSave(payload));
      if (result !== false) {
        closeOverlay(overlay);
      }
    });

    return {
      open: function (item) {
        title.textContent = item.material + " • " + item.color;
        subtitle.textContent = "Total used so far: " + item.totalGramsUsed + " g";
        form.reset();
        form.elements.usageCatalogId.value = item.id;
        form.elements.usageDate.value = new Date().toISOString().slice(0, 10);
        openOverlay(overlay);
        window.setTimeout(function () {
          form.elements.usageProject.focus();
        }, 0);
      },
      close: function () {
        closeOverlay(overlay);
      }
    };
  }

  function setupConfirmModal(config) {
    var overlay = config.overlay;

    bindOverlayClose(overlay, config.closeButton);

    config.cancelButton.addEventListener("click", function () {
      closeOverlay(overlay);
    });

    config.confirmButton.addEventListener("click", async function () {
      var result = await Promise.resolve(config.onConfirm());
      if (result !== false) {
        closeOverlay(overlay);
      }
    });

    return {
      open: function () {
        openOverlay(overlay);
        window.setTimeout(function () {
          config.confirmButton.focus();
        }, 0);
      },
      close: function () {
        closeOverlay(overlay);
      }
    };
  }

  window.BambuModals = {
    setupInventoryModal: setupInventoryModal,
    setupUsageModal: setupUsageModal,
    setupConfirmModal: setupConfirmModal
  };
}());
