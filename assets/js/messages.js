// Messages: sample conversations from data/messages.yml plus anything sent in this browser.
(function () {
  var base = TT.base, KEY = "tt_messages_local";
  var esc = function (s) { var d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  var local = TT.readJSON(KEY, { added: {}, status: {}, created: [], seen: {} });
  local.seen = local.seen || {}; local.calls = local.calls || {}; local.reports = local.reports || [];
  var MIN_FIRST = TT_POLICY.first_message_min_chars || 80;
  var EXPIRE_DAYS = TT_POLICY.request_expiry_days, WEEKLY_CAP = TT_POLICY.weekly_request_cap, INTRO_MIN = TT_POLICY.intro_call_minutes; // from data/policy.yml
  // Phone numbers, emails, @handles and links are never sent: calls and messages stay in the app.
  var CONTACT = /(\+?\d[\d\s().-]{6,}\d)|([\w.+-]+@[\w-]+\.[\w.]+)|(^|\s)@\w{2,}|(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|ca|net|org|io|me|app|ly)\b/i;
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
    // Demo data can give times relative to today ("-2d 16:20") so open requests don't expire in the demo.
    var rel = function (s) { var m = /^-(\d+)d (\d\d:\d\d)$/.exec(s || ""); if (!m) return s; var d = new Date(Date.now() - m[1] * 864e5), p = function (x) { return String(x).padStart(2, "0"); }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + m[2]; };
    convos.forEach(function (c) {
      c.messages.forEach(function (m) { m.at = rel(m.at); }); if (c.seen_at) c.seen_at = rel(c.seen_at);
      c.messages = c.messages.concat(local.added[c.id] || []);
      if (local.status[c.id]) c.status = local.status[c.id];
      if (local.seen[c.id] && !c.seen_at) c.seen_at = local.seen[c.id];
      c.calls_allowed_by = (c.calls_allowed_by || []).slice();
      Object.keys(local.calls[c.id] || {}).forEach(function (who) {
        var on = local.calls[c.id][who], i = c.calls_allowed_by.indexOf(who);
        if (on && i < 0) c.calls_allowed_by.push(who); if (!on && i >= 0) c.calls_allowed_by.splice(i, 1);
      });
      if (c.status === "request" && days(c.messages[0].at) >= EXPIRE_DAYS) c.status = "expired";
    });
    var mine = convos.filter(function (c) { return c.members.indexOf(me.slug) >= 0; });
    var other = function (c) { return who(c.members[0] === me.slug ? c.members[1] : c.members[0]); };
    var withSlug = new URLSearchParams(location.search).get("with");
    if (root.dataset.messages === "thread") thread(withSlug); else inbox();

    function inbox() {
      if (!mine.length) { root.innerHTML = "<p class='muted'>No messages yet. <a href='" + base + "/find/'>Find a Pro</a> or <a href='" + base + "/peers/'>browse Peers</a> and say hi.</p>"; return; }
      var score = function (c) { var o = other(c), s = (o.reply_rate || 0) + (o.reviews || 0) * 2 + (o.joined && days(o.joined + " 00:00") >= 30 ? 20 : 0); return s; };
      var inReq = function (c) { return c.status === "request" && c.started_by !== me.slug; };
      mine.sort(function (a, b) { var ia = inReq(a), ib = inReq(b); if (ia !== ib) return ia ? -1 : 1; if (ia && ib) return score(b) - score(a); return a.messages[a.messages.length - 1].at < b.messages[b.messages.length - 1].at ? 1 : -1; });
      var nReq = mine.filter(inReq).length;
      root.innerHTML = (nReq > 1 ? "<p class='small muted' style='margin:0 0 8px'>New requests first, most trusted senders at the top: reply rate, reviews from real sessions, time on ClearCuddle.</p>" : "") + "<div class='inbox'>" + mine.map(function (c) {
        var o = other(c), last = c.messages[c.messages.length - 1];
        var tag = c.status === "request" ? (c.started_by === me.slug ? "<span class='badge badge-plain'>" + (c.seen_at ? "Seen" : "Request sent") + "</span>" : "<span class='badge'>New request</span>") : c.status === "declined" ? "<span class='badge badge-plain'>Not interested</span>" : c.status === "expired" ? "<span class='badge badge-plain'>No reply</span>" : c.status === "blocked" ? "<span class='badge badge-plain'>Blocked</span>" : "";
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
      var oo = Object.assign({}, o, TT.overrides()[o.slug] || {});
      if (isNew && (oo.requirements || []).length) {
        var media = TT.readJSON("tt_media_local:" + me.slug, {}), photoOk = me.slug !== "me" || !!(media.main && media.main.verified);
        var est = !!me.joined && days(me.joined + " 00:00") >= 7;
        var need = { photo_verified: ["a verified main photo", photoOk], established: ["been a member for at least 7 days", est] };
        var miss = oo.requirements.filter(function (k) { return need[k] && !need[k][1]; });
        if (miss.length) { root.innerHTML = head + "<div class='note small'><b>" + esc(o.username) + " only accepts requests from members with " + oo.requirements.map(function (k) { return need[k] ? need[k][0] : k; }).join(" and ") + ".</b> You haven't met " + (miss.length > 1 ? "these" : "this") + " yet, so you can't send a request. Nothing was sent.</div>"; return; }
      }
      var body = "";
      if (isNew) body = "<div class='note small'>Your first message goes as a request. " + esc(o.username) + " can accept, suggest another time, or say not interested. Keep contact details in the app.</div>";
      else body = "<div class='bubbles'>" + c.messages.map(function (m) {
        return "<div class='bubble " + (m.from === me.slug ? "mine" : "theirs") + "'>" + esc(m.text) + "<span>" + esc(m.at.slice(5)) + "</span></div>";
      }).join("") + "</div>";
      var incomingReq = c && c.status === "request" && c.started_by !== me.slug;
      var outgoingReq = c && c.status === "request" && c.started_by === me.slug;
      var closed = c && (c.status === "declined" || c.status === "expired" || c.status === "blocked");
      var open = c && c.status === "open";
      var iStarted = c && c.started_by === me.slug;
      if (incomingReq && !c.seen_at) { c.seen_at = now(); local.seen[c.id] = c.seen_at; save(); }
      var status = "";
      if (outgoingReq) status = "<div class='note small'>" + (c.seen_at ? "<b>Seen " + esc(c.seen_at.slice(5)) + ".</b> " : "<b>Not seen yet.</b> ") + esc(o.username) + " has until " + addDays(c.messages[0].at, EXPIRE_DAYS) + " to accept or say not interested. After that the request closes and counts as a missed reply on their profile.</div>";
      if (incomingReq) status = "<div class='note small'><b>Please answer.</b> Accept, suggest another time, or tap Not interested. It's one tap, and kinder than silence. Not interested counts as a reply, so it never lowers your reply rate. This request closes on " + addDays(c.messages[0].at, EXPIRE_DAYS) + ", and an unanswered request counts against your reply rate.</div>";
      if (c && c.status === "declined") status = "<div class='note small'>" + (iStarted ? "<b>" + esc(o.username) + " isn't interested.</b> No hard feelings. You can't message them again." : "<b>You said not interested.</b> " + esc(o.username) + " has been told and can't message you again. This counts as a reply.") + "</div>";
      if (c && c.status === "blocked") status = "<div class='note small'><b>You blocked " + esc(o.username) + ".</b> They can't message or call you. Your report went to the safety team.</div>";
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
        (isNew ? "<div class='guided' data-guided><b>A good first message</b> says why their profile caught your eye, what you're hoping for, and a position they marked Fine. At least " + MIN_FIRST + " characters. <div class='chip-row' style='margin-top:8px'><button type='button' class='chip' data-start='What caught my eye on your profile: '>Why their profile</button><button type='button' class='chip' data-start='What I\u2019m hoping for: '>What you're hoping for</button>" + ((oo.comfort || []).filter(function (x) { return x.level === "fine"; }).slice(0, 2).map(function (x) { return "<button type='button' class='chip' data-start='I saw you marked " + esc(x.name) + " as Fine. '>" + esc(x.name) + "</button>"; }).join("")) + "</div></div>" : "") +
        "<form class='compose' data-compose><label class='skip' for='msg'>Message</label><textarea class='field' id='msg' rows='" + (isNew ? 4 : 2) + "' placeholder='Write a message' required></textarea><button class='btn' type='submit'>Send</button></form>" + (isNew ? "<p class='small muted' style='margin:4px 0 0' data-count-chars>0 / " + MIN_FIRST + " characters</p>" : "") + (isNew ? "<p class='small muted' style='margin:6px 0 0'>By sending this, you agree to the <a href='" + base + "/code-of-conduct/'>code of conduct</a>.</p>" : "");
      var calls = "";
      if (open) {
        var theyAllow = c.calls_allowed_by.indexOf(o.slug) >= 0, iAllow = c.calls_allowed_by.indexOf(me.slug) >= 0;
        calls = "<div class='calls'><div class='calls-row'>" +
          (theyAllow ? "<div class='small'><b>" + esc(o.username) + " allows calls from you.</b> Not recorded. Your number stays private.</div><div class='calls-btns'><button class='btn btn-sm btn-ghost' data-call='voice'>Voice call</button><button class='btn btn-sm' data-call='video'>Video call</button></div>"
            : "<div class='small'><b>" + esc(o.username) + " hasn't allowed calls from you yet.</b> Nobody can call anyone until they allow it.</div><div class='calls-btns'><button class='btn btn-sm btn-ghost' data-ask>Ask to allow calls</button></div>") +
          "</div><label class='calls-allow small'><input type='checkbox' data-allow" + (iAllow ? " checked" : "") + "> Allow calls from " + esc(o.username) + " <span class='muted'>(only them, only in this chat; turn off any time)</span></label>" +
          "<p class='small muted' style='margin:6px 0 0'>Calls ring only while ClearCuddle is open. Otherwise you get a notification. It never rings your real phone. A free video intro before a first session runs about " + INTRO_MIN + " minutes.</p></div>";
      }
      var space = "";
      if (open && oo.role === "pro" && (oo.space_photos || []).length) space = "<div class='space-card'><b>Where we'll cuddle</b><div class='small muted'>Shared by " + esc(oo.first || oo.username) + " because your booking is confirmed. Address: [shared here on confirmation]</div><div class='space-grid'>" + oo.space_photos.map(function (p) { var src = p.src || (base + "/assets/img/space/" + p.img + ".svg"); return "<figure><img src='" + esc(src) + "' alt='" + esc(p.note || "Photo of the space") + "'><figcaption>" + esc(p.note || "") + "</figcaption></figure>"; }).join("") + "</div></div>";
      var report = c && !closed ? "<p class='small' style='margin:14px 0 0'><button class='linkish' data-report>Report or block " + esc(o.username) + "</button></p>" : "";
      root.innerHTML = head + capNote + body + status + space + calls + actions + compose + report;
      var allow = root.querySelector("[data-allow]");
      if (allow) allow.onchange = function () { (local.calls[c.id] = local.calls[c.id] || {})[me.slug] = allow.checked; save(); location.reload(); };
      var ask = root.querySelector("[data-ask]");
      if (ask) ask.onclick = function () { (local.added[c.id] = local.added[c.id] || []).push({ from: me.slug, at: now(), text: "Could you allow calls from me? A quick video intro before we meet would help." }); save(); location.reload(); };
      root.querySelectorAll("[data-call]").forEach(function (b) { b.onclick = function () { callDialog(o, b.dataset.call); }; });
      var rep = root.querySelector("[data-report]");
      if (rep) rep.onclick = function () { reportDialog(o, c); };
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
        form.insertAdjacentHTML("beforebegin", "<p class='note small'><b>Video intros</b> run inside the app, without sharing phone numbers. Once " + esc(o.username) + " accepts your request, they can allow calls from you.</p>");
      }
      var ta = form && form.querySelector("textarea"), cc = root.querySelector("[data-count-chars]");
      if (ta && cc) ta.addEventListener("input", function () { cc.textContent = ta.value.trim().length + " / " + MIN_FIRST + " characters"; });
      root.querySelectorAll("[data-start]").forEach(function (b) { b.onclick = function () { ta.value = (ta.value ? ta.value.trim() + " " : "") + b.dataset.start; ta.focus(); ta.dispatchEvent(new Event("input")); }; });
      if (form) form.addEventListener("submit", function (e) {
        e.preventDefault();
        var text = form.querySelector("textarea").value.trim(); if (!text) return;
        var err = root.querySelector("[data-contact-err]"); if (err) err.remove();
        if (isNew && text.length < MIN_FIRST) { form.insertAdjacentHTML("afterend", "<p class='note small note-danger' data-contact-err role='alert'><b>Tell them a bit more first.</b> A first message needs at least " + MIN_FIRST + " characters: why their profile, what you're hoping for. \u201cHey, want to cuddle?\u201d isn't enough to answer.</p>"); return; }
        if (CONTACT.test(text)) { form.insertAdjacentHTML("afterend", "<p class='note small note-danger' data-contact-err role='alert'><b>Not sent: it had a phone number, email, handle or link.</b> Calls and messages stay in the app, so neither of you has to share contact details.</p>"); return; }
        if (isNew) { local.created.push({ id: "c-local-" + slug, members: [me.slug, slug], started_by: me.slug, status: "request", messages: [{ from: me.slug, at: now(), text: text }] }); }
        else (local.added[c.id] = local.added[c.id] || []).push({ from: me.slug, at: now(), text: text });
        save(); location.reload();
      });
    }

    function dlg(html) {
      var d = document.createElement("dialog"); d.className = "sheet"; d.innerHTML = html;
      document.body.appendChild(d); d.addEventListener("close", function () { d.remove(); }); d.showModal(); return d;
    }
    function callDialog(o, kind) {
      var label = kind === "video" ? "Video call" : "Voice call";
      var d = dlg("<div class='sheet-body' data-stage='ring'><div class='eyebrow'>" + label + " · not recorded</div><h2>Calling " + esc(o.username) + "…</h2><p class='small muted'>If " + esc(o.username) + " isn't in ClearCuddle right now, they get a notification instead. Nothing rings their real phone. Prototype only: no real call is made.</p><div class='sheet-btns'><button class='btn' data-go='live'>Pretend they answered</button><button class='btn btn-quiet' data-go='close'>Cancel</button></div></div>");
      var body = d.querySelector(".sheet-body");
      d.addEventListener("click", function (e) {
        var go = e.target.closest("[data-go]"); if (!go) return; go = go.dataset.go;
        if (go === "close") d.close();
        if (go === "live") body.innerHTML = "<div class='eyebrow'>" + label + " with " + esc(o.username) + "</div><h2>Connected</h2><p class='small'><span class='badge'>Not recorded</span> Good things to cover: your comfort list, where you'll meet, and anything that's off limits.</p><div class='sheet-btns'><button class='btn btn-quiet btn-sm' aria-pressed='false' data-go='toggle'>Mute</button>" + (kind === "video" ? "<button class='btn btn-quiet btn-sm' aria-pressed='false' data-go='toggle'>Camera off</button>" : "") + "<button class='btn btn-danger' data-go='end'>End call</button><button class='btn btn-quiet btn-sm' data-go='endreport'>End and report</button></div>";
        if (go === "toggle") { var on = e.target.getAttribute("aria-pressed") !== "true"; e.target.setAttribute("aria-pressed", on); e.target.classList.toggle("is-on", on); }
        if (go === "end") body.innerHTML = "<h2>Call ended</h2><p class='small muted'>Not recorded. Saying no after a call is always okay.</p><div class='sheet-choices'>" + (o.role === "pro" ? "<a class='btn' href='" + base + "/pros/" + o.slug + "/'>Good, keep going</a>" : "<button class='btn' data-go='close'>Good, keep going</button>") + "<button class='btn btn-quiet' data-go='close'>Not sure yet</button><button class='btn btn-quiet' data-go='report'>Something felt off</button></div>";
        if (go === "endreport" || go === "report") { d.close(); var cc = mine.find(function (x) { return x.members.indexOf(o.slug) >= 0; }); reportDialog(o, cc); }
      });
    }
    function reportDialog(o, c) {
      var reasons = ["Pushed past my limits or the rules", "Sexual or romantic messages", "Asked to talk or pay off the app", "Harassment or threats", "Fake profile or not who they say", "Something else"];
      var d = dlg("<form class='sheet-body' method='dialog' data-report-form><h2>Report or block " + esc(o.username) + "</h2><fieldset class='reasons'><legend class='small'><b>What happened?</b></legend>" + reasons.map(function (r, i) { return "<label><input type='radio' name='why' value='" + i + "'" + (i ? "" : " checked") + "> " + r + "</label>"; }).join("") + "</fieldset><label class='small' for='rep-note'><b>Anything to add?</b> (optional)</label><textarea class='field' id='rep-note' rows='2'></textarea><label class='small calls-allow'><input type='checkbox' data-block checked> Also block " + esc(o.username) + ": no more messages or calls</label><p class='small muted'>This conversation is attached for the safety team. In danger right now? Call 911.</p><div class='sheet-btns'><button class='btn btn-danger' type='submit'>Send report</button><button class='btn btn-quiet' type='button' data-go='close'>Cancel</button></div></form>");
      d.querySelector("[data-go='close']").onclick = function () { d.close(); };
      d.querySelector("[data-report-form]").addEventListener("submit", function () {
        var f = d.querySelector("[data-report-form]");
        local.reports.push({ with: o.slug, conversation: c && c.id, reason: reasons[+f.querySelector("input[name=why]:checked").value], note: f.querySelector("textarea").value, at: now() });
        if (c && f.querySelector("[data-block]").checked) local.status[c.id] = "blocked";
        save(); setTimeout(function () { location.reload(); }, 0);
      });
    }
  });
})();
