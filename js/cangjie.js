// Cangjie & Sucheng Lookup Engine
// Uses Unicode Unihan kCangjie + CJK punctuation mappings + 26 Cangjie radicals.

(function (global) {
  "use strict";

  function toCodepointHex(ch) {
    const cp = ch.codePointAt(0);
    return cp !== undefined ? cp.toString(16).toUpperCase() : "";
  }

  function toSucheng(code) {
    if (!code) return "";
    if (code.length <= 1) return code;
    return code.charAt(0) + code.charAt(code.length - 1);
  }

  function toChineseRadicals(code) {
    const radicals = global.CANGJIE_RADICALS || {};
    let out = "";
    for (const ch of code) {
      const mapped = radicals[ch.toLowerCase()];
      out += mapped || ch;
    }
    return out;
  }

  function lookupChar(ch, useSucheng = false) {
    const data = global.CANGJIE_DATA;
    if (!data) return null;
    const hex = toCodepointHex(ch);
    const raw = data[hex];
    if (!raw) return null;

    const suchengEng = toSucheng(raw);
    const activeEng = useSucheng ? suchengEng : raw;
    return {
      char: ch,
      codepointHex: hex,
      cangjieEng: raw,
      cangjieChi: toChineseRadicals(raw),
      suchengEng,
      suchengChi: toChineseRadicals(suchengEng),
      activeEng,
      activeChi: toChineseRadicals(activeEng)
    };
  }

  function lookupText(text, useSucheng = false) {
    const results = [];
    for (const ch of Array.from(text)) {
      const entry = lookupChar(ch, useSucheng);
      if (entry) results.push(entry);
    }
    return results;
  }

  global.CangjieEngine = {
    toCodepointHex,
    toSucheng,
    toChineseRadicals,
    lookupChar,
    lookupText
  };
})(window);
