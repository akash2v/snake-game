import React, { useEffect, useRef, useState } from "react";

// Snake Game — Single-file React component using <canvas>
// Controls: Arrow Keys / WASD. Tap onscreen d-pad on mobile. Press P to pause. R to restart.
// Features: Score + High Score (localStorage), Pause/Resume, Mobile controls, smooth step timing.

const TILE = 24; // px per grid cell
const COLS = 24; // number of columns
const ROWS = 20; // number of rows
const SPEED_START = 130; // ms per step

const DIRS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
};

function randCell(exclude) {
  while (true) {
    const p = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS),
    };
    const occupied = exclude.some((c) => c.x === p.x && c.y === p.y);
    if (!occupied) return p;
  }
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export default function SnakeGame() {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [high, setHigh] = useState(() => {
    const v = localStorage.getItem("snake-high");
    return v ? Number(v) : 0;
  });
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [speed, setSpeed] = useState(SPEED_START);

  const stateRef = useRef({
    snake: [{ x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 0, y: 0 },
    grow: 0,
    tAccum: 0,
    lastTs: 0,
  });

  // Initialize food and reset canvas size
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = COLS * TILE;
    c.height = ROWS * TILE;
    // Start with 3-length snake
    const mid = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
    stateRef.current.snake = [mid, { x: mid.x - 1, y: mid.y }, { x: mid.x - 2, y: mid.y }];
    stateRef.current.food = randCell(stateRef.current.snake);
  }, []);

  // Keyboard controls
  useEffect(() => {
    function onKey(e) {
      if (e.key === "p" || e.key === "P") {
        setPaused((p) => !p);
        return;
      }
      if (e.key === "r" || e.key === "R") {
        restart();
        return;
      }
      const d = DIRS[e.key];
      if (!d) return;
      e.preventDefault();
      queueDir(d);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function queueDir(d) {
    const st = stateRef.current;
    // prevent reverse on same axis
    if (st.dir.x + d.x === 0 && st.dir.y + d.y === 0) return;
    st.nextDir = d;
  }

  function restart() {
    const mid = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
    stateRef.current = {
      snake: [mid, { x: mid.x - 1, y: mid.y }, { x: mid.x - 2, y: mid.y }],
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: randCell([mid, { x: mid.x - 1, y: mid.y }, { x: mid.x - 2, y: mid.y }]),
      grow: 0,
      tAccum: 0,
      lastTs: 0,
    };
    setScore(0);
    setSpeed(SPEED_START);
    setOver(false);
    setPaused(false);
  }

  // Main loop
  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    let rafId;

    const loop = (ts) => {
      const st = stateRef.current;
      if (!st.lastTs) st.lastTs = ts;
      const dt = ts - st.lastTs;
      st.lastTs = ts;
      if (!paused && !over) {
        st.tAccum += dt;
        while (st.tAccum >= speed) {
          step();
          st.tAccum -= speed;
        }
      }
      draw(ctx);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [paused, over, speed]);

  function step() {
    const st = stateRef.current;
    st.dir = st.nextDir;
    const head = st.snake[0];
    const nx = { x: head.x + st.dir.x, y: head.y + st.dir.y };

    // wrap around edges
    nx.x = (nx.x + COLS) % COLS;
    nx.y = (nx.y + ROWS) % ROWS;

    // collision with body
    const hit = st.snake.some((c) => c.x === nx.x && c.y === nx.y);
    if (hit) {
      setOver(true);
      if (score > high) {
        localStorage.setItem("snake-high", String(score));
        setHigh(score);
      }
      return;
    }

    st.snake.unshift(nx);

    if (nx.x === st.food.x && nx.y === st.food.y) {
      setScore((s) => s + 1);
      // every 5 food items, speed up slightly
      setSpeed((sp) => Math.max(60, sp - 4));
      st.food = randCell(st.snake);
      st.grow += 1; // grow by one per food
    }

    if (st.grow > 0) {
      st.grow -= 1;
    } else {
      st.snake.pop();
    }
  }

  function draw(ctx) {
    if (!ctx) return;
    // background
    ctx.fillStyle = "#0b1020"; // deep background
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

    // grid glow
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = "#101733";
        } else {
          ctx.fillStyle = "#0e1328";
        }
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }

    // food
    const { food } = stateRef.current;
    const fx = food.x * TILE;
    const fy = food.y * TILE;
    ctx.fillStyle = "#ff4d5a";
    drawRoundedRect(ctx, fx + 4, fy + 4, TILE - 8, TILE - 8, 6);
    ctx.fill();

    // snake
    const sn = stateRef.current.snake;
    for (let i = sn.length - 1; i >= 0; i--) {
      const s = sn[i];
      const x = s.x * TILE;
      const y = s.y * TILE;
      const hue = 150 + (i * 2) % 40; // slight gradient
      ctx.fillStyle = `hsl(${hue} 70% 55%)`;
      drawRoundedRect(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 7);
      ctx.fill();

      // eyes for head
      if (i === 0) {
        ctx.fillStyle = "#0b1020";
        const eyeOffset = 5;
        const ex = x + TILE / 2 + (stateRef.current.dir.x * eyeOffset);
        const ey = y + TILE / 2 + (stateRef.current.dir.y * eyeOffset);
        ctx.beginPath();
        ctx.arc(ex - 4, ey - 4, 2.5, 0, Math.PI * 2);
        ctx.arc(ex + 4, ey + 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (over || paused) {
      ctx.fillStyle = "rgba(11,16,32,0.6)";
      ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
      ctx.fillStyle = "#e6e8ff";
      ctx.font = "700 32px system-ui, -apple-system, Segoe UI, Roboto";
      ctx.textAlign = "center";
      ctx.fillText(over ? "Game Over" : "Paused", (COLS * TILE) / 2, (ROWS * TILE) / 2 - 12);
      ctx.font = "500 16px system-ui, -apple-system, Segoe UI, Roboto";
      ctx.fillText("Press R to Restart • P to Resume", (COLS * TILE) / 2, (ROWS * TILE) / 2 + 16);
    }
  }

  // Mobile d-pad controls
  const btn = (label, onClick) => (
    <button
      onClick={onClick}
      className="rounded-2xl px-4 py-3 shadow bg-white/10 hover:bg-white/15 active:scale-95 transition text-white text-sm"
    >
      {label}
    </button>
  );

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950 text-slate-100 p-4">
      <div className="w-full max-w-[900px] grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-start">
        <div className="rounded-2xl p-4 bg-white/5 ring-1 ring-white/10 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl md:text-2xl font-extrabold tracking-tight">Snake</h1>
            <div className="flex items-center gap-3 text-sm">
              <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">Score: {score}</span>
              <span className="px-3 py-1 rounded-full bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-400/30">High: {high}</span>
            </div>
          </div>

          <div className="relative mx-auto w-full overflow-hidden rounded-2xl ring-1 ring-white/10">
            <canvas ref={canvasRef} className="block mx-auto" style={{ width: COLS * TILE, height: ROWS * TILE }} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-300/90">
            <span className="px-2 py-1 rounded bg-white/5 ring-1 ring-white/10">←↑→↓</span>
            <span className="px-2 py-1 rounded bg-white/5 ring-1 ring-white/10">W A S D</span>
            <span className="px-2 py-1 rounded bg-white/5 ring-1 ring-white/10">P = Pause</span>
            <span className="px-2 py-1 rounded bg-white/5 ring-1 ring-white/10">R = Restart</span>
          </div>
        </div>

        <div className="md:sticky md:top-4 grid gap-3">
          <div className="rounded-2xl p-4 bg-white/5 ring-1 ring-white/10 shadow">
            <p className="text-sm mb-3 opacity-90">Mobile controls</p>
            <div className="grid grid-cols-3 gap-2 place-items-center w-48 select-none">
              <span />
              {btn("▲", () => queueDir(DIRS.ArrowUp))}
              <span />
              {btn("◀", () => queueDir(DIRS.ArrowLeft))}
              {btn("●", () => setPaused((p) => !p))}
              {btn("▶", () => queueDir(DIRS.ArrowRight))}
              <span />
              {btn("▼", () => queueDir(DIRS.ArrowDown))}
              <span />
            </div>
          </div>

          <div className="rounded-2xl p-4 bg-white/5 ring-1 ring-white/10 shadow grid gap-2">
            <button
              onClick={() => setPaused((p) => !p)}
              className="rounded-2xl px-4 py-3 bg-indigo-500/80 hover:bg-indigo-500 text-white font-medium shadow active:scale-95 transition"
            >
              {paused ? "Resume (P)" : "Pause (P)"}
            </button>
            <button
              onClick={restart}
              className="rounded-2xl px-4 py-3 bg-rose-500/80 hover:bg-rose-500 text-white font-medium shadow active:scale-95 transition"
            >
              Restart (R)
            </button>
          </div>

          <div className="rounded-2xl p-4 bg-white/5 ring-1 ring-white/10 shadow text-xs text-slate-300/90">
            <p className="mb-1 font-semibold text-slate-200">How to play</p>
            <p>Eat the red squares to grow. Don’t bite your tail. The field wraps at edges. Speed increases as you score.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
