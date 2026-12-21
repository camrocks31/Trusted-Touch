// Trusted Touch prototype: pretend sign-in and small interactions.
(function () {
  var KEY = "tt_demo_role";
  var base = window.TT_BASE || "";
  function role() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setRole(r) { try { r ? localStorage.setItem(KEY, r) : localStorage.removeItem(KEY); } catch (e) {} }
  window.TT = { role: role, setRole: setRole, base: base };

  function applyAuth() {
    var r = role();
    document.querySelectorAll(".signed-in").forEach(function (el) { el.hidden = !r; });
    document.querySelectorAll(".signed-out").forEach(function (el) { el.hidden = !!r; });
    document.querySelectorAll("[data-home]").forEach(function (el) {
      el.href = base + "/dashboard/";
    });
    document.querySelectorAll("[data-role-name]").forEach(function (el) {
      el.textContent = r === "pro" ? "Cuddle Pro" : r === "peer" ? "Cuddle Peer" : "client";
    });
  }
  applyAuth();

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-signout]");
    if (t) { setRole(null); window.location.href = base + "/"; return; }
    var chip = e.target.closest("[data-group] .chip");
    if (chip) {
      var group = chip.closest("[data-group]");
      group.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      chip.setAttribute("aria-pressed", "true");
      if (chip.dataset.price) {
        document.querySelectorAll("[data-total]").forEach(function (el) { el.textContent = "$" + chip.dataset.price; });
      }
    }
  });

  // Sign-in and join forms: pick a role, store it, continue.
  document.querySelectorAll("form[data-demo-auth]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var picked = form.querySelector("input[name=role]:checked");
      var r = picked ? picked.value : "client";
      setRole(r);
      var next = form.dataset.next === "onboarding" ? "/onboarding/?course=" + r : (r === "pro" ? "/dashboard/" : "/find/");
      window.location.href = base + next;
    });
  });

  // Gate buttons that need an account.
  document.querySelectorAll("[data-needs-account]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (!role()) { e.preventDefault(); window.location.href = base + "/join/?next=" + encodeURIComponent(a.getAttribute("href")); }
    });
  });
})();
