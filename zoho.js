// Sends a website enquiry to Zoho CRM as a lead (web form "Website enquiries").
// The two long codes below only allow ADDING a lead; they cannot read or change anything in the CRM.
// Zoho gives no readable answer to a browser, so the site's other copy of the enquiry stays as the safety net.
(() => {
  const URL_ZOHO = "https://crm.zoho.com/crm/WebToLeadForm";
  const KEYS = {
    xnQsjsdp: "212cb5f433ea3f364a7205d555af30103a3a9cb3f8d1aab1bd8555cd8400f6e3",
    zc_gad: "",
    xmIwtLD: "564d07e198e2cdfc3b7772fcc0358bbbf806650fa3215092ea257f06e23f1cea0a4b90072a8c35bc6dd47e30c9c0d76a",
    actionType: "TGVhZHM=",
    returnURL: "null",
    aG9uZXlwb3Q: "",
  };
  const clip = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

  // Zoho's free plan ties the form to one web address, providerslaundry.com and anything under it
  // (cleaning.providerslaundry.com counts). From any other address Zoho drops the lead without saying so.
  const ALLOWED = /(^|\.)providerslaundry\.com$/;

  // lead: { business, name, phone, area, service, details: [[label, value], ...] }
  window.sendZohoLead = async (lead) => {
    if (!ALLOWED.test(location.hostname)) {
      console.warn("Not sent to Zoho: this address isn't on providerslaundry.com");
      return false;
    }
    const words = clip(lead.name, 120).split(" ").filter(Boolean);
    const last = words.pop() || "Website enquiry";
    const lines = (lead.details || [])
      .filter(([, v]) => String(v ?? "").trim())
      .map(([k, v]) => `${k}: ${String(v).trim()}`);
    const body = new URLSearchParams({
      ...KEYS,
      Company: "Individual",
      "First Name": words.join(" ").slice(0, 40),
      "Last Name": last.slice(0, 80),
      Phone: clip(lead.phone, 30),
      LEADCF3: clip(lead.phone, 30), // WhatsApp number
      "Address - City": clip(lead.area, 100),
      LEADCF1: lead.business,
      LEADCF2: lead.service,
      "Lead Source": "Website",
      "Lead Status": "Not Contacted",
      Website: location.origin,
      Description: lines.join("\n").slice(0, 5000),
    });
    try {
      await fetch(URL_ZOHO, { method: "POST", mode: "no-cors", keepalive: true, body });
      return true;
    } catch (e) {
      console.error("Zoho lead not sent", e);
      return false;
    }
  };

  // Ghana numbers: 0XX XXX XXXX, 233XXXXXXXXX or +233XXXXXXXXX. Other countries need a leading +.
  window.validPhone = (v) => {
    const s = String(v || "").replace(/[\s().-]/g, "");
    return /^0\d{9}$/.test(s) || /^(\+|00)?2330?\d{9}$/.test(s) || /^(\+|00)(?!233)\d{8,15}$/.test(s);
  };
})();
