const WALL = 1;
const EMPTY = 0;
const COLORS = {
  wall: "#263238",
  empty: "#efe7d8",
  selected: "#c5633d",
  grid: "rgba(22, 44, 48, 0.08)",
};

const state = {
  width: 80,
  height: 60,
  fillPercent: 45,
  iterationsTarget: 5,
  speedMs: 360,
  rule: "classic",
  borderWalls: true,
  currentGrid: [],
  initialGrid: [],
  history: [],
  selectedCell: null,
  hoveredCell: null,
  isPlaying: false,
  playbackTimer: null,
  viewedHistoryIndex: null,
};

const ui = {
  mapCanvas: document.getElementById("mapCanvas"),
  timeline: document.getElementById("timeline"),
  miniGrid: document.getElementById("miniGrid"),
  cellLabel: document.getElementById("cellLabel"),
  cellStateBadge: document.getElementById("cellStateBadge"),
  decisionText: document.getElementById("decisionText"),
  iterationStat: document.getElementById("iterationStat"),
  wallStat: document.getElementById("wallStat"),
  emptyStat: document.getElementById("emptyStat"),
  neighborStat: document.getElementById("neighborStat"),
  fillInput: document.getElementById("fillInput"),
  iterationsInput: document.getElementById("iterationsInput"),
  ruleSelect: document.getElementById("ruleSelect"),
  borderWallsInput: document.getElementById("borderWallsInput"),
  fillValue: document.getElementById("fillValue"),
  iterationsValue: document.getElementById("iterationsValue"),
  randomizeBtn: document.getElementById("randomizeBtn"),
  stepBtn: document.getElementById("stepBtn"),
  playBtn: document.getElementById("playBtn"),
  resetBtn: document.getElementById("resetBtn"),
};

const ctx = ui.mapCanvas.getContext("2d");

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

function createRandomGrid(width, height, fillPercent, borderWalls) {
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (borderWalls && isBorderCell(x, y, width, height)) {
        return WALL;
      }
      return Math.random() * 100 < fillPercent ? WALL : EMPTY;
    })
  );
}

function isBorderCell(x, y, width, height) {
  return x === 0 || y === 0 || x === width - 1 || y === height - 1;
}

function countWallNeighbors(grid, x, y, borderWalls) {
  let count = 0;

  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      if (offsetX === 0 && offsetY === 0) {
        continue;
      }

      const nextX = x + offsetX;
      const nextY = y + offsetY;
      const isOutside =
        nextX < 0 ||
        nextY < 0 ||
        nextX >= grid[0].length ||
        nextY >= grid.length;

      if (isOutside) {
        if (borderWalls) {
          count += 1;
        }
        continue;
      }

      if (grid[nextY][nextX] === WALL) {
        count += 1;
      }
    }
  }

  return count;
}

function computeNextState(currentValue, wallCount, rule) {
  if (rule === "fourFive") {
    if (currentValue === WALL) {
      return wallCount >= 4 ? WALL : EMPTY;
    }
    return wallCount >= 5 ? WALL : EMPTY;
  }

  return wallCount >= 5 ? WALL : EMPTY;
}

function simulateStep(grid) {
  const nextGrid = Array.from({ length: state.height }, () =>
    Array(state.width).fill(EMPTY)
  );

  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      const wallCount = countWallNeighbors(grid, x, y, state.borderWalls);
      nextGrid[y][x] = computeNextState(grid[y][x], wallCount, state.rule);
    }
  }

  if (state.borderWalls) {
    for (let x = 0; x < state.width; x += 1) {
      nextGrid[0][x] = WALL;
      nextGrid[state.height - 1][x] = WALL;
    }

    for (let y = 0; y < state.height; y += 1) {
      nextGrid[y][0] = WALL;
      nextGrid[y][state.width - 1] = WALL;
    }
  }

  return nextGrid;
}

function summarizeGrid(grid) {
  let wallCount = 0;

  for (const row of grid) {
    for (const cell of row) {
      if (cell === WALL) {
        wallCount += 1;
      }
    }
  }

  return {
    wallCount,
    emptyCount: state.width * state.height - wallCount,
  };
}

function setHistory(grids) {
  state.history = grids.map((grid, index) => ({
    grid,
    iteration: index,
    summary: summarizeGrid(grid),
  }));
}

function generateInitialMap() {
  stopPlayback();
  const initial = createRandomGrid(
    state.width,
    state.height,
    state.fillPercent,
    state.borderWalls
  );
  state.initialGrid = cloneGrid(initial);
  state.currentGrid = cloneGrid(initial);
  state.selectedCell = null;
  state.hoveredCell = null;
  state.viewedHistoryIndex = null;
  setHistory([cloneGrid(initial)]);
  renderAll();
}

