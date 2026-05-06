# 🌸 Kwitka Studio

Art Listing Manager — генерирует SEO-оптимизированные листинги для Etsy и Printify/Shopify с помощью Claude AI.

---

## Структура проекта

```
kwitka-studio/
├── server/   ← бэкенд (деплоится на Railway)
└── app/      ← фронтенд (деплоится на Vercel)
```

---

## Деплой за 5 минут

### 1. Railway (бэкенд)

1. Зайди на [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub**
2. Выбери этот репозиторий
3. Railway спросит какую папку использовать — укажи **`server`**
   - Или в настройках проекта: Settings → Source → Root Directory → `server`
4. В **Variables** добавь:
   ```
   ANTHROPIC_API_KEY=твой_ключ_от_anthropic.ai
   ```
5. После деплоя скопируй URL вида `https://kwitka-studio-xxx.up.railway.app`

> Ключ Anthropic получи на [console.anthropic.com](https://console.anthropic.com) → API Keys

---

### 2. Vercel (фронтенд)

1. Зайди на [vercel.com](https://vercel.com) → **New Project** → выбери этот репозиторий
2. В настройках деплоя укажи **Root Directory: `app`**
3. В **Environment Variables** добавь:
   ```
   VITE_ANALYZE_URL=https://kwitka-studio-xxx.up.railway.app
   ```
   (URL из шага 1)
4. Нажми **Deploy**
5. Получишь ссылку вида `https://kwitka-studio.vercel.app` 🎉

---

## Как использовать

1. Открой ссылку Vercel
2. Загрузи картинку арта
3. Выбери тип товара, платформу, укажи цену
4. Нажми **✦ Сгенерировать листинг**
5. Получи: title, description, теги, анализ трендов, рекомендацию по цене
6. Скопируй одной кнопкой и вставь в Etsy/Printify
