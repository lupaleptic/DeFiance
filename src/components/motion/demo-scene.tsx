"use client";

import { useEffect, useRef } from "react";

/**
 * Product demos: short scenes driven by a cursor, showing what a DeFiant does.
 * Sample data for motion only. They loop, pause off screen, and show their end
 * state when motion is reduced. Ported from the motion lab.
 */

interface Ctl {
  $: (sel: string) => HTMLElement;
  move: (sel: string, dx?: number, dy?: number) => void;
  click: (sel?: string) => void;
  type: (sel: string, text: string, ms?: number) => void;
  count: (sel: string, from: number, to: number, dur: number, dec?: number) => void;
  data: Record<string, number>;
}
type Step = [number, (S: Ctl) => void];
interface Scene {
  html: string;
  steps: Step[];
  cycle: number;
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const up = "var(--color-up)", warn = "var(--color-warn)", down = "var(--color-down)";
const slideIn = (S: Ctl, sel: string) => {
  const e = S.$(sel);
  e.style.opacity = "1";
  e.style.transform = "none";
};

const SCENES = {
  validate: {
    html: `<div style="display:flex;justify-content:space-between;align-items:center"><div class="mo-lbl">Task center · Arbitrum</div><span class="mo-pill" id="badge">Not checked</span></div>
   <div style="margin-top:14px;font-size:20px;font-weight:300">ARB token contract</div>
   <div style="margin-top:4px;font-size:12px;color:var(--color-faint)">Find it yourself on the official site, then paste it here.</div>
   <div class="mo-box mo-mono" id="addr" style="margin-top:16px;height:38px">&nbsp;</div>
   <div style="margin-top:12px;display:flex;justify-content:flex-end"><span class="mo-btn off" id="check">Check</span></div>
   <div style="margin-top:14px;border-top:1px solid var(--color-line)">
     <div class="mo-row" id="r1" style="opacity:0;transform:translateX(-8px)"><span class="mo-dot"></span><span>Your entry</span><span class="mo-mono" style="color:var(--color-faint)">0x912C…6548</span></div>
     <div class="mo-row" id="r2" style="opacity:0;transform:translateX(-8px)"><span class="mo-dot"></span><span>Read on Arbitrum</span><span class="mo-mono" style="color:var(--color-faint)">match</span></div>
     <div class="mo-row" id="r3" style="opacity:0;transform:translateX(-8px)"><span class="mo-dot"></span><span>CoinGecko</span><span class="mo-mono" style="color:var(--color-faint)">match</span></div>
   </div>`,
    steps: [
      [0, (S) => {
        S.$("#addr").innerHTML = "&nbsp;";
        S.$("#addr").classList.remove("on");
        S.$("#check").classList.add("off");
        S.$("#badge").className = "mo-pill";
        S.$("#badge").textContent = "Not checked";
        for (const r of ["#r1", "#r2", "#r3"]) {
          const e = S.$(r);
          e.style.opacity = "0";
          e.style.transform = "translateX(-8px)";
          (e.querySelector(".mo-dot") as HTMLElement).style.background = "";
        }
      }],
      [400, (S) => S.move("#addr", 0.15)],
      [1400, (S) => {
        S.click();
        S.$("#addr").classList.add("on");
        S.type("#addr", "0x912CE59144191C1204E64559FE8253a0e49E6548", 32);
      }],
      [3000, (S) => {
        S.$("#check").classList.remove("off");
        S.move("#check");
      }],
      [4000, (S) => {
        S.click("#check");
        S.$("#badge").textContent = "Checking";
      }],
      ...["#r1", "#r2", "#r3"].map((r, i): Step => [4400 + i * 450, (S) => slideIn(S, r)]),
      ...["#r1", "#r2", "#r3"].map((r, i): Step => [5500 + i * 350, (S) => {
        (S.$(r).querySelector(".mo-dot") as HTMLElement).style.background = up;
      }]),
      [6700, (S) => {
        S.$("#badge").className = "mo-pill v";
        S.$("#badge").textContent = "Validated ✓";
        S.move("#badge", 0.5, 0.6);
      }],
    ],
    cycle: 9500,
  },
  flag: {
    html: `<div class="mo-lbl">Flag a risk</div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">
     <div style="position:relative"><div class="mo-box" id="proj">Choose a project</div>
       <div class="mo-menu" id="pm"><div class="mo-opt">Ethereum</div><div class="mo-opt" id="sol">Solana</div><div class="mo-opt">XRP</div></div></div>
     <div style="position:relative"><div class="mo-box" id="cat">Category</div>
       <div class="mo-menu" id="cm"><div class="mo-opt">Wallets and whales</div><div class="mo-opt" id="exp">Exploit or hack</div><div class="mo-opt">Regulatory</div></div></div>
   </div>
   <div class="mo-box" id="link" style="margin-top:10px;height:38px">https://</div>
   <div style="margin-top:12px;display:flex;justify-content:flex-end"><span class="mo-btn off" id="sub">Submit flag</span></div>
   <div style="margin-top:18px;border-top:1px solid var(--color-line)">
     <div class="mo-row" id="mine" style="opacity:0;grid-template-columns:1fr auto"><span>Solana <span class="mo-lbl" style="margin-left:8px">Exploit or hack</span></span><span class="mo-pill p" id="st">Waiting for the AI team</span></div>
   </div>
   <div class="mo-toast" id="toast"><span class="mo-dot" style="background:${up}"></span>Verified. Live on Community alerts as DeFiant #1.</div>`,
    steps: [
      [0, (S) => {
        S.$("#proj").textContent = "Choose a project";
        S.$("#cat").textContent = "Category";
        S.$("#link").textContent = "https://";
        for (const s of ["#proj", "#cat", "#link"]) S.$(s).classList.remove("on");
        S.$("#sub").classList.add("off");
        S.$("#mine").style.opacity = "0";
        S.$("#st").className = "mo-pill p";
        S.$("#st").textContent = "Waiting for the AI team";
        S.$("#toast").classList.remove("show");
      }],
      [300, (S) => S.move("#proj", 0.3)],
      [1200, (S) => {
        S.click();
        S.$("#pm").classList.add("open");
      }],
      [1500, (S) => S.move("#sol", 0.3)],
      [2300, (S) => {
        S.$("#sol").classList.add("hi");
        S.click();
      }],
      [2500, (S) => {
        S.$("#pm").classList.remove("open");
        S.$("#sol").classList.remove("hi");
        S.$("#proj").textContent = "Solana";
        S.$("#proj").classList.add("on");
        S.move("#cat", 0.3);
      }],
      [3300, (S) => {
        S.click();
        S.$("#cm").classList.add("open");
      }],
      [3600, (S) => S.move("#exp", 0.3)],
      [4300, (S) => {
        S.$("#exp").classList.add("hi");
        S.click();
      }],
      [4500, (S) => {
        S.$("#cm").classList.remove("open");
        S.$("#exp").classList.remove("hi");
        S.$("#cat").textContent = "Exploit or hack";
        S.$("#cat").classList.add("on");
        S.move("#link", 0.2);
      }],
      [5300, (S) => {
        S.click();
        S.$("#link").classList.add("on");
        S.type("#link", "https://protos.com/latitude-outage-solana", 28);
      }],
      [6700, (S) => {
        S.$("#sub").classList.remove("off");
        S.move("#sub");
      }],
      [7600, (S) => {
        S.click("#sub");
        S.$("#mine").style.opacity = "1";
      }],
      [9200, (S) => {
        S.$("#st").className = "mo-pill v";
        S.$("#st").textContent = "Verified";
        S.$("#toast").classList.add("show");
        S.move("#st", 0.5, 2.2);
      }],
    ],
    cycle: 12500,
  },
  alerts: {
    html: `<div style="display:flex;align-items:center;justify-content:space-between"><div class="mo-lbl">Community alerts</div>
     <svg class="mo-bell" id="bell" viewBox="0 0 24 24" fill="none" stroke="#9a9a9a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg></div>
   <div style="margin-top:14px;border-top:1px solid var(--color-line);position:relative" id="list"></div>`,
    steps: [
      [0, (S) => {
        S.$("#list").innerHTML = "";
      }],
      ...[
        [warn, "Solana", "Possible · Wallets and whales", "DeFiant #209"],
        [warn, "XRP", "Possible · Exchange issue", "DeFiant #86"],
        [down, "Arbitrum", "Possible · Exploit or hack", "DeFiant #76"],
        [down, "Solana", "Possible · Exploit or hack", "DeFiant #90"],
      ].map((a, i): Step => [600 + i * 1700, (S) => {
        const r = document.createElement("div");
        r.className = "mo-row";
        r.style.opacity = "0";
        r.style.transform = "translateY(-10px)";
        r.innerHTML = `<span class="mo-dot" style="background:${a[0]}"></span><span>${a[1]} <span class="mo-lbl" style="margin-left:8px;color:${a[0]}">${a[2]}</span></span><span style="color:var(--color-muted);font-size:12px">${a[3]}</span>`;
        const list = S.$("#list");
        list.prepend(r);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          r.style.opacity = "1";
          r.style.transform = "none";
        }));
        while (list.children.length > 6) list.lastChild?.remove();
        const b = S.$("#bell");
        b.classList.remove("ring");
        void b.getBoundingClientRect();
        b.classList.add("ring");
      }]),
      [7600, (S) => S.move("#list .mo-row", 0.6)],
      [8500, (S) => S.click()],
    ],
    cycle: 11000,
  },
  report: {
    html: `<div class="mo-lbl">Your Pulse Report · Arbitrum</div>
   <div style="display:flex;align-items:baseline;gap:10px;margin-top:12px"><span class="mo-big" id="score">0.0</span><span style="color:var(--color-muted);font-size:14px">/10</span></div>
   <div class="mo-meter" style="margin-top:12px;width:60%"><i id="bar"></i></div>
   <div style="margin-top:16px;font-size:18px;font-weight:300;min-height:27px" id="title"></div>
   <div style="margin-top:6px;color:var(--color-muted);min-height:40px" id="body"></div>
   <div style="margin-top:16px;border-top:1px solid var(--color-line)">
     <div class="mo-row" style="grid-template-columns:1fr auto auto"><span>&ldquo;Fees up, unlocks ahead&rdquo;</span><span class="mo-mono" style="color:var(--color-faint)" id="votes">41</span><span class="mo-btn" id="vote" style="height:30px;padding:0 14px">Vote</span></div>
   </div>`,
    steps: [
      [0, (S) => {
        S.$("#score").textContent = "0.0";
        S.$("#bar").style.width = "0";
        S.$("#title").textContent = "";
        S.$("#body").textContent = "";
        S.$("#votes").textContent = "41";
        const v = S.$("#vote");
        v.textContent = "Vote";
        v.style.background = "";
        v.style.color = "";
      }],
      [500, (S) => {
        S.count("#score", 0, 7.8, 1500, 1);
        S.$("#bar").style.width = "78%";
      }],
      [2200, (S) => S.type("#title", "Real usage, heavy unlocks", 40)],
      [3500, (S) => S.type("#body", "Fees and activity keep rising, but 2.1% of supply unlocks each month into 2027.", 18)],
      [5600, (S) => S.move("#vote")],
      [6600, (S) => {
        S.click("#vote");
        const v = S.$("#vote");
        v.textContent = "Voted ✓";
        v.style.background = "rgba(31,224,122,.12)";
        v.style.color = up;
        S.count("#votes", 41, 42, 400);
      }],
    ],
    cycle: 9500,
  },
  event: {
    html: `<div class="mo-lbl">Next up · Ethereum</div>
   <div style="display:flex;align-items:baseline;gap:12px;margin-top:14px"><span class="mo-big" style="font-size:96px" id="days">9</span><span style="color:var(--color-muted);font-size:22px;font-weight:300" id="unit">days</span></div>
   <div style="margin-top:14px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--color-new)">AMA</div>
   <div style="margin-top:4px;font-size:19px;font-weight:300">Glamsterdam upgrade, ask the core devs</div>
   <div style="margin-top:4px;color:var(--color-muted)">X Spaces · 18:00 UTC</div>
   <div style="margin-top:16px"><span class="mo-btn" id="join">Join ↗</span></div>`,
    steps: [
      [0, (S) => {
        S.$("#days").textContent = "9";
        S.$("#days").style.fontSize = "96px";
        S.$("#unit").style.display = "";
      }],
      ...[8, 7, 6, 5, 4, 3, 2, 1].map((d, i): Step => [700 + i * 420, (S) => {
        S.$("#days").textContent = String(d);
      }]),
      [4400, (S) => {
        S.$("#days").textContent = "Today";
        S.$("#days").style.fontSize = "72px";
        S.$("#unit").style.display = "none";
      }],
      [4900, (S) => S.move("#join")],
      [5900, (S) => S.click("#join")],
    ],
    cycle: 8400,
  },
} satisfies Record<string, Scene>;
export type DemoKind = keyof typeof SCENES;

