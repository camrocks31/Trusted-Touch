// Course + quiz. Reads the central rules, courses and question bank (built from data/*.yml).
(function () {
  var base = window.TT_BASE || "";
  var params = new URLSearchParams(location.search);
  var courseKey = params.get("course") || (window.TT && TT.role()) || "client";
  var stage = document.querySelector("[data-stage]");
  var esc = function (s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; };

  Promise.all(["courses", "questions", "rules"].map(function (n) {
    return fetch(base + "/assets/data/" + n + ".json").then(function (r) { return r.json(); });
  })).then(function (res) { start(res[0], res[1], res[2]); });

  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function start(courses, questions, rules) {
    var course = courses.courses[courseKey] || courses.courses.client;
    document.querySelector("[data-course-title]").textContent = course.title;
    var steps = course.steps;
    var bar = document.querySelector("[data-progress]");
    bar.innerHTML = steps.map(function () { return "<span></span><span></span>"; }).join("");
    var marks = bar.querySelectorAll("span");
    var mark = 0;
    var i = 0;
    var total = steps.length * 2;
    function label(what) { document.querySelector("[data-step-label]").textContent = "Part " + (mark + 1) + " of " + total + " · " + what; }
    next();

    function next() {
      if (i >= steps.length) return done();
      var step = steps[i];
      lesson(step, function () { mark++; paint(); quiz(step, function () { mark++; paint(); i++; next(); }); });
    }
    function paint() { marks.forEach(function (m, k) { m.className = k < mark ? "done" : ""; }); }

    function lesson(step, cont) {
      var mod = courses.modules[step.module];
      label("Lesson: " + mod.title);
      var cards;
      if (step.module === "core") cards = rules.groups.filter(function (g) { return g.id !== "peers"; });
      else if (step.module === "peer") cards = rules.groups.filter(function (g) { return g.id === "peers"; });
      else if (mod.cards) cards = mod.cards;
      else cards = [{ title: mod.title, rules: [], todo: true }];
      var k = 0;
      show();
      function show() {
        var g = cards[k];
        var html = "<h2 style='font-size:22px'>" + esc(mod.title) + "</h2><p class='muted'>" + esc(mod.length) +
          (cards.length > 1 ? " · card " + (k + 1) + " of " + cards.length : "") + "</p>" +
          "<div class='rule-group lesson-card'><h3>" + esc(g.title) + "</h3>" +
          (g.todo ? "<div class='todo'>[Lesson content for this module comes from the course outline doc. Prototype shows the quiz only.]</div>" :
            "<ul>" + g.rules.map(function (r) { return "<li>" + esc(r.text) + "</li>"; }).join("") + "</ul>") + "</div>" +
          "<div style='display:flex;gap:10px;margin-top:18px'>" + (k > 0 ? "<button class='btn btn-ghost' data-back>Back</button>" : "") +
          "<button class='btn' style='flex:1' data-go>" + (k < cards.length - 1 ? "Next" : "Start the quiz") + "</button></div>";
        stage.innerHTML = html;
        stage.querySelector("[data-go]").onclick = function () { if (k < cards.length - 1) { k++; show(); } else cont(); };
        var bk = stage.querySelector("[data-back]"); if (bk) bk.onclick = function () { k--; show(); };
        window.scrollTo(0, 0);
      }
    }

    function quiz(step, cont) {
      var pool = questions.filter(function (q) { return q.module === step.module; });
      var draw = shuffle(pool).slice(0, Math.min(step.draw, pool.length));
      var queue = draw.slice();
      var right = 0;
      label("Quiz: " + courses.modules[step.module].title);
      ask();
      function ask() {
        if (!queue.length) return cont();
        var q = queue.shift();
        var opts = shuffle(q.options);
        stage.innerHTML = "<div class='eyebrow'>Quick check · " + right + " of " + draw.length + " right so far</div>" +
          "<h2 style='font-size:22px'>" + esc(q.prompt) + "</h2><div class='answers' role='group'>" +
          opts.map(function (o, k) { return "<button class='answer' data-k='" + k + "'><span>" + esc(o.text) + "</span><b></b></button>"; }).join("") +
          "</div><div data-fb></div>";
        stage.querySelectorAll(".answer").forEach(function (b) {
          b.onclick = function () {
            var o = opts[+b.dataset.k];
            stage.querySelectorAll(".answer").forEach(function (x) { x.disabled = true; });
            b.classList.add(o.correct ? "right" : "wrong");
            b.querySelector("b").textContent = o.correct ? "✓" : "✕";
            if (o.correct) right++; else {
              queue.push(q); // wrong answers come back later in the same attempt
              stage.querySelectorAll(".answer").forEach(function (x) {
                if (opts[+x.dataset.k].correct) { x.classList.add("right"); x.querySelector("b").textContent = "✓"; }
              });
            }
            stage.querySelector("[data-fb]").innerHTML = "<div class='feedback " + (o.correct ? "right" : "wrong") + "'>" +
              (o.correct ? "Right. " + esc(o.why) : "Not quite. " + esc(o.why) + " The right answer is marked in green. This question will come back.") +
              "</div><button class='btn btn-block' style='margin-top:14px' data-next>Next</button>";
            stage.querySelector("[data-next]").onclick = ask;
          };
        });
        window.scrollTo(0, 0);
      }
    }

    function done() {
      var dest = courseKey === "pro" ? "/dashboard/" : courseKey === "peer" ? "/peers/" : "/find/";
      document.querySelector("[data-step-label]").textContent = "Done";
      stage.innerHTML = "<div class='feedback right' style='margin:12px 0 18px'>You passed. Your Verified and Trained badges are on your profile.</div>" +
        (course.live_review ? "<p>Last step for Pros: book your 20-minute live review. <span class='muted'>(Prototype: skipped.)</span></p>" : "") +
        "<a class='btn btn-block' href='" + base + dest + "'>Continue</a>";
    }
  }
})();
