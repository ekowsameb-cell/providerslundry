// Providers Laundry — page interactions
(() => {
  const nav = document.getElementById("nav");
  const burger = document.getElementById("burger");
  const links = document.getElementById("navLinks");

  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 40);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const setMenu = (open) => {
    links.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  burger.addEventListener("click", () => setMenu(!links.classList.contains("open")));
  links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  // Scroll reveal
  const items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });
  } else items.forEach((el) => el.classList.add("in"));

  // Hero video: only load/play when motion is OK and the connection isn't constrained
  const video = document.getElementById("adVideo");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ""));
  if (video) {
    if (reduce || saveData) {
      video.removeAttribute("autoplay");
      video.pause();
    } else {
      video.preload = "auto";
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
    }
  }

  // Plan buttons pre-select the plan in the pickup form
  const planSelect = document.getElementById("planSelect");
  document.querySelectorAll("[data-plan]").forEach((b) => {
    b.addEventListener("click", () => { planSelect.value = b.dataset.plan + " Plan"; });
  });

  // Pickup date can't be in the past
  const date = document.getElementById("pickupDate");
  if (date) {
    const d = new Date();
    date.min = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  // Pickup form: goes to Zoho CRM as a lead, and to Netlify Forms as the backup copy
  const form = document.getElementById("pickupForm");
  const ok = document.getElementById("formOk");
  const msg = document.getElementById("formMsg");
  const waConfirm = document.getElementById("waConfirm");
  const serviceInZoho = (service, plan) => {
    if (/^Basic/.test(plan)) return "Laundry Basic (GHS 399)";
    if (/^Standard/.test(plan)) return "Laundry Standard GHS 699";
    if (/^Premium/.test(plan)) return "Laundry Premium";
    if (/iron/i.test(service)) return "Washing & Ironing";
    if (/dry/i.test(service)) return "Dry Cleaning";
    return "Pickup & Delivery";
  };
  // The chat assistant uses this too, once someone finishes an order or leaves their details
  window.laundryLead = (from, f) => window.sendZohoLead({
    business: "Providers Laundry", name: f.name, phone: f.phone, area: f.location,
    service: serviceInZoho(f.service || "", f.plan || ""),
    details: [["From", from], ["Service", f.service], ["Plan", f.plan], ["Pickup date", f.date], ["Pickup time", f.time],
      ["Quantity", f.quantity], ["Location", f.location], ["Message", f.message || f.notes]],
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.textContent = "";
    form.querySelectorAll(".field").forEach((x) => x.classList.remove("err"));
    const f = Object.fromEntries(new FormData(form));
    if (f.website) return; // hidden box filled in: a bot
    const bad = ["name", "phone", "location"].filter((n) => (n === "phone" ? !window.validPhone(f[n]) : f[n].trim().length < 2));
    if (bad.length) {
      bad.forEach((n) => form.elements[n].closest(".field").classList.add("err"));
      msg.textContent = bad.length === 1 && bad[0] === "phone" && f.phone.trim()
        ? "Please check your phone number. It should look like 024 123 4567."
        : "Please fill in the boxes marked in red.";
      form.elements[bad[0]].focus();
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = "Sending…";
    const summary = `Hi Providers Laundry, I'd like a pickup.\nName: ${f.name}\nPhone: ${f.phone}\nLocation: ${f.location}\nService: ${f.service}\nPlan: ${f.plan}\nDate: ${f.date || "any"}, ${f.time}${f.quantity ? "\nQuantity: " + f.quantity : ""}\n${f.message || ""}`;
    waConfirm.href = "https://wa.me/233202775247?text=" + encodeURIComponent(summary.trim());
    const [zoho, backup] = await Promise.all([
      window.laundryLead("Pickup form on the laundry website", f),
      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(f).toString(),
      }).then((r) => r.ok, () => false),
    ]);
    // Copy into the order Google Sheet when that is switched on (best effort)
    const note = [f.message, f.time !== "Any time" && "Time: " + f.time, f.quantity && "Quantity: " + f.quantity].filter(Boolean).join(". ");
    fetch("/api/pickup", {
      method: "POST", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, message: note }),
    }).catch(() => {});
    btn.disabled = false;
    btn.innerHTML = label;
    if (zoho || backup) {
      // No answer from the backup copy: ask for a WhatsApp too, so we're sure it arrived
      if (!backup) ok.querySelector("p").textContent = "To be sure it reached us, please send it on WhatsApp too.";
      form.hidden = true;
      ok.hidden = false;
      ok.scrollIntoView({ block: "center", behavior: "smooth" });
    } else {
      // Nothing got through (usually no connection): hand over to WhatsApp so the request isn't lost
      msg.innerHTML = `We couldn't send your request. <a href="${waConfirm.href}" target="_blank" rel="noopener">Send it on WhatsApp instead</a>`;
    }
  });

  const yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();
})();
