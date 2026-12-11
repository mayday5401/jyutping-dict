// Main UI controller for Jyutping & Cangjie Lookup + Pingyam Converter

(function () {
  "use strict";

  const SAMPLE_TEXT = "香港早晨，食咗飯未？銀行行街寫字好方便！";
  const PINGYAM_SAMPLE = "hoeng1 gong2 zou2 san4, sik6 zo2 faan6 mei6?";

  // Safe localStorage helpers
  function loadBool(key, defaultVal) {
    try {
      const val = localStorage.getItem(key);
      return val === null ? defaultVal : val === "true";
    } catch {
      return defaultVal;
    }
  }

  function loadStr(key, defaultVal) {
    try {
      const val = localStorage.getItem(key);
      return val === null ? defaultVal : val;
    } catch {
      return defaultVal;
    }
  }

  function savePref(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // ignore storage errors
    }
  }

  // State
  const state = {
    displayMode: loadStr("displayMode", "separate"),
    pingyamOpen: false,
    useSucheng: loadBool("useSucheng", false),
    showChi: loadBool("showChi", true),
    showEng: loadBool("showEng", true),
    showCardJyutping: loadBool("showCardJyutping", true),
    showToneContours: loadBool("showToneContours", false),
    outputScheme: Number(loadStr("outputScheme", "6")),
    oldText: "",
    undoTimerId: null,
    undoCountdown: 5,
    isUndoState: false,
    lastPlainJyutping: "",
    lastRubyCopyText: "",
    lastCangjieCopyText: "",
    lastIpaCopyText: ""
  };

  // DOM references
  const el = {
    lookupView: document.getElementById("lookup-view"),
    pingyamView: document.getElementById("pingyam-view"),
    modeGroup: document.getElementById("lookup-mode-group"),
    togglePingyamBtn: document.getElementById("toggle-pingyam-btn"),
    togglePingyamLabel: document.getElementById("toggle-pingyam-label"),

    input: document.getElementById("cantonese-input"),
    sampleBtn: document.getElementById("sample-btn"),
    clearBtn: document.getElementById("clear-btn"),

    separateOutputs: document.getElementById("separate-outputs"),
    rubySection: document.getElementById("ruby-section"),
    rubySectionTitle: document.getElementById("ruby-section-title"),
    rubyOutput: document.getElementById("ruby-output"),
    rubyToneWrap: document.getElementById("ruby-tone-toggle-wrap"),
    rubyToneToggle: document.getElementById("ruby-tone-toggle"),
    rubySuchengWrap: document.getElementById("ruby-sucheng-wrap"),
    rubySuchengToggle: document.getElementById("ruby-sucheng-toggle"),
    rubyCjChiWrap: document.getElementById("ruby-cj-chi-wrap"),
    rubyCjChiToggle: document.getElementById("ruby-cj-chi-toggle"),
    rubyCjEngWrap: document.getElementById("ruby-cj-eng-wrap"),
    rubyCjEngToggle: document.getElementById("ruby-cj-eng-toggle"),

    outputSchemeSelect: document.getElementById("output-scheme-select"),
    jyutpingOutput: document.getElementById("jyutping-output"),
    toneContourToggle: document.getElementById("tone-contour-toggle"),
    toneContourLabel: document.getElementById("tone-contour-label"),
    schemeNote: document.getElementById("scheme-note"),

    useSucheng: document.getElementById("use-sucheng"),
    showChi: document.getElementById("show-chi"),
    showEng: document.getElementById("show-eng"),
    showCardJyutping: document.getElementById("show-card-jyutping"),
    cangjieOutput: document.getElementById("cangjie-output"),

    ipaOutput: document.getElementById("ipa-output"),

    // Pingyam converter
    pingyamInput: document.getElementById("pingyam-input"),
    fromScheme: document.getElementById("from-scheme"),
    toScheme: document.getElementById("to-scheme"),
    swapSchemeBtn: document.getElementById("swap-scheme-btn"),
    pingyamOutput: document.getElementById("pingyam-output"),
    importJyutpingBtn: document.getElementById("import-jyutping-btn"),
    pingyamSampleBtn: document.getElementById("pingyam-sample-btn"),
    pingyamClearBtn: document.getElementById("pingyam-clear-btn"),

    // Modal
    charModal: document.getElementById("char-modal"),
    modalCharTitle: document.getElementById("modal-char-title"),
    modalUnicode: document.getElementById("modal-unicode"),
    modalBody: document.getElementById("modal-body"),
    modalCloseBtn: document.getElementById("modal-close-btn")
  };

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function syncControlsFromState() {
    const radio = el.modeGroup.querySelector(`input[value="${state.displayMode}"]`);
    if (radio) radio.checked = true;

    el.useSucheng.checked = state.useSucheng;
    el.rubySuchengToggle.checked = state.useSucheng;

    el.showChi.checked = state.showChi;
    el.rubyCjChiToggle.checked = state.showChi;

    el.showEng.checked = state.showEng;
    el.rubyCjEngToggle.checked = state.showEng;

    el.showCardJyutping.checked = state.showCardJyutping;

    el.toneContourToggle.checked = state.showToneContours;
    el.rubyToneToggle.checked = state.showToneContours;

    el.outputSchemeSelect.value = String(state.outputScheme);

    el.fromScheme.value = loadStr("pingyamFrom", "6");
    el.toScheme.value = loadStr("pingyamTo", "1");
  }

  function updateClearButtonVisibility() {
    const hasText = el.input.value.length > 0;
    if (!hasText && !state.isUndoState) {
      el.clearBtn.classList.add("hidden");
    } else {
      el.clearBtn.classList.remove("hidden");
    }
  }

  function formatDisplayJyutping(text, schemeId) {
    if (!text) return "";
    const formatted = window.JyutpingEngine.formatRomanizationText(text, (seg) => {
      const entries = window.JyutpingEngine.getJyutpingList(seg);
      if (schemeId === 6) return entries;
      return entries.map(([ch, jp]) => [
        ch,
        jp ? window.PingyamEngine.convertJyutpingToken(jp, schemeId) : null
      ]);
    });
    return formatted;
  }

  function buildCangjieTextCode(entry) {
    const parts = [];
    if (state.showChi) parts.push(entry.activeChi);
    if (state.showEng) parts.push(entry.activeEng);
    return parts.join(" ");
  }

  function renderSeparateMode(text) {
    // 1. Jyutping (or selected scheme)
    const plainJyutping = formatDisplayJyutping(text, 6);
    state.lastPlainJyutping = plainJyutping;

    const schemeId = state.outputScheme;
    const schemeText = schemeId === 6 ? plainJyutping : formatDisplayJyutping(text, schemeId);

    if (schemeId === 6) {
      el.toneContourLabel.classList.remove("hidden");
      el.schemeNote.textContent = "";
      if (state.showToneContours && schemeText) {
        el.jyutpingOutput.innerHTML = window.JyutpingEngine.formatToneContourHtml(schemeText);
      } else {
        el.jyutpingOutput.textContent = schemeText;
      }
    } else {
      el.toneContourLabel.classList.add("hidden");
      const schemeObj = window.PingyamEngine.SCHEMES.find((s) => s.id === schemeId);
      el.schemeNote.textContent = schemeObj ? `方案：${schemeObj.name}` : "";
      el.jyutpingOutput.textContent = schemeText;
    }

    // 2. Cangjie / Sucheng character cards
    const jpList = window.JyutpingEngine.getJyutpingList(text);
    const candList = window.JyutpingEngine.getJyutpingCandidates(text);
    const cjLines = [];
    const fragment = document.createDocumentFragment();
    let cardCount = 0;

    for (let idx = 0; idx < jpList.length; idx++) {
      const [ch, jp] = jpList[idx];
      const cj = window.CangjieEngine.lookupChar(ch, state.useSucheng);
      if (!cj && !jp) continue;

      cardCount++;
      const cands = candList[idx] ? candList[idx][1] : [];
      const isPoly = cands.length > 1;
      const displayJp =
        jp && schemeId !== 6 ? window.PingyamEngine.convertJyutpingToken(jp, schemeId) : jp;

      if (cj) {
        const chiPart = state.showChi ? cj.activeChi : "";
        const engPart = state.showEng ? cj.activeEng : "";
        const codeStr = [chiPart, engPart ? `(${engPart})` : ""].filter(Boolean).join("");
        cjLines.push(`${ch}:${codeStr || "-"}`);
      }

      const card = document.createElement("button");
      card.type = "button";
      card.className = "char-card";
      card.dataset.char = ch;
      card.dataset.primaryJp = jp || "";
      card.dataset.cands = JSON.stringify(cands);
      card.title = `點擊查看「${ch}」詳細讀音及拆碼`;

      const glyphEl = document.createElement("span");
      glyphEl.className = "char-card-glyph";
      glyphEl.textContent = ch;
      card.appendChild(glyphEl);

      if (state.showCardJyutping) {
        const jpEl = document.createElement("span");
        jpEl.className = "char-card-jp" + (isPoly ? " is-poly" : "");
        jpEl.textContent = displayJp || "—";
        card.appendChild(jpEl);
      }

      if (cj) {
        if (state.showChi) {
          const chiEl = document.createElement("span");
          chiEl.className = "char-card-cj-chi";
          chiEl.textContent = cj.activeChi;
          card.appendChild(chiEl);
        }
        if (state.showEng) {
          const engEl = document.createElement("span");
          engEl.className = "char-card-cj-eng";
          engEl.textContent = cj.activeEng;
          card.appendChild(engEl);
        }
      } else {
        const naEl = document.createElement("span");
        naEl.className = "char-card-na";
        naEl.textContent = "無倉頡碼";
        card.appendChild(naEl);
      }

      fragment.appendChild(card);
    }

    el.cangjieOutput.innerHTML = "";
    if (cardCount === 0) {
      const empty = document.createElement("div");
      empty.className = "cangjie-empty";
      empty.textContent = "對應嘅倉頡／速成碼將會喺度顯示…";
      el.cangjieOutput.appendChild(empty);
    } else {
      const grid = document.createElement("div");
      grid.className = "cangjie-grid";
      grid.appendChild(fragment);
      el.cangjieOutput.appendChild(grid);
    }
    state.lastCangjieCopyText = cjLines.join(" ");

    // 3. IPA
    const ipaText = window.JyutpingEngine.getIpaText(text);
    state.lastIpaCopyText = ipaText;
    el.ipaOutput.textContent = ipaText;
  }

  function renderRubyMode(text) {
    const mode = state.displayMode;
    const isJp = mode === "ruby-jyutping";
    const isCj = mode === "ruby-cangjie";
    const isBoth = mode === "ruby-both";

    // Update sub-controls visibility
    el.rubyToneWrap.classList.toggle("hidden", isCj);
    el.rubySuchengWrap.classList.toggle("hidden", isJp);
    el.rubyCjChiWrap.classList.toggle("hidden", isJp);
    el.rubyCjEngWrap.classList.toggle("hidden", isJp);

    if (isJp) el.rubySectionTitle.textContent = "直接標注粵拼";
    else if (isCj) el.rubySectionTitle.textContent = "直接標注倉頡／速成碼";
    else el.rubySectionTitle.textContent = "雙行標注（粵拼＋倉頡）";

    el.rubyOutput.classList.toggle("dual-ruby", isBoth);

    if (!text) {
      el.rubyOutput.innerHTML = "";
      state.lastRubyCopyText = "";
      return;
    }

    const jpList = window.JyutpingEngine.getJyutpingList(text);
    const htmlParts = [];
    const copyParts = [];

    for (const [ch, jp] of jpList) {
      if (ch === "\n") {
        htmlParts.push('<span class="ruby-line-break"></span>');
        copyParts.push("\n");
        continue;
      }

      const cj = window.CangjieEngine.lookupChar(ch, state.useSucheng);
      const cjLabel = cj ? buildCangjieTextCode(cj) : "";

      let jpLabel = jp || "";
      if (jpLabel && state.showToneContours) {
        jpLabel = window.JyutpingEngine.applyToneContourText(jpLabel);
      }

      if (isJp) {
        if (jp) {
          const rtHtml = state.showToneContours
            ? window.JyutpingEngine.formatToneContourHtml(jp)
            : escapeHtml(jp);
          htmlParts.push(`<ruby>${escapeHtml(ch)}<rt>${rtHtml}</rt></ruby>`);
          copyParts.push(`${ch}(${jp})`);
        } else {
          htmlParts.push(escapeHtml(ch));
          copyParts.push(ch);
        }
      } else if (isCj) {
        if (cj && cjLabel) {
          htmlParts.push(
            `<ruby>${escapeHtml(ch)}<rt class="rt-cj">${escapeHtml(cjLabel)}</rt></ruby>`
          );
          copyParts.push(`${ch}[${cjLabel}]`);
        } else {
          htmlParts.push(escapeHtml(ch));
          copyParts.push(ch);
        }
      } else if (isBoth) {
        if (jp || (cj && cjLabel)) {
          const topHtml = jp
            ? state.showToneContours
              ? window.JyutpingEngine.formatToneContourHtml(jp)
              : escapeHtml(jp)
            : "&nbsp;";
          const midHtml = cj && cjLabel ? escapeHtml(cjLabel) : "&nbsp;";
          htmlParts.push(
            `<span class="ruby-dual-stack">` +
              `<span class="ruby-dual-top">${topHtml}</span>` +
              `<span class="ruby-dual-mid">${midHtml}</span>` +
              `<span class="ruby-dual-char">${escapeHtml(ch)}</span>` +
            `</span>`
          );
          const ann = [jp, cjLabel].filter(Boolean).join(" / ");
          copyParts.push(`${ch}(${ann})`);
        } else {
          htmlParts.push(escapeHtml(ch));
          copyParts.push(ch);
        }
      }
    }

    el.rubyOutput.innerHTML = htmlParts.join("");
    state.lastRubyCopyText = copyParts.join("");
    state.lastPlainJyutping = formatDisplayJyutping(text, 6);
  }

  function updateLookupView() {
    const text = el.input.value;
    updateClearButtonVisibility();

    const isSeparate = state.displayMode === "separate";
    el.separateOutputs.classList.toggle("hidden", !isSeparate);
    el.rubySection.classList.toggle("hidden", isSeparate);

    if (isSeparate) {
      renderSeparateMode(text);
    } else {
      renderRubyMode(text);
    }
  }

  function updatePingyamView() {
    const text = el.pingyamInput.value;
    const fromIdx = Number(el.fromScheme.value);
    const toIdx = Number(el.toScheme.value);
    savePref("pingyamFrom", fromIdx);
    savePref("pingyamTo", toIdx);
    el.pingyamOutput.textContent = window.PingyamEngine.convertText(text, fromIdx, toIdx);
  }

  function setPingyamMode(open) {
    state.pingyamOpen = open;
    el.lookupView.classList.toggle("hidden", open);
    el.pingyamView.classList.toggle("hidden", !open);
    el.pingyamView.setAttribute("aria-hidden", String(!open));
    el.modeGroup.classList.toggle("hidden", open);
    el.togglePingyamBtn.setAttribute("aria-pressed", String(open));
    el.togglePingyamLabel.textContent = open ? "返回查字器" : "拼音互轉";

    if (open) {
      if (!el.pingyamInput.value && state.lastPlainJyutping) {
        el.pingyamInput.value = state.lastPlainJyutping;
      }
      updatePingyamView();
      el.pingyamInput.focus();
    } else {
      el.input.focus();
    }
  }

  // Clear + 5-second Undo (inspired by kennethkn/cangjie-sucheng-lookup)
  function stopUndoTimer() {
    if (state.undoTimerId !== null) {
      clearInterval(state.undoTimerId);
      state.undoTimerId = null;
    }
  }

  function handleClearClick() {
    if (state.isUndoState) {
      stopUndoTimer();
      state.isUndoState = false;
      state.undoCountdown = 5;
      el.clearBtn.classList.remove("undo-state");
      el.clearBtn.textContent = "清除";
      el.input.value = state.oldText;
      el.input.focus();
      updateLookupView();
      return;
    }

    state.oldText = el.input.value;
    el.input.value = "";
    state.isUndoState = true;
    state.undoCountdown = 5;
    el.clearBtn.classList.add("undo-state");
    el.clearBtn.textContent = `復原 (${state.undoCountdown})`;
    el.input.focus();
    updateLookupView();

    stopUndoTimer();
    state.undoTimerId = setInterval(() => {
      state.undoCountdown -= 1;
      if (state.undoCountdown <= 0) {
        stopUndoTimer();
        state.isUndoState = false;
        state.undoCountdown = 5;
        el.clearBtn.classList.remove("undo-state");
        el.clearBtn.textContent = "清除";
        updateClearButtonVisibility();
      } else {
        el.clearBtn.textContent = `復原 (${state.undoCountdown})`;
      }
    }, 1000);
  }

  // Clipboard copy with tooltip feedback
  async function copyToClipboard(text, btn) {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      if (btn) {
        btn.classList.add("copied");
        setTimeout(() => btn.classList.remove("copied"), 1500);
      }
    } catch {
      // ignore clipboard denial
    }
  }

  function getCopyText(target) {
    switch (target) {
      case "jyutping":
        return el.jyutpingOutput.textContent || "";
      case "cangjie":
        return state.lastCangjieCopyText;
      case "ipa":
        return state.lastIpaCopyText;
      case "ruby":
        return state.lastRubyCopyText;
      case "pingyam":
        return el.pingyamOutput.textContent || "";
      default:
        return "";
    }
  }

  // Character detail modal
  function openCharModal(ch, primaryJp, cands) {
    const cj = window.CangjieEngine.lookupChar(ch, false);
    const hex = window.CangjieEngine.toCodepointHex(ch);

    el.modalCharTitle.textContent = ch;
    el.modalUnicode.textContent = `U+${hex}`;
    el.modalBody.innerHTML = "";

    // 1. Jyutping readings
    const jpRow = document.createElement("div");
    jpRow.className = "modal-row";
    const jpLabel = document.createElement("div");
    jpLabel.className = "modal-row-label";
    jpLabel.textContent =
      cands.length > 1
        ? `粵拼讀音（共 ${cands.length} 個讀音，高亮為語境首選）`
        : "粵拼讀音（Jyutping）";
    jpRow.appendChild(jpLabel);

    const jpChips = document.createElement("div");
    jpChips.className = "modal-chips";
    const orderedCands = primaryJp
      ? [primaryJp, ...cands.filter((c) => c !== primaryJp)]
      : cands;

    if (orderedCands.length === 0) {
      const none = document.createElement("span");
      none.className = "hint-text";
      none.textContent = "暫無收錄讀音";
      jpChips.appendChild(none);
    } else {
      for (const reading of orderedCands) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "modal-chip" + (reading === primaryJp ? " is-primary" : "");
        chip.textContent = reading;
        chip.addEventListener("click", () => {
          copyToClipboard(reading, null);
          chip.textContent = `${reading} ✓`;
          setTimeout(() => (chip.textContent = reading), 1000);
        });
        jpChips.appendChild(chip);
      }
    }
    jpRow.appendChild(jpChips);
    el.modalBody.appendChild(jpRow);

    // 2. IPA readings
    const ipaList = window.JyutpingEngine.getIpaCandidates(ch)[0]?.[1] || [];
    if (ipaList.length > 0) {
      const ipaRow = document.createElement("div");
      ipaRow.className = "modal-row";
      const ipaLabel = document.createElement("div");
      ipaLabel.className = "modal-row-label";
      ipaLabel.textContent = "國際音標（IPA）";
      ipaRow.appendChild(ipaLabel);

      const ipaChips = document.createElement("div");
      ipaChips.className = "modal-chips";
      for (const ipa of ipaList) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "modal-chip";
        chip.textContent = ipa;
        chip.addEventListener("click", () => {
          copyToClipboard(ipa, null);
          chip.textContent = `${ipa} ✓`;
          setTimeout(() => (chip.textContent = ipa), 1000);
        });
        ipaChips.appendChild(chip);
      }
      ipaRow.appendChild(ipaChips);
      el.modalBody.appendChild(ipaRow);
    }

    // 3. Cangjie & Sucheng
    const cjRow = document.createElement("div");
    cjRow.className = "modal-row";
    const cjLabel = document.createElement("div");
    cjLabel.className = "modal-row-label";
    cjLabel.textContent = "倉頡／速成拆碼";
    cjRow.appendChild(cjLabel);

    const cjChips = document.createElement("div");
    cjChips.className = "modal-chips";
    if (cj) {
      const items = [
        { label: `倉頡：${cj.cangjieChi} (${cj.cangjieEng})`, copy: cj.cangjieEng },
        { label: `速成：${cj.suchengChi} (${cj.suchengEng})`, copy: cj.suchengEng }
      ];
      for (const item of items) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "modal-chip modal-chip-mono";
        chip.textContent = item.label;
        chip.addEventListener("click", () => {
          copyToClipboard(item.copy, null);
          chip.textContent = `${item.label} ✓`;
          setTimeout(() => (chip.textContent = item.label), 1000);
        });
        cjChips.appendChild(chip);
      }
    } else {
      const none = document.createElement("span");
      none.className = "hint-text";
      none.textContent = "此字元暫無倉頡／速成碼";
      cjChips.appendChild(none);
    }
    cjRow.appendChild(cjChips);
    el.modalBody.appendChild(cjRow);

    el.charModal.classList.remove("hidden");
  }

  function closeCharModal() {
    el.charModal.classList.add("hidden");
  }

  // Event bindings
  function bindEvents() {
    // Mode radio buttons
    el.modeGroup.addEventListener("change", (e) => {
      const target = e.target;
      if (target && target.name === "displayMode") {
        state.displayMode = target.value;
        savePref("displayMode", state.displayMode);
        updateLookupView();
      }
    });

    // Toggle Pingyam view
    el.togglePingyamBtn.addEventListener("click", () => {
      setPingyamMode(!state.pingyamOpen);
    });

    // Main input
    el.input.addEventListener("input", () => {
      if (state.isUndoState) {
        stopUndoTimer();
        state.isUndoState = false;
        state.undoCountdown = 5;
        el.clearBtn.classList.remove("undo-state");
        el.clearBtn.textContent = "清除";
      }
      updateLookupView();
    });

    el.sampleBtn.addEventListener("click", () => {
      stopUndoTimer();
      state.isUndoState = false;
      el.clearBtn.classList.remove("undo-state");
      el.clearBtn.textContent = "清除";
      el.input.value = SAMPLE_TEXT;
      el.input.focus();
      updateLookupView();
    });

    el.clearBtn.addEventListener("click", handleClearClick);

    // Output scheme selector
    el.outputSchemeSelect.addEventListener("change", () => {
      state.outputScheme = Number(el.outputSchemeSelect.value);
      savePref("outputScheme", state.outputScheme);
      updateLookupView();
    });

    // Tone contour toggles (synced)
    const onToneChange = (checked) => {
      state.showToneContours = checked;
      savePref("showToneContours", checked);
      el.toneContourToggle.checked = checked;
      el.rubyToneToggle.checked = checked;
      updateLookupView();
    };
    el.toneContourToggle.addEventListener("change", (e) => onToneChange(e.target.checked));
    el.rubyToneToggle.addEventListener("change", (e) => onToneChange(e.target.checked));

    // Cangjie toggles (synced between separate and ruby views)
    const onSuchengChange = (checked) => {
      state.useSucheng = checked;
      savePref("useSucheng", checked);
      el.useSucheng.checked = checked;
      el.rubySuchengToggle.checked = checked;
      updateLookupView();
    };
    el.useSucheng.addEventListener("change", (e) => onSuchengChange(e.target.checked));
    el.rubySuchengToggle.addEventListener("change", (e) => onSuchengChange(e.target.checked));

    const onChiChange = (checked) => {
      state.showChi = checked;
      savePref("showChi", checked);
      el.showChi.checked = checked;
      el.rubyCjChiToggle.checked = checked;
      updateLookupView();
    };
    el.showChi.addEventListener("change", (e) => onChiChange(e.target.checked));
    el.rubyCjChiToggle.addEventListener("change", (e) => onChiChange(e.target.checked));

    const onEngChange = (checked) => {
      state.showEng = checked;
      savePref("showEng", checked);
      el.showEng.checked = checked;
      el.rubyCjEngToggle.checked = checked;
      updateLookupView();
    };
    el.showEng.addEventListener("change", (e) => onEngChange(e.target.checked));
    el.rubyCjEngToggle.addEventListener("change", (e) => onEngChange(e.target.checked));

    el.showCardJyutping.addEventListener("change", (e) => {
      state.showCardJyutping = e.target.checked;
      savePref("showCardJyutping", state.showCardJyutping);
      updateLookupView();
    });

    // Copy buttons
    document.querySelectorAll(".copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const text = getCopyText(btn.dataset.copyTarget);
        copyToClipboard(text, btn);
      });
    });

    // Character card clicks
    el.cangjieOutput.addEventListener("click", (e) => {
      const card = e.target.closest(".char-card");
      if (!card) return;
      const ch = card.dataset.char;
      const primaryJp = card.dataset.primaryJp || "";
      let cands = [];
      try {
        cands = JSON.parse(card.dataset.cands || "[]");
      } catch {
        cands = [];
      }
      openCharModal(ch, primaryJp, cands);
    });

    // Modal close
    el.modalCloseBtn.addEventListener("click", closeCharModal);
    el.charModal.addEventListener("click", (e) => {
      if (e.target === el.charModal) closeCharModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.charModal.classList.contains("hidden")) {
        closeCharModal();
      }
    });

    // Pingyam converter bindings
    el.pingyamInput.addEventListener("input", updatePingyamView);
    el.fromScheme.addEventListener("change", updatePingyamView);
    el.toScheme.addEventListener("change", updatePingyamView);

    el.swapSchemeBtn.addEventListener("click", () => {
      const tmp = el.fromScheme.value;
      el.fromScheme.value = el.toScheme.value;
      el.toScheme.value = tmp;
      updatePingyamView();
    });

    el.importJyutpingBtn.addEventListener("click", () => {
      el.fromScheme.value = "6";
      el.pingyamInput.value = state.lastPlainJyutping || formatDisplayJyutping(el.input.value, 6);
      updatePingyamView();
    });

    el.pingyamSampleBtn.addEventListener("click", () => {
      el.fromScheme.value = "6";
      el.pingyamInput.value = PINGYAM_SAMPLE;
      updatePingyamView();
    });

    el.pingyamClearBtn.addEventListener("click", () => {
      el.pingyamInput.value = "";
      updatePingyamView();
      el.pingyamInput.focus();
    });
  }

  function init() {
    syncControlsFromState();
    bindEvents();
    el.input.value = "香港早晨，食咗飯未？";
    updateLookupView();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