function resetToInitial() {
  stopPlayback();
  state.currentGrid = cloneGrid(state.initialGrid);
  state.viewedHistoryIndex = null;
  setHistory([cloneGrid(state.initialGrid)]);
  renderAll();
}

function stepSimulation() {
  const nextGrid = simulateStep(state.currentGrid);
  state.currentGrid = nextGrid;
  state.history.push({
    grid: cloneGrid(nextGrid),
    iteration: state.history.length,
    summary: summarizeGrid(nextGrid),
  });
  state.viewedHistoryIndex = null;
  renderAll();
}

function startPlayback() {
  if (state.isPlaying) {
    stopPlayback();
    renderControls();
    return;
  }

  state.isPlaying = true;
  renderControls();

  const tick = () => {
    if (!state.isPlaying) {
      return;
    }

    if (state.history.length - 1 >= state.iterationsTarget) {
      stopPlayback();
      renderControls();
      return;
    }

    stepSimulation();
    state.playbackTimer = window.setTimeout(tick, state.speedMs);
  };

  tick();
}

function stopPlayback() {
  state.isPlaying = false;

  if (state.playbackTimer !== null) {
    window.clearTimeout(state.playbackTimer);
    state.playbackTimer = null;
  }
}

function getActiveGrid() {
  if (state.viewedHistoryIndex !== null) {
    return state.history[state.viewedHistoryIndex].grid;
  }
  return state.currentGrid;
}

function renderMap() {
  const grid = getActiveGrid();
  const width = ui.mapCanvas.width;
  const height = ui.mapCanvas.height;
  const cellWidth = width / state.width;
  const cellHeight = height / state.height;

  ctx.clearRect(0, 0, width, height);

  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      const isSelected =
        state.selectedCell && state.selectedCell.x === x && state.selectedCell.y === y;
      const isHovered =
        state.hoveredCell && state.hoveredCell.x === x && state.hoveredCell.y === y;

      ctx.fillStyle = grid[y][x] === WALL ? COLORS.wall : COLORS.empty;
      ctx.fillRect(x * cellWidth, y * cellHeight, cellWidth, cellHeight);

      if (isHovered || isSelected) {
        ctx.fillStyle = isSelected
          ? "rgba(197, 99, 61, 0.42)"
          : "rgba(13, 124, 116, 0.24)";
        ctx.fillRect(x * cellWidth, y * cellHeight, cellWidth, cellHeight);
      }

      ctx.strokeStyle = COLORS.grid;
      ctx.strokeRect(x * cellWidth, y * cellHeight, cellWidth, cellHeight);
    }
  }
}

function getCellFromPointer(event) {
  const bounds = ui.mapCanvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - bounds.left) / bounds.width) * state.width);
  const y = Math.floor(((event.clientY - bounds.top) / bounds.height) * state.height);

  if (x < 0 || y < 0 || x >= state.width || y >= state.height) {
    return null;
  }

  return { x, y };
}

function renderInspector() {
  const grid = getActiveGrid();
  const cell = state.selectedCell ?? state.hoveredCell;

  if (!cell) {
    ui.cellLabel.textContent = "Sin selección";
    ui.cellStateBadge.textContent = "Esperando";
    ui.cellStateBadge.className = "badge neutral";
    ui.decisionText.textContent =
      "Selecciona una celda para ver su conteo de vecinos pared y su estado en la siguiente iteración.";
    ui.neighborStat.textContent = "-";
    ui.miniGrid.replaceChildren();
    return;
  }

  const currentValue = grid[cell.y][cell.x];
  const wallNeighbors = countWallNeighbors(grid, cell.x, cell.y, state.borderWalls);
  const nextValue = computeNextState(currentValue, wallNeighbors, state.rule);
  const currentText = currentValue === WALL ? "pared" : "vacío";
  const nextText = nextValue === WALL ? "pared" : "vacío";

  ui.cellLabel.textContent = `Celda (${cell.x}, ${cell.y})`;
  ui.cellStateBadge.textContent = currentText;
  ui.cellStateBadge.className = `badge ${currentValue === WALL ? "wall" : "empty"}`;
  ui.decisionText.textContent =
    `La celda actual es ${currentText}, tiene ${wallNeighbors} vecinos pared y en la siguiente iteración pasa a ${nextText}.`;
  ui.neighborStat.textContent = String(wallNeighbors);

  const miniCells = [];

  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      const mini = document.createElement("div");
      const nextX = cell.x + offsetX;
      const nextY = cell.y + offsetY;
      const outside =
        nextX < 0 || nextY < 0 || nextX >= state.width || nextY >= state.height;

      let value = EMPTY;
      if (outside) {
        value = state.borderWalls ? WALL : EMPTY;
      } else {
        value = grid[nextY][nextX];
      }

      mini.className = `mini-cell ${value === WALL ? "wall" : "empty"}${
        offsetX === 0 && offsetY === 0 ? " center" : ""
      }`;
      mini.textContent = offsetX === 0 && offsetY === 0 ? "X" : String(value);
      miniCells.push(mini);
    }
  }

  ui.miniGrid.replaceChildren(...miniCells);
}

