/* =========================================================
   1) 일장기 지우기 (가슴 영역만 / 90% 성공)
   2) 성공하면 "같은 자리(가슴 영역)" 안에서 6조각(3x2) 퍼즐
   3) 퍼즐 완성 순간:
      - 점선/테두리 제거
      - 조각 숨김
      - 원본 태극기 이미지가 "가슴 네모를 꽉" 채워서 딱 나타남
        (잘림 없이 보이도록 object-fit: contain 방식)
   ========================================================= */

// ---------- DOM ----------
const canvas = document.getElementById("scratch");
const scratchStatus = document.getElementById("scratchStatus");
const puzzleStatus = document.getElementById("puzzleStatus");
const resetBtn = document.getElementById("resetBtn");
const shuffleBtn = document.getElementById("shuffleBtn");

const chestPuzzle = document.getElementById("chestPuzzle");
const board = document.getElementById("board");
const tray = document.getElementById("tray");

// ---------- STEP 1: Scratch ----------
let ctx;
let dpr = 1;
let isDown = false;
let lastX = 0;
let lastY = 0;
let scratchDone = false;

const NAT_W = 1780;
const NAT_H = 2048;

// 가슴 흰 네모 영역 (원본 좌표)
const CHEST = { x: 727, y: 1146, w: 1012 - 727, h: 1350 - 1146 };

// 일장기 빨간 원(조금 작게)
const CIRCLE_SCALE = 0.55;

// 성공 기준: 90%
const SCRATCH_SUCCESS_THRESHOLD = 0.90;

// 덮인 영역(진행률 계산 대상)
let coverFx = 0, coverFy = 0, coverFw = 1, coverFh = 1;

// 가슴 영역(퍼즐 배치 기준)
let chestFx = 0, chestFy = 0, chestFw = 1, chestFh = 1;

function resizeCanvasToStage() {
  const rect = canvas.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1;

  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);

  ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function calcContainTransform() {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / NAT_W, rect.height / NAT_H);
  const drawW = NAT_W * scale;
  const drawH = NAT_H * scale;
  const offsetX = (rect.width - drawW) / 2;
  const offsetY = (rect.height - drawH) / 2;
  return { rect, scale, offsetX, offsetY };
}

function drawCover() {
  scratchDone = false;
  scratchStatus.textContent = "일장기 지우기: 0%";
  puzzleStatus.textContent = "태극기 달아주기: 0%";

  shuffleBtn.disabled = true;
  tray.classList.add("disabled");
  clearPuzzle();

  const { rect, scale, offsetX, offsetY } = calcContainTransform();

  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, rect.width, rect.height);

  chestFx = offsetX + CHEST.x * scale;
  chestFy = offsetY + CHEST.y * scale;
  chestFw = CHEST.w * scale;
  chestFh = CHEST.h * scale;

  coverFx = chestFx; coverFy = chestFy; coverFw = chestFw; coverFh = chestFh;

  // 1) 흰 바탕
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(coverFx, coverFy, coverFw, coverFh);

  // 2) 가운데 빨간 원
  const cx = coverFx + coverFw / 2;
  const cy = coverFy + coverFh / 2;
  const rBase = Math.min(coverFw, coverFh) / 2;
  const radius = rBase * CIRCLE_SCALE;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = "#d40000";
  ctx.fill();

  updateScratchProgress();
}

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  if (e.touches && e.touches[0]) {
    return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
  }
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function scratchLine(x1, y1, x2, y2) {
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 35;

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function computeErasedRatio() {
  const x = Math.max(0, Math.floor(coverFx * dpr));
  const y = Math.max(0, Math.floor(coverFy * dpr));
  const w = Math.max(1, Math.floor(coverFw * dpr));
  const h = Math.max(1, Math.floor(coverFh * dpr));

  const imgData = ctx.getImageData(x, y, w, h);
  const data = imgData.data;

  let transparent = 0;
  const total = data.length / 4;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) transparent++;
  }
  return transparent / total;
}

function updateScratchProgress() {
  const ratio = computeErasedRatio();
  const percent = Math.round(ratio * 100);

  if (!scratchDone) scratchStatus.textContent = `일장기 지우기: ${percent}%`;

  if (!scratchDone && ratio >= SCRATCH_SUCCESS_THRESHOLD) {
    scratchDone = true;
    scratchStatus.textContent = "일장기 지우기: 성공!";
    enablePuzzleOnChest();
  }
}

function onDown(e) {
  if (scratchDone) return;
  e.preventDefault();
  isDown = true;
  const p = getPos(e);
  lastX = p.x; lastY = p.y;
}

function onMove(e) {
  if (scratchDone) return;
  if (!isDown) return;
  e.preventDefault();

  const p = getPos(e);
  scratchLine(lastX, lastY, p.x, p.y);
  lastX = p.x; lastY = p.y;

  updateScratchProgress();
}

