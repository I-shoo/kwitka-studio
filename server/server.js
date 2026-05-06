import http from "http";

const PORT = parseInt(process.env.PORT || "3000");
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

const server = http.createServer(async (req, res) => {
  // CORS — allow all origins
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  // Health check
  if (req.url === "/" || req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", service: "kwitka-analyze" }));
    return;
  }

  // Analyze endpoint
  if (req.url === "/analyze" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => (body += chunk));
    req.on("end", async () => {
      try {
        if (!ANTHROPIC_API_KEY) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "ANTHROPIC_API_KEY not set" }));
          return;
        }

        const { imageBase64, productType, price, platform, tags, maxTitle, extraContext } = JSON.parse(body);

        if (!imageBase64 || !price) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "imageBase64 and price are required" }));
          return;
        }

        const prompt = `Analyze this artwork image as an expert Etsy/print-on-demand SEO specialist.

Product details:
- Type: ${productType || "Art Print"}
- My price: $${price}
- Platform: ${platform || "Etsy"}
- Title limit: ${maxTitle || 140} characters
- Tags needed: exactly ${tags || 13} tags, each max 20 chars
${extraContext ? `- Extra context: ${extraContext}` : ""}

Return ONLY a valid JSON object, no markdown, no explanation:
{"title":"SEO optimized title","description":"150-200 word compelling product description with keywords naturally integrated","tags":["tag1","tag2"],"trendScore":75,"trendAnalysis":"2-3 sentences about current market trends for this niche","competitorInsight":"2-3 sentences about competitors pricing and positioning","recommendedPrice":35,"priceAnalysis":"1-2 sentences about optimal pricing","niche":"oneword","style":"art style in 3-5 words"}`;

        const anthropicResponse = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01"
          },
          body: JSON.stringify({
            model: "claude-opus-4-5-20251101",
            max_tokens: 1500,
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "image",
                    source: {
                      type: "base64",
                      media_type: "image/jpeg",
                      data: imageBase64
                    }
                  },
                  {
                    type: "text",
                    text: prompt
                  }
                ]
              }
            ]
          })
        });

        const data = await anthropicResponse.json();

        if (data.error) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: data.error.message || JSON.stringify(data.error) }));
          return;
        }

        const text = data.content?.[0]?.text || "";
        const start = text.indexOf("{");
        const end = text.lastIndexOf("}");

        if (start === -1 || end === -1) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "No JSON in response", raw: text.slice(0, 200) }));
          return;
        }

        const result = JSON.parse(text.slice(start, end + 1));
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result));

      } catch (e) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: e.message || "Unknown error" }));
      }
    });
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Kwitka Analyze Server running on port ${PORT}`);
  console.log(`ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY ? "✓ set" : "✗ NOT SET"}`);
});
