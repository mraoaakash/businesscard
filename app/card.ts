import QRCode from "qrcode";

export type CardConfig = {
  name: string;
  pronouns: string;
  role: string;
  company: string;
  bio: string;
  email: string;
  phone: string;
  website: string;
  location: string;
  whatsapp: string;
  booking: string;
  publicUrl: string;
  image: string;
  accent: string;
  template: "folio" | "ledger" | "signal";
  appearance: "light" | "dark" | "auto";
  font: "sans" | "serif" | "rounded";
  noIndex: boolean;
  actionOrder: string[];
  visibleActions: string[];
};

export const defaultConfig: CardConfig = {
  name: "Alex Morgan",
  pronouns: "they / them",
  role: "Independent Product Designer",
  company: "North Studio",
  bio: "I help thoughtful teams turn complex ideas into products people understand and enjoy using.",
  email: "hello@alexmorgan.design",
  phone: "+44 7700 900 321",
  website: "https://alexmorgan.design",
  location: "London, United Kingdom",
  whatsapp: "+447700900321",
  booking: "https://cal.com/alexmorgan",
  publicUrl: "",
  image: "",
  accent: "#0e766e",
  template: "folio",
  appearance: "light",
  font: "sans",
  noIndex: false,
  actionOrder: ["phone", "email", "website", "booking", "location", "whatsapp"],
  visibleActions: ["phone", "email", "location"],
};

export const exampleConfig: CardConfig = {
  ...defaultConfig,
  name: "Maya Chen",
  pronouns: "she / her",
  role: "Architect & Creative Director",
  company: "Common Ground",
  bio: "Designing calm, human spaces for work, culture and everyday life.",
  email: "hello@mayachen.studio",
  website: "https://mayachen.studio",
  location: "Copenhagen, Denmark",
  accent: "#a34a35",
  template: "ledger",
};

export function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function safeUrl(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function normalizeConfig(input: Partial<CardConfig>): CardConfig {
  const validTemplates = ["folio", "ledger", "signal"];
  const validAppearances = ["light", "dark", "auto"];
  const validFonts = ["sans", "serif", "rounded"];
  const clean = { ...defaultConfig, ...input };
  return {
    ...clean,
    name: String(clean.name).slice(0, 100),
    bio: String(clean.bio).slice(0, 180),
    publicUrl: safeUrl(clean.publicUrl),
    website: safeUrl(clean.website),
    booking: safeUrl(clean.booking),
    image: String(clean.image).startsWith("data:image/") ? String(clean.image) : "",
    accent: /^#[0-9a-f]{6}$/i.test(clean.accent) ? clean.accent : defaultConfig.accent,
    template: validTemplates.includes(clean.template) ? clean.template : "folio",
    appearance: validAppearances.includes(clean.appearance) ? clean.appearance : "light",
    font: validFonts.includes(clean.font) ? clean.font : "sans",
    actionOrder: Array.isArray(clean.actionOrder) ? clean.actionOrder.map(String) : defaultConfig.actionOrder,
    visibleActions: Array.isArray(clean.visibleActions) ? clean.visibleActions.map(String) : defaultConfig.visibleActions,
  } as CardConfig;
}

function v(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\n", "\\n")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,");
}

