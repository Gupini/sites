const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const viewLinks = document.querySelectorAll(".view-link");
function updateViewNavigation() {
  const active = location.hash === "#bots" ? "#bots" : "#projects";
  for (const link of viewLinks) {
    if (link.hash === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("hashchange", updateViewNavigation);
updateViewNavigation();

if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;

      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -24px 0px", threshold: 0.06 });

  for (const section of document.querySelectorAll("[data-reveal]")) {
    section.classList.add("reveal-ready");
    revealObserver.observe(section);
  }
  document.addEventListener("portfolio:card", ({ detail }) => {
    detail.classList.add("reveal-ready");
    revealObserver.observe(detail);
  });
}

const viewer = document.querySelector(".viewer");

if (typeof viewer?.showModal === "function") {
  const previews = [...document.querySelectorAll(".project-preview")];
  const image = viewer.querySelector(".viewer-image");
  const title = viewer.querySelector("#viewer-title");
  const description = viewer.querySelector(".viewer-description");
  const count = viewer.querySelector(".viewer-count");
  const visit = viewer.querySelector(".viewer-link");
  let current = 0;
  let opener = null;
  const visiblePreviews = () => previews.filter((preview) => !preview.closest(".project-card").hidden);

  function showProject(index) {
    const available = visiblePreviews();
    current = (index + available.length) % available.length;
    const preview = available[current];
    const card = preview.closest(".project-card");
    const sourceLink = card.querySelector(".visit-link");

    image.src = preview.href;
    image.alt = preview.querySelector("img").alt;
    title.textContent = card.querySelector("h3").textContent;
    description.textContent = card.querySelector(".project-description").textContent;
    count.textContent = `${current + 1} / ${available.length}`;
    visit.href = sourceLink.href;
    visit.setAttribute("aria-label", sourceLink.getAttribute("aria-label"));
  }

  function bindPreview(preview) {
    preview.setAttribute("aria-haspopup", "dialog");
    preview.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

      event.preventDefault();
      opener = preview;
      showProject(visiblePreviews().indexOf(preview));
      viewer.showModal();
    });
  }
  previews.forEach(bindPreview);
  document.addEventListener("portfolio:card", ({ detail }) => {
    const preview = detail.querySelector(".project-preview");
    if (!preview) return;
    previews.push(preview);
    bindPreview(preview);
  });

  viewer.querySelectorAll("[data-direction]").forEach((button) => {
    button.addEventListener("click", () => {
      showProject(current + Number(button.dataset.direction));
    });
  });

  viewer.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();
    showProject(current + (event.key === "ArrowRight" ? 1 : -1));
  });

  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });

  viewer.addEventListener("close", () => {
    opener?.focus({ preventScroll: true });
    opener = null;
  });
}
