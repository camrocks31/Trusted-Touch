// Trusted Touch prototype: pretend sign-in, admin impersonation and small interactions.
(function () {
  var ROLE = "tt_demo_role", ME = "tt_demo_member", IMP = "tt_impersonating";
  var base = window.TT_BASE || "";
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} }

  var members = null;
  function loadMembers() {
    if (!members) members = fetch(base + "/assets/data/members.json").then(function (r) { return r.json(); });
    return members;
  }
  // The account you're seeing the site as: the impersonated member if an admin is impersonating.
  function viewing() { return get(IMP) || get(ME); }
  function role() { return get(ROLE); }
  function effectiveRole(list) {
    var imp = get(IMP);
    if (imp && list) { var m = list.find(function (x) { return x.slug === imp; }); if (m) return m.role; }
    return role();
  }
  window.TT = {
    base: base, role: role, viewing: viewing, loadMembers: loadMembers, effectiveRole: effectiveRole,
    signIn: function (r, slug) { set(ROLE, r); set(ME, slug); set(IMP, null); },
    signOut: function () { set(ROLE, null); set(ME, null); set(IMP, null); },
    impersonate: function (slug) { set(IMP, slug); },
    stopImpersonating: function () { set(IMP, null); },
    impersonating: function () { return get(IMP); }
  };

  var html = document.documentElement;
  function applyAuth(list) {
    var r = role(), imp = get(IMP);
    var eff = effectiveRole(list);
    html.classList.toggle("is-signed-in", !!r);
    html.classList.toggle("is-admin", r === "admin" && !imp);
    html.classList.toggle("impersonating", !!imp);
    document.querySelectorAll(".signed-in").forEach(function (el) { el.hidden = !r; });
    document.querySelectorAll(".signed-out").forEach(function (el) { el.hidden = !!r; });
    document.querySelectorAll("[data-admin-only]").forEach(function (el) { el.hidden = !(r === "admin" && !imp); });
    document.querySelectorAll("[data-home]").forEach(function (el) {
      el.href = base + (r === "admin" && !imp ? "/admin/" : "/dashboard/");
    });
    document.querySelectorAll("[data-role-name]").forEach(function (el) {
      el.textContent = eff === "pro" ? "Cuddle Pro" : eff === "peer" ? "Cuddle Peer" : eff === "admin" ? "admin" : "client";
    });
    if (imp && list) {
      var m = list.find(function (x) { return x.slug === imp; });
      if (m && !document.querySelector(".imp-bar")) {
        var bar = document.createElement("div");
        bar.className = "imp-bar";
        bar.innerHTML = "<span>Viewing as <b></b> (" + m.role + "). Read-only: changes are blocked, and this session is logged.</span><button type='button' data-stop-imp>Stop impersonating</button>";
        bar.querySelector("b").textContent = m.username;
        document.body.insertBefore(bar, document.body.firstChild);
      }
    }
  }
  applyAuth(null);
  if (get(IMP)) loadMembers().then(applyAuth);

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-signout]")) { TT.signOut(); window.location.href = base + "/"; return; }
    if (e.target.closest("[data-stop-imp]")) {
      var who = get(IMP); TT.stopImpersonating();
      window.location.href = base + "/admin/members/" + who + "/"; return;
    }
    var imp = e.target.closest("[data-impersonate]");
    if (imp) { e.preventDefault(); TT.impersonate(imp.dataset.impersonate); window.location.href = base + imp.dataset.landing; return; }
    var chip = e.target.closest("[data-group] .chip");
    if (chip) {
      var group = chip.closest("[data-group]");
      group.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      chip.setAttribute("aria-pressed", "true");
      if (chip.dataset.price) document.querySelectorAll("[data-total]").forEach(function (el) { el.textContent = "$" + chip.dataset.price; });
    }
  });

  // Impersonation is read-only: block form submits.
  document.addEventListener("submit", function (e) {
    if (get(IMP) && !e.target.hasAttribute("data-demo-auth")) {
      e.preventDefault(); e.stopImmediatePropagation();
      var bar = document.querySelector(".imp-bar span"); if (bar) bar.textContent = "Blocked: impersonation is read-only. Stop impersonating to act as yourself.";
    }
  }, true);

  // Sign-in and join forms.
  document.querySelectorAll("form[data-demo-auth]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var picked = form.querySelector("input[name=role]:checked");
      var r = picked ? picked.value : "client";
      TT.signIn(r, picked ? picked.dataset.member : null);
      var next = form.dataset.next === "onboarding" ? "/onboarding/?course=" + r : (r === "admin" ? "/admin/" : "/dashboard/");
      window.location.href = base + next;
    });
  });

  document.querySelectorAll("[data-needs-account]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (!role()) { e.preventDefault(); window.location.href = base + "/join/"; }
    });
  });
})();