export function generateVCard(config: CardConfig) {
  const parts = config.name.trim().split(/\s+/);
  const surname = parts.length > 1 ? parts.pop()! : "";
  const first = parts.join(" ");
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${v(surname)};${v(first)};;;`,
    `FN:${v(config.name)}`,
    config.company ? `ORG:${v(config.company)}` : "",
    config.role ? `TITLE:${v(config.role)}` : "",
    config.phone ? `TEL;TYPE=CELL:${v(config.phone)}` : "",
    config.email ? `EMAIL;TYPE=INTERNET:${v(config.email)}` : "",
    config.publicUrl || config.website ? `URL:${v(config.publicUrl || config.website)}` : "",
    config.location ? `ADR;TYPE=WORK:;;;;${v(config.location)};;;` : "",
    config.bio ? `NOTE:${v(config.bio)}` : "",
    "END:VCARD",
  ]
    .filter(Boolean)
    .join("\r\n");
}

export async function generateCardHtml(raw: CardConfig) {
  const c = normalizeConfig(raw);
  const qr = await QRCode.toDataURL(c.publicUrl, {
    width: 280,
    margin: 1,
    color: { dark: c.accent, light: "#ffffff" },
  });
  const initials =
    c.name
      .split(/\s+/)
      .map((x) => x[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "FC";
  const image = c.image
    ? `<img src="${escapeHtml(c.image)}" alt="">`
    : escapeHtml(initials);
  const metaImage = c.image || qr;
  const robots = c.noIndex ? `<meta name="robots" content="noindex,nofollow">` : "";
  const url = escapeHtml(c.publicUrl);
  const actions = c.actionOrder
    .filter((key) => c.visibleActions.includes(key))
    .map((key) => {
      const values: Record<string, [string, string]> = {
        phone: ["Call", `tel:${c.phone}`],
        email: ["Email", `mailto:${c.email}`],
        whatsapp: ["WhatsApp", `https://wa.me/${c.whatsapp.replace(/\D/g, "")}`],
        website: ["Visit site", safeUrl(c.website)],
        booking: ["Book a meeting", safeUrl(c.booking)],
        location: ["Directions", `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.location)}`],
      };
      const [label, href] = values[key] || [];
      return href ? `<a class="action" href="${escapeHtml(href)}">${escapeHtml(label)}</a>` : "";
    })
    .join("");
  const vcard = encodeURIComponent(generateVCard(c));
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(c.name)} — ${escapeHtml(c.role)}</title>
<meta name="description" content="${escapeHtml(c.bio)}">${robots}
<link rel="canonical" href="${url}">
<meta property="og:type" content="profile"><meta property="og:title" content="${escapeHtml(c.name)} — ${escapeHtml(c.role)}"><meta property="og:description" content="${escapeHtml(c.bio)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${escapeHtml(metaImage)}">
<meta name="twitter:card" content="summary"><meta name="theme-color" content="${escapeHtml(c.accent)}">
<link rel="icon" href="${escapeHtml(metaImage)}">
<style>
:root{--a:${escapeHtml(c.accent)};color-scheme:${c.appearance === "dark" ? "dark" : c.appearance === "auto" ? "light dark" : "light"}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#e9e7e1;color:#17211f;font-family:${c.font === "serif" ? "Georgia,serif" : c.font === "rounded" ? "ui-rounded,system-ui,sans-serif" : "Inter,ui-sans-serif,system-ui,sans-serif"}}main{width:min(100%,430px);background:#fbfaf6;border-radius:30px;box-shadow:0 30px 80px #24312e25;overflow:hidden;border:1px solid #fff}header{height:90px;padding:24px 28px;display:flex;justify-content:space-between;align-items:start}.mark{font-weight:900;font-size:22px;color:var(--a)}button,.button,a{font:inherit}.share{border:1px solid #d9dcd7;background:#fff;width:40px;height:40px;border-radius:50%;cursor:pointer}.profile{text-align:center;padding:0 30px 28px}.avatar{width:108px;height:108px;border-radius:50%;display:grid;place-items:center;margin:0 auto 23px;background:var(--a);color:white;font-size:30px;font-weight:800;overflow:hidden;box-shadow:0 0 0 6px #fff,0 12px 30px #24312e22}.avatar img{width:100%;height:100%;object-fit:cover}.kicker{color:var(--a);font-size:11px;letter-spacing:.18em;font-weight:800}.profile h1{font-size:38px;line-height:1;margin:10px 0 12px;letter-spacing:-.04em}.role{font-size:16px;line-height:1.5;margin:0}.bio{font-family:Georgia,serif;color:#606865;line-height:1.6;margin:22px 0 0}.actions{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:0 24px 28px}.action{background:var(--a);color:white;text-decoration:none;padding:13px 8px;text-align:center;border-radius:14px;font-weight:750;font-size:13px}.details{border-top:1px solid #e4e5e0;margin:0 24px;padding:22px 0}.details a{display:block;color:inherit;text-decoration:none;padding:9px 0}.details small{display:block;color:#858b88;text-transform:uppercase;letter-spacing:.1em}.details b{font-size:14px}.qr{display:flex;gap:14px;align-items:center;background:#f0f1ec;padding:22px 24px}.qr img{width:74px;height:74px;border-radius:8px}.qr p{font-size:13px;line-height:1.4;flex:1}.save{display:inline-block;background:#17211f;color:white;text-decoration:none;padding:12px 14px;border-radius:12px;font-weight:700;font-size:13px}.foot{text-align:center;font-size:11px;color:#8c918e;padding:14px}.print{display:none}@media(max-width:420px){body{padding:0;background:#fbfaf6}main{border-radius:0;min-height:100vh}.actions{grid-template-columns:repeat(2,1fr)}}@media(prefers-color-scheme:dark){${c.appearance === "auto" ? "body{background:#111817;color:#f4f5f2}main{background:#19211f;border-color:#29322f}.share{background:#232d2a;color:#fff;border-color:#39433f}.bio,.foot{color:#b4bbb7}.details{border-color:#35403c}.qr{background:#232d2a}.save{background:#f4f5f2;color:#17211f}" : ""}}@media print{body{background:white}.share,.actions,.details,.save,.foot{display:none}main{box-shadow:none;border:0}.qr{display:block;text-align:center;background:white}.qr img{width:280px;height:280px}.qr p{font-size:18px}.print{display:block}}
</style></head>
<body><main class="${escapeHtml(c.template)}"><header><span class="mark">${escapeHtml(c.company.slice(0, 1) || initials)}.</span><button class="share" id="share" aria-label="Share this card">↗</button></header>
<section class="profile"><div class="avatar">${image}</div><div class="kicker">HELLO, I’M</div><h1>${escapeHtml(c.name)}</h1><p class="role">${escapeHtml(c.role)}${c.company ? `<br>at <b>${escapeHtml(c.company)}</b>` : ""}</p><p class="bio">${escapeHtml(c.bio)}</p></section>
<nav class="actions" aria-label="Contact actions">${actions}</nav><section class="details">
${c.email ? `<a href="mailto:${escapeHtml(c.email)}"><small>Email</small><b>${escapeHtml(c.email)}</b></a>` : ""}
${c.phone ? `<a href="tel:${escapeHtml(c.phone)}"><small>Phone</small><b>${escapeHtml(c.phone)}</b></a>` : ""}
${c.location ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.location)}"><small>Based in</small><b>${escapeHtml(c.location)}</b></a>` : ""}</section>
<section class="qr"><img src="${qr}" alt="QR code for this card"><p><b>Scan to share this card</b><br><span class="print">${url}</span></p><a class="save" download="${escapeHtml(c.name)}.vcf" href="data:text/vcard;charset=utf-8,${vcard}">+ Save contact</a></section><footer class="foot">No tracking · Your details, directly shared</footer></main>
<script>document.getElementById('share').addEventListener('click',async()=>{const data={title:document.title,text:${JSON.stringify(c.bio)},url:${JSON.stringify(c.publicUrl)}};if(navigator.share){try{await navigator.share(data)}catch(e){}}else{await navigator.clipboard.writeText(location.href);const b=document.getElementById('share');b.textContent='✓';setTimeout(()=>b.textContent='↗',1500)}})</script></body></html>`;
}
