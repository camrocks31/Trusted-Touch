// Messages: sample conversations from data/messages.yml plus anything sent in this browser.
(function () {
  var base = TT.base, KEY = "tt_messages_local";
  var esc = function (s) { var d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  var local = TT.readJSON(KEY, { added: {}, status: {}, created: [], seen: {} });
  local.seen = local.seen || {};
  var EXPIRE_DAYS = TT_POLICY.request_expiry_days, WEEKLY_CAP = TT_POLICY.weekly_request_cap; // from data/policy.yml
  var toDate = function (s) { return new Date(s.replace(" ", "T")); };
  var days = function (s) { return (Date.now() - toDate(s).getTime()) / 864e5; };
  var addDays = function (s, n) { var d = toDate(s); d.setDate(d.getDate() + n); return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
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
      if (local.seen[c.id] && !c.seen_at) c.seen_at = local.seen[c.id];
      if (c.status === "request" && days(c.messages[0].at) >= EXPIRE_DAYS) c.status = "expired";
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
        var tag = c.status === "request" ? (c.started_by === me.slug ? "<span class='badge badge-plain'>" + (c.seen_at ? "Seen" : "Request sent") + "</span>" : "<span class='badge'>New request</span>") : c.status === "declined" ? "<span class='badge badge-plain'>Not interested</span>" : c.status === "expired" ? "<span class='badge badge-plain'>No reply</span>" : "";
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
      if (isNew && (TT.hiddenSlug(o.slug) || o.status === "dormant" || o.dormant)) { root.innerHTML = head + "<div class='note small'><b>" + esc(o.username) + " isn't taking new requests right now.</b></div>"; return; }
      var body = "";
      if (isNew) body = "<div class='note small'>Your first message goes as a request. " + esc(o.username) + " can accept, suggest another time, or say not interested. Keep contact details in the app.</div>";
      else body = "<div class='bubbles'>" + c.messages.map(function (m) {
        return "<div class='bubble " + (m.from === me.slug ? "mine" : "theirs") + "'>" + esc(m.text) + "<span>" + esc(m.at.slice(5)) + "</span></div>";
      }).join("") + "</div>";
      var incomingReq = c && c.status === "request" && c.started_by !== me.slug;
      var outgoingReq = c && c.status === "request" && c.started_by === me.slug;
      var closed = c && (c.status === "declined" || c.status === "expired");
      var iStarted = c && c.started_by === me.slug;
      if (incomingReq && !c.seen_at) { c.seen_at = now(); local.seen[c.id] = c.seen_at; save(); }
      var status = "";
      if (outgoingReq) status = "<div class='note small'>" + (c.seen_at ? "<b>Seen " + esc(c.seen_at.slice(5)) + ".</b> " : "<b>Not seen yet.</b> ") + esc(o.username) + " has until " + addDays(c.messages[0].at, EXPIRE_DAYS) + " to accept or say not interested. After that the request closes and counts as a missed reply on their profile.</div>";
      if (incomingReq) status = "<div class='note small'><b>Please answer.</b> Accept, suggest another time, or tap Not interested. It's one tap, and kinder than silence. This request closes on " + addDays(c.messages[0].at, EXPIRE_DAYS) + ", and an unanswered request counts against your reply rate.</div>";
      if (c && c.status === "declined") status = "<div class='note small'>" + (iStarted ? "<b>" + esc(o.username) + " isn't interested.</b> No hard feelings. You can't message them again." : "<b>You said not interested.</b> " + esc(o.username) + " has been told and can't message you again.") + "</div>";
      if (c && c.status === "expired") status = "<div class='note small'>" + (iStarted ? "<b>No answer in " + EXPIRE_DAYS + " days, so this request closed.</b> You can't send " + esc(o.username) + " another request for <b>[period to be decided]</b>." : "<b>You didn't answer within " + EXPIRE_DAYS + " days, so this request closed.</b> It counts as a missed reply on your profile.") + "</div>";
      var capNote = "", capped = false;
      if (isNew && me.role === "peer" && o.role === "peer") {
        var weekAgo = Date.now() - 7 * 864e5;
        var sent = convos.filter(function (x) { return x.started_by === me.slug && toDate(x.messages[0].at).getTime() >= weekAgo; }).length;
        capped = sent >= WEEKLY_CAP;
        capNote = "<div class='note small'><b>New requests this week: " + sent + " of " + WEEKLY_CAP + "</b> (limit to be decided). Starting conversations is free at launch. Later it needs a Peer pass; replying always stays free. <a href='" + base + "/pricing/'>Pricing</a></div>";
      }
      var actions = incomingReq ? "<div class='req-actions'><button class='btn btn-sm' data-act='open'>Accept</button><button class='btn btn-sm btn-ghost' data-act='suggest'>Suggest another time</button><button class='btn btn-sm btn-quiet' data-act='declined'>Not interested</button></div>" : "";
      var compose = closed ? "" : capped ? "<p class='muted small'>You've reached this week's limit for new requests. Try again in a few days.</p>" :
        incomingReq ? "<p class='muted small'>Accept the request to reply.</p>" :
        outgoingReq ? "<p class='muted small'>Request sent. You can send more once " + esc(o.username) + " accepts.</p>" :
        "<form class='compose' data-compose><label class='skip' for='msg'>Message</label><textarea class='field' id='msg' rows='2' placeholder='Write a message' required></textarea><button class='btn' type='submit'>Send</button></form>" + (isNew ? "<p class='small muted' style='margin:6px 0 0'>By sending this, you agree to the <a href='" + base + "/code-of-conduct/'>code of conduct</a>.</p>" : "");
      root.innerHTML = head + capNote + body + status + actions + compose;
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
      if (form && new URLSearchParams(location.search).get("intro")) {
        form.querySelector("textarea").value = "Hi! Before booking, could we do a free 15-minute video intro?";
        form.insertAdjacentHTML("beforebegin", "<p class='note small'><b>Video intros</b> will run inside the app, without sharing phone numbers. In this prototype, ask by message.</p>");
      }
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
