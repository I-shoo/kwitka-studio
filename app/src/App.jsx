import { useState, useRef, useCallback, useEffect } from "react";

const PLATFORM_CONFIGS = {
  etsy: { name: "Etsy", tags: 13, maxTitle: 140, color: "#F56400" },
  printify: { name: "Printify/Shopify", tags: 10, maxTitle: 100, color: "#7C3AED" },
};

const PRODUCT_TYPES = ["Canvas Print", "Art Poster", "T-Shirt", "Mug", "Phone Case", "Tote Bag", "Sticker", "Notebook"];

const ANALYZE_URL = import.meta.env.VITE_ANALYZE_URL || "";

function Spinner() {
  return <div style={{ width: 18, height: 18, border: "2px solid rgba(255,255,255,0.2)", borderTop: "2px solid white", borderRadius: "50%", animation: "spin 0.8s linear infinite", display: "inline-block" }} />;
}

function TrendBadge({ score }) {
  const color = score >= 75 ? "#4ade80" : score >= 50 ? "#facc15" : "#f87171";
  const label = score >= 75 ? "🔥 Горячо" : score >= 50 ? "📈 Растёт" : "😐 Медленно";
  return <span style={{ background: color + "22", color, border: `1px solid ${color}55`, borderRadius: 20, padding: "3px 12px", fontSize: 11, fontWeight: 700 }}>{label} {score}/100</span>;
}

function CopyBtn({ text, label = "Copy" }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      style={{ background: copied ? "#4ade8018" : "rgba(255,255,255,0.06)", border: `1px solid ${copied ? "#4ade8066" : "rgba(255,255,255,0.12)"}`, color: copied ? "#4ade80" : "#888", borderRadius: 6, padding: "3px 10px", fontSize: 11, cursor: "pointer" }}>
      {copied ? "✓ Скопировано" : label}
    </button>
  );
}

function Section({ label, value }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ color: "#555", fontSize: 10, textTransform: "uppercase", letterSpacing: 1.5 }}>{label}</span>
        <CopyBtn text={value} />
      </div>
      <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 8, padding: "10px 14px", color: "#d4d4d4", fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{value}</div>
    </div>
  );
}

