
const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const statusDisplay = document.getElementById("status");
const historyList = document.getElementById("historyList");
const toast = document.getElementById("toast");

let expression = "";
let lastAnswer = 0;
let memory = 0;
let history = [];
let angleMode = "DEG";
let scientific = false;
let justCalculated = false;
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
}

function formatNumber(number) {
  if (!Number.isFinite(number)) throw new Error("Invalid result");
  if (Object.is(number, -0)) number = 0;
  return Number(number.toPrecision(12)).toString();
}

function prettyExpression(value) {
  return value
    .replace(/\*/g, " × ")
    .replace(/\//g, " ÷ ")
    .replace(/\+/g, " + ")
    .replace(/-/g, " − ")
    .replace(/sqrt/g, "√")
    .replace(/pi/g, "π");
}

/* Safe mathematical expression parser */
function calculate(input) {
  const source = input.replace(/\s/g, "");
  let position = 0;

  function peek() {
    return source[position];
  }

  function consume(char) {
    if (source[position] === char) {
      position++;
      return true;
    }
    return false;
  }

  function readNumber() {
    const start = position;
    let dots = 0;

    while (/[0-9.]/.test(source[position] || "")) {
      if (source[position] === ".") dots++;
      position++;
    }

    if (dots > 1) throw new Error("Invalid number");
    const value = Number(source.slice(start, position));
    if (!Number.isFinite(value)) throw new Error("Invalid number");
    return value;
  }

  function expressionRule() {
    let value = termRule();

    while (peek() === "+" || peek() === "-") {
      const operator = source[position++];
      const right = termRule();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }

  function termRule() {
    let value = powerRule();

    while (peek() === "*" || peek() === "/") {
      const operator = source[position++];
      const right = powerRule();

      if (operator === "/" && right === 0) {
        throw new Error("Cannot divide by zero");
      }

      value = operator === "*" ? value * right : value / right;
    }
    return value;
  }

  function powerRule() {
    let value = unaryRule();

    if (consume("^")) {
      value = Math.pow(value, powerRule());
    }
    return value;
  }

  function unaryRule() {
    if (consume("+")) return unaryRule();
    if (consume("-")) return -unaryRule();
    return postfixRule();
  }

  function postfixRule() {
    let value = primaryRule();
    while (consume("%")) value /= 100;
    return value;
  }

  function primaryRule() {
    if (consume("(")) {
      const value = expressionRule();
      if (!consume(")")) throw new Error("Missing closing bracket");
      return value;
    }

    const remaining = source.slice(position);
    const functionMatch = remaining.match(/^(sin|cos|tan|log|ln|sqrt)\(/);

    if (functionMatch) {
      const name = functionMatch[1];
      position += name.length + 1;
      const argument = expressionRule();

      if (!consume(")")) throw new Error("Missing closing bracket");

      let value;

      switch (name) {
        case "sin":
          value = Math.sin(angleMode === "DEG" ? argument * Math.PI / 180 : argument);
          break;
        case "cos":
          value = Math.cos(angleMode === "DEG" ? argument * Math.PI / 180 : argument);
          break;
        case "tan": {
          const radians = angleMode === "DEG" ? argument * Math.PI / 180 : argument;
          if (Math.abs(Math.cos(radians)) < 1e-12) {
            throw new Error("Undefined tangent");
          }
          value = Math.tan(radians);
          break;
        }
        case "log":
          if (argument <= 0) throw new Error("Invalid logarithm");
          value = Math.log10(argument);
          break;
        case "ln":
          if (argument <= 0) throw new Error("Invalid logarithm");
          value = Math.log(argument);
          break;
        case "sqrt":
          if (argument < 0) throw new Error("Invalid square root");
          value = Math.sqrt(argument);
          break;
      }
      return value;
    }

    if (source.slice(position, position + 2) === "pi") {
      position += 2;
      return Math.PI;
    }

    if (peek() === "e") {
      position++;
      return Math.E;
    }

    if (/[0-9.]/.test(peek() || "")) {
      return readNumber();
    }

    throw new Error("Invalid expression");
  }

  if (!source) throw new Error("Enter a calculation");

  const answer = expressionRule();

  if (position !== source.length) {
    throw new Error("Invalid expression");
  }

  if (!Number.isFinite(answer)) throw new Error("Invalid result");

  return answer;
}

function updateDisplay() {
  expressionDisplay.textContent = expression
    ? prettyExpression(expression)
    : "0";

  try {
    if (expression && !/[+\-*/^(]$/.test(expression)) {
      const preview = calculate(expression);
      resultDisplay.textContent = formatNumber(preview);
    } else {
      resultDisplay.textContent = "0";
    }
  } catch {
    resultDisplay.textContent = "0";
  }
}

function addValue(value) {
  if (justCalculated) {
    expression = "";
    justCalculated = false;
  }

  expression += value;
  updateDisplay();
  statusDisplay.textContent = "Calculating...";
}

function addNumber(value) {
  addValue(value);
}

function addDecimal() {
  if (justCalculated) {
    expression = "";
    justCalculated = false;
  }

  const currentNumber = expression.split(/[+\-*/^()%]/).pop();

  if (!currentNumber.includes(".")) {
    expression += currentNumber ? "." : "0.";
    updateDisplay();
  }
}

function addOperator(operator) {
  justCalculated = false;

  if (!expression) {
    if (operator === "-") addValue("-");
    return;
  }

  if (/[+\-*/^]$/.test(expression)) {
    expression = expression.slice(0, -1) + operator;
  } else {
    expression += operator;
  }

  updateDisplay();
}

function clearAll() {
  expression = "";
  justCalculated = false;
  expressionDisplay.textContent = "0";
  resultDisplay.textContent = "0";
  statusDisplay.textContent = "Ready to calculate";
}

function deleteLast() {
  if (justCalculated) {
    clearAll();
    return;
  }

  expression = expression.slice(0, -1);
  updateDisplay();
}

function calculateResult() {
  try {
    const answer = calculate(expression);
    const formatted = formatNumber(answer);

    history.unshift({
      expression,
      answer: formatted
    });

    history = history.slice(0, 30);
    lastAnswer = answer;

    expressionDisplay.textContent = prettyExpression(expression);
    resultDisplay.textContent = formatted;
    statusDisplay.textContent = "Calculation successful";
    document.getElementById("answerMemory").textContent = "Ans = " + formatted;

    expression = formatted;
    justCalculated = true;

    renderHistory();
  } catch (error) {
    statusDisplay.textContent = error.message;
    showToast(error.message);
  }
}

function changeSign() {
  if (!expression) {
    expression = "-";
  } else {
    try {
      expression = formatNumber(-calculate(expression));
      justCalculated = true;
    } catch {
      expression = "-" + expression;
    }
  }
  updateDisplay();
}

function renderHistory() {
  historyList.innerHTML = "";

  if (history.length === 0) {
    historyList.innerHTML = '<p class="empty-history">Your calculations will appear here.</p>';
    return;
  }

  history.forEach((item, index) => {
    const entry = document.createElement("div");
    entry.className = "history-item";
    entry.innerHTML = `
      <span class="history-expression"></span>
      <span class="history-answer"></span>
    `;

    entry.querySelector(".history-expression").textContent =
      prettyExpression(item.expression);

    entry.querySelector(".history-answer").textContent =
      "= " + item.answer;

    entry.addEventListener("click", () => {
      expression = item.answer;
      justCalculated = true;
      updateDisplay();
      statusDisplay.textContent = "History result selected";
    });

    historyList.appendChild(entry);
  });
}

function handleMemory(action) {
  try {
    switch (action) {
      case "MC":
        memory = 0;
        showToast("Memory cleared");
        break;

      case "MR":
        expression += formatNumber(memory);
        justCalculated = false;
        updateDisplay();
        showToast("Memory recalled");
        break;

      case "M+":
        memory += expression ? calculate(expression) : 0;
        showToast("Added to memory");
        break;

      case "M-":
        memory -= expression ? calculate(expression) : 0;
        showToast("Subtracted from memory");
        break;
    }
  } catch {
    showToast("Complete a valid calculation first");
  }
}

async function copyResult() {
  try {
    const value = resultDisplay.textContent;
    if (!value || value === "0" && !expression) {
      showToast("No result to copy");
      return;
    }

    await navigator.clipboard.writeText(value);
    showToast("Result copied!");
  } catch {
    showToast("Clipboard access unavailable");
  }
}

document.querySelectorAll("[data-action]").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    const value = button.dataset.value;

    switch (action) {
      case "number":
        addNumber(value);
        break;

      case "decimal":
        addDecimal();
        break;

      case "operator":
        addOperator(value);
        break;

      case "function":
        if (value === "^2") {
          addValue("^2");
        } else {
          addValue(value);
        }
        break;

      case "memory":
        handleMemory(value);
        break;

      case "clear":
        clearAll();
        break;

      case "sign":
        changeSign();
        break;

      case "equals":
        calculateResult();
        break;
    }
  });
});

