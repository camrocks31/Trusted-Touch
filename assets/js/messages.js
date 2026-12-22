// Messages: sample conversations from data/messages.yml plus anything sent in this browser.
(function () {
  var base = TT.base, KEY = "tt_messages_local";
  var esc = function (s) { var d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  var local = TT.readJSON(KEY, { added: {}, status: {}, created: [] });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(local)); } catch (e) {} }
  function now() { var d = new Date(), p = function (x) { return String(x).padStart(2, "0"); }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()); }

  Promise.all([TT.loadMembers(), fetch(base + "/assets/data/messages.json").then(function (r) { return r.json(); })]).then(function (res) {
    var members = res[0], convos = res[1].concat(local.created);
    var me = TT.me(members), root = document.querySelector("[data-messages]");
    if (!TT.role()) { root.innerHTML = "<div class='note'>Sign in to see your messages. <a href='" + base + "/signin/'>Sign in</a></div>"; return; }
    if (TT.impersonating()) { root.innerHTML = "<div class='note'><b>Messages are hidden while impersonating.</b> An admin can read a conversation only when a report about it is open.</div>"; return; }
    if (!me) { root.innerHTML = "<div class='note'>No profile found for this account.</div>"; return; }
    var who = function (slug) { return slug === "me" ? me : members.find(function (x) { return x.slug === slug; }); };
    convos.forEach(function (c) {
      c.messages = c.messages.concat(local.added[c.id] || []);
      if (local.status[c.id]) c.status = local.status[c.id];
    });
    var mine = convos.filter(function (c) { return c.members.indexOf(me.slug) >= 0; });
    var other = function (c) { return who(c.members[0] === me.slug ? c.members[1] : c.members[0]); };
    var withSlug = new URLSearchParams(location.search).get("with");
    if (root.dataset.messages === "thread") thread(withSlug); else inbox();

    function inbox() {
      if (!mine.length) { root.innerHTML = "<p class='muted'>No messages yet. <a href='" + base + "/find/'>Find a Pro</a> or <a href='" + base + "/peers/'>browse Peers</a> and say hi.</p>"; return; }
      mine.sort(function (a, b) { return a.messages[a.messages.length - 1].at < b.messages[b.messages.length - 1].at ? 1 : -1; });
      root.innerHTML = "<div class='inbox'>" + mine.map(function (c) {
        var o = other(c), last = c.messages[c.messages.length - 1];
        var tag = c.status === "request" ? (c.started_by === me.slug ? "<span class='badge badge-plain'>Request sent</span>" : "<span class='badge'>New request</span>") : c.status === "declined" ? "<span class='badge badge-plain'>Closed</span>" : "";
        return "<a class='inbox-row' href='" + base + "/messages/thread/?with=" + o.slug + "'><img src='" + o.avatar_url + "' alt=''><div class='inbox-body'><div class='inbox-top'><b>" + esc(o.username) + "</b>" + tag + "</div><div class='small muted inbox-last'>" + (last.from === me.slug ? "You: " : "") + esc(last.text) + "</div></div><span class='small muted'>" + esc(last.at.slice(5, 10)) + "</span></a>";
      }).join("") + "</div>";
    }

    function thread(slug) {
      var o = who(slug);
      if (!o) { root.innerHTML = "<p>That member wasn't found. <a href='" + base + "/messages/'>Back to messages</a></p>"; return; }
      var c = mine.find(function (x) { return x.members.indexOf(slug) >= 0; });
      var isNew = !c;
      var profileUrl = base + (o.role === "pro" ? "/pros/" : o.role === "peer" ? "/peers/" : "/") + (o.role === "pro" || o.role === "peer" ? o.slug + "/" : "");
      var head = "<a class='small' href='" + base + "/messages/'>← Messages</a><div class='thread-head'><img src='" + o.avatar_url + "' alt=''><div><a href='" + profileUrl + "'><b>" + esc(o.username) + "</b></a><div class='small muted'>" + esc(o.reply_label || "") + (o.reply_rate != null ? " · replies to " + o.reply_rate + "% of messages" : "") + "</div><div class='small muted'>" + esc(o.last_active_label || "") + "</div></div></div>";
      var body = "";
      if (isNew) body = "<div class='note small'>Your first message goes as a request. " + esc(o.username) + " can accept, suggest another time, or say not interested. Keep contact details in the app.</div>";
      else body = "<div class='bubbles'>" + c.messages.map(function (m) {
        return "<div class='bubble " + (m.from === me.slug ? "mine" : "theirs") + "'>" + esc(m.text) + "<span>" + esc(m.at.slice(5)) + "</span></div>";
      }).join("") + "</div>";
      var incomingReq = c && c.status === "request" && c.started_by !== me.slug;
      var outgoingReq = c && c.status === "request" && c.started_by === me.slug;
      var closed = c && c.status === "declined";
      var actions = incomingReq ? "<div class='req-actions'><button class='btn btn-sm' data-act='open'>Accept</button><button class='btn btn-sm btn-ghost' data-act='suggest'>Suggest another time</button><button class='btn btn-sm btn-quiet' data-act='declined'>Not interested</button></div>" : "";
      var compose = closed ? "<p class='muted small'>This conversation is closed.</p>" :
        incomingReq ? "<p class='muted small'>Accept the request to reply.</p>" :
        outgoingReq ? "<p class='muted small'>Request sent. You can send more once " + esc(o.username) + " accepts.</p>" :
        "<form class='compose' data-compose><label class='skip' for='msg'>Message</label><textarea class='field' id='msg' rows='2' placeholder='Write a message' required></textarea><button class='btn' type='submit'>Send</button></form>";
      root.innerHTML = head + body + actions + compose;
      var bub = root.querySelector(".bubbles"); if (bub) bub.scrollTop = bub.scrollHeight;
      root.querySelectorAll("[data-act]").forEach(function (b) {
        b.onclick = function () {
          var a = b.dataset.act;
          if (a === "suggest") { local.status[c.id] = "open"; (local.added[c.id] = local.added[c.id] || []).push({ from: me.slug, at: now(), text: "Thanks for reaching out! That time doesn't work for me. Could we look at another day?" }); }
          else local.status[c.id] = a;
          save(); location.reload();
        };
      });
      var form = root.querySelector("[data-compose]");
      if (form) form.addEventListener("submit", function (e) {
        e.preventDefault();
        var text = form.querySelector("textarea").value.trim(); if (!text) return;
        if (isNew) { local.created.push({ id: "c-local-" + slug, members: [me.slug, slug], started_by: me.slug, status: "request", messages: [{ from: me.slug, at: now(), text: text }] }); }
        else (local.added[c.id] = local.added[c.id] || []).push({ from: me.slug, at: now(), text: text });
        save(); location.reload();
      });
    }
  });
})();