function onUp() {
  isDown = false;
}

canvas.addEventListener("mousedown", onDown);
canvas.addEventListener("mousemove", onMove);
window.addEventListener("mouseup", onUp);

canvas.addEventListener("touchstart", onDown, { passive: false });
canvas.addEventListener("touchmove", onMove, { passive: false });
canvas.addEventListener("touchend", onUp);

resetBtn.addEventListener("click", () => drawCover());

// ---------- STEP 2: Puzzle on Chest (6 pieces) ----------
const PUZZLE_COLS = 3;
const PUZZLE_ROWS = 2;
const TOTAL_PIECES = PUZZLE_COLS * PUZZLE_ROWS;

let pieces = []; // {el, correctIndex, placed}
let puzzleDone = false;

// 퍼즐판(가슴 네모 꽉 채움) — ✅ 빈공간 없이 "딱"
let boardLeft = 0, boardTop = 0, boardW = 0, boardH = 0;
let slotW = 0, slotH = 0;

// 완성 후 보여줄 “원본 태극기” 레이어
let finalFlagEl = null;

function clearPuzzle() {
  chestPuzzle.classList.add("hidden");
  board.innerHTML = "";
  tray.innerHTML = "";
  pieces = [];
  puzzleDone = false;

  // 완성 레이어 제거
  if (finalFlagEl && finalFlagEl.parentElement) {
    finalFlagEl.parentElement.removeChild(finalFlagEl);
  }
  finalFlagEl = null;

  // 보드 스타일 초기화(혹시 남아있을 수 있으니)
  board.style.border = "";
  board.style.background = "";
}

function enablePuzzleOnChest() {
  shuffleBtn.disabled = false;
  tray.classList.remove("disabled");

  // ✅ “빈공간 없이 딱 맞게”: 퍼즐판은 가슴 네모를 그대로 사용 (비율 유지 X)
  boardLeft = chestFx;
  boardTop = chestFy;
  boardW = chestFw;
  boardH = chestFh;

  chestPuzzle.style.left = `${boardLeft}px`;
  chestPuzzle.style.top = `${boardTop}px`;
  chestPuzzle.style.width = `${boardW}px`;
  chestPuzzle.style.height = `${boardH}px`;
  chestPuzzle.classList.remove("hidden");

  // grid (3x2)
  board.style.gridTemplateColumns = `repeat(${PUZZLE_COLS}, 1fr)`;
  board.style.gridTemplateRows = `repeat(${PUZZLE_ROWS}, 1fr)`;

  slotW = Math.floor(boardW / PUZZLE_COLS);
  slotH = Math.floor(boardH / PUZZLE_ROWS);

  // 트레이(6조각이면 3열 추천)
  tray.style.gridTemplateColumns = `repeat(3, ${slotW}px)`;

  initPuzzle();
}

function initPuzzle() {
  puzzleDone = false;
  board.innerHTML = "";
  tray.innerHTML = "";
  pieces = [];

  // 슬롯 생성
  for (let i = 0; i < TOTAL_PIECES; i++) {
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.dataset.slotIndex = String(i);
    board.appendChild(slot);
  }

  // 조각 생성
  for (let i = 0; i < TOTAL_PIECES; i++) {
    const row = Math.floor(i / PUZZLE_COLS);
    const col = i % PUZZLE_COLS;

    const el = document.createElement("div");
    el.className = "piece";
    el.dataset.correctIndex = String(i);

    // ✅ 조각 크기(가슴 네모 기준)
    el.style.width = `${slotW}px`;
    el.style.height = `${slotH}px`;

    // ✅ 퍼즐 단계에서는 "가슴 네모"를 3x2로 나눈 방식으로 자르기(빈공간 0)
    // (이 단계에서 약간 찌그러져 보일 수 있음 → 완성 순간에 원본을 딱 띄워 해결)
    el.style.backgroundImage = `url("assets/taegeuk_full.png")`;
    el.style.backgroundSize = `${slotW * PUZZLE_COLS}px ${slotH * PUZZLE_ROWS}px`;
    el.style.backgroundPosition = `${-col * slotW}px ${-row * slotH}px`;

    makeDraggable(el);

    pieces.push({ el, correctIndex: i, placed: false });
  }

  renderTrayShuffled();
  updatePuzzleStatus();
}