/* Mode controls */
const scientificKeys = document.getElementById("scientificKeys");

document.getElementById("standardMode").addEventListener("click", () => {
  scientific = false;
  scientificKeys.hidden = true;
  document.getElementById("standardMode").classList.add("active");
  document.getElementById("scientificMode").classList.remove("active");
  document.getElementById("modeLabel").textContent = "◉ Standard";
});

document.getElementById("scientificMode").addEventListener("click", () => {
  scientific = true;
  scientificKeys.hidden = false;
  document.getElementById("scientificMode").classList.add("active");
  document.getElementById("standardMode").classList.remove("active");
  document.getElementById("modeLabel").textContent = "◉ Scientific";
});

document.getElementById("angleButton").addEventListener("click", () => {
  angleMode = angleMode === "DEG" ? "RAD" : "DEG";
  document.getElementById("angleButton").textContent = angleMode + " ▾";
  document.getElementById("footerAngle").textContent =
    angleMode === "DEG" ? "Degrees" : "Radians";
  showToast("Angle mode: " + angleMode);
});

/* Theme */
document.getElementById("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("light");
  const isLight = document.body.classList.contains("light");
  document.getElementById("themeIcon").textContent = isLight ? "☾" : "☼";
});

/* Other controls */
document.getElementById("clearButton").addEventListener("click", clearAll);

document.getElementById("historyClear").addEventListener("click", () => {
  history = [];
  renderHistory();
  showToast("History cleared");
});

document.getElementById("copyButton").addEventListener("click", copyResult);
document.getElementById("copyHistoryResult").addEventListener("click", copyResult);

/* Keyboard support */
document.addEventListener("keydown", event => {
  if (/^[0-9]$/.test(event.key)) {
    addNumber(event.key);
  } else if (event.key === ".") {
    addDecimal();
  } else if (["+", "-", "*", "/", "^"].includes(event.key)) {
    addOperator(event.key);
  } else if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    calculateResult();
  } else if (event.key === "Backspace") {
    deleteLast();
  } else if (event.key === "Escape") {
    clearAll();
  } else if (event.key === "%") {
    addValue("%");
  } else if (event.key === "(" || event.key === ")") {
    addValue(event.key);
  }
});

renderHistory();
updateDisplay();
