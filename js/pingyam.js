// Cantonese Romanization Converter Engine
// Adapted from dohliam/pingyam-js (MIT) & kfcd/pingyam (CC BY) with O(1) indexed lookup.

(function (global) {
  "use strict";

  const SCHEMES = [
    { id: 0, name: "耶魯拼音（數字）" },
    { id: 1, name: "耶魯拼音（調符）" },
    { id: 2, name: "教院拼音" },
    { id: 3, name: "黃錫凌（數字）" },
    { id: 4, name: "黃錫凌（調符）" },
    { id: 5, name: "國際音標（IPA）" },
    { id: 6, name: "粵拼（Jyutping）" },
    { id: 7, name: "廣州拼音" },
    { id: 8, name: "劉錫祥" },
    { id: 9, name: "粵語拼音字（數字）" },
    { id: 10, name: "粵語拼音字（調符）" }
  ];

  // Build indexed lookup maps lazily: indexMap[fromScheme].get(lowercaseSyllable) -> string[] row
  let schemeMaps = null;

  function ensureMaps() {
    if (schemeMaps) return schemeMaps;
    const data = global.PINGYAM_DATA;
    if (!data) throw new Error("PINGYAM_DATA is not loaded");

    schemeMaps = Array.from({ length: 11 }, () => new Map());
    for (const key of Object.keys(data)) {
      const row = data[key].split(",");
      for (let col = 0; col < 11; col++) {
        const val = row[col];
        if (!val) continue;
        const lower = val.toLowerCase();
        if (!schemeMaps[col].has(lower)) {
          schemeMaps[col].set(lower, row);
        }
      }
    }
    return schemeMaps;
  }

  function convertSyllable(syllable, fromScheme, toScheme) {
    if (!syllable) return syllable;
    if (fromScheme === toScheme) return syllable;
    const maps = ensureMaps();
    const row = maps[fromScheme]?.get(syllable.toLowerCase());
    if (!row) return null;
    return row[toScheme] || null;
  }

  function convertJyutpingToken(jyutpingStr, toScheme) {
    if (!jyutpingStr || toScheme === 6) return jyutpingStr;
    // Handle multi-syllable dialectal entries separated by spaces
    return jyutpingStr
      .split(" ")
      .map((syl) => convertSyllable(syl, 6, toScheme) || syl)
      .join(" ");
  }

  function convertText(text, fromScheme, toScheme) {
    if (!text) return "";
    const fromIdx = Number(fromScheme);
    const toIdx = Number(toScheme);
    if (fromIdx === toIdx) return text;

    const maps = ensureMaps();
    const sourceMap = maps[fromIdx];
    const parts = text.split(/(\s+)/);
    const punctEdgeRegex =
      /^([,.\?!@#\$%\^&\*\(\)\[\]\{\}":;~\-\+=<>，。？！、；：「」『』（）]*)(.*?)([,.\?!@#\$%\^&\*\(\)\[\]\{\}":;~\-\+=<>，。？！、；：「」『』（）]*)$/;

    return parts
      .map((part) => {
        if (!part || /^\s+$/.test(part)) return part;
        const m = part.match(punctEdgeRegex);
        if (!m || !m[2]) return part;
        const [, prefix, core, suffix] = m;
        const row = sourceMap.get(core.toLowerCase());
        if (row && row[toIdx]) {
          return prefix + row[toIdx] + suffix;
        }
        return part;
      })
      .join("");
  }

  global.PingyamEngine = {
    SCHEMES,
    convertSyllable,
    convertJyutpingToken,
    convertText
  };
})(window);