function renderTimeline() {
  const fragment = document.createDocumentFragment();
  const activeIndex =
    state.viewedHistoryIndex === null ? state.history.length - 1 : state.viewedHistoryIndex;

  state.history.forEach((entry, index) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `timeline-item${activeIndex === index ? " active" : ""}`;

    const thumb = document.createElement("canvas");
    thumb.width = 92;
    thumb.height = 60;
    drawThumbnail(thumb, entry.grid);

    const info = document.createElement("div");
    const title = document.createElement("strong");
    const meta = document.createElement("span");
    title.textContent = index === 0 ? "Inicial" : `Iteración ${entry.iteration}`;
    meta.textContent = `${entry.summary.wallCount} pared / ${entry.summary.emptyCount} vacío`;
    info.append(title, meta);

    item.append(thumb, info);
    item.addEventListener("click", () => {
      state.viewedHistoryIndex = index;
      renderAll();
    });

    fragment.append(item);
  });

  ui.timeline.replaceChildren(fragment);
}

function drawThumbnail(canvas, grid) {
  const thumbCtx = canvas.getContext("2d");
  const cellWidth = canvas.width / state.width;
  const cellHeight = canvas.height / state.height;

  thumbCtx.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      thumbCtx.fillStyle = grid[y][x] === WALL ? COLORS.wall : COLORS.empty;
      thumbCtx.fillRect(x * cellWidth, y * cellHeight, cellWidth, cellHeight);
    }
  }
}

function renderStats() {
  const activeIndex =
    state.viewedHistoryIndex === null ? state.history.length - 1 : state.viewedHistoryIndex;
  const entry = state.history[activeIndex];
  ui.iterationStat.textContent = String(entry.iteration);
  ui.wallStat.textContent = String(entry.summary.wallCount);
  ui.emptyStat.textContent = String(entry.summary.emptyCount);
}

function renderControls() {
  ui.playBtn.textContent = state.isPlaying ? "Pausar" : "Reproducir";
}

function renderAll() {
  renderMap();
  renderInspector();
  renderTimeline();
  renderStats();
  renderControls();
}

function updateLabels() {
  ui.fillValue.textContent = `${ui.fillInput.value}%`;
  ui.iterationsValue.textContent = ui.iterationsInput.value;
}

function handleSlider(input, formatter, onInput, onChange) {
  input.addEventListener("input", (event) => {
    const value = formatter(event.target.value);
    onInput(value);
    updateLabels();
  });

  if (onChange) {
    input.addEventListener("change", (event) => {
      const value = formatter(event.target.value);
      onChange(value);
    });
  }
}

function bindEvents() {
  handleSlider(
    ui.fillInput,
    Number,
    () => {},
    (value) => {
      state.fillPercent = value;
      generateInitialMap();
    }
  );
  handleSlider(ui.iterationsInput, Number, (value) => {
    state.iterationsTarget = value;
  });

  ui.ruleSelect.addEventListener("change", (event) => {
    state.rule = event.target.value;
    resetToInitial();
  });

  ui.borderWallsInput.addEventListener("change", (event) => {
    state.borderWalls = event.target.checked;
    generateInitialMap();
  });

  ui.randomizeBtn.addEventListener("click", generateInitialMap);
  ui.stepBtn.addEventListener("click", () => {
    stopPlayback();
    stepSimulation();
  });
  ui.playBtn.addEventListener("click", startPlayback);
  ui.resetBtn.addEventListener("click", resetToInitial);

  ui.mapCanvas.addEventListener("mousemove", (event) => {
    state.hoveredCell = getCellFromPointer(event);
    renderMap();
    renderInspector();
  });

  ui.mapCanvas.addEventListener("mouseleave", () => {
    state.hoveredCell = null;
    renderMap();
    renderInspector();
  });

  ui.mapCanvas.addEventListener("click", (event) => {
    state.selectedCell = getCellFromPointer(event);
    renderAll();
  });
}

function init() {
  updateLabels();
  bindEvents();
  generateInitialMap();
}

init();
