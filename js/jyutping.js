// Pure JavaScript port of CanCLID/ToJyutping (BSD 2-Clause License)
// Provides contextual Jyutping & IPA lookup from JYUTPING_TRIE_DATA,
// punctuation-aware formatting, tone contour rendering, and candidate lookup.

(function (global) {
  "use strict";

  const ONSET = [
    "", "b", "p", "m", "f", "d", "t", "n", "l", "g",
    "k", "ng", "gw", "kw", "w", "h", "z", "c", "s", "j"
  ];
  const NUCLEUS = ["aa", "a", "e", "i", "o", "u"];
  const RHYME = [
    "oe", "oen", "oeng", "oet", "oek",
    "eoi", "eon", "eot",
    "yu", "yun", "yut",
    "m", "ng"
  ];
  const CODA = ["", "i", "u", "m", "n", "ng", "p", "t", "k"];

  const ONSET_IPA = [
    "", "p", "pʰ", "m", "f", "t", "tʰ", "n", "l", "k",
    "kʰ", "ŋ", "kʷ", "kʷʰ", "w", "h", "t͡s", "t͡sʰ", "s", "j"
  ];
  const NUCLEUS_IPA = ["aː", "ɐ", "ɛː", "iː", "ɔː", "uː", "œː", "ɵ", "yː"];
  const CODA_IPA = ["", "i̯", "u̯", "m", "n", "ŋ", "p̚", "t̚", "k̚"];
  const TONE_IPA = ["˥", "˧˥", "˧", "˨˩", "˩˧", "˨"];

  const NUCLEUS_MAP = {
    aa: "aː", a: "ɐ", e: "ɛː", i: "iː", o: "ɔː", u: "uː",
    oe: "œː", eo: "ɵ", yu: "yː"
  };
  const CODA_MAP = {
    "": "", i: "i̯", u: "u̯", m: "m", n: "n", ng: "ŋ", p: "p̚", t: "t̚", k: "k̚"
  };

  const RHYME_IPA = {
    19: "ei̯", 32: "eŋ", 35: "ek̚", 38: "ou̯", 50: "oŋ", 53: "ok̚",
    59: "ɵy̑", 65: "m̩", 66: "ŋ̍"
  };
  for (let idx = 0; idx < RHYME.length - 2; idx++) {
    const r = RHYME[idx];
    RHYME_IPA[idx + 54] = NUCLEUS_MAP[r.slice(0, 2)] + CODA_MAP[r.slice(2)];
  }

  // Punctuation conversion table matching ToJyutping/utils.py
  const PUNCT_SRC =
    `!"'(),-./:;?[]{}~·‐‑‒–—―‘’“”…⋮⋯⸱⸳⸺⸻、。〈〉《》「」『』【】〔〕〖〗〘〙〚〛〜〝〞〟・︐︑︒︓︔︕︖︗︘︙︱︲︵︶︷︸︹︺︻︼︽︾︿﹀﹁﹂﹃﹄﹇﹈﹐﹑﹒﹔﹕﹖﹗﹘﹙﹚﹛﹜﹝﹞﹣！＂＇（），－．／：；？［］｛｝～｟｠｡｢｣､･`;
  const PUNCT_DST =
    `!"'(),-./:;?[]{}~·------‘’“”………··--,.‘’“”“”‘’[][][][][]~“””·,,.:;!?[]…--(){}[][]“”‘’“”‘’[],,.;:?!-(){}[]-!"'(),-./:;?[]{}~().“”,·`;

  const PUNCT_DICT = new Map();
  {
    const srcChars = Array.from(PUNCT_SRC);
    const dstChars = Array.from(PUNCT_DST);
    for (let i = 0; i < srcChars.length; i++) {
      PUNCT_DICT.set(srcChars[i], dstChars[i]);
    }
  }

  const LEFT_BRACKET = new Set(["(", "[", "{", "‘", "“"]);
  const RIGHT_BRACKET = new Set([")", "]", "}", "’", "”"]);
  const LEFT_BRACKET_TO_RIGHT = { "(": ")", "[": "]", "{": "}", "‘": "’", "“": "”" };
  const LEFT_PUNCT = new Set(LEFT_BRACKET);
  const RIGHT_PUNCT = new Set(["!", ",", ".", ":", ";", "?", "…", ...RIGHT_BRACKET]);
  const OTHER_PUNCT = new Set(['"', "'", "·", "-", "~"]);
  const LEFT_OR_OTHER_PUNCT = new Set([" ", ...LEFT_PUNCT, ...OTHER_PUNCT]);
  const RIGHT_OR_OTHER_PUNCT = new Set([...RIGHT_PUNCT, ...OTHER_PUNCT]);
  const MINUS_SIGNS = new Set(["-", "﹣", "－"]);
  const DECIMAL_SEPS = new Set(["'", ",", ".", "·", "⸱", "⸳", "﹒", "＇", "．"]);
  const DIGITS = new Set(
    Array.from("0０𝟎𝟘🢰𝟢𝟬𝟶🯰1１𝟏𝟙𝟣𝟭𝟷🯱2２𝟐𝟚𝟤𝟮𝟸🯲3３𝟑𝟛𝟥𝟯𝟹🯳4４𝟒𝟜𝟦𝟰𝟺🯴5５𝟓𝟝𝟧𝟱𝟻🯵6６𝟔𝟞𝟨𝟲𝟼🯶7７𝟕𝟟𝟩𝟳𝟽🯷8８𝟖𝟠𝟪𝟴𝟾🯸9９𝟗𝟡𝟫𝟵𝟿🯹")
  );
  const UNKNOWN_OR_HYPHEN = new Set(["", "-"]);
  const MAJOR_BREAK = new Set([".", "!", "?", "…"]);
  const MINOR_BREAK = new Set([",", "/", ":", ";", "-", "~", "(", ")", "[", "]", "{", "}"]);

  // Cache decoded syllable objects by integer ID (0..8040)
  const SYLLABLE_CACHE = new Array(8200);

  function decodeSyllable(id) {
    if (SYLLABLE_CACHE[id]) return SYLLABLE_CACHE[id];
    const onsetId = Math.floor(id / 402);
    const rhymeId = Math.floor((id % 402) / 6);
    const toneId = id % 6;
    const rhymeStr =
      rhymeId >= 54
        ? RHYME[rhymeId - 54]
        : NUCLEUS[Math.floor(rhymeId / 9)] + CODA[rhymeId % 9];
    const jyutping = ONSET[onsetId] + rhymeStr + String(toneId + 1);
    const rhymeIpa =
      RHYME_IPA[rhymeId] !== undefined
        ? RHYME_IPA[rhymeId]
        : NUCLEUS_IPA[Math.floor(rhymeId / 9)] + CODA_IPA[rhymeId % 9];
    const ipa = ONSET_IPA[onsetId] + rhymeIpa + TONE_IPA[toneId];
    const entry = { id, jyutping, ipa };
    SYLLABLE_CACHE[id] = entry;
    return entry;
  }

  function createSyllableList(arr) {
    if (arr.length === 1) return arr[0];
    return {
      jyutping: arr.map((x) => x.jyutping).join(" "),
      ipa: arr.map((x) => x.ipa).join(".")
    };
  }

  let trieRoot = null;

  function ensureTrie() {
    if (trieRoot) return trieRoot;
    const s = global.JYUTPING_TRIE_DATA;
    if (!s) throw new Error("JYUTPING_TRIE_DATA is not loaded");

    const root = { c: Object.create(null), v: null };
    const stackNode = [root];
    const stackDepth = [0];
    let i = 1; // skip initial '{'

    while (stackNode.length > 0 && i < s.length) {
      let p = stackNode[stackNode.length - 1];
      let d = stackDepth[stackDepth.length - 1];

      while (true) {
        const cp = s.codePointAt(i);
        if (cp === undefined || cp < 256) break;
        const ch = String.fromCodePoint(cp);
        if (!p.c[ch]) p.c[ch] = { c: Object.create(null), v: null };
        p = p.c[ch];
        i += cp > 0xffff ? 2 : 1;
        d += 1;
      }

      const values = [];
      while (i < s.length && s.charCodeAt(i) < 123) {
        let count = 0;
        const word = [];
        while (count < d) {
          const id = (s.charCodeAt(i) - 33) * 90 + (s.charCodeAt(i + 1) - 33);
          word.push(decodeSyllable(id));
          i += 2;
          if (s[i] === "~") {
            i += 1;
          } else {
            count += 1;
          }
        }
        values.push(word.length === 1 ? word[0] : word);
      }

      if (values.length > 0) {
        p.v = values;
      }

      if (s[i] === "{") {
        i += 1;
        stackNode.push(p);
        stackDepth.push(d);
      } else if (s[i] === "}") {
        i += 1;
        stackNode.pop();
        stackDepth.pop();
      }
    }

    trieRoot = root;
    return trieRoot;
  }

  function getEntries(str, attr) {
    const root = ensureTrie();
    const chars = Array.from(str);
    const result = [];
    let i = 0;

    while (i < chars.length) {
      let node = root;
      let matched = null;
      let matchEnd = i;

      for (let j = i; j < chars.length; j++) {
        const next = node.c[chars[j]];
        if (!next) break;
        node = next;
        if (node.v && node.v.length > 0) {
          matched = node.v[0];
          matchEnd = j;
        }
      }

      if (matchEnd === i) {
        if (matched) {
          const item = Array.isArray(matched) ? createSyllableList(matched) : matched;
          result.push([chars[i], item[attr]]);
        } else {
          result.push([chars[i], null]);
        }
        i += 1;
      } else if (matched) {
        const start = i;
        while (i <= matchEnd) {
          const slot = matched[i - start];
          result.push([chars[i], slot ? slot[attr] : null]);
          i += 1;
        }
      }
    }
    return result;
  }

  function getCandidates(str, attr) {
    const root = ensureTrie();
    const chars = Array.from(str);
    const r = chars.map((ch) => {
      const edgeMap = new Map();
      const u = root.c[ch];
      if (u && u.v) {
        edgeMap.set(
          0,
          u.v.map((p) => (Array.isArray(p) ? createSyllableList(p)[attr] : p[attr]))
        );
      }
      return { ch, edgeMap, maxLen: 0 };
    });

    for (let i = 0; i < r.length; i++) {
      let u = root.c[r[i].ch];
      if (!u) continue;
      for (let j = i + 1; j < r.length; j++) {
        u = u.c[r[j].ch];
        if (!u) break;
        if (u.v && u.v.length > 0) {
          const edgeLen = j - i;
          for (const p of u.v) {
            for (let k = i; k <= j; k++) {
              const slot = p[k - i];
              const item = r[k];
              if (!item.edgeMap.has(edgeLen)) item.edgeMap.set(edgeLen, []);
              item.edgeMap.get(edgeLen).push(slot[attr]);
              if (edgeLen > item.maxLen) item.maxLen = edgeLen;
            }
          }
        }
      }
    }

    return r.map(({ ch, edgeMap, maxLen }) => {
      const seen = new Set();
      const deduped = [];
      for (let len = maxLen; len >= 0; len--) {
        const list = edgeMap.get(len);
        if (!list) continue;
        for (const val of list) {
          if (val && !seen.has(val)) {
            seen.add(val);
            deduped.push(val);
          }
        }
      }
      return [ch, deduped];
    });
  }

  function formatRomanizationText(str, convFn) {
    return str.replace(/[^\0-\x1f\x80-\x9f]+/g, (segment) => {
      const t = [null];
      const d = [null];
      for (const [k, v] of convFn(segment)) {
        if (v) {
          t.push(v);
          d.push(null);
        } else if (!/^\s$/.test(k)) {
          t.push(PUNCT_DICT.get(k) || "");
          d.push(k);
        }
      }
      t.push(null);
      d.push(null);

      let l = "";
      let b = "";

      for (let i = 1; i < t.length - 1; i++) {
        const p = t[i - 1];
        const c = t[i];
        const n = t[i + 1];

        const between = () => {
          let j = i - 1;
          while (j > 0 && RIGHT_BRACKET.has(t[j])) j--;
          const f = j > 0 && t[j] && t[j].length > 1;
          j = i + 1;
          while (j < t.length - 1 && LEFT_BRACKET.has(t[j])) j++;
          const g = j < t.length - 1 && t[j] && t[j].length > 1;
          return f && g;
        };

        const lspace = () => {
          if (l && !LEFT_OR_OTHER_PUNCT.has(l[l.length - 1])) {
            l += " ";
          }
        };

        const rspace = () => {
          const cond =
            i < d.length - 2 && MINUS_SIGNS.has(d[i + 1])
              ? DIGITS.has(d[i + 2])
              : !RIGHT_OR_OTHER_PUNCT.has(n);
          if (cond) l += " ";
        };

        if (c && c.length > 1) {
          lspace();
          l += c;
          rspace();
        } else if (
          !c ||
          (MINUS_SIGNS.has(d[i]) && DIGITS.has(d[i + 1]) && !UNKNOWN_OR_HYPHEN.has(p))
        ) {
          if (!l.endsWith("[…]")) l += "[…]";
        } else if (DECIMAL_SEPS.has(d[i]) && DIGITS.has(d[i + 1]) && DIGITS.has(d[i - 1])) {
          continue;
        } else if (LEFT_PUNCT.has(c)) {
          lspace();
          l += c;
          b += LEFT_BRACKET_TO_RIGHT[c];
        } else if (RIGHT_PUNCT.has(c)) {
          l += c;
          rspace();
          const idx = b.lastIndexOf(c);
          if (idx !== -1) b = b.slice(0, idx);
        } else if (c === "-") {
          if (p === "-") continue;
          if (n === "-" || between()) l += " – ";
          else l += c;
        } else if (c === "~") {
          if ((p === "~" && n !== "~") || between()) l += "~ ";
          else l += c;
        } else if (c === "·") {
          l += c;
        } else {
          let j = b.length - 1;
          let found = false;
          while (j >= 0 && !RIGHT_BRACKET.has(b[j])) {
            if (b[j] === c) {
              found = true;
              break;
            }
            j--;
          }
          if (found) {
            b = b.slice(0, j);
            l += c;
            rspace();
          } else {
            lspace();
            l += c;
            b += c;
          }
        }
      }

      return l.trim().replace(/\s+/g, " ");
    });
  }

  function formatIpaText(str, convFn) {
    return str.replace(/[^\0-\x1f\x80-\x9f]+/g, (segment) => {
      const t = [];
      const d = [];
      for (const [k, v] of convFn(segment)) {
        if (v) {
          t.push(v);
          d.push(null);
        } else if (!/^\s$/.test(k)) {
          t.push(PUNCT_DICT.get(k) || "");
          d.push(k);
        }
      }
      d.push(null);

      const l = [];
      for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (c && c.length > 1) {
          l.push(c);
        } else if (
          !c ||
          (MINUS_SIGNS.has(d[i]) &&
            DIGITS.has(d[i + 1]) &&
            (!i || !UNKNOWN_OR_HYPHEN.has(t[i - 1])))
        ) {
          if (!l.length || l[l.length - 1] !== "⸨…⸩") l.push("⸨…⸩");
        } else if (l.length) {
          if (DECIMAL_SEPS.has(d[i]) && DIGITS.has(d[i + 1]) && i && DIGITS.has(d[i - 1])) {
            continue;
          }
          if (MAJOR_BREAK.has(c)) {
            if (l[l.length - 1].length > 1) l.push("‖");
            else l[l.length - 1] = "‖";
          } else if (MINOR_BREAK.has(c) && l[l.length - 1].length > 1) {
            l.push("|");
          }
        }
      }
      if (l.length && l[l.length - 1].length === 1) l.pop();

      let out = "";
      for (let i = 0; i < l.length; i++) {
        const cur = l[i];
        out += cur;
        if (i < l.length - 1) {
          const next = l[i + 1];
          if (cur !== "⸨…⸩" && cur.length > 1 && next !== "⸨…⸩" && next.length > 1) {
            out += ".";
          } else {
            out += " ";
          }
        }
      }
      return out;
    });
  }

  // Visual tone contour marks matching jyutping.net/converter's 顯示調形
  const TONE_CONTOUR_MAP = {
    "1": "ˉ¹",
    "2": "ˊ²",
    "3": "˗³",
    "4": "ˎ₄",
    "5": "ˏ₅",
    "6": "₋₆"
  };

  function applyToneContourText(syllable) {
    return syllable.replace(/([1-6])$/, (_, tone) => TONE_CONTOUR_MAP[tone] || tone);
  }

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatToneContourHtml(text) {
    return escapeHtml(text).replace(
      /([a-z]+)([1-6])/g,
      (_, base, tone) =>
        `${base}<span class="tone-mark">${TONE_CONTOUR_MAP[tone] || tone}</span>`
    );
  }

  global.JyutpingEngine = {
    getJyutpingList: (s) => getEntries(s, "jyutping"),
    getIpaList: (s) => getEntries(s, "ipa"),
    getJyutpingCandidates: (s) => getCandidates(s, "jyutping"),
    getIpaCandidates: (s) => getCandidates(s, "ipa"),
    getJyutpingText: (s) => formatRomanizationText(s, (seg) => getEntries(seg, "jyutping")),
    getIpaText: (s) => formatIpaText(s, (seg) => getEntries(seg, "ipa")),
    formatRomanizationText,
    applyToneContourText,
    formatToneContourHtml
  };
})(window);
