import React, { useEffect, useMemo, useState } from "react";
import itemsRaw from "./data/items.json";
import tiersRaw from "./data/tiers.json";
import curveRaw from "./data/curve.json";
import { calcEstimate, OptOneId, OptTwoId } from "./pricing";

type Lang = "zh" | "en";
type RoutePath = "/" | "/chapters" | "/craft" | "/atelier";

interface CatalogItem {
  id: string;
  craft: string;
  origin: string;
  trace: string;
  titleZh: string;
  titleEn: string;
  noteZh: string;
  noteEn: string;
}

interface TierItem {
  id: string;
  nameZh: string;
  nameEn: string;
  priceCny: number;
  featured: boolean;
  descZh: string;
  descEn: string;
}

const ITEMS = itemsRaw as CatalogItem[];
const TIERS = tiersRaw as TierItem[];
const CURVE = curveRaw as Array<{ period: string; yieldFactor: number }>;
const CATS = ["Weaving", "Dyeing", "Fieldwork", "Atelier"];
const CHIPS = ["indigo", "merino", "1998"];

const CAT_ICON: Record<string, string> = {
  Weaving: "/diagrams/cat_weaving.svg",
  Dyeing: "/diagrams/cat_dyeing.svg",
  Fieldwork: "/diagrams/cat_fieldwork.svg",
  Atelier: "/diagrams/cat_atelier.svg"
};

