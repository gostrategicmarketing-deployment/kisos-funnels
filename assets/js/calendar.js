/* Back-Office Breakdown calendar, shared by the book page and the quiz-result popup.
   Bookable only for the next 3 days (tomorrow onward), times in the visitor's zone.
   GHL: the real calendar supplies these slots; this mirrors its 3-day window. */
(function () {
  "use strict";
  var KIS = (window.KIS = window.KIS || {});

  KIS.mountCalendar = function (root, opts) {
    var WINDOW = 3, FIRST = 9, LAST = 17;
    var logo = opts.logo || "../assets/img/kis-mark-white.png";
    root.classList.add("cal");
    root.innerHTML =
      '<div class="cal-head"><img src="' + logo + '" alt=""><div><strong>Back-Office Breakdown</strong><span>With the KIS team &middot; Video call</span></div></div>' +
      '<div class="cal-month"><button type="button" class="cal-nav" data-nav="-1" aria-label="Previous month">&lsaquo;</button><strong class="cal-title"></strong><button type="button" class="cal-nav" data-nav="1" aria-label="Next month">&rsaquo;</button></div>' +
      '<div class="cal-grid cal-dow" aria-hidden="true"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>' +
      '<div class="cal-grid cal-days" role="grid"></div>' +
      '<div class="cal-slots"><p class="cal-day"></p><div class="slots"></div><p class="cal-tz"></p></div>';

    var $ = function (sel) { return root.querySelector(sel); };
    var daysEl = $(".cal-days"), slotsEl = $(".slots"), btn = opts.confirmBtn;
    var tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || "").replace(/_/g, " ");
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var open = [];
    for (var d = 1; d <= WINDOW; d++) { var o = new Date(today); o.setDate(today.getDate() + d); open.push(o); }
    var view = new Date(open[0].getFullYear(), open[0].getMonth(), 1);
    var picked = { day: open[0], slot: null };
    $(".cal-tz").textContent = tz ? "Times shown in your time zone: " + tz : "Times shown in your time zone";

    function same(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
    function isOpen(day) { return open.some(function (o) { return same(o, day); }); }
    // Stable per date, so a refresh shows the same taken times.
    function seed(day) { var x = day.getFullYear() * 400 + day.getMonth() * 32 + day.getDate(); return function () { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }
    function slotsFor(day) {
      var rnd = seed(day), out = [];
      var nth = open.findIndex(function (o) { return same(o, day); });
      var keep = [0.42, 0.55, 0.68][nth] || 0.6; // sooner days are more booked
      for (var h = FIRST; h < LAST; h++) for (var m = 0; m < 60; m += 30) if (rnd() < keep) { var s = new Date(day); s.setHours(h, m, 0, 0); out.push(s); }
      while (out.length < 3) { var f = new Date(day); f.setHours(FIRST + 2 * out.length + 1, 0, 0, 0); out.push(f); }
      return out.sort(function (a, b) { return a - b; });
    }
    var fmtTime = function (s) { return s.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
    var fmtDay = function (s) { return s.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }); };
    var fmtShort = function (s) { return s.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) + " at " + fmtTime(s); };

    function renderMonth() {
      $(".cal-title").textContent = view.toLocaleDateString([], { month: "long", year: "numeric" });
      var cells = [];
      for (var b = 0; b < view.getDay(); b++) cells.push("<span></span>");
      var dim = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      for (var n = 1; n <= dim; n++) {
        var day = new Date(view.getFullYear(), view.getMonth(), n);
        var cls = ["cal-date"];
        if (same(day, today)) cls.push("today");
        if (isOpen(day)) cls.push("open");
        if (picked.day && same(day, picked.day)) cls.push("sel");
        cells.push(isOpen(day)
          ? '<button type="button" class="' + cls.join(" ") + '" data-d="' + day.getTime() + '" aria-label="' + fmtDay(day) + '">' + n + "</button>"
          : '<span class="' + cls.join(" ") + '" aria-disabled="true">' + n + "</span>");
      }
      daysEl.innerHTML = cells.join("");
      var firstMonth = new Date(open[0].getFullYear(), open[0].getMonth(), 1);
      var lastMonth = new Date(open[WINDOW - 1].getFullYear(), open[WINDOW - 1].getMonth(), 1);
      root.querySelector('[data-nav="-1"]').disabled = view <= firstMonth;
      root.querySelector('[data-nav="1"]').disabled = view >= lastMonth;
    }
    function renderSlots() {
      $(".cal-day").textContent = fmtDay(picked.day);
      slotsEl.innerHTML = slotsFor(picked.day).map(function (s) {
        var on = picked.slot && s.getTime() === picked.slot.getTime();
        return '<button type="button" class="slot' + (on ? " sel" : "") + '" data-t="' + s.getTime() + '">' + fmtTime(s) + "</button>";
      }).join("");
      btn.disabled = !picked.slot;
      btn.textContent = picked.slot ? (opts.label ? opts.label(fmtShort(picked.slot)) : "Confirm " + fmtShort(picked.slot)) : "Pick a time above";
    }
    daysEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-d]"); if (!b) return;
      picked = { day: new Date(Number(b.getAttribute("data-d"))), slot: null };
      renderMonth(); renderSlots();
    });
    slotsEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-t]"); if (!b) return;
      picked.slot = new Date(Number(b.getAttribute("data-t")));
      renderSlots();
    });
    root.querySelectorAll("[data-nav]").forEach(function (b) {
      b.addEventListener("click", function () { view = new Date(view.getFullYear(), view.getMonth() + Number(b.getAttribute("data-nav")), 1); renderMonth(); });
    });
    btn.addEventListener("click", function () {
      if (picked.slot) opts.onConfirm(picked.slot, tz, fmtShort(picked.slot));
    });
    renderMonth(); renderSlots();
  };
})();
