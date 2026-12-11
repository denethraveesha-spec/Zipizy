import { scoreTool, getRecent, type Searchable } from "../lib/prefs";
import { takeSharedFiles } from "../lib/share";

interface PaletteTool extends Searchable {
  href: string;
}

const root = document.documentElement;
const base = document.body.dataset.base ?? "";

/* Theme: system → light → dark → system. */
type Theme = "system" | "light" | "dark";
function currentTheme(): Theme {
  const value = root.getAttribute("data-theme");
  return value === "light" || value === "dark" ? value : "system";
}
function applyTheme(theme: Theme) {
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
  try {
    if (theme === "system") localStorage.removeItem("zipizy-theme");
    else localStorage.setItem("zipizy-theme", theme);
  } catch {
    /* optional */
  }
  const label = theme === "system" ? "System theme" : theme === "light" ? "Light theme" : "Dark theme";
  document.querySelectorAll<HTMLElement>("[data-theme-label]").forEach((el) => {
    el.textContent = label;
  });
  document.querySelectorAll<HTMLElement>("[data-theme-toggle]").forEach((el) => {
    el.setAttribute("aria-label", label + ". Change theme");
  });
}
applyTheme(currentTheme());
document.querySelectorAll("[data-theme-toggle]").forEach((button) =>
  button.addEventListener("click", () => {
    const order: Theme[] = ["system", "light", "dark"];
    applyTheme(order[(order.indexOf(currentTheme()) + 1) % order.length]);
  }),
);

/* Search palette. */
const dataEl = document.getElementById("zipizy-tools");
const allTools: PaletteTool[] = dataEl ? JSON.parse(dataEl.textContent || "[]") : [];
const dialog = document.querySelector<HTMLDialogElement>("dialog.palette");
const input = document.querySelector<HTMLInputElement>("[data-palette-input]");
const results = document.querySelector<HTMLUListElement>("[data-palette-results]");
let shown: PaletteTool[] = [];
let selected = 0;

function render() {
  if (!input || !results) return;
  const query = input.value;
  if (query.trim()) {
    shown = allTools
      .map((tool) => ({ tool, score: scoreTool(tool, query) }))
      .filter((r) => r.score >= 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.tool)
      .slice(0, 20);
  } else {
    const recent = getRecent()
      .map((id) => allTools.find((t) => t.id === id))
      .filter((t): t is PaletteTool => Boolean(t));
    shown = [...recent, ...allTools.filter((t) => !recent.includes(t))].slice(0, 20);
  }
  selected = Math.min(selected, Math.max(shown.length - 1, 0));
  results.replaceChildren();
  if (!shown.length) {
    const li = document.createElement("li");
    li.className = "palette-empty";
    li.textContent = "No tools match “" + query.trim() + "”.";
    results.appendChild(li);
    input.removeAttribute("aria-activedescendant");
    return;
  }
  shown.forEach((tool, index) => {
    const li = document.createElement("li");
    li.id = "palette-option-" + index;
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", String(index === selected));
    const a = document.createElement("a");
    a.href = tool.href;
    const name = document.createElement("span");
    name.textContent = tool.name;
    const small = document.createElement("small");
    small.textContent = tool.categoryName + " · " + tool.description;
    a.append(name, small);
    a.addEventListener("mousemove", () => {
      if (selected !== index) {
        selected = index;
        updateSelection();
      }
    });
    li.appendChild(a);
    results.appendChild(li);
  });
  updateSelection();
}

function updateSelection() {
  if (!results || !input) return;
  results.querySelectorAll("li[role=option]").forEach((li, index) => {
    li.setAttribute("aria-selected", String(index === selected));
    if (index === selected) li.scrollIntoView({ block: "nearest" });
  });
  input.setAttribute("aria-activedescendant", "palette-option-" + selected);
}

function openPalette() {
  if (!dialog || !input) return;
  if (!dialog.open) dialog.showModal();
  input.value = "";
  selected = 0;
  render();
  input.focus();
}

function closePalette() {
  dialog?.close();
}

document.querySelectorAll("[data-open-palette]").forEach((el) => el.addEventListener("click", openPalette));
document.querySelectorAll("[data-close-palette]").forEach((el) => el.addEventListener("click", closePalette));
dialog?.addEventListener("click", (event) => {
  if (event.target === dialog) closePalette();
});
input?.addEventListener("input", () => {
  selected = 0;
  render();
});
input?.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    selected = Math.min(selected + 1, shown.length - 1);
    updateSelection();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    selected = Math.max(selected - 1, 0);
    updateSelection();
  } else if (event.key === "Enter") {
    event.preventDefault();
    const tool = shown[selected];
    if (tool) window.location.href = tool.href;
  }
});

document.addEventListener("keydown", (event) => {
  const target = event.target as HTMLElement | null;
  const typing =
    target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (dialog?.open) closePalette();
    else openPalette();
  } else if (event.key === "/" && !typing && !dialog?.open) {
    event.preventDefault();
    openPalette();
  }
});

/* Files shared to the installed app land in the first file input of a tool. */
async function deliverSharedFiles() {
  if (!new URLSearchParams(location.search).has("shared")) return;
  const fileInput = document.querySelector<HTMLInputElement>(".tool-widget input[type=file]");
  if (!fileInput) return;
  const files = await takeSharedFiles();
  if (!files.length) return;
  const transfer = new DataTransfer();
  (fileInput.multiple ? files : files.slice(0, 1)).forEach((file) => transfer.items.add(file));
  fileInput.files = transfer.files;
  fileInput.dispatchEvent(new Event("change", { bubbles: true }));
  history.replaceState(null, "", location.pathname);
}
void deliverSharedFiles();

/* Offline support on the web. The desktop app serves its own files. */
if (
  "serviceWorker" in navigator &&
  (location.protocol === "https:" || location.hostname === "localhost") &&
  import.meta.env.PROD
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(base + "/sw.js", { scope: base + "/" }).catch(() => {
      /* Offline mode is optional. */
    });
  });
}