function parseRoute(p: string): RoutePath {
  if (p === "/chapters" || p === "/craft" || p === "/atelier") return p;
  return "/";
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("nl_lang") === "en" ? "en" : "zh"));
  const [route, setRoute] = useState<RoutePath>(() => parseRoute(window.location.pathname));
  const [drawerOpen, setDrawerOpen] = useState(false);

  const sp = new URLSearchParams(window.location.search);
  const [heroQ, setHeroQ] = useState("");
  const [catQ, setCatQ] = useState(sp.get("q") || "");
  const [catFilter, setCatFilter] = useState(sp.get("cat") || "ALL");
  const [fmtFilter, setFmtFilter] = useState(sp.get("fmt") || "ALL");
  const [activeItem, setActiveItem] = useState<CatalogItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pinnedIds, setPinnedIds] = useState<string[]>([ITEMS[0].id]);
  const [verifyInput, setVerifyInput] = useState("");
  const [verifyStatus, setVerifyStatus] = useState<string | null>(null);

  useEffect(() => {
    if (activeItem) {
      setVerifyInput(`${activeItem.id}:${activeItem.craft}:${activeItem.origin}`);
      setVerifyStatus(null);
    }
  }, [activeItem?.id]);

  const verifyChecksum = async () => {
    if (!activeItem) return;
    const raw = (activeItem as unknown as Record<string, string>).trace || "";
    const m = raw.match(/sha256:([a-f0-9]{64})/i);
    if (!m) { setVerifyStatus("SHA-256 MISMATCH"); return; }
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifyInput));
    const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    setVerifyStatus(hex === m[1].toLowerCase() ? "SHA-256 MATCH" : "SHA-256 MISMATCH");
  };

  const [optOne, setOptOne] = useState<OptOneId>("linen");
  const [optTwo, setOptTwo] = useState<OptTwoId>("raw");
  const [units, setUnits] = useState<number>(20);

  const [altBilling, setAltBilling] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [qtyStr, setQtyStr] = useState("10");
  const [formErr, setFormErr] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem("nl_lang", lang);
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setActiveItem(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navTo = (target: RoutePath, params?: Record<string, string>) => {
    const u = new URL(window.location.href);
    u.pathname = target;
    u.search = "";
    if (params) {
      for (const [k, v] of Object.entries(params)) if (v && v !== "ALL") u.searchParams.set(k, v);
    }
    window.history.pushState({}, "", u.toString());
    setRoute(target);
    setDrawerOpen(false);
    if (target === "/chapters") {
      setCatQ(params?.q ?? "");
      setCatFilter(params?.cat ?? "ALL");
      setFmtFilter(params?.fmt ?? "ALL");
    }
  };

  const syncUrl = (q: string, cat: string, fmt: string) => {
    const u = new URL(window.location.href);
    u.pathname = "/chapters";
    u.search = "";
    if (q.trim()) u.searchParams.set("q", q.trim());
    if (cat !== "ALL") u.searchParams.set("cat", cat);
    if (fmt !== "ALL") u.searchParams.set("fmt", fmt);
    window.history.replaceState({}, "", u.toString());
  };

  const filteredItems = useMemo(() => {
    const q = catQ.trim().toLowerCase();
    return ITEMS.filter((it) => {
      if (catFilter !== "ALL" && it.craft !== catFilter) return false;
      if (fmtFilter !== "ALL" && it.origin !== fmtFilter) return false;
      if (!q) return true;
      return `${it.id} ${it.craft} ${it.origin} ${it.trace} ${it.titleZh} ${it.titleEn} ${it.noteZh} ${it.noteEn}`.toLowerCase().includes(q);
    });
  }, [catQ, catFilter, fmtFilter]);

  const quote = useMemo(() => calcEstimate({ optOne, optTwo, units }), [optOne, optTwo, units]);

  const exportManifest = () => {
    const payload = {
      brand: "Nordic Loom Archive",
      optOne,
      optTwo,
      units,
      pinnedItems: pinnedIds,
      totalCostCny: quote.totalCostCny,
      projectedGrossCny: quote.projectedGrossCny,
      breakevenRatio: quote.breakevenRatio
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nordicloom-${optOne}-spec.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const submitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setReceipt(null);
    const n = orgName.trim();
    const emOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    const qty = Number(qtyStr);
    if (!n) { setFormErr("请填写合作机构或主理人姓名"); return; }
    if (!emOk) { setFormErr("请输入有效联络邮箱"); return; }
    if (!Number.isFinite(qty) || qty <= 0) { setFormErr("试织米数必须大于 0"); return; }
    setFormErr(null);
    const code = 4100 + Math.round(qty) * 7;
    setReceipt(`NL-2026-${String(code).padStart(4, "0").slice(-4)}`);
  };

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);

  return (
    <div>
      <header className="site-header" data-testid="site-header">
        <div className="hdr-inner">
          <button className="brand-btn" onClick={() => navTo("/")}>
            <img src="/diagrams/logo_nordicloom.svg" alt="NordicLoom" width={32} height={32} />
            <span>NordicLoom</span>
          </button>
          <nav className="nav-links">
            <button className={`nav-btn ${route === "/" ? "active" : ""}`} onClick={() => navTo("/")}>{t("品牌故事", "Story")}</button>
            <button className={`nav-btn ${route === "/chapters" ? "active" : ""}`} onClick={() => navTo("/chapters")}>{t("档案年表", "Chapters")}</button>
            <button className={`nav-btn ${route === "/craft" ? "active" : ""}`} onClick={() => navTo("/craft")}>{t("工艺测算", "Craft Calc")}</button>
            <button className={`nav-btn ${route === "/atelier" ? "active" : ""}`} onClick={() => navTo("/atelier")}>{t("工坊共创", "Atelier")}</button>
          </nav>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="lang-btn" data-testid="lang-toggle" onClick={() => setLang((l) => (l === "zh" ? "en" : "zh"))}>{lang === "zh" ? "EN" : "ZH"}</button>
            <button className="hamburger-btn" data-testid="hamburger-btn" onClick={() => setDrawerOpen((v) => !v)}>☰</button>
          </div>
        </div>
        <div className={`mobile-drawer ${drawerOpen ? "open" : ""}`} data-testid="mobile-drawer">
          <button className="nav-btn" onClick={() => navTo("/")}>{t("品牌故事", "Story")}</button>
          <button className="nav-btn" onClick={() => navTo("/chapters")}>{t("档案年表", "Chapters")}</button>
          <button className="nav-btn" onClick={() => navTo("/craft")}>{t("工艺测算", "Craft Calc")}</button>
          <button className="nav-btn" onClick={() => navTo("/atelier")}>{t("工坊共创", "Atelier")}</button>
        </div>
      </header>

      <main className="wrap">
        {route === "/" && (
          <div>
            <section className="hero">
              <div>
                <h1 style={{ margin: "0 0 10px", fontSize: 28 }}>{t("Nordic Loom · 经纬自然的可持续织造叙事", "Nordic Loom · Traceable Sustainable Textile Story")}</h1>
                <p style={{ color: "#e2e8f0", margin: "0 0 16px" }}>{t("12 章真实工艺田野档案 · 支持原料溯源指纹检索、批次碳排与工时测算及工坊联名手册 JSON 导出。", "12 documented craft chapters with yarn provenance inspection, batch margin curve, and co-creation spec export.")}</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input className="search-input" data-testid="hero-search-input" value={heroQ} onChange={(e) => setHeroQ(e.target.value)} placeholder={t("检索织造工艺或年代（如 indigo、1998）", "Search craft story (e.g. indigo, merino)")} />
                  <button className="primary-btn" data-testid="hero-search-btn" onClick={() => navTo("/chapters", { q: heroQ.trim() })}>{t("探索章节", "Explore Story")}</button>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                  {CHIPS.map((tag) => (
                    <button key={tag} className="chip" onClick={() => navTo("/chapters", { q: tag })}>#{tag}</button>
                  ))}
                </div>
              </div>
              <img src="/diagrams/atelier_timeline.svg" alt="Nordic Loom Archive" />
            </section>

            <section className="grid-4">
              <div className="card"><p style={{ color: "var(--muted)", margin: 0 }}>{t("故事档案章节", "Story Chapters")}</p><p className="kpi-val">12</p></div>
              <div className="card"><p style={{ color: "var(--muted)", margin: 0 }}>{t("天然植物染占比", "Botanical Dye")}</p><p className="kpi-val">50%</p></div>
              <div className="card"><p style={{ color: "var(--muted)", margin: 0 }}>{t("工坊传承跨度", "Atelier Heritage")}</p><p className="kpi-val">28 yr</p></div>
              <div className="card"><p style={{ color: "var(--muted)", margin: 0 }}>{t("已收藏工艺卡", "Saved Specimens")}</p><p className="kpi-val" data-testid="home-pinned-count">{pinnedIds.length}</p></div>
            </section>

            <section className="grid-4">
              {CATS.map((c) => (
                <button key={c} className="card" style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer", textAlign: "left" }} onClick={() => navTo("/chapters", { cat: c })}>
                  <img src={CAT_ICON[c]} alt={c} width={44} height={44} />
                  <strong>{c}</strong>
                </button>
              ))}
            </section>
          </div>
        )}

        {route === "/chapters" && (
          <div>
            <h2>{t("品牌起源与田野工艺档案", "Brand Heritage & Fieldwork Chapters")}</h2>
            <div className="filter-bar">
              <input data-testid="cat-search-input" value={catQ} onChange={(e) => { setCatQ(e.target.value); syncUrl(e.target.value, catFilter, fmtFilter); }} placeholder={t("检索织造工艺或年代（如 indigo、1998）", "Search craft story (e.g. indigo, merino)")} />
              <select data-testid="cat-primary-select" value={catFilter} onChange={(e) => { setCatFilter(e.target.value); syncUrl(catQ, e.target.value, fmtFilter); }}>
                <option value="ALL">ALL</option>
                <option value="Weaving">Weaving</option>
                <option value="Dyeing">Dyeing</option>
                <option value="Fieldwork">Fieldwork</option>
                <option value="Atelier">Atelier</option>
              </select>
              <select data-testid="cat-fmt-select" value={fmtFilter} onChange={(e) => { setFmtFilter(e.target.value); syncUrl(catQ, catFilter, e.target.value); }}>
                <option value="ALL">ALL</option>
                <option value="Nordic">Nordic</option>
                <option value="Kyoto">Kyoto</option>
              </select>
              <span data-testid="cat-count" style={{ color: "var(--muted)" }}>{filteredItems.length} items</span>
            </div>
            <div className="grid-3">
              {filteredItems.map((it) => (
                <article key={it.id} className="card item-card" style={{ cursor: "pointer" }} onClick={() => setActiveItem(it)}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--muted)" }}>
                    <span>{it.craft}</span><span>{it.origin}</span>
                  </div>
                  <h3 style={{ margin: "6px 0" }}>{lang === "zh" ? it.titleZh : it.titleEn}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>{lang === "zh" ? it.noteZh : it.noteEn}</p>
                </article>
              ))}
            </div>
          </div>
        )}

        {route === "/craft" && (
          <div>
            <h2>{t("定制织造批次成本与溢价曲线", "Bespoke Textile Batch & Margin Estimator")}</h2>
            <div className="grid-3" style={{ gridTemplateColumns: "1fr 1.2fr" }}>
              <div className="card">
                <div className="field">
                  <label>{t("天然纤维基底", "Natural Fiber Base")}</label>
                  <select data-testid="est-opt1" value={optOne} onChange={(e) => setOptOne(e.target.value as OptOneId)}>
                    <option value="linen">Baltic Unbleached Linen</option>
                    <option value="merino">Certified Traceable Merino</option>
                    <option value="hemp">Kyoto Hand-Spun Hemp</option>
                  </select>
                </div>
                <div className="field">
                  <label>{t("染色与后整理", "Dye & Finish")}</label>
                  <select data-testid="est-opt2" value={optTwo} onChange={(e) => setOptTwo(e.target.value as OptTwoId)}>
                    <option value="raw">Undyed Loom-State</option>
                    <option value="botanical">Botanical Vat + Steam</option>
                  </select>
                </div>
                <div className="field">
                  <label>Run Length (Meters): {units}</label>
                  <input data-testid="est-units" type="range" min={5} max={80} value={units} onChange={(e) => setUnits(Number(e.target.value))} />
                </div>
                <button className="primary-btn" data-testid="export-json-btn" onClick={exportManifest}>{t("导出工坊规格 JSON", "Export Atelier JSON")}</button>
              </div>
              <div className="card">
                <div style={{ display: "flex", gap: 20 }}>
                  <div><span>{t("估算总成本", "Total Cost")}</span><p className="kpi-val" data-testid="est-total">{quote.totalCostCny} RMB</p></div>
                  <div><span>{t("预期回报估值", "Projected Value")}</span><p className="kpi-val" data-testid="est-gross">{quote.projectedGrossCny} RMB</p></div>
                </div>
                <svg viewBox="0 0 560 200" width="560" height="200" data-testid="estimator-svg">
                  <rect width="560" height="200" rx="10" fill="#111827" />
                  <line x1="40" y1="110" x2="530" y2="110" stroke="#60a5fa" strokeWidth="2" strokeDasharray="6 4" data-testid="est-baseline" />
                  {CURVE.map((pt, i) => {
                    const x = 56 + i * 50;
                    const y = Math.round(176 - Math.min(1.8, pt.yieldFactor * quote.breakevenRatio * 0.45) * 76);
                    return <circle key={pt.period} className="est-node" cx={x} cy={y} r="5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="1.5" />;
                  })}
                </svg>
              </div>
            </div>
          </div>
        )}

        {route === "/atelier" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <h2>{t("工坊联名合作与驻地共创", "Atelier Collaborations & Residency")}</h2>
              <button className="secondary-btn" data-testid="billing-toggle" onClick={() => setAltBilling((v) => !v)}>
                {altBilling ? "Multi-Season (-20%)" : "Single Season"}
              </button>
            </div>
            <div className="grid-3">
              {TIERS.map((tr) => {
                const p = altBilling ? Math.round(tr.priceCny * 0.8) : tr.priceCny;
                return (
                  <div key={tr.id} className={`card ${tr.featured ? "featured" : ""}`}>
                    <h3 style={{ marginTop: 0 }}>{lang === "zh" ? tr.nameZh : tr.nameEn}</h3>
                    <p className="kpi-val" data-testid={`tier-price-${tr.id}`}>{p} RMB</p>
                    <p style={{ color: "var(--muted)", fontSize: 13 }}>{lang === "zh" ? tr.descZh : tr.descEn}</p>
                  </div>
                );
              })}
            </div>
            <form className="card" style={{ marginTop: 20 }} onSubmit={submitForm}>
              <h3>{t("提交合作登记申请", "Submit Application")}</h3>
              {formErr && <div className="error-banner" data-testid="form-error">{formErr}</div>}
              <div className="field"><label>{t("合作机构或主理人", "Studio / Contact")}</label><input data-testid="form-org" value={orgName} onChange={(e) => setOrgName(e.target.value)} /></div>
              <div className="field"><label>Email</label><input data-testid="form-email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div className="field"><label>{t("意向试织米数", "Batch Meters")}</label><input data-testid="form-qty" value={qtyStr} onChange={(e) => setQtyStr(e.target.value)} /></div>
              <button className="primary-btn" type="submit" data-testid="form-submit">{t("提交共创意向", "Submit Inquiry")}</button>
              {receipt && <div className="success-banner" data-testid="form-receipt">{receipt}</div>}
            </form>
          </div>
        )}
      </main>

      {activeItem && (
        <div className="modal-backdrop" data-testid="item-modal" onClick={() => setActiveItem(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>{lang === "zh" ? activeItem.titleZh : activeItem.titleEn}</h3>
            <p style={{ color: "var(--muted)" }}>{activeItem.craft} · {activeItem.origin}</p>
            <div className="code-box">{activeItem.trace}</div>
            <p>{lang === "zh" ? activeItem.noteZh : activeItem.noteEn}</p>
            {false && (
              <div style={{ marginBottom: 12, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <input data-testid="sha-verify-input" value={verifyInput} onChange={(e) => setVerifyInput(e.target.value)} style={{ flex: 1, minWidth: 200, padding: "6px 10px", border: "1px solid #94a3b8", borderRadius: 6 }} />
                <button className="secondary-btn" data-testid="sha-verify-btn" onClick={verifyChecksum}>Verify SHA-256</button>
                {verifyStatus && <strong data-testid="sha-verify-status" style={{ color: verifyStatus === "SHA-256 MATCH" ? "#047857" : "#b91c1c" }}>{verifyStatus}</strong>}
              </div>
            )}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="primary-btn" data-testid="modal-copy" onClick={() => setCopiedId(activeItem.id)}>
                {copiedId === activeItem.id ? "Copied" : t("复制溯源码", "Copy Trace ID")}
              </button>
              <button className="secondary-btn" data-testid="modal-pin" onClick={() => setPinnedIds((ids) => ids.includes(activeItem.id) ? ids.filter((x) => x !== activeItem.id) : [...ids, activeItem.id])}>
                {t("收藏", "Save")} ({pinnedIds.length})
              </button>
              <button className="secondary-btn" data-testid="modal-close" onClick={() => setActiveItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
