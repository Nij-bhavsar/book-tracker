const instances = new WeakMap();

function selectedOption(select) {
  return [...select.options].find((option) => option.value === select.value) || select.options[0];
}

function closeSelect(instance, restoreFocus = false) {
  if (instance.menu.hidden) return;
  instance.menu.hidden = true;
  instance.button.setAttribute("aria-expanded", "false");
  if (restoreFocus) instance.button.focus();
}

function openSelect(instance, focusIndex = -1) {
  if (instance.select.disabled) return;
  document.querySelectorAll(".custom-select-menu").forEach((menu) => {
    if (menu !== instance.menu) menu.hidden = true;
  });
  instance.menu.hidden = false;
  instance.button.setAttribute("aria-expanded", "true");
  const options = [...instance.menu.querySelectorAll('[role="option"]')];
  const selectedIndex = options.findIndex((option) => option.getAttribute("aria-selected") === "true");
  options[focusIndex >= 0 ? focusIndex : Math.max(selectedIndex, 0)]?.focus();
}

function syncSelect(select) {
  const instance = instances.get(select);
  if (!instance) return;
  const selected = selectedOption(select);
  instance.button.textContent = selected?.textContent?.trim() || "Choose an option";
  instance.button.disabled = select.disabled;
  instance.button.setAttribute("aria-label", select.getAttribute("aria-label") || instance.label.textContent.trim());
  instance.options.forEach((optionButton) => {
    const isSelected = optionButton.dataset.value === select.value;
    optionButton.setAttribute("aria-selected", String(isSelected));
    optionButton.classList.toggle("selected", isSelected);
  });
}

function chooseOption(instance, value) {
  instance.select.value = value;
  syncSelect(instance.select);
  instance.select.dispatchEvent(new Event("change", { bubbles: true }));
  closeSelect(instance);
  instance.button.focus();
}

function buildCustomSelect(select) {
  const labelledBy = select.getAttribute("aria-labelledby");
  const label = document.querySelector(`label[for="${CSS.escape(select.id)}"]`)
    || document.getElementById(labelledBy)
    || document.getElementById(`${select.id}Label`);
  if (!label) return;
  const wrapper = document.createElement("div");
  wrapper.className = "custom-select";
  wrapper.dataset.selectId = select.id;

  const button = document.createElement("button");
  button.className = "custom-select-trigger";
  button.type = "button";
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-labelledby", label.id);

  const menu = document.createElement("div");
  menu.className = "custom-select-menu";
  menu.hidden = true;
  menu.id = `${select.id}Menu`;
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-labelledby", label.id);
  button.setAttribute("aria-controls", menu.id);

  const optionButtons = [...select.options].map((option, index) => {
    const optionButton = document.createElement("button");
    optionButton.type = "button";
    optionButton.className = "custom-select-option";
    optionButton.setAttribute("role", "option");
    optionButton.setAttribute("aria-selected", "false");
    optionButton.dataset.value = option.value;
    optionButton.dataset.index = String(index);
    optionButton.textContent = option.textContent.trim();
    optionButton.addEventListener("click", () => chooseOption(instance, option.value));
    menu.append(optionButton);
    return optionButton;
  });

  const instance = { select, label, wrapper, button, menu, options: optionButtons };
  instances.set(select, instance);
  wrapper.append(button, menu);
  select.after(wrapper);
  select.classList.add("custom-select-native");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");

  button.addEventListener("click", () => {
    if (menu.hidden) openSelect(instance);
    else closeSelect(instance);
  });
  button.addEventListener("keydown", (event) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      openSelect(instance, event.key === "ArrowUp" ? optionButtons.length - 1 : -1);
    }
  });
  menu.addEventListener("keydown", (event) => {
    const currentIndex = optionButtons.indexOf(document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeSelect(instance, true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      optionButtons[(currentIndex + direction + optionButtons.length) % optionButtons.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      optionButtons[event.key === "Home" ? 0 : optionButtons.length - 1]?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const focused = optionButtons[currentIndex];
      if (focused) chooseOption(instance, focused.dataset.value);
    } else if (event.key === "Tab") {
      closeSelect(instance);
    }
  });

  label.addEventListener("click", (event) => {
    event.preventDefault();
    button.focus();
    if (select.id === "statusInput" || select.id === "ratingInput") openSelect(instance);
  });
  select.addEventListener("change", () => syncSelect(select));
  syncSelect(select);
}

export function initCustomSelects() {
  document.querySelectorAll("select").forEach(buildCustomSelect);
  document.addEventListener("click", (event) => {
    document.querySelectorAll(".custom-select-menu").forEach((menu) => {
      const wrapper = menu.closest(".custom-select");
      if (wrapper && !wrapper.contains(event.target)) menu.hidden = true;
    });
    document.querySelectorAll(".custom-select-trigger").forEach((button) => {
      const wrapper = button.closest(".custom-select");
      button.setAttribute("aria-expanded", String(Boolean(wrapper && !wrapper.querySelector(".custom-select-menu").hidden)));
    });
  });
  document.querySelectorAll("form").forEach((form) => form.addEventListener("reset", () => {
    queueMicrotask(() => form.querySelectorAll("select").forEach(syncSelect));
  }));
}

export function syncCustomSelect(select) {
  syncSelect(select);
}

export function focusCustomSelect(select) {
  instances.get(select)?.button.focus();
}
