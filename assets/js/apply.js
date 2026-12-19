/* Book a call application: the booking questions, contact step and calendar.
   One component, mounted inline on the VSL page (#apply) and on /book/.
   Questions and disqualifiers: the KIS sales team's pre-call list (2026-11-26).
   Disqualified visitors get the "not yet" answer in place, no page change.
   Needs funnel.js and calendar.js. */
(function () {
  "use strict";
  var KIS = (window.KIS = window.KIS || {});

  var QUESTIONS = [
    { key: "business", q: "Do you coach online?", options: [
      ["online", "Yes, online coaching is my business"],
      ["hybrid", "Yes, online plus in person"],
      ["in_person", "No, I only work in person", 1],
      ["vendor", "I run an agency or sell to coaches", 1],
      ["other", "My business isn't fitness, health or coaching", 1]] },
    { key: "revenue", q: "Roughly what do you collect in a month?", hint: "So we send you to the right next step.", options: [
      ["0", "Under $5K, or fewer than 10 clients"], ["5000", "$5K to $20K"], ["20000", "$20K to $50K"], ["50000", "$50K or more"]] },
    { key: "tools", multi: true, q: "What are you using today to run the business?", hint: "Tap all that apply.", options: [
      ["ghl", "GoHighLevel"], ["trainerize", "Trainerize"],
      ["other_app", "Another coaching app (TrueCoach, Everfit, Hubfit, others)"],
      ["email_dm", "Email or DM tools (Kit, ManyChat, others)"],
      ["course", "Course or community platform"], ["manual", "Mostly spreadsheets and DMs"]] },
    { key: "why_now", q: "Why is now the right time for a call?", options: [
      ["leads_slip", "Leads are slipping through follow-up"],
      ["tool_costs", "I'm paying for tools that don't talk to each other"],
      ["capacity", "More clients than my setup can handle"],
      ["growth", "A launch, ads or a new hire is coming"],
      ["other", "Something else"]] },
    { key: "invest", q: "If it's the right fit, are you in a position to invest in the next 30 days?", options: [
      ["yes", "Yes"], ["depends", "Depends on the plan"], ["no", "Not in the next 30 days"]] },
    { key: "must_have", text: true, q: "What has to be there for this to make sense for you?", hint: "A line or two is plenty.",
      placeholder: "For example: keep my coaching app, and stop chasing payments by hand." }
  ];

  var NOT_YET = {
    business: "KIS OS is built for fitness, health and coaching businesses. If yours is in another field, or you sell to coaches rather than coach, it isn't the right fit.",
    size: "KIS OS is built for coaches who already have a proven offer and clients coming in. Under about $5K a month or 10 clients, the system isn't your bottleneck yet."
  };

  // Standard fit rule (2026-12-02, from the 11-30 two-calendar plan): passes the hard stops but is in
  // person only or can't invest in the next 30 days -> review calendar.
  // Income screens, never excludes (Phil 2026-12-18): under the floor goes to the review calendar, everyone can book.
  function defaultRoute(l) {
    if (l.business === "in_person") return "review";
    if (l.revenue != null && Number(l.revenue) < KIS.ICP_FLOOR) return "review";
    if (l.invest === "no") return "review";
    return "main";
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function markup(o) {
    var h = '<div class="apply-bar"><div class="progress" aria-hidden="true"><i data-bar></i></div><span class="apply-count" data-count></span></div>';
    h += '<div class="q on" data-key="intro">' +
      '<p class="eyebrow">Your call with the KIS team</p>' +
      '<' + o.titleTag + '>Book a <span class="accent">call.</span></' + o.titleTag + '>' +
      '<p class="lede">' + esc(o.introLede || "It's a call with the KIS team about your business, not a software demo. We talk about where you want to take it next. A few quick questions, then pick a time.") + '</p>' +
      '<div class="cta-row"><button class="btn block" type="button" data-start>Book a call</button></div>' +
      '<p class="cta-note">About a minute.</p></div>';
    o.questions.forEach(function (q) {
      h += '<div class="q" data-key="' + q.key + '"' + (q.multi ? " data-multi" : "") + (q.text ? " data-text" : "") + '>';
      h += '<h2>' + esc(q.q) + '</h2>' + (q.hint ? '<p class="hint">' + esc(q.hint) + '</p>' : "");
      if (q.text) {
        h += '<div class="field" style="margin-top:22px"><label class="sr-only" for="ap-' + q.key + '">' + esc(q.q) + '</label>' +
          '<textarea id="ap-' + q.key + '" rows="4" maxlength="600" placeholder="' + esc(q.placeholder) + '"></textarea></div>' +
          '<div class="cta-row"><button class="btn block" type="button" data-next>Next</button></div>';
        if (q.optional) h += '<div class="cta-row"><button class="btn ghost block" type="button" data-skip>Skip this one</button></div>';
      } else {
        h += '<div class="choices">' + q.options.map(function (op) {
          return '<button class="choice" type="button" data-v="' + op[0] + '">' + esc(op[1]) + '</button>';
        }).join("") + '</div>';
        if (q.multi) h += '<div class="cta-row"><button class="btn block" type="button" data-next disabled>Next</button></div>';
        if (q.optional) h += '<div class="cta-row"><button class="btn ghost block" type="button" data-skip>Skip this one</button></div>';
      }
      h += '</div>';
    });
    h += '<div class="q" data-key="contact"><h2><span data-contact-lead>' + (o.contactLead ? esc(o.contactLead) : "Good fit.") + '</span> <span class="accent">Where do we send the invite?</span></h2>' +
      '<form class="form" novalidate style="margin-top:22px">' +
      '<div data-cpart="1">' +
      '<div class="field"><label for="ap-fn">First name</label><input id="ap-fn" name="first_name" type="text" autocomplete="given-name" required></div>' +
      '<div class="field"><label for="ap-em">Email</label><input id="ap-em" name="email" type="email" autocomplete="email" inputmode="email" required></div>' +
      '<div class="err" role="alert" data-err1></div>' +
      '<button class="btn block" type="button" data-cnext>Next</button>' +
      '</div><div data-cpart="2" hidden>' +
      '<div class="field"><label for="ap-ph">Mobile</label><input id="ap-ph" name="phone" type="tel" autocomplete="tel" inputmode="tel" required><p class="consent" style="margin-top:6px">So we can text you to confirm your call.</p></div>' +
      '<div class="field"><label for="ap-pe">Partner or co-founder joining? Their email (optional)</label><input id="ap-pe" name="partner_email" type="email" autocomplete="off" inputmode="email"><p class="consent" style="margin-top:6px">We only use this to send them the invite for this call.</p></div>' +
      '<label class="consent consent-check"><input type="checkbox" name="sms_ok"> <span>I agree Keep It Simple (KIS) may call and text me at this number about my call and KIS OS, including with automated technology. Consent is not a condition of purchase. Msg frequency varies. Msg and data rates may apply. Reply STOP to opt out, HELP for help.</span></label>' +
      '<p class="consent">We email your invite and call details either way. <a href="https://kisos.com/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a> · <a href="https://kisos.com/terms" target="_blank" rel="noopener">Terms</a></p>' +
      '<div class="err" role="alert" data-err></div>' +
      '<button class="btn block" type="submit">Next: pick a time</button>' +
      '</div></form></div>';
    h += '<div class="q" data-key="calendar"><h2>Pick a time, <span class="accent" data-first-name>friend</span>.</h2>' +
      '<div class="cal-embed" data-cal></div></div>';
    h += '<div class="q" data-key="notyet"><p class="eyebrow">An honest answer</p>' +
      '<h2>KIS OS probably isn\'t your <span class="accent">next step yet.</span></h2>' +
      '<p class="lede" data-why></p>' +
      '<div class="cta-row"><a class="btn ghost block" href="' + o.videoHref + '" data-video>Watch the video</a></div>' +
      '<p class="cta-note">Answered something wrong? <a href="#" data-restart>Start over</a>.</p></div>';
    h += '<button class="back" type="button" data-back hidden>Back</button>';
    return h;
  }

  /* opts: { titleTag: "h1" | "h2", videoHref, onVideo, scrollTarget, extraQuestions,
             questions, dq, notYet, route, introLede, contactLead }
     questions (optional): replaces the standard QUESTIONS (Avatar B page, 2026-11-30).
     dq(lead) (optional): returns a not-yet reason key or null; replaces the standard rule. notYet: texts for those keys.
     route(lead) (optional): "main" or "review". Review leads still book with Rich, on the second calendar
       (KIS.CAL.review, tagged kis-likely-not-a-fit in HighLevel) and fire NO event of any kind, so the pixel
       and CAPI only learn from qualified bookings. Without route, the standard rule below applies
       (defaultRoute: in person only, under $5K or 10 clients, or not investing in 30 days = review).
     extraQuestions (optional): more questions, same shape as QUESTIONS, asked after the standard ones.
     A question with optional: true gets a "Skip this one" button (saved as "skipped"). */
  KIS.mountApply = function (root, opts) {
    opts = opts || {};
    var qs = (opts.questions || QUESTIONS).concat(opts.extraQuestions || []);
    var notYet = opts.notYet || NOT_YET;
    var routeOf = function () { return opts.route ? opts.route(lead) : defaultRoute(lead); };
    var KEYS = qs.map(function (q) { return q.key; });
    root.classList.add("apply");
    root.innerHTML = markup({ titleTag: opts.titleTag || "h2", videoHref: opts.videoHref || "../vsl/", questions: qs, introLede: opts.introLede, contactLead: opts.contactLead });
    var $ = function (s) { return root.querySelector(s); };
    var steps = Array.prototype.slice.call(root.querySelectorAll(".q"));
    var idx = {}; steps.forEach(function (s, n) { idx[s.getAttribute("data-key")] = n; });
    var flow = steps.length - 1; // the not-yet step is not part of the progress count
    var i = 0, hist = [], lead = KIS.get("lead") || {};
    if (new URLSearchParams(location.search).get("reset")) { KEYS.forEach(function (k) { delete lead[k]; }); delete lead.dq; KIS.set({ lead: lead }); }
    var bar = $("[data-bar]"), count = $("[data-count]"), back = $("[data-back]"), f = $("form");
    var scrollTo = opts.scrollTarget || root;
    ["first_name", "email", "phone"].forEach(function (k) { if (lead[k]) f[k].value = lead[k]; });

    function label(key) {
      var q = KEYS.indexOf(key);
      if (q > -1) return "Question " + (q + 1) + " of " + KEYS.length;
      return { intro: "", contact: "Almost there", calendar: "Pick a time", notyet: "" }[key];
    }
    function show(n, noScroll) {
      steps[i].classList.remove("on");
      i = n;
      steps[i].classList.add("on");
      var key = steps[i].getAttribute("data-key");
      bar.style.width = (key === "notyet" ? 100 : i / (flow - 1) * 100) + "%";
      root.classList.toggle("started", key !== "intro");
      back.hidden = hist.length === 0 || key === "notyet" || hist[hist.length - 1] === idx.intro;
      count.textContent = label(key);
      if (key === "contact") contactPart(1);
      if (key === "contact" && !opts.contactLead) $("[data-contact-lead]").textContent = routeOf() === "review" ? "Thanks." : "Good fit.";
      if (key === "calendar") embedCalendar();
      root.querySelectorAll("[data-first-name]").forEach(function (el) { if (lead.first_name) el.textContent = lead.first_name; });
      if (!noScroll) scrollTo.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function go(n) { hist.push(i); show(n); }
    // Contact details on two screens (Phil 2026-12-18): first name + email, then mobile and consent.
    var cpart = 1;
    function contactPart(n) {
      cpart = n;
      root.querySelector('[data-cpart="1"]').hidden = n !== 1;
      root.querySelector('[data-cpart="2"]').hidden = n !== 2;
      count.textContent = n === 1 ? "Almost there" : "Last step";
      if (n === 2) back.hidden = false;
    }
    function contactNext() {
      var err = $("[data-err1]"), fn = f.first_name.value.trim(), em = f.email.value.trim();
      if (!fn) { err.textContent = "Please add your first name."; return; }
      if (!KIS.validEmail(em)) { err.textContent = "Please add a valid email."; return; }
      err.textContent = "";
      lead.first_name = fn; lead.email = em; KIS.set({ lead: lead });
      contactPart(2);
      f.phone.focus();
    }
    function dqReason() {
      if (opts.dq) return opts.dq(lead);
      // Hard stops only (2026-12-02): not a coaching business, agencies and vendors.
      // Location question removed 2026-12-14 (Phil): ads target the US only, so it is not asked.
      // In person only and under the $5K floor no longer stop the lead: they book on the review calendar.
      if (["vendor", "other"].indexOf(lead.business) > -1) return "business";
      return null;
    }
    // Next unanswered question; answers already in sessionStorage are skipped.
    function next() {
      for (var q = 0; q < KEYS.length; q++) {
        var r = dqReason();
        if (r) {
          lead.dq = r; KIS.set({ lead: lead });
          KIS.track("DisqualifiedLead", { reason: r, business: lead.business, location: lead.location, revenue: lead.revenue });
          $("[data-why]").textContent = (lead.first_name ? "Thanks, " + lead.first_name + ". " : "Thanks. ") + notYet[r];
          return idx.notyet;
        }
        if (lead[KEYS[q]] == null) return idx[KEYS[q]];
      }
      return idx.contact;
    }
    function advance() { go(next()); }
    var bookStarted = false;
    // autoStart pages show question 1 on load, so BookStart fires on the first answer, not on page view.
    function save(key, v) { if (!bookStarted) { bookStarted = true; KIS.track("BookStart"); } lead[key] = v; delete lead.dq; KIS.set({ lead: lead }); }
    function restart() {
      KEYS.forEach(function (k) { delete lead[k]; }); delete lead.dq; KIS.set({ lead: lead });
      root.querySelectorAll(".choice.sel").forEach(function (b) { b.classList.remove("sel"); });
      root.querySelectorAll("textarea").forEach(function (t) { t.value = ""; });
      root.querySelectorAll("[data-multi] [data-next]").forEach(function (b) { b.disabled = true; });
      multiPicked = {};
      hist = []; show(idx.intro);
    }

    // Public: start (or resume) from any "Book" button on the page.
    root.start = function () {
      if (steps[i].getAttribute("data-key") === "intro") { bookStarted = true; KIS.track("BookStart"); advance(); }
      else scrollTo.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    $("[data-start]").addEventListener("click", root.start);
    back.addEventListener("click", function () {
      if (steps[i].getAttribute("data-key") === "contact" && cpart === 2) { contactPart(1); back.hidden = hist.length === 0; return; }
      if (hist.length) show(hist.pop());
    });
    $("[data-cnext]").addEventListener("click", contactNext);
    $("[data-restart]").addEventListener("click", function (e) { e.preventDefault(); restart(); });
    if (opts.onVideo) $("[data-video]").addEventListener("click", function (e) { e.preventDefault(); opts.onVideo(); });

    var multiPicked = {};
    qs.forEach(function (q) {
      var step = steps[idx[q.key]], nextBtn = step.querySelector("[data-next]");
      if (q.optional) step.querySelector("[data-skip]").addEventListener("click", function () {
        step.querySelectorAll(".choice").forEach(function (b) { b.classList.remove("sel"); });
        save(q.key, "skipped"); advance();
      });
      if (q.text) {
        var ta = step.querySelector("textarea");
        if (lead[q.key]) ta.value = lead[q.key];
        nextBtn.addEventListener("click", function () { save(q.key, ta.value.trim()); advance(); });
        return;
      }
      if (q.multi) multiPicked[q.key] = (lead[q.key] || []).slice();
      step.querySelectorAll(".choice").forEach(function (btn) {
        var v = btn.getAttribute("data-v");
        if (q.multi ? multiPicked[q.key].indexOf(v) > -1 : lead[q.key] === v) btn.classList.add("sel");
        btn.addEventListener("click", function () {
          if (q.multi) {
            var list = multiPicked[q.key] || (multiPicked[q.key] = []), at = list.indexOf(v);
            if (at > -1) { list.splice(at, 1); btn.classList.remove("sel"); } else { list.push(v); btn.classList.add("sel"); }
            nextBtn.disabled = list.length === 0;
            return;
          }
          step.querySelectorAll(".choice").forEach(function (b) { b.classList.remove("sel"); });
          btn.classList.add("sel");
          save(q.key, v);
          setTimeout(advance, 180);
        });
      });
      if (q.multi) {
        nextBtn.disabled = multiPicked[q.key].length === 0;
        nextBtn.addEventListener("click", function () { save(q.key, (multiPicked[q.key] || []).slice()); advance(); });
      }
    });

    // Contact step: save, post the application to HighLevel (KIS.postLead), then show the calendar.
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (cpart === 1) { contactNext(); return; }
      var err = $("[data-err]");
      var fn = f.first_name.value.trim(), em = f.email.value.trim(), ph = f.phone.value.trim();
      if (!fn) { err.textContent = "Please add your first name."; return; }
      if (!KIS.validEmail(em)) { err.textContent = "Please add a valid email."; return; }
      if (ph.replace(/\D/g, "").length < 7) { err.textContent = "Please add a mobile number."; return; }
      var pe = f.partner_email.value.trim();
      if (pe && !KIS.validEmail(pe)) { err.textContent = "Please check your partner's email, or leave it blank."; return; }
      err.textContent = "";
      lead.first_name = fn; lead.email = em; lead.phone = ph; lead.partner_email = pe; lead.sms_ok = f.sms_ok.checked;
      KIS.set({ lead: lead });
      lead.route = routeOf();
      // Review route: no event at all (no pixel call, no event id for CAPI to pick up). Main route only.
      var main = lead.route !== "review";
      if (main && !lead.lead_event_id) lead.lead_event_id = KIS.uuid();
      if (!main) lead.lead_event_id = "";
      KIS.set({ lead: lead });
      var consent = f.sms_ok.closest("label");
      KIS.postLead(lead, { event_id: lead.lead_event_id, sms_consent_text: consent ? consent.textContent.replace(/\s+/g, " ").trim() : "" });
      if (main) KIS.track("QualifiedLead", { revenue: lead.revenue, business: lead.business, location: lead.location, invest: lead.invest, path: lead.path }, lead.lead_event_id);
      go(idx.calendar);
    });

    // The real HighLevel calendar for this lead's route, prefilled with the contact step.
    // The booking itself happens inside the HighLevel widget; its own settings decide the redirect
    // (review calendar -> ../booked/, no events).
    var embedded = null;
    function embedCalendar() {
      var route = lead.route || routeOf();
      if (embedded === route) return;
      embedded = route;
      var u = new URL(KIS.CAL[route] || KIS.CAL.main);
      var parts = String(lead.first_name || "").trim().split(/\s+/);
      if (parts[0]) u.searchParams.set("first_name", parts[0]);
      if (parts.length > 1) u.searchParams.set("last_name", parts.slice(1).join(" "));
      if (lead.email) u.searchParams.set("email", lead.email);
      if (lead.phone) u.searchParams.set("phone", lead.phone);
      var t = KIS.get("tracking") || {};
      Object.keys(t).forEach(function (k) { u.searchParams.set(k, t[k]); });
      var id = "kis-cal-" + route + "-" + Date.now();
      $("[data-cal]").innerHTML = '<iframe src="' + esc(u.toString()) + '" id="' + id + '" title="Pick a time for your call" style="width:100%;border:none;overflow:hidden;min-height:720px" scrolling="no" allow="payment"></iframe>';
      if (!document.querySelector('script[src*="form_embed.js"]')) {
        var sc = document.createElement("script");
        sc.src = "https://link.kiscrm.com/js/form_embed.js"; sc.async = true;
        document.body.appendChild(sc);
      }
    }

    show(idx.intro, true);
    if (opts.autoStart) show(idx.intro + 1, true);
    return root;
  };
})();
