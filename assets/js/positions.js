// Cuddle position picker: Fine / Ask first / Hard no per position. Used by the guide and Edit profile.
(function () {
  var LEVELS = [["fine", "Fine"], ["ask_first", "Ask first"], ["hard_no", "Hard no"]];
  // root: element containing [data-pos] cards. initial: {slug: level}. onChange(map) is called after every tap.
  window.PositionPicker = function (root, initial, onChange, readOnly) {
    var state = Object.assign({}, initial || {});
    root.querySelectorAll("[data-pos]").forEach(function (card) {
      var slug = card.dataset.pos, group = card.querySelector("[data-levels]");
      group.textContent = "";
      LEVELS.forEach(function (l) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "lvl lvl-" + l[0]; b.textContent = l[1]; b.dataset.level = l[0];
        b.setAttribute("aria-pressed", state[slug] === l[0] ? "true" : "false");
        b.disabled = !!readOnly;
        b.onclick = function () {
          state[slug] = state[slug] === l[0] ? undefined : l[0];   // tap again to clear
          if (!state[slug]) delete state[slug];
          paint(card, slug); onChange && onChange(Object.assign({}, state));
        };
        group.appendChild(b);
      });
      paint(card, slug);
    });
    function paint(card, slug) {
      card.dataset.level = state[slug] || "";
      card.querySelectorAll("[data-level]").forEach(function (b) { if (b.tagName === "BUTTON") b.setAttribute("aria-pressed", state[slug] === b.dataset.level ? "true" : "false"); });
      var lab = card.querySelector("[data-picked]");
      if (lab) lab.textContent = state[slug] ? { fine: "You're fine with this", ask_first: "Ask first", hard_no: "Hard no" }[state[slug]] : "Not chosen yet";
    }
    return { get: function () { return Object.assign({}, state); } };
  };
  // Profile comfort list <-> map
  window.PositionPicker.toMap = function (list) { var m = {}; (list || []).forEach(function (c) { if (c.slug) m[c.slug] = c.level || (c.ok ? "fine" : "ask_first"); }); return m; };
  window.PositionPicker.toList = function (map, positions) {
    return positions.filter(function (p) { return map[p.slug]; }).map(function (p) { return { slug: p.slug, name: p.name, level: map[p.slug], ok: map[p.slug] === "fine" }; });
  };
})();
