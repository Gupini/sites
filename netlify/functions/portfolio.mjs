import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value) => createHash("sha256").update(value).digest();
const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const clean = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
const publicRecord = (record, key) => record.kind === "bot"
  ? { ...record, image: "/api/portfolio?photo=" + key }
  : record;

function publicUrl(value) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
    url.port || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/i.test(url.hostname) ||
    /\.(localhost|local|internal|test|invalid|onion)$/i.test(url.hostname)) {
    throw new Error("Укажите общедоступный адрес сайта.");
  }
  url.hash = "";
  return url.href;
}

async function capture(url, suppliedDescription) {
  const endpoint = new URL("https://api.microlink.io/");
  endpoint.search = new URLSearchParams({
    url, screenshot: "true", "screenshot.type": "jpeg",
    "viewport.width": "1440", "viewport.height": "900",
  });
  const key = process.env.MICROLINK_API_KEY;
  const response = await fetch(endpoint, {
    headers: key ? { "x-api-key": key } : {},
    signal: AbortSignal.timeout(22000),
  });
  if (!response.ok) throw new Error("Сервис скриншотов не ответил. Попробуйте позже.");
  const { status, data } = await response.json();
  const screenshot = data?.screenshot?.url;
  if (status !== "success" || typeof screenshot !== "string" || !screenshot.startsWith("https://")) {
    throw new Error("Первый экран недоступен. Проверьте ссылку и доступность сайта.");
  }
  const description = suppliedDescription || clean(data.description, 360);
  if (!description) throw new Error("На странице нет описания. Введите короткое описание и повторите.");
  return { kind: "site", url, image: screenshot, title: clean(data.title, 100) || new URL(url).hostname, description };
}

export default async function handler(request) {
  try {
    if (request.method === "GET") {
      const store = getStore("portfolio-content", { consistency: "strong" });
      const photo = new URL(request.url).searchParams.get("photo");
      if (photo !== null) {
        if (!/^bot-[a-f0-9]{64}$/.test(photo)) return reply({ error: "Фото не найдено." }, 404);
        const record = await store.get(photo, { type: "json" });
        const parts = record?.image?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
        if (!parts) return reply({ error: "Фото не найдено." }, 404);
        return new Response(Buffer.from(parts[2], "base64"), {
          headers: { "Content-Type": parts[1], "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=86400" },
        });
      }
      const { blobs } = await store.list();
      const rows = await Promise.all(blobs.map(async ({ key }) => {
        const record = await store.get(key, { type: "json" });
        return record ? publicRecord(record, key) : null;
      }));
      return reply(rows.filter(Boolean).sort((a, b) => b.created - a.created));
    }
    if (request.method !== "POST") return reply({ error: "Метод недоступен." }, 405);

    const secret = process.env.PORTFOLIO_ADMIN_PASSWORD
      || globalThis.Netlify?.env?.get?.("PORTFOLIO_ADMIN_PASSWORD");
    if (!secret) return reply({ error: "Функция Netlify не получила пароль кабинета." }, 503);
    if (secret.length < 16) return reply({ error: "Настроенный пароль кабинета короче 16 символов." }, 503);
    const password = request.headers.get("Authorization") || "";
    if (!timingSafeEqual(digest(password), digest("Bearer " + secret))) {
      return reply({ error: "Неверный пароль." }, 401);
    }
    const payload = await request.text();
    if (payload.length > 1_500_000) return reply({ error: "Файл слишком большой." }, 413);
    const body = JSON.parse(payload);
    if (body.kind === "login") return reply({ ok: true });
    if (body.kind === "visibility") {
      let url;
      try { url = publicUrl(clean(body.url, 2000)); }
      catch { return reply({ error: "Некорректная ссылка на сайт." }, 400); }
      if (typeof body.hidden !== "boolean") return reply({ error: "Выберите действие." }, 400);
      const store = getStore("portfolio-content", { consistency: "strong" });
      const key = "visibility-" + digest(url).toString("hex");
      const record = { kind: "visibility", url, hidden: body.hidden, created: Date.now() };
      await store.setJSON(key, record);
      return reply(record);
    }

    let record;
    const description = clean(body.description, 360);
    if (body.kind === "site") {
      let url;
      try { url = publicUrl(clean(body.url, 2000)); }
      catch { return reply({ error: "Укажите общедоступную ссылку на сайт." }, 400); }
      try { record = await capture(url, description); }
      catch (error) { return reply({ error: error.name === "TimeoutError" ? "Сайт слишком долго загружался." : error.message }, 422); }
    } else if (body.kind === "bot") {
      const title = clean(body.title, 100);
      const userId = clean(body.userId, 80);
      const image = body.image;
      if (!title || !userId || !description || typeof image !== "string" ||
        !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
        return reply({ error: "Заполните все поля и загрузите фото в JPEG, PNG или WebP." }, 400);
      }
      record = { kind: "bot", title, userId, description, image };
    } else {
      return reply({ error: "Неизвестный тип записи." }, 400);
    }
    record.created = Date.now();
    const store = getStore("portfolio-content", { consistency: "strong" });
    const key = record.kind + "-" + digest(record.url || record.userId.toLowerCase()).toString("hex");
    const result = await store.setJSON(key, record, { onlyIfNew: true });
    if (!result.modified) return reply({ error: "Такая запись уже есть." }, 409);
    return reply(publicRecord(record, key), 201);
  } catch (error) {
    if (error instanceof SyntaxError) return reply({ error: "Не удалось прочитать данные." }, 400);
    console.error(error);
    return reply({ error: "Хранилище временно недоступно." }, 503);
  }
}