function TagList({ tags }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ color: "#555", fontSize: 10, textTransform: "uppercase", letterSpacing: 1.5 }}>Теги ({tags.length})</span>
        <CopyBtn text={tags.join(", ")} label="Копировать все" />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {tags.map((tag, i) => (
          <span key={i} onClick={() => navigator.clipboard.writeText(tag)}
            style={{ background: "rgba(124,58,237,0.15)", border: "1px solid rgba(124,58,237,0.3)", color: "#c4b5fd", borderRadius: 6, padding: "4px 10px", fontSize: 12, cursor: "pointer" }}>
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [price, setPrice] = useState("");
  const [productType, setProductType] = useState("Canvas Print");
  const [platform, setPlatform] = useState("etsy");
  const [extraContext, setExtraContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem("kwitka_history") || "[]"); } catch { return []; }
  });
  const [activeTab, setActiveTab] = useState("new");
  const [selectedHistory, setSelectedHistory] = useState(null);
  const fileRef = useRef();

  useEffect(() => {
    try { localStorage.setItem("kwitka_history", JSON.stringify(history)); } catch {}
  }, [history]);

  const handleImage = (file) => {
    if (!file) return;
    const name = file.name?.toLowerCase() || "";
    if (name.endsWith(".heic") || name.endsWith(".heif")) { setError("HEIC не поддерживается. Сохрани как JPEG или PNG."); return; }
    if (!file.type.startsWith("image/")) { setError("Это не картинка"); return; }
    setError(null);
    setImage(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleDrop = useCallback((e) => { e.preventDefault(); handleImage(e.dataTransfer.files[0]); }, []);

  const processImage = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Не удалось декодировать картинку"));
      img.onload = () => {
        try {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          const MAX = 512;
          const ratio = Math.min(MAX / w, MAX / h, 1);
          w = Math.round(w * ratio); h = Math.round(h * ratio);
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          let b64 = canvas.toDataURL("image/jpeg", 0.75).split(",")[1];
          if (b64.length > 400000) b64 = canvas.toDataURL("image/jpeg", 0.5).split(",")[1];
          resolve(b64);
        } catch (err) { reject(new Error("Canvas: " + err.message)); }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });

  const analyze = async () => {
    if (!image || !price) { setError("Загрузи картинку и укажи цену"); return; }
    if (!ANALYZE_URL) { setError("VITE_ANALYZE_URL не настроен"); return; }
    setLoading(true); setError(null); setResult(null);

    try {
      const b64 = await processImage(image);
      const cfg = PLATFORM_CONFIGS[platform];

      const res = await fetch(`${ANALYZE_URL}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: b64, productType, price, platform: cfg.name, tags: cfg.tags, maxTitle: cfg.maxTitle, extraContext })
      });

      const data = await res.json();
      if (data.error) throw new Error(data.error);

      const entry = { id: Date.now(), date: new Date().toLocaleDateString("ru-RU"), imagePreview, productType, platform, price, ...data };
      setResult(entry);
      setHistory(h => [entry, ...h.slice(0, 49)]);
    } catch (e) {
      setError(`Ошибка: ${e?.message || "Неизвестная ошибка"}`);
    }
    setLoading(false);
  };

  const displayResult = selectedHistory || result;

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", fontFamily: "'DM Sans', sans-serif", color: "#e8e8e8" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Playfair+Display:wght@700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-thumb { background: #333; border-radius: 3px; }
        input, select, textarea, button { font-family: inherit; outline: none; }
        .layout { display: flex; min-height: calc(100vh - 73px); }
        .left { width: 320px; flex-shrink: 0; border-right: 1px solid rgba(255,255,255,0.06); padding: 20px; display: flex; flex-direction: column; gap: 16px; overflow-y: auto; }
        .right { flex: 1; padding: 24px; overflow-y: auto; min-width: 0; }
        .stats { display: flex; gap: 12px; flex-wrap: wrap; }
        .stat { flex: 1; min-width: 130px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); border-radius: 12px; padding: 14px; }
        .insights { display: flex; gap: 12px; }
        @media (max-width: 680px) {
          .layout { flex-direction: column; }
          .left { width: 100%; border-right: none; border-bottom: 1px solid rgba(255,255,255,0.06); }
          .right { padding: 16px; }
          .stats, .insights { flex-direction: column; }
          .stat { min-width: unset; }
        }
      `}</style>

      {/* Header */}
      <div style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: "linear-gradient(135deg, #7C3AED, #EC4899)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🌸</div>
          <div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700 }}>Kwitka Studio</div>
            <div style={{ fontSize: 11, color: "#555" }}>Art Listing Manager</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {["new", "history"].map(tab => (
            <button key={tab} onClick={() => { setActiveTab(tab); setSelectedHistory(null); }}
              style={{ background: activeTab === tab ? "rgba(124,58,237,0.2)" : "transparent", border: `1px solid ${activeTab === tab ? "rgba(124,58,237,0.5)" : "rgba(255,255,255,0.08)"}`, color: activeTab === tab ? "#c4b5fd" : "#666", borderRadius: 8, padding: "6px 14px", fontSize: 13, cursor: "pointer" }}>
              {tab === "new" ? "✦ Новый" : `📁 История (${history.length})`}
            </button>
          ))}
        </div>
      </div>

      <div className="layout">
        {/* Left Panel */}
        <div className="left">
          {activeTab === "new" ? (
            <>
              {/* Drop Zone */}
              <div onDrop={handleDrop} onDragOver={e => e.preventDefault()} onClick={() => fileRef.current.click()}
                style={{ border: `2px dashed ${imagePreview ? "rgba(124,58,237,0.5)" : "rgba(255,255,255,0.1)"}`, borderRadius: 12, padding: 16, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, background: imagePreview ? "rgba(124,58,237,0.06)" : "rgba(255,255,255,0.02)", minHeight: 140, justifyContent: "center" }}>
                {imagePreview
                  ? <img src={imagePreview} alt="preview" style={{ maxHeight: 150, maxWidth: "100%", borderRadius: 8, objectFit: "contain" }} />
                  : <><div style={{ fontSize: 30 }}>🖼</div><div style={{ color: "#555", fontSize: 12, textAlign: "center" }}>Перетащи картинку<br/>или кликни</div></>
                }
                <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => handleImage(e.target.files[0])} />
              </div>

              {/* Product Type */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 10, color: "#555", textTransform: "uppercase", letterSpacing: 1 }}>Тип товара</label>
                <select value={productType} onChange={e => setProductType(e.target.value)}
                  style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "9px 12px", color: "#e8e8e8", fontSize: 13, cursor: "pointer" }}>
                  {PRODUCT_TYPES.map(t => <option key={t} value={t} style={{ background: "#1a1a2e" }}>{t}</option>)}
                </select>
              </div>

              {/* Platform */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 10, color: "#555", textTransform: "uppercase", letterSpacing: 1 }}>Платформа</label>
                <div style={{ display: "flex", gap: 8 }}>
                  {Object.entries(PLATFORM_CONFIGS).map(([key, cfg]) => (
                    <button key={key} onClick={() => setPlatform(key)}
                      style={{ flex: 1, padding: "8px 10px", borderRadius: 8, fontSize: 12, background: platform === key ? cfg.color + "22" : "rgba(255,255,255,0.04)", border: `1px solid ${platform === key ? cfg.color + "66" : "rgba(255,255,255,0.1)"}`, color: platform === key ? cfg.color : "#666", cursor: "pointer" }}>
                      {cfg.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 10, color: "#555", textTransform: "uppercase", letterSpacing: 1 }}>Моя цена ($)</label>
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#666" }}>$</span>
                  <input type="number" value={price} onChange={e => setPrice(e.target.value)} placeholder="29.99"
                    style={{ width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "9px 12px 9px 26px", color: "#e8e8e8", fontSize: 13 }} />
                </div>
              </div>

              {/* Context */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 10, color: "#555", textTransform: "uppercase", letterSpacing: 1 }}>Доп. контекст</label>
                <textarea value={extraContext} onChange={e => setExtraContext(e.target.value)} placeholder="Стиль, настроение, аудитория..." rows={3}
                  style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "9px 12px", color: "#e8e8e8", fontSize: 13, resize: "vertical" }} />
              </div>

              {error && <div style={{ background: "#f871711a", border: "1px solid #f8717144", borderRadius: 8, padding: "10px 12px", color: "#fca5a5", fontSize: 12 }}>{error}</div>}

              <button onClick={analyze} disabled={loading}
                style={{ background: loading ? "rgba(124,58,237,0.3)" : "linear-gradient(135deg, #7C3AED, #EC4899)", border: "none", borderRadius: 10, padding: "13px", color: "white", fontSize: 14, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
                {loading ? <><Spinner /> Анализирую...</> : "✦ Сгенерировать листинг"}
              </button>
            </>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 10, color: "#555", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>Сохранённые листинги</div>
              {history.length === 0
                ? <div style={{ color: "#444", fontSize: 13, textAlign: "center", marginTop: 40 }}>История пуста</div>
                : history.map(item => (
                  <div key={item.id} onClick={() => setSelectedHistory(item)}
                    style={{ background: selectedHistory?.id === item.id ? "rgba(124,58,237,0.15)" : "rgba(255,255,255,0.03)", border: `1px solid ${selectedHistory?.id === item.id ? "rgba(124,58,237,0.4)" : "rgba(255,255,255,0.07)"}`, borderRadius: 10, padding: 10, cursor: "pointer", display: "flex", gap: 10, alignItems: "center" }}>
                    {item.imagePreview && <img src={item.imagePreview} alt="" style={{ width: 40, height: 40, borderRadius: 6, objectFit: "cover" }} />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, color: "#ccc", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title?.slice(0, 40)}...</div>
                      <div style={{ fontSize: 11, color: "#555", marginTop: 2 }}>{item.productType} · ${item.price} · {item.date}</div>
                    </div>
                  </div>
                ))
              }
            </div>
          )}
        </div>

        {/* Right Panel */}
        <div className="right">
          {!displayResult ? (
            <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, color: "#333" }}>
              <div style={{ fontSize: 48 }}>✦</div>
              <div style={{ fontSize: 15, color: "#444" }}>Загрузи картинку и нажми «Сгенерировать»</div>
              <div style={{ fontSize: 12, color: "#2a2a2a", textAlign: "center", maxWidth: 300 }}>Title · Description · Теги · Тренды · Анализ цены</div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18, animation: "fadeIn 0.3s ease" }}>
              {/* Stats row */}
              <div className="stats">
                <div className="stat" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ fontSize: 10, color: "#555", textTransform: "uppercase", letterSpacing: 1 }}>Стиль</div>
                  <div style={{ fontSize: 14, color: "#e8e8e8", fontWeight: 500 }}>{displayResult.style || "—"}</div>
                  <div style={{ fontSize: 11, color: "#7C3AED" }}>#{displayResult.niche}</div>
                </div>
                <div className="stat" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ fontSize: 10, color: "#555", textTransform: "uppercase", letterSpacing: 1 }}>Рек. цена</div>
                  <div style={{ fontSize: 20, color: "#4ade80", fontWeight: 700 }}>${displayResult.recommendedPrice}</div>
                  <div style={{ fontSize: 11, color: "#555" }}>Твоя: ${displayResult.price}</div>
                </div>
                <div className="stat" style={{ flex: 2, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ fontSize: 10, color: "#555", textTransform: "uppercase", letterSpacing: 1 }}>Тренд</div>
                    <TrendBadge score={displayResult.trendScore || 0} />
                  </div>
                  <div style={{ fontSize: 12, color: "#888", lineHeight: 1.5 }}>{displayResult.trendAnalysis}</div>
                </div>
              </div>

              <Section label={`Title (${displayResult.title?.length} chars)`} value={displayResult.title || ""} />
              <Section label="Description" value={displayResult.description || ""} />
              {displayResult.tags && <TagList tags={displayResult.tags} />}

              <div className="insights">
                <div style={{ flex: 1, background: "rgba(250,204,21,0.05)", border: "1px solid rgba(250,204,21,0.15)", borderRadius: 12, padding: "14px" }}>
                  <div style={{ fontSize: 10, color: "#a16207", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>🏪 Конкуренты</div>
                  <div style={{ fontSize: 12, color: "#a3a3a3", lineHeight: 1.6 }}>{displayResult.competitorInsight}</div>
                </div>
                <div style={{ flex: 1, background: "rgba(74,222,128,0.05)", border: "1px solid rgba(74,222,128,0.15)", borderRadius: 12, padding: "14px" }}>
                  <div style={{ fontSize: 10, color: "#166534", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>💰 Цена</div>
                  <div style={{ fontSize: 12, color: "#a3a3a3", lineHeight: 1.6 }}>{displayResult.priceAnalysis}</div>
                </div>
              </div>

              <button onClick={() => navigator.clipboard.writeText(`TITLE:\n${displayResult.title}\n\nDESCRIPTION:\n${displayResult.description}\n\nTAGS:\n${displayResult.tags?.join(", ")}`)}
                style={{ background: "rgba(124,58,237,0.15)", border: "1px solid rgba(124,58,237,0.3)", color: "#c4b5fd", borderRadius: 10, padding: "12px", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
                📋 Копировать всё (title + description + tags)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
