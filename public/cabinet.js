const cabinet = document.querySelector("#cabinet");
const loginForm = document.querySelector("#login-form");
const editor = document.querySelector("#editor");
const statusMessage = document.querySelector("#cabinet-status");
const botGrid = document.querySelector("#bot-grid");
const botStatus = document.querySelector("#bots-status");
const projectGrid = document.querySelector("#projects .project-grid");
const template = projectGrid.firstElementChild.cloneNode(true);
let password = "";

async function api(data, credential = password) {
  if (location.protocol === "file:") throw new Error("Кабинет работает после подключения функций Netlify.");
  const options = data ? {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + credential },
    body: JSON.stringify(data),
  } : {};
  const response = await fetch("/api/portfolio", options);
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    throw new Error(result?.error || "Не удалось подключиться к функциям Netlify.");
  }
  return result;
}

function render(record) {
  const card = template.cloneNode(true);
  card.querySelector("h3").textContent = record.title;
  card.querySelector(".project-description").textContent = record.description;
  const preview = card.querySelector(".project-preview");
  const img = preview.querySelector("img");
  img.src = record.image;
  img.loading = "lazy";

  if (record.kind === "site") {
    const label = "Главный экран «" + record.title + "»";
    img.alt = label;
    preview.href = record.image;
    preview.setAttribute("aria-label", "Увеличить. " + label);
    card.querySelector(".project-category").textContent = "Веб-сайт";
    const link = card.querySelector(".visit-link");
    link.href = record.url;
    link.setAttribute("aria-label", "Открыть сайт «" + record.title + "» в новой вкладке");
    projectGrid.append(card);
    document.querySelector(".section-count").textContent = "Всего работ — " + projectGrid.children.length;
  } else {
    img.alt = "Фото бота «" + record.title + "»";
    preview.replaceWith(img);
    img.className = "bot-photo";
    img.width = 120;
    img.height = 120;
    card.querySelector(".project-category").textContent = "User ID · " + record.userId;
    card.querySelector(".visit-link").remove();
    card.classList.add("bot-card");
    botStatus.hidden = true;
    botGrid.append(card);
  }
  document.dispatchEvent(new CustomEvent("portfolio:card", { detail: card }));
}

document.querySelector("#open-cabinet").addEventListener("click", () => cabinet.showModal());

function toggleSession(active) {
  loginForm.hidden = active;
  editor.hidden = !active;
}

document.querySelector("#logout").addEventListener("click", () => {
  password = "";
  toggleSession(false);
  statusMessage.textContent = "Вы вышли из кабинета.";
  loginForm.elements.password.focus();
});

function onSubmit(form, action) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    statusMessage.textContent = form.id === "site-form" ? "Снимаем первый экран и читаем описание…" : "Обрабатываем запрос…";
    try { await action(new FormData(form)); }
    catch (error) { statusMessage.textContent = error.message; }
    finally { button.disabled = false; }
  });
}

onSubmit(loginForm, async (fields) => {
  const credential = fields.get("password");
  await api({ kind: "login" }, credential);
  password = credential;
  loginForm.reset();
  toggleSession(true);
  statusMessage.textContent = "Вы вошли в кабинет.";
  document.querySelector("#site-form input").focus();
});

for (const kind of ["site", "bot"]) {
  const form = document.querySelector("#" + kind + "-form");
  onSubmit(form, async (fields) => {
    const data = Object.fromEntries(fields);
    if (kind === "bot") {
      if (data.image.size > 1_000_000) throw new Error("Выберите изображение размером до 1 МБ.");
      const reader = new FileReader();
      data.image = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Не удалось прочитать изображение."));
        reader.readAsDataURL(data.image);
      });
    }
    const record = await api({ ...data, kind });
    render(record);
    form.reset();
    statusMessage.textContent = "Запись опубликована.";
  });
}

if (location.protocol !== "file:") {
  api().then((rows) => rows.forEach(render)).catch(() => {
    botStatus.textContent = "Не удалось загрузить список ботов.";
  });
}
