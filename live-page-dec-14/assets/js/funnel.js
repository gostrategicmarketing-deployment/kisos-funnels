/* KIS OS funnels: shared behavior. The application is posted to HighLevel only when
   KIS.LEAD_WEBHOOK_URL is set; the booking itself happens in the embedded HighLevel calendar. */
(function () {
  "use strict";

  var KIS = (window.KIS = window.KIS || {});

  // ICP floor in USD/month collected. $5K from the KIS sales team's disqualifiers (2026-11-26:
  // "under about 10 clients or about $5K a month"). Was $30K (2026-10-30).
  // Change this one number to move the qualify / not-yet line on both funnels.
  KIS.ICP_FLOOR = 5000;

  // Real HighLevel booking calendars (KIS sub-account), both hosted by Rich (2026-12-02).
  // main: "KIS OS Priority Map" (the existing calendar). review: "KIS OS Back-Office Breakdown",
  // a duplicate of it for leads who miss a fit check. The review calendar has no Meta pixel, no CAPI
  // workflow, and redirects to ../booked/, which fires nothing. Its own workflow tags the contact
  // kis-likely-not-a-fit and adds a note for Rich.
  KIS.CAL = {
    main: "https://link.kiscrm.com/widget/bookings/kis-os-priority-map",
    review: "https://link.kiscrm.com/widget/bookings/kis-os-back-office-breakdown"
  };

  // HighLevel Inbound Webhook that receives the application the moment the contact step is submitted
  // (answers, contact, ad params), so a lead who never picks a time still reaches the CRM.
  // Blank = nothing is sent and the page works exactly as before.
  KIS.LEAD_WEBHOOK_URL = "";

  // fbc_id = Meta ad set id, h_ad_id = Meta ad id: on every Meta ad next to the five UTMs.
  var TRACK_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "fbc_id", "h_ad_id"];
  var STORE = "kis_funnel";

  function read() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function write(obj) {
    try { sessionStorage.setItem(STORE, JSON.stringify(obj)); } catch (e) { /* private mode: page still works */ }
  }
  KIS.get = function (k) { return read()[k]; };
  KIS.set = function (patch) {
    var s = read();
    for (var k in patch) s[k] = patch[k];
    write(s);
  };

  // Keep first-touch ad params so they reach the GHL form/calendar on later pages.
  var params = new URLSearchParams(location.search);
  var tracking = KIS.get("tracking") || {};
  var changed = false;
  TRACK_KEYS.forEach(function (k) {
    if (params.get(k) && !tracking[k]) { tracking[k] = params.get(k); changed = true; }
  });
  if (changed) KIS.set({ tracking: tracking });

  function decorate(href) {
    var t = KIS.get("tracking") || {};
    var keys = Object.keys(t);
    if (!keys.length) return href;
    var u = new URL(href, location.href);
    if (u.origin !== location.origin) return href;
    keys.forEach(function (k) { if (!u.searchParams.has(k)) u.searchParams.set(k, t[k]); });
    return u.pathname + u.search + u.hash;
  }
  KIS.go = function (href) { location.href = decorate(href); };

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("a[data-keep]").forEach(function (a) { a.href = decorate(a.getAttribute("href")); });

    // Personalize any [data-first-name] slot.
    var lead = KIS.get("lead") || {};
    document.querySelectorAll("[data-first-name]").forEach(function (el) {
      if (lead.first_name) el.textContent = lead.first_name;
    });

    // Sticky mobile CTA appears once the hero CTA scrolls out of view.
    var sticky = document.querySelector(".sticky");
    var anchor = document.querySelector("[data-sticky-anchor]");
    if (sticky && anchor && "IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { sticky.classList.toggle("show", !e.isIntersecting && e.boundingClientRect.top < 0); });
      }).observe(anchor);
    }
  });

  KIS.validEmail = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };

  KIS.uuid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  };

  function cookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }

  // Hand the application to HighLevel. Fire and forget: a failed post never stops the lead from
  // picking a time. Sent once per set of details, so re-submitting the same details sends nothing new.
  // extra: { event_id, sms_consent_text }. Review-route leads are sent too (route: "review") with no
  // event_id, so the workflow can file them without any Meta event.
  KIS.postLead = function (lead, extra) {
    var url = KIS.LEAD_WEBHOOK_URL;
    if (!url || !lead || !lead.email || !lead.phone) return false;
    extra = extra || {};
    var sig = [lead.first_name, lead.email, lead.phone, lead.sms_ok ? 1 : 0, lead.route, lead.revenue, lead.invest].join("|");
    if (KIS.get("lead_sent") === sig) return false;
    var t = KIS.get("tracking") || {};
    var fbc = cookie("_fbc") || (t.fbclid ? "fb.1." + Date.now() + "." + t.fbclid : "");
    var tools = lead.tools || [];
    var body = {
      source: "KIS OS VSL funnel",
      first_name: lead.first_name || "", email: lead.email, phone: lead.phone,
      business: lead.business || "", location: lead.location || "", revenue: String(lead.revenue || ""),
      tools: tools, tools_text: tools.join(", "), why_now: lead.why_now || "", invest: lead.invest || "",
      must_have: lead.must_have || "", partner_email: lead.partner_email || "",
      sms_ok: !!lead.sms_ok, sms_consent_text: lead.sms_ok ? (extra.sms_consent_text || "") : "",
      route: lead.route || "main", path: lead.path || "",
      utm_source: t.utm_source || "", utm_medium: t.utm_medium || "", utm_campaign: t.utm_campaign || "",
      utm_content: t.utm_content || "", utm_term: t.utm_term || "",
      fbclid: t.fbclid || "", gclid: t.gclid || "", fbc_id: t.fbc_id || "", h_ad_id: t.h_ad_id || "",
      landing_page: location.pathname, page_url: location.href.split("#")[0],
      event_id: extra.event_id || "", fbp: cookie("_fbp"), fbc: fbc,
      user_agent: navigator.userAgent, submitted_at: new Date().toISOString()
    };
    try {
      fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true })
        .then(function (r) { if (r.ok) KIS.set({ lead_sent: sig }); })
        .catch(function () {});
    } catch (e) { /* never block the calendar */ }
    return true;
  };

  // eventId (optional) is sent as the pixel eventID so the same event from HighLevel's CAPI is counted once.
  KIS.track = function (name, data, eventId) {
    if (window.fbq) window.fbq("trackCustom", name, data || {}, eventId ? { eventID: eventId } : undefined);
    if (window.console) console.info("[KIS event]", name, data || {});
  };
})();