const CURSOR =
  '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M5 3l14 8-6 1.5L10 19z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';

export function DemoScene({ kind, className = "" }: { kind: DemoKind; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const scene: Scene = SCENES[kind];

  useEffect(() => {
    const st = ref.current;
    if (!st) return;
    const cur = st.querySelector<HTMLElement>(".mo-cursor")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (f: () => void, ms: number) => {
      const t = setTimeout(() => {
        timers.delete(t);
        f();
      }, ms);
      timers.add(t);
    };
    const S: Ctl = {
      $: (sel) => st.querySelector<HTMLElement>(sel)!,
      move: (sel, dx = 0.5, dy = 0.55) => {
        const r = S.$(sel).getBoundingClientRect(), b = st.getBoundingClientRect();
        cur.style.left = `${r.left - b.left + r.width * dx}px`;
        cur.style.top = `${r.top - b.top + r.height * dy}px`;
      },
      click: (sel) => {
        cur.classList.add("click");
        const e = sel ? S.$(sel) : null;
        e?.classList.add("press");
        later(() => {
          cur.classList.remove("click");
          e?.classList.remove("press");
        }, 160);
      },
      type: (sel, text, ms = 45) => {
        const e = S.$(sel);
        if (reduce) {
          e.textContent = text;
          return;
        }
        let i = 0;
        const tick = () => {
          i++;
          e.innerHTML = "";
          e.append(text.slice(0, i));
          if (i < text.length) {
            const c = document.createElement("span");
            c.className = "mo-caret";
            e.append(c);
            later(tick, ms);
          }
        };
        tick();
      },
      count: (sel, from, to, dur, dec = 0) => {
        const e = S.$(sel);
        if (reduce) {
          e.textContent = to.toFixed(dec);
          return;
        }
        const t0 = performance.now();
        const f = (now: number) => {
          const k = Math.min(1, (now - t0) / dur);
          e.textContent = (from + (to - from) * ease(k)).toFixed(dec);
          if (k < 1) requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      },
      data: {},
    };

    if (reduce) {
      for (const [, f] of scene.steps) f(S);
      return () => timers.forEach(clearTimeout);
    }
    let vis = false, t0 = 0, raf = 0;
    const done = new Set<number>();
    const loop = (now: number) => {
      if (vis) {
        if (!t0) t0 = now;
        const t = now - t0;
        scene.steps.forEach(([at, f], i) => {
          if (t >= at && !done.has(i)) {
            done.add(i);
            f(S);
          }
        });
        if (t > scene.cycle) {
          t0 = now;
          done.clear();
        }
      }
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      vis = e.isIntersecting;
      if (!vis) {
        t0 = 0;
        done.clear();
      }
    }, { rootMargin: "80px" });
    io.observe(st);
    raf = requestAnimationFrame(loop);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, [scene]);

  return (
    <div ref={ref} className={`mo-stage ${className}`} aria-hidden="true">
      <div className="mo-in" dangerouslySetInnerHTML={{ __html: scene.html }} />
      <div className="mo-cursor" dangerouslySetInnerHTML={{ __html: CURSOR }} />
    </div>
  );
}
