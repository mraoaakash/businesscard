"use client";
/* eslint-disable @next/next/no-img-element -- previews use local data URLs */

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import QRCode from "qrcode";
import {
  CardConfig,
  defaultConfig,
  exampleConfig,
  generateCardHtml,
  generateVCard,
  normalizeConfig,
} from "./card";
import {
  countGeneratedCardOnce,
  fetchCardCount,
} from "./counter";

type Section = "identity" | "contact" | "appearance" | "actions";
const STORAGE_KEY = "foliocard-draft-v2";

const actionLabels: Record<string, string> = {
  phone: "Call",
  email: "Email",
  whatsapp: "WhatsApp",
  website: "Visit site",
  booking: "Book a meeting",
  location: "Directions",
};

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "FC"
  );
}

function field<K extends keyof CardConfig>(
  config: CardConfig,
  key: K,
  value: CardConfig[K],
) {
  return { ...config, [key]: value };
}

export default function Home() {
  const [config, setConfig] = useState<CardConfig>(defaultConfig);
  const [active, setActive] = useState<Section>("identity");
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [saved, setSaved] = useState(false);
  const [qr, setQr] = useState("");
  const [notice, setNotice] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [cardCount, setCardCount] = useState<number | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const draft = localStorage.getItem(STORAGE_KEY);
        if (draft) setConfig(normalizeConfig(JSON.parse(draft)));
      } catch {
        setNotice("Your saved draft could not be restored.");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (window.location.hostname !== "mraoaakash.github.io") return;
    const controller = new AbortController();
    fetchCardCount(controller.signal)
      .then(setCardCount)
      .catch(() => setCardCount(null));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1300);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [config]);

  useEffect(() => {
    QRCode.toDataURL(config.publicUrl || generateVCard(config), {
      width: 180,
      margin: 1,
      color: { dark: config.accent, light: "#ffffff" },
    }).then(setQr);
  }, [config]);

  const primaryActions = useMemo(
    () =>
      config.actionOrder.filter(
        (key) =>
          config.visibleActions.includes(key) &&
          Boolean(config[key as keyof CardConfig]),
      ),
    [config],
  );

  function update<K extends keyof CardConfig>(
    key: K,
    value: CardConfig[K],
  ) {
    setConfig((current) => field(current, key, value));
  }

  function loadImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 6_000_000) {
      setNotice("Choose an image under 6 MB.");
      return;
    }
    const image = new Image();
    const reader = new FileReader();
    reader.onload = () => {
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 640;
        const scale = Math.min(size / image.width, size / image.height, 1);
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas
          .getContext("2d")
          ?.drawImage(image, 0, 0, canvas.width, canvas.height);
        update("image", canvas.toDataURL("image/webp", 0.84));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function download(filename: string, content: BlobPart, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function recordGeneratedCard() {
    try {
      if (await countGeneratedCardOnce(config)) {
        setCardCount((current) => (current === null ? current : current + 1));
      }
    } catch {
      // Counting is best-effort and must never interrupt card generation.
    }
  }

  async function shareCard() {
    if (config.publicUrl && navigator.share) {
      try {
        await navigator.share({
          title: `${config.name} — ${config.role}`,
          text: `Here’s ${config.name}’s contact card`,
          url: config.publicUrl,
        });
        return;
      } catch {
        // The user may have dismissed the native share sheet.
      }
    }
    setShareOpen(true);
  }

  async function shareHtmlFile() {
    const html = await generateCardHtml(config);
    const file = new File(
      [html],
      `${config.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "contact"}-card.html`,
      { type: "text/html" },
    );
    if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try {
        await navigator.share({
          title: `${config.name}'s card`,
          text: "Open this contact card in any browser.",
          files: [file],
        });
        void recordGeneratedCard();
        return;
      } catch {
        // Fall through to a local download when sharing is dismissed or unsupported.
      }
    }
    download(file.name, html, "text/html");
    void recordGeneratedCard();
    setNotice("Self-contained HTML card downloaded.");
  }

  async function shareContactFile() {
    const contents = generateVCard(config);
    const file = new File([contents], `${config.name || "contact"}.vcf`, {
      type: "text/vcard",
    });
    if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try {
        await navigator.share({
          title: `${config.name}'s contact`,
          files: [file],
        });
        return;
      } catch {
        // Fall through to download.
      }
    }
    download(file.name, contents, "text/vcard");
  }

  async function copyLink() {
    await navigator.clipboard.writeText(config.publicUrl);
    setNotice("Card link copied.");
  }

  function downloadQr() {
    if (!qr) return;
    const link = document.createElement("a");
    link.href = qr;
    link.download = `${config.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "card"}-qr.png`;
    link.click();
    setNotice("QR code downloaded.");
  }

  async function exportSite() {
    const zip = new JSZip();
    const html = await generateCardHtml(config);
    zip.file("index.html", html);
    zip.file("card.json", JSON.stringify(config, null, 2));
    zip.file(".nojekyll", "");
    zip.file(
      "README.md",
      `# ${config.name}'s card\n\nUpload every file in this folder to a static host.\n\n## GitHub Pages\n1. Create a repository and upload these files.\n2. Open Settings → Pages.\n3. Choose “Deploy from a branch”, then select your main branch and / (root).\n\nPublic URL: ${config.publicUrl}\n`,
    );
    zip.file(
      ".github/workflows/deploy.yml",
      `name: Deploy static card\non:\n  push:\n    branches: [main]\n  workflow_dispatch:\npermissions:\n  contents: read\n  pages: write\n  id-token: write\nconcurrency:\n  group: pages\n  cancel-in-progress: true\njobs:\n  deploy:\n    environment:\n      name: github-pages\n      url: \${{ steps.deployment.outputs.page_url }}\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/configure-pages@v5\n      - uses: actions/upload-pages-artifact@v3\n        with:\n          path: .\n      - name: Deploy\n        id: deployment\n        uses: actions/deploy-pages@v4\n`,
    );
    download(
      `${config.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "card"}-site.zip`,
      await zip.generateAsync({ type: "blob" }),
      "application/zip",
    );
    void recordGeneratedCard();
    setNotice("Your deployable card package is ready.");
  }

  function importJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        setConfig(normalizeConfig(JSON.parse(String(reader.result))));
        setNotice("Card configuration imported.");
      } catch {
        setNotice("That file is not a valid card configuration.");
      }
    };
    reader.readAsText(file);
  }

  const contactHref = (key: string) => {
    if (key === "phone") return `tel:${config.phone}`;
    if (key === "email") return `mailto:${config.email}`;
    if (key === "whatsapp")
      return `https://wa.me/${config.whatsapp.replace(/\D/g, "")}`;
    if (key === "location")
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(config.location)}`;
    return key === "booking" ? config.booking : config.website;
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="FolioCard home">
          <span className="brand-mark">F</span>
          <span>FolioCard</span>
        </a>
        <div className="top-actions">
          {cardCount !== null && (
            <span className="community-count" title="Anonymous aggregate">
              <b>{cardCount.toLocaleString()}</b> cards created
            </span>
          )}
          <span className={`save-state ${saved ? "visible" : ""}`}>
            <span>✓</span> Saved locally
          </span>
          <button
            className="button ghost desktop-only"
            onClick={() =>
              download(
                "foliocard.json",
                JSON.stringify(config, null, 2),
                "application/json",
              )
            }
          >
            Export JSON
          </button>
          <button className="button ghost desktop-only" onClick={exportSite}>
            <span>↓</span> Export site
          </button>
          <button className="button primary" onClick={() => setShareOpen(true)}>
            <span>↗</span> Share
          </button>
        </div>
      </header>

      <div className="workspace">
        <section className="editor" aria-label="Card editor">
          <div className="editor-heading">
            <div>
              <p className="eyebrow">Card editor</p>
              <h1>Make your introduction count.</h1>
              <p>Shape a polished card, then publish it anywhere.</p>
            </div>
            <div className="progress-ring" aria-label="Card 82% complete">
              <span>82%</span>
            </div>
          </div>

          <nav className="tabs" aria-label="Editor sections">
            {(["identity", "contact", "appearance", "actions"] as Section[]).map(
              (item) => (
                <button
                  key={item}
                  className={active === item ? "active" : ""}
                  onClick={() => setActive(item)}
                >
                  {item[0].toUpperCase() + item.slice(1)}
                </button>
              ),
            )}
          </nav>

          <div className="form-panel">
            {active === "identity" && (
              <>
                <div className="section-title">
                  <h2>Your identity</h2>
                  <p>This is the first thing people will see.</p>
                </div>
                <div className="photo-row">
                  <div className="avatar large">
                    {config.image ? (
                      <img src={config.image} alt="" />
                    ) : (
                      initials(config.name)
                    )}
                  </div>
                  <div>
                    <label className="button ghost upload">
                      Choose photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={loadImage}
                      />
                    </label>
                    {config.image && (
                      <button
                        className="text-button"
                        onClick={() => update("image", "")}
                      >
                        Remove
                      </button>
                    )}
                    <p className="hint">JPG, PNG or WebP · processed locally</p>
                  </div>
                </div>
                <div className="field-grid">
                  <label className="field">
                    <span>Full name</span>
                    <input
                      value={config.name}
                      onChange={(e) => update("name", e.target.value)}
                      placeholder="Your name"
                    />
                  </label>
                  <label className="field">
                    <span>Pronouns</span>
                    <input
                      value={config.pronouns}
                      onChange={(e) => update("pronouns", e.target.value)}
                      placeholder="they / them"
                    />
                  </label>
                  <label className="field">
                    <span>Role</span>
                    <input
                      value={config.role}
                      onChange={(e) => update("role", e.target.value)}
                      placeholder="Product Designer"
                    />
                  </label>
                  <label className="field">
                    <span>Company</span>
                    <input
                      value={config.company}
                      onChange={(e) => update("company", e.target.value)}
                      placeholder="Studio name"
                    />
                  </label>
                </div>
                <label className="field">
                  <span>Short biography</span>
                  <textarea
                    value={config.bio}
                    maxLength={180}
                    onChange={(e) => update("bio", e.target.value)}
                    placeholder="A warm, concise introduction."
                  />
                  <small>{config.bio.length}/180</small>
                </label>
              </>
            )}

            {active === "contact" && (
              <>
                <div className="section-title">
                  <h2>Contact & destination</h2>
                  <p>Every detail stays in your browser.</p>
                </div>
                <div className="field-grid">
                  {(
                    [
                      ["email", "Email", "hello@example.com"],
                      ["phone", "Phone", "+44 20 1234 5678"],
                      ["website", "Website", "https://example.com"],
                      ["location", "Location", "London, UK"],
                      ["whatsapp", "WhatsApp", "+44 7700 900000"],
                      ["booking", "Booking link", "https://cal.com/you"],
                      ["linkedin", "LinkedIn profile", "https://linkedin.com/in/you"],
                      ["instagram", "Instagram profile", "https://instagram.com/you"],
                      ["github", "GitHub profile", "https://github.com/you"],
                    ] as const
                  ).map(([key, label, placeholder]) => (
                    <label className="field" key={key}>
                      <span>{label}</span>
                      <input
                        value={config[key]}
                        onChange={(e) => update(key, e.target.value)}
                        placeholder={placeholder}
                      />
                    </label>
                  ))}
                </div>
                <label className="field url-field">
                  <span>Public card URL <b>Optional</b></span>
                  <input
                    type="url"
                    value={config.publicUrl}
                    onChange={(e) => update("publicUrl", e.target.value)}
                    placeholder="https://username.github.io/card/"
                  />
                  {!config.publicUrl && (
                    <small className="warning">
                      Without a URL, the QR code saves the contact directly and file sharing still works.
                    </small>
                  )}
                </label>
              </>
            )}

            {active === "appearance" && (
              <>
                <div className="section-title">
                  <h2>Look & feel</h2>
                  <p>Three considered directions, each built to stay polished.</p>
                </div>
                <div className="template-grid">
                  {(["folio", "ledger", "signal"] as const).map((template) => (
                    <button
                      key={template}
                      className={`template-choice ${config.template === template ? "selected" : ""}`}
                      onClick={() => update("template", template)}
                    >
                      <span className={`template-mini ${template}`}>
                        <i />
                        <i />
                        <i />
                      </span>
                      <b>{template[0].toUpperCase() + template.slice(1)}</b>
                      <small>
                        {template === "folio"
                          ? "Warm & refined"
                          : template === "ledger"
                            ? "Editorial & sharp"
                            : "Modern & bold"}
                      </small>
                    </button>
                  ))}
                </div>
                <div className="field-grid">
                  <label className="field">
                    <span>Accent colour</span>
                    <span className="color-control">
                      <input
                        type="color"
                        value={config.accent}
                        onChange={(e) => update("accent", e.target.value)}
                      />
                      <input
                        value={config.accent}
                        onChange={(e) => update("accent", e.target.value)}
                      />
                    </span>
                  </label>
                  <label className="field">
                    <span>Appearance</span>
                    <select
                      value={config.appearance}
                      onChange={(e) =>
                        update(
                          "appearance",
                          e.target.value as CardConfig["appearance"],
                        )
                      }
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                      <option value="auto">Follow device</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Typography</span>
                    <select
                      value={config.font}
                      onChange={(e) =>
                        update("font", e.target.value as CardConfig["font"])
                      }
                    >
                      <option value="sans">Clean sans</option>
                      <option value="serif">Editorial serif</option>
                      <option value="rounded">Soft rounded</option>
                    </select>
                  </label>
                  <label className="check-field">
                    <input
                      type="checkbox"
                      checked={config.noIndex}
                      onChange={(e) => update("noIndex", e.target.checked)}
                    />
                    <span>
                      <b>Ask search engines not to index</b>
                      <small>Adds noindex metadata to the exported card.</small>
                    </span>
                  </label>
                </div>
              </>
            )}

            {active === "actions" && (
              <>
                <div className="section-title">
                  <h2>Quick actions</h2>
                  <p>Choose the shortcuts visitors will see.</p>
                </div>
                <div className="action-editor">
                  {config.actionOrder.map((key, index) => (
                    <div className="action-row" key={key}>
                      <span className="drag">⋮⋮</span>
                      <span className="action-icon">{index + 1}</span>
                      <b>{actionLabels[key]}</b>
                      <button
                        aria-label={`Move ${actionLabels[key]} up`}
                        disabled={index === 0}
                        onClick={() => {
                          const next = [...config.actionOrder];
                          [next[index - 1], next[index]] = [
                            next[index],
                            next[index - 1],
                          ];
                          update("actionOrder", next);
                        }}
                      >
                        ↑
                      </button>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={config.visibleActions.includes(key)}
                          onChange={(e) =>
                            update(
                              "visibleActions",
                              e.target.checked
                                ? [...config.visibleActions, key]
                                : config.visibleActions.filter(
                                    (item) => item !== key,
                                  ),
                            )
                          }
                        />
                        <span />
                      </label>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="editor-footer">
            <button
              className="text-button"
              onClick={() => {
                setConfig(defaultConfig);
                localStorage.removeItem(STORAGE_KEY);
                setNotice("Started a fresh card.");
              }}
            >
              Reset
            </button>
            <button
              className="text-button"
              onClick={() => {
                setConfig(exampleConfig);
                setNotice("Example data loaded.");
              }}
            >
              Use example
            </button>
            <button
              className="text-button"
              onClick={() => importRef.current?.click()}
            >
              Import JSON
            </button>
            <input
              ref={importRef}
              hidden
              type="file"
              accept=".json,application/json"
              onChange={importJson}
            />
          </div>
        </section>

        <aside className="preview-area" aria-label="Live card preview">
          <div className="preview-toolbar">
            <div className="device-switch">
              <button
                className={device === "mobile" ? "active" : ""}
                onClick={() => setDevice("mobile")}
                aria-label="Mobile preview"
              >
                ▯
              </button>
              <button
                className={device === "desktop" ? "active" : ""}
                onClick={() => setDevice("desktop")}
                aria-label="Desktop preview"
              >
                ▭
              </button>
            </div>
            <span>
              <i className="live-dot" /> Live preview
            </span>
          </div>
          <div className={`device-frame ${device}`}>
            <article
              className={`card-preview template-${config.template} theme-${config.appearance} font-${config.font}`}
              style={{ "--accent": config.accent } as React.CSSProperties}
            >
              <div className="card-top">
                <span className="card-logo">
                  {config.company.slice(0, 1) || "F"}.
                </span>
                <button aria-label="Share card" onClick={shareCard}>↗</button>
              </div>
              <div className="profile">
                <div className="avatar">
                  {config.image ? (
                    <img src={config.image} alt="" />
                  ) : (
                    initials(config.name)
                  )}
                  <i />
                </div>
                <p className="mini-label">HELLO, I&apos;M</p>
                <h2>{config.name || "Your name"}</h2>
                <p className="role">
                  {config.role || "Your role"}
                  {config.company && <><br />at <b>{config.company}</b></>}
                </p>
                <p className="bio">
                  {config.bio || "A short, thoughtful introduction goes here."}
                </p>
              </div>
              <div className="quick-actions">
                {primaryActions.map((key) => (
                  <a key={key} href={contactHref(key)}>
                    <span>
                      {key === "phone"
                        ? "⌕"
                        : key === "email"
                          ? "✉"
                          : key === "location"
                            ? "⌖"
                            : "↗"}
                    </span>
                    {actionLabels[key]}
                  </a>
                ))}
              </div>
              <div className="contact-list">
                {config.email && (
                  <a href={`mailto:${config.email}`}>
                    <span>✉</span><div><small>Email</small><b>{config.email}</b></div>
                  </a>
                )}
                {config.phone && (
                  <a href={`tel:${config.phone}`}>
                    <span>⌕</span><div><small>Phone</small><b>{config.phone}</b></div>
                  </a>
                )}
                {config.location && (
                  <a href={contactHref("location")}>
                    <span>⌖</span><div><small>Based in</small><b>{config.location}</b></div>
                  </a>
                )}
              </div>
              {(config.linkedin || config.instagram || config.github) && (
                <nav className="profile-links" aria-label="Other profiles">
                  {config.linkedin && <a href={config.linkedin}>LinkedIn ↗</a>}
                  {config.instagram && <a href={config.instagram}>Instagram ↗</a>}
                  {config.github && <a href={config.github}>GitHub ↗</a>}
                </nav>
              )}
              <div className="card-bottom">
                <div className="qr-wrap">
                  {qr && <img src={qr} alt="QR code preview" />}
                </div>
                <p>
                  <b>Scan to save my details</b>
                    <span>{config.publicUrl ? "Point your camera here" : "Saves contact directly"}</span>
                </p>
                <button
                  onClick={() =>
                    download(
                      `${config.name || "contact"}.vcf`,
                      generateVCard(config),
                      "text/vcard",
                    )
                  }
                >
                  + Save contact
                </button>
              </div>
              <p className="privacy-note">Made with FolioCard · Private by design</p>
            </article>
          </div>
          <p className="privacy-callout">
            <span>♢</span>
            <span><b>Your information stays private.</b> Card content stays on this device. After a first export, an empty anonymous signal updates the community count.</span>
          </p>
        </aside>
      </div>

      {notice && (
        <div className="toast" role="status">
          <span>{notice.includes("ready") || notice.includes("imported") ? "✓" : "i"}</span>
          {notice}
          <button aria-label="Dismiss message" onClick={() => setNotice("")}>×</button>
        </div>
      )}
      {shareOpen && (
        <div
          className="share-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-heading"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShareOpen(false);
          }}
        >
          <section className="share-modal">
            <div className="share-heading">
              <div>
                <p className="eyebrow">Ready to send</p>
                <h2 id="share-heading">Share {config.name}&apos;s card</h2>
                <p>Send the link, show the QR, or share a contact file.</p>
              </div>
              <button aria-label="Close share options" onClick={() => setShareOpen(false)}>×</button>
            </div>
                <div className="share-feature">
                  <div className="share-qr">{qr && <img src={qr} alt="QR code for this card" />}</div>
                  <div>
                    <b>{config.publicUrl ? "Scan to open the card" : "Scan to save the contact"}</b>
                    <p>{config.publicUrl ? "Works with any phone camera—no app required." : "The QR contains the contact details directly. No website needed."}</p>
                    <button onClick={downloadQr}>Download QR image</button>
                    <button onClick={() => window.print()}>Print QR sheet</button>
                  </div>
                </div>
                <div className="share-options">
                  <button onClick={shareHtmlFile}><span>▤</span><b>Share card file</b><small>Send through any app</small></button>
                  <button onClick={shareContactFile}><span>+</span><b>Share contact</b><small>Send a .vcf file</small></button>
                  <button onClick={shareCard} disabled={!config.publicUrl}><span>↗</span><b>Share link</b><small>{config.publicUrl ? "Phone share sheet" : "URL optional"}</small></button>
                  {config.publicUrl ? (
                    <>
                      <a href={`https://wa.me/?text=${encodeURIComponent(`${config.name} — ${config.role}\n${config.publicUrl}`)}`}><span>W</span><b>WhatsApp</b><small>Send as a message</small></a>
                      <a href={`sms:?body=${encodeURIComponent(`${config.name} — ${config.role} ${config.publicUrl}`)}`}><span>●</span><b>Messages</b><small>Send by SMS</small></a>
                      <button onClick={copyLink}><span>⌁</span><b>Copy link</b><small>Paste anywhere</small></button>
                    </>
                  ) : (
                    <>
                      <button onClick={shareHtmlFile}><span>↓</span><b>Download HTML</b><small>One portable file</small></button>
                      <button onClick={downloadQr}><span>⌗</span><b>Download QR</b><small>Use anywhere</small></button>
                      <button onClick={() => setActive("contact")}><span>○</span><b>Add link later</b><small>Entirely optional</small></button>
                    </>
                  )}
                </div>
                {config.publicUrl && <div className="share-link"><span>{config.publicUrl}</span><button onClick={copyLink}>Copy</button></div>}
            <p className="share-privacy">Card content is never uploaded. A successful first export sends only an empty anonymous count signal.</p>
          </section>
        </div>
      )}
    </main>
  );
}
