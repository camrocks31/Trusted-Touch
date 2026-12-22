// ClearCuddle prototype: pretend sign-in, admin impersonation and small interactions.
(function () {
  var ROLE = "tt_demo_role", ME = "tt_demo_member", IMP = "tt_impersonating";
  var LOCAL = "tt_local_profile", OVR = "tt_profile_overrides", REACT = "tt_reactivated";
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
  function readJSON(k, d) { try { return JSON.parse(get(k)) || d; } catch (e) { return d; } }
  // The member you're seeing the site as, with any profile edits made in this browser applied.
  function me(list) {
    var slug = viewing(), m = null;
    if (slug === "me") m = readJSON(LOCAL, null);
    else if (list) m = list.find(function (x) { return x.slug === slug; }) || null;
    if (!m) return null;
    m = Object.assign({}, m, readJSON(OVR, {})[m.slug] || {});
    if (m.dormant && get(REACT) === m.slug) { m.dormant = false; m.status = "active"; }
    return m;
  }
  function saveProfile(slug, fields) {
    if (slug === "me") { set(LOCAL, JSON.stringify(Object.assign(readJSON(LOCAL, {}), fields))); return; }
    var all = readJSON(OVR, {}); all[slug] = Object.assign(all[slug] || {}, fields); set(OVR, JSON.stringify(all));
  }
  window.TT = {
    me: me, saveProfile: saveProfile, readJSON: readJSON, overrides: function () { return readJSON(OVR, {}); },
    reactivate: function (slug) { set(REACT, slug); },
    deleteAccount: function (slug) { if (slug === "me") set(LOCAL, null); else saveProfile(slug, { deleted: true }); set(ROLE, null); set(ME, null); set(IMP, null); },
    hiddenSlug: function (slug) { var o = readJSON(OVR, {})[slug]; return !!(o && (o.paused || o.deleted)); },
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
  // Profile edits saved in this browser show on that member's public page too.
  var prof = document.querySelector("[data-profile-slug]");
  // Paused or deleted accounts (in this browser) disappear from profiles and search.
  if (prof && TT.hiddenSlug(prof.dataset.profileSlug)) {
    prof.innerHTML = "<div class='page'><h1>This profile isn't available</h1><p class='lead'>It may be waiting on an ID check, or paused.</p><p><a class='btn' href='" + base + "/find/'>Browse others</a></p></div>";
    prof = null;
  }
  document.querySelectorAll("a.pro-card, a.peer-card").forEach(function (a) {
    var mm = a.getAttribute("href").match(/\/(pros|peers)\/([^/]+)\//);
    if (mm && TT.hiddenSlug(mm[2])) a.hidden = true;
  });
  if (prof) {
    var o = TT.overrides()[prof.dataset.profileSlug];
    if (o) prof.querySelectorAll("[data-field]").forEach(function (el) { if (o[el.dataset.field]) el.textContent = o[el.dataset.field]; });
  }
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
      if (form.dataset.next === "onboarding") {
        var errs = [], f = function (id) { return form.querySelector("#" + id); };
        var uname = f("j-username").value.trim();
        if (!/^[A-Za-z0-9_]{3,20}$/.test(uname)) errs.push("Username: 3–20 letters, numbers or underscores.");
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f("j-email").value.trim())) errs.push("Enter an email address.");
        if (f("j-pass").value.length < 8) errs.push("Password: at least 8 characters.");
        var dob = f("j-dob").value, age = 0;
        if (dob) { var b = dob.split("-").map(Number), t = new Date(); age = t.getFullYear() - b[0] - ((t.getMonth() + 1 < b[1] || (t.getMonth() + 1 === b[1] && t.getDate() < b[2])) ? 1 : 0); }
        if (!dob) errs.push("Enter your date of birth."); else if (age < TT_POLICY.min_age) errs.push("You must be " + TT_POLICY.min_age + " or older to join.");
        var rel = form.querySelector("input[name=rel]:checked");
        if (!rel) errs.push("Answer the question about relationships.");
        else if (rel.value === "yes") errs.push("Please talk to your partner before joining.");
        var box = form.querySelector("[data-errors]");
        if (errs.length) { box.hidden = false; box.innerHTML = "<b>Please fix:</b><ul>" + errs.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>"; box.scrollIntoView({ block: "center" }); return; }
        set(LOCAL, JSON.stringify({ slug: "me", username: uname, role: r, avatar_url: base + "/assets/img/avatars/new-member.svg", city: "langley-bc", city_name: "Langley", bio: "", comfort: [], status: "active", last_checkup: new Date().toISOString().slice(0, 10) }));
        try { localStorage.removeItem("tt_media_local:me"); } catch (e) {}   // a new joiner starts with no photos
        TT.signIn(r, "me");
      } else {
        TT.signIn(r, picked ? picked.dataset.member : null);
      }
      var next = form.dataset.next === "onboarding" ? "/verify/?course=" + r : (r === "admin" ? "/admin/" : "/dashboard/");
      window.location.href = base + next;
    });
  });

  document.querySelectorAll("input[name=rel]").forEach(function (r) {
    r.addEventListener("change", function () { var y = document.querySelector("[data-rel-yes]"); if (y) y.hidden = r.value !== "yes"; });
  });

  document.querySelectorAll("[data-needs-account]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (!role()) { e.preventDefault(); window.location.href = base + "/join/" + (location.pathname.indexOf("/peers/") >= 0 ? "?role=peer" : ""); }
    });
  });
})();