function renderTrayShuffled() {
  const copy = [...pieces];
  shuffleArray(copy);
  for (const p of copy) tray.appendChild(p.el);
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function updatePuzzleStatus() {
  const placedCount = pieces.filter(p => p.placed).length;
  const percent = Math.round((placedCount / TOTAL_PIECES) * 100);

  if (!puzzleDone) puzzleStatus.textContent = `태극기 달아주기: ${percent}%`;

  if (!puzzleDone && placedCount === TOTAL_PIECES) {
    puzzleDone = true;
    puzzleStatus.textContent = "태극기 달아주기: 성공!";
    onPuzzleComplete();
  }
}

shuffleBtn.addEventListener("click", () => {
  if (!scratchDone || puzzleDone) return;

  const trayPieces = pieces.filter(p => p.el.parentElement === tray && !p.placed);
  shuffleArray(trayPieces);
  tray.innerHTML = "";
  for (const p of trayPieces) tray.appendChild(p.el);
});

function onPuzzleComplete() {
  // ✅ 점선/테두리/배경 모두 제거
  const slots = board.querySelectorAll(".slot");
  slots.forEach(slot => {
    slot.style.border = "none";
  });
  board.style.border = "none";
  board.style.background = "transparent";

  // ✅ 조각은 다 숨김(또는 제거)
  pieces.forEach(p => {
    p.el.style.display = "none";
  });

  // ✅ 가슴 네모(퍼즐판 자리) 위에 "원본 태극기"를 딱 띄움
  //    - 잘림 없이 보이게(contain)
  finalFlagEl = document.createElement("div");
  finalFlagEl.style.position = "absolute";
  finalFlagEl.style.left = "0";
  finalFlagEl.style.top = "0";
  finalFlagEl.style.width = "100%";
  finalFlagEl.style.height = "100%";
  finalFlagEl.style.backgroundImage = `url("assets/taegeuk_full.png")`;
  finalFlagEl.style.backgroundRepeat = "no-repeat";
  finalFlagEl.style.backgroundPosition = "center";
  finalFlagEl.style.backgroundSize = "contain"; // ✅ 잘림 없이 원본 그대로
  finalFlagEl.style.opacity = "0";
  finalFlagEl.style.transition = "opacity 350ms ease";

  chestPuzzle.appendChild(finalFlagEl);

  requestAnimationFrame(() => {
    finalFlagEl.style.opacity = "1"; // ✅ "짠!" 페이드인
  });

  // 트레이는 더 이상 필요 없으니 비활성화(선택)
  tray.classList.add("disabled");
  shuffleBtn.disabled = true;
}

function makeDraggable(el) {
  let dragging = false;
  let startX = 0, startY = 0;
  let originParent = null;
  let originNext = null;

  function onPointerDown(e) {
    if (!scratchDone || puzzleDone) return;

    const pieceObj = pieces.find(p => p.el === el);
    if (pieceObj?.placed) return;

    dragging = true;
    el.classList.add("dragging");
    el.setPointerCapture(e.pointerId);

    startX = e.clientX;
    startY = e.clientY;

    originParent = el.parentElement;
    originNext = el.nextSibling;
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    el.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function resetDragStyle() {
    el.classList.remove("dragging");
    el.style.transform = "";
  }

  function trySnap(e) {
    const slots = board.querySelectorAll(".slot");
    const px = e.clientX, py = e.clientY;

    let bestSlot = null;
    let bestDist = Infinity;

    slots.forEach(slot => {
      const r = slot.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dist = Math.hypot(px - cx, py - cy);
      if (dist < bestDist) {
        bestDist = dist;
        bestSlot = slot;
      }
    });

    const SNAP_THRESHOLD = Math.max(90, Math.min(slotW, slotH) * 0.9);
    if (!bestSlot || bestDist > SNAP_THRESHOLD) return false;

    const correctIndex = Number(el.dataset.correctIndex);
    const slotIndex = Number(bestSlot.dataset.slotIndex);

    // 정답 슬롯에만 고정
    if (correctIndex !== slotIndex) return false;
    if (bestSlot.children.length > 0) return false;

    bestSlot.appendChild(el);

    const pieceObj = pieces.find(p => p.el === el);
    if (pieceObj) pieceObj.placed = true;

    return true;
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;

    const snapped = trySnap(e);
    resetDragStyle();

    if (!snapped) {
      // 원래 자리로 복귀
      if (originParent) {
        if (originNext && originNext.parentElement === originParent) {
          originParent.insertBefore(el, originNext);
        } else {
          originParent.appendChild(el);
        }
      } else {
        tray.appendChild(el);
      }
    } else {
      updatePuzzleStatus();
    }
  }

  el.addEventListener("pointerdown", onPointerDown);
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", onPointerUp);
  el.addEventListener("pointercancel", onPointerUp);
}

// ---------- init ----------
function init() {
  resizeCanvasToStage();
  drawCover();

  window.addEventListener("resize", () => {
    resizeCanvasToStage();
    drawCover(); // 리사이즈 시 초기화(전시 안정)
  });
}

init();

