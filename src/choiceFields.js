function parseDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function dateValue(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateLabel(value) {
  const date = parseDate(value);
  return date
    ? new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(date)
    : "Выбрать дату";
}

function fieldLabel(input) {
  const field = input.closest(".form-field");
  return field?.querySelector(":scope > span, :scope > label, :scope > label > span")?.textContent.trim()
    || input.closest("label")?.querySelector("span")?.textContent.trim()
    || input.getAttribute("aria-label")
    || input.name
    || input.id;
}

function replaceNativeLabel(input, trigger) {
  const label = input.closest("label");
  if (label && (label.classList.contains("form-field") || label.classList.contains("task-status-filter"))) {
    const field = document.createElement("div");
    for (const attribute of label.attributes) field.setAttribute(attribute.name, attribute.value);
    field.append(...label.childNodes);
    label.replaceWith(field);
  }
  if (!input.id) return;
  trigger.id = `${input.id}-choice-trigger`;
  [...document.querySelectorAll("label[for]")].filter((item) => item.htmlFor === input.id)
    .forEach((item) => item.htmlFor = trigger.id);
}

function closeChoice(wrapper) {
  wrapper.classList.remove("is-open");
  const popover = wrapper.querySelector(".choice-popover");
  const trigger = wrapper.querySelector(".choice-trigger");
  if (popover) {
    popover.hidden = true;
    popover.removeAttribute("style");
  }
  trigger?.setAttribute("aria-expanded", "false");
}

function dispatchValueChange(input) {
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function moveOptionFocus(popover, current, key) {
  const options = [...popover.querySelectorAll(".choice-option:not(:disabled)")];
  if (!options.length) return;
  if (key === "Home") {
    options[0].focus();
    return;
  }
  if (key === "End") {
    options[options.length - 1].focus();
    return;
  }
  const selectedIndex = options.findIndex((option) => option.getAttribute("aria-selected") === "true");
  const currentIndex = current ? options.indexOf(current) : selectedIndex;
  const direction = key === "ArrowDown" ? 1 : -1;
  const nextIndex = currentIndex < 0
    ? direction > 0 ? 0 : options.length - 1
    : (currentIndex + direction + options.length) % options.length;
  options[nextIndex].focus();
}

function updateDatePicker(wrapper) {
  const input = wrapper.querySelector('input[type="date"]');
  const popover = wrapper.querySelector(".choice-popover");
  const selectedDate = parseDate(input.value);
  const savedMonth = wrapper.dataset.month ? parseDate(`${wrapper.dataset.month}-01`) : null;
  const monthDate = savedMonth || selectedDate || new Date();
  const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const today = dateValue(new Date());
  const selected = input.value;
  const weekStartsOn = Number(wrapper.dataset.weekStartsOn || 1);
  const weekdayNames = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
  const weekdays = Array.from({ length: 7 }, (_, index) => weekdayNames[(weekStartsOn + index) % 7]);
  const dayFormatter = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const monthFormatter = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" });
  const offset = (monthStart.getDay() - weekStartsOn + 7) % 7;
  const firstDay = new Date(monthStart);
  firstDay.setDate(firstDay.getDate() - offset);
  const weekCount = Math.ceil((offset + new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate()) / 7);
  const cells = Array.from({ length: weekCount * 7 }, (_, index) => {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() + index);
    const value = dateValue(date);
    const classes = [
      "date-picker-day",
      date.getMonth() !== monthStart.getMonth() ? "outside" : "",
      value === today ? "today" : "",
      value === selected ? "selected" : "",
    ].filter(Boolean).join(" ");
    return `<button class="${classes}" type="button" role="gridcell" data-choice-action="date-select" data-value="${value}" aria-label="${dayFormatter.format(date)}" aria-pressed="${value === selected}">${date.getDate()}</button>`;
  }).join("");
  const required = input.dataset.required === "true";
  popover.innerHTML = `<div class="date-picker">
    <div class="date-picker-heading">
      <button class="choice-nav-button" type="button" data-choice-action="date-month" data-direction="-1" aria-label="Предыдущий месяц">‹</button>
      <strong>${monthFormatter.format(monthStart)}</strong>
      <button class="choice-nav-button" type="button" data-choice-action="date-month" data-direction="1" aria-label="Следующий месяц">›</button>
    </div>
    <div class="date-picker-weekdays" aria-hidden="true">${weekdays.map((day) => `<span>${day}</span>`).join("")}</div>
    <div class="date-picker-grid" role="grid">${cells}</div>
    <div class="date-picker-footer">
      ${required ? "<span></span>" : '<button class="choice-text-button" type="button" data-choice-action="date-clear">Очистить</button>'}
      <button class="choice-text-button" type="button" data-choice-action="date-today">Сегодня</button>
    </div>
  </div>`;
}

function updateTimePicker(wrapper) {
  const input = wrapper.querySelector('input[type="time"]');
  const popover = wrapper.querySelector(".choice-popover");
  const [currentHour, currentMinute] = (input.value || "").split(":");
  const hour = wrapper.dataset.hour || currentHour || String(new Date().getHours()).padStart(2, "0");
  const minute = wrapper.dataset.minute || currentMinute || String(new Date().getMinutes()).padStart(2, "0");
  wrapper.dataset.hour = hour;
  wrapper.dataset.minute = minute;
  const hours = Array.from({ length: 24 }, (_, value) => {
    const label = String(value).padStart(2, "0");
    return `<button class="time-picker-option${label === hour ? " selected" : ""}" type="button" data-choice-action="time-part" data-part="hour" data-value="${label}" aria-pressed="${label === hour}">${label}</button>`;
  }).join("");
  const minutes = Array.from({ length: 60 }, (_, value) => {
    const label = String(value).padStart(2, "0");
    return `<button class="time-picker-option${label === minute ? " selected" : ""}" type="button" data-choice-action="time-part" data-part="minute" data-value="${label}" aria-pressed="${label === minute}">${label}</button>`;
  }).join("");
  popover.innerHTML = `<div class="time-picker">
    <div class="time-picker-heading"><span>Час</span><span>Минуты</span></div>
    <div class="time-picker-columns">
      <div class="time-picker-list" role="listbox" aria-label="Час">${hours}</div>
      <div class="time-picker-list minutes" role="listbox" aria-label="Минуты">${minutes}</div>
    </div>
    <div class="time-picker-footer">
      ${input.value ? '<button class="choice-text-button" type="button" data-choice-action="time-clear">Очистить</button>' : "<span></span>"}
      <button class="choice-text-button" type="button" data-choice-action="time-done">Готово</button>
    </div>
  </div>`;
  popover.querySelector(".time-picker-option.selected")?.scrollIntoView({ block: "nearest" });
}

function positionChoicePopover(wrapper, popover, trigger) {
  const isSelect = wrapper.dataset.choiceType === "select";
  const preferredHeight = Math.min(isSelect ? 280 : 400, window.innerHeight * 0.55);
  const mobileNav = wrapper.closest("#app")?.querySelector(".mobile-nav");
  const navTop = mobileNav && getComputedStyle(mobileNav).display !== "none"
    ? mobileNav.getBoundingClientRect().top - 12
    : window.innerHeight - 12;
  const modal = wrapper.closest(".modal");
  const modalBottom = modal?.getBoundingClientRect().bottom ?? window.innerHeight;
  const lowerBoundary = Math.max(48, Math.min(window.innerHeight - 12, modal ? modalBottom - 12 : navTop));
  const popoverWidth = Math.min(330, window.innerWidth - 24);
  popover.style.position = "fixed";
  popover.style.width = `${popoverWidth}px`;
  popover.style.maxHeight = `${preferredHeight}px`;

  let triggerRect = trigger.getBoundingClientRect();
  const requiredHeight = Math.min(popover.scrollHeight, preferredHeight);
  const scrollNeeded = triggerRect.bottom + 7 + requiredHeight - lowerBoundary;
  if (scrollNeeded > 0) {
    if (modal) {
      const remainingScroll = modal.scrollHeight - modal.clientHeight - modal.scrollTop;
      modal.scrollTop += Math.min(scrollNeeded + 8, Math.max(0, remainingScroll));
    } else {
      window.scrollBy(0, scrollNeeded + 8);
    }
    triggerRect = trigger.getBoundingClientRect();
  }

  const left = Math.max(12, Math.min(triggerRect.left, window.innerWidth - popoverWidth - 12));
  const availableBelow = Math.max(48, lowerBoundary - triggerRect.bottom - 7);
  popover.style.left = `${left}px`;
  popover.style.top = `${Math.max(8, triggerRect.bottom + 7)}px`;
  popover.style.maxHeight = `${Math.min(preferredHeight, availableBelow)}px`;
}

function openChoice(wrapper) {
  wrapper.closest("#app")?.querySelectorAll(".choice-field.is-open").forEach((open) => {
    if (open !== wrapper) closeChoice(open);
  });
  const popover = wrapper.querySelector(".choice-popover");
  const trigger = wrapper.querySelector(".choice-trigger");
  if (wrapper.classList.contains("is-open")) {
    closeChoice(wrapper);
    return;
  }
  if (wrapper.dataset.choiceType === "date") {
    const input = wrapper.querySelector('input[type="date"]');
    wrapper.dataset.month = dateValue(parseDate(input.value) || new Date()).slice(0, 7);
    updateDatePicker(wrapper);
  }
  if (wrapper.dataset.choiceType === "time") updateTimePicker(wrapper);
  wrapper.classList.add("is-open");
  popover.hidden = false;
  trigger.setAttribute("aria-expanded", "true");
  positionChoicePopover(wrapper, popover, trigger);
  if (wrapper.dataset.choiceType === "time") {
    popover.querySelector(".time-picker-option.selected")?.scrollIntoView({ block: "nearest" });
  }
}

function createChoiceWrapper(input, type, weekStartsOn) {
  const wrapper = document.createElement("div");
  wrapper.className = `choice-field ${type}-choice`;
  wrapper.dataset.choiceType = type;
  if (type === "date") wrapper.dataset.weekStartsOn = String(weekStartsOn);

  const trigger = document.createElement("button");
  trigger.className = "choice-trigger";
  trigger.type = "button";
  trigger.setAttribute("aria-haspopup", type === "select" ? "listbox" : "dialog");
  trigger.setAttribute("aria-expanded", "false");

  const value = document.createElement("span");
  value.className = "choice-trigger-value";
  const indicator = document.createElement("span");
  indicator.className = "choice-trigger-indicator";
  indicator.setAttribute("aria-hidden", "true");
  if (type === "select") {
    const label = fieldLabel(input);
    wrapper.dataset.fieldLabel = label;
    trigger.setAttribute("aria-label", label || input.getAttribute("aria-label") || input.id || "Выберите вариант");
    indicator.textContent = "⌄";
  } else {
    const label = fieldLabel(input);
    wrapper.dataset.fieldLabel = label;
    trigger.setAttribute("aria-label", `${label}: ${input.value || (type === "date" ? "выбрать дату" : "выбрать время")}`);
    indicator.innerHTML = type === "date"
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  }

  const popover = document.createElement("div");
  popover.className = "choice-popover";
  popover.hidden = true;

  if (type === "select") {
    const options = [...input.options];
    popover.setAttribute("role", "listbox");
    popover.setAttribute("aria-label", trigger.getAttribute("aria-label"));
    options.forEach((option) => {
      const item = document.createElement("button");
      item.className = "choice-option";
      item.type = "button";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(option.selected));
      item.dataset.choiceAction = "select-option";
      item.dataset.value = option.value;
      item.textContent = option.textContent.trim();
      item.disabled = option.disabled;
      if (option.selected) item.classList.add("selected");
      popover.append(item);
    });
    const selectedOption = input.selectedOptions[0];
    value.textContent = selectedOption?.textContent.trim() || "Выберите вариант";
  } else if (type === "date") {
    value.textContent = dateLabel(input.value);
    indicator.dataset.indicator = "";
  } else {
    value.textContent = input.value || "Выбрать время";
    indicator.dataset.indicator = "";
  }

  trigger.append(value, indicator);
  replaceNativeLabel(input, trigger);
  input.classList.add("choice-native-control");
  input.setAttribute("aria-hidden", "true");
  input.tabIndex = -1;
  if (type !== "select") {
    if (input.required) input.dataset.required = "true";
    input.required = false;
  }
  input.replaceWith(wrapper);
  wrapper.append(input, trigger, popover);
  trigger.addEventListener("click", () => openChoice(wrapper));

  if (type === "select") {
    trigger.addEventListener("keydown", (event) => {
      if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
      event.preventDefault();
      if (!wrapper.classList.contains("is-open")) openChoice(wrapper);
      moveOptionFocus(popover, null, event.key);
    });
    popover.addEventListener("keydown", (event) => {
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      moveOptionFocus(popover, event.target.closest(".choice-option"), event.key);
    });
    popover.addEventListener("click", (event) => {
      const option = event.target.closest('[data-choice-action="select-option"]');
      if (!option || option.disabled) return;
      input.value = option.dataset.value;
      closeChoice(wrapper);
      trigger.querySelector(".choice-trigger-value").textContent = option.textContent;
      trigger.setAttribute("aria-label", `${wrapper.dataset.fieldLabel}: ${option.textContent}`);
      dispatchValueChange(input);
    });
  } else {
    popover.addEventListener("click", (event) => {
      const button = event.target.closest("[data-choice-action]");
      if (!button) return;
      const action = button.dataset.choiceAction;
      if (action === "date-month") {
        const [year, month] = (wrapper.dataset.month || dateValue(parseDate(input.value) || new Date()).slice(0, 7)).split("-").map(Number);
        const nextMonth = new Date(year, month - 1 + Number(button.dataset.direction), 1);
        wrapper.dataset.month = dateValue(nextMonth).slice(0, 7);
        updateDatePicker(wrapper);
      } else if (action === "date-select" || action === "date-today") {
        input.value = action === "date-today" ? dateValue(new Date()) : button.dataset.value;
        const formatted = dateLabel(input.value);
        trigger.querySelector(".choice-trigger-value").textContent = formatted;
        trigger.setAttribute("aria-label", `${wrapper.dataset.fieldLabel}: ${formatted}`);
        closeChoice(wrapper);
        dispatchValueChange(input);
      } else if (action === "date-clear") {
        input.value = "";
        trigger.querySelector(".choice-trigger-value").textContent = "Выбрать дату";
        closeChoice(wrapper);
        dispatchValueChange(input);
      } else if (action === "time-part") {
        wrapper.dataset[button.dataset.part] = button.dataset.value;
        input.value = `${wrapper.dataset.hour}:${wrapper.dataset.minute}`;
        trigger.querySelector(".choice-trigger-value").textContent = input.value;
        trigger.setAttribute("aria-label", `${wrapper.dataset.fieldLabel}: ${input.value}`);
        dispatchValueChange(input);
        updateTimePicker(wrapper);
      } else if (action === "time-clear") {
        input.value = "";
        wrapper.dataset.hour = "";
        wrapper.dataset.minute = "";
        trigger.querySelector(".choice-trigger-value").textContent = "Выбрать время";
        closeChoice(wrapper);
        dispatchValueChange(input);
      } else if (action === "time-done") {
        closeChoice(wrapper);
      }
    });
  }
}

export function enhanceChoiceFields(root, weekStartsOn = 1) {
  root.querySelectorAll("select:not(.choice-native-control)").forEach((select) => createChoiceWrapper(select, "select", weekStartsOn));
  root.querySelectorAll('input[type="date"]:not(.choice-native-control)').forEach((input) => createChoiceWrapper(input, "date", weekStartsOn));
  root.querySelectorAll('input[type="time"]:not(.choice-native-control)').forEach((input) => createChoiceWrapper(input, "time", weekStartsOn));

  if (!root.dataset.choiceFieldsInitialized) {
    root.dataset.choiceFieldsInitialized = "true";
    root.addEventListener("click", (event) => {
      const open = root.querySelector(".choice-field.is-open");
      if (open && !event.composedPath().includes(open)) closeChoice(open);
    });
    root.addEventListener("keydown", (event) => {
      const open = root.querySelector(".choice-field.is-open");
      if (event.key === "Escape" && open) {
        const trigger = open.querySelector(".choice-trigger");
        closeChoice(open);
        trigger?.focus();
      }
    });
  }
}
