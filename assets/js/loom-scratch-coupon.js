/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║         LOOM INDICA — SCRATCH COUPON SYSTEM v2.0                ║
 * ║  Drop this script just before </body> in your HTML pages        ║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 * NEW RULES (v2):
 *  ✅ Shows to ANY visitor who is NOT logged in
 *  ✅ Pops up automatically up to 3 times per session if dismissed
 *      — 1st popup : after FIRST_DELAY  (18s after page load)
 *      — 2nd popup : after RETRY_DELAY  (60s after 1st dismiss)
 *      — 3rd popup : after RETRY_DELAY2 (90s after 2nd dismiss) — "last chance" mode
 *  ✅ Closing without scratching → counts as a dismiss, schedules next popup
 *  ✅ Once scratched → sets localStorage flag, NEVER shows again on any visit
 *  ✅ If user logs in mid-session, any pending popups are cancelled
 *
 * INTEGRATION:
 *  <script src="../assets/js/loom-scratch-coupon.js"></script>
 *
 * MANUAL / TESTING:
 *  LoomScratchCoupon.show()   — force show immediately
 *  LoomScratchCoupon.reset()  — clear the "scratched" flag (for testing)
 */

(function () {
  "use strict";

  /* ─── CONFIG ──────────────────────────────────────────────────── */
  const CONFIG = {
    FIRST_DELAY:  18 * 1000,   // 18s  — first auto-popup after page load
    RETRY_DELAY:  60 * 1000,   // 60s  — re-popup after 1st dismiss
    RETRY_DELAY2: 90 * 1000,   // 90s  — re-popup after 2nd dismiss ("last chance")
    MAX_POPS: 3,                // max popups per session if never scratched
    SCRATCH_KEY: "loom_scratch_done",   // localStorage: permanently scratched
    scratchThreshold: 0.45,    // 45% cleared → auto reveal
  };

  /* ─── SESSION STATE ───────────────────────────────────────────── */
  let sessionPops = 0;       // how many times shown this session
  let pendingTimer = null;   // handle for next scheduled popup
  let coupon = null;         // the coupon picked at session start (stays same all session)

  /* ─── HELPERS ─────────────────────────────────────────────────── */
  function isLoggedIn() {
    return !!(
      localStorage.getItem("loom_auth_token") ||
      localStorage.getItem("loom_user") ||
      sessionStorage.getItem("loom_auth_token")
    );
  }

  function hasScratched() {
    return localStorage.getItem(CONFIG.SCRATCH_KEY) === "1";
  }

  function markScratched() {
    localStorage.setItem(CONFIG.SCRATCH_KEY, "1");
  }

  function pickCoupon() {
    const pct = Math.floor(Math.random() * 6) + 5; // 5–10
    return { pct, code: `LOOM${pct}` };
  }

  function cancelPending() {
    if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; }
  }

  /* ─── SCHEDULE LOGIC ──────────────────────────────────────────── */
  /**
   * Called when user dismisses (closes) the popup without scratching.
   * Schedules next popup if we haven't hit MAX_POPS yet.
   */
  function onDismissed() {
    if (hasScratched()) return;
    if (isLoggedIn()) return;
    if (sessionPops >= CONFIG.MAX_POPS) return;

    const delay = sessionPops === 1 ? CONFIG.RETRY_DELAY : CONFIG.RETRY_DELAY2;
    pendingTimer = setTimeout(() => showPopup(), delay);
  }

  /* ─── CSS ─────────────────────────────────────────────────────── */
  function injectStyles() {
    if (document.getElementById("loom-scratch-styles")) return;
    const s = document.createElement("style");
    s.id = "loom-scratch-styles";
    s.textContent = `
      /* overlay */
      #lsc-overlay {
        position:fixed;inset:0;
        background:rgba(20,10,40,0.74);
        backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);
        z-index:99990;
        display:flex;align-items:center;justify-content:center;
        animation:lscFadeIn .45s ease forwards;
        font-family:'DM Sans','Segoe UI',sans-serif;
      }
      @keyframes lscFadeIn{from{opacity:0}to{opacity:1}}
      #lsc-overlay.lsc-out{animation:lscFadeOut .35s ease forwards}
      @keyframes lscFadeOut{from{opacity:1}to{opacity:0}}

      /* card */
      #lsc-card {
        position:relative;
        width:360px;max-width:92vw;
        background:linear-gradient(148deg,#1e1140 0%,#3D2B6B 55%,#4e3080 100%);
        border-radius:26px;
        box-shadow:
          0 0 0 1.5px rgba(212,160,23,.35),
          0 32px 80px rgba(0,0,0,.6),
          0 0 70px rgba(212,160,23,.13);
        padding-bottom:26px;
        animation:lscCardIn .55s cubic-bezier(.34,1.56,.64,1) forwards;
        overflow:hidden;
      }
      @keyframes lscCardIn{
        from{transform:scale(.55) translateY(70px);opacity:0}
        to{transform:scale(1) translateY(0);opacity:1}
      }

      /* badge for 2nd/3rd popup */
      #lsc-urgency {
        position:absolute;top:0;left:0;right:0;
        text-align:center;
        background:linear-gradient(90deg,#B85C38,#d4621e);
        color:#fff;font-size:11px;font-weight:700;
        letter-spacing:.09em;text-transform:uppercase;
        padding:6px 0;
        display:none;
      }
      #lsc-urgency.show{display:block}

      /* corner ornaments */
      .lsc-c{position:absolute;width:30px;height:30px;border-color:rgba(212,160,23,.38);border-style:solid}
      .lsc-c-tl{top:36px;left:10px;border-width:2px 0 0 2px;border-radius:4px 0 0 0}
      .lsc-c-tr{top:36px;right:10px;border-width:2px 2px 0 0;border-radius:0 4px 0 0}
      .lsc-c-bl{bottom:10px;left:10px;border-width:0 0 2px 2px;border-radius:0 0 0 4px}
      .lsc-c-br{bottom:10px;right:10px;border-width:0 2px 2px 0;border-radius:0 0 4px 0}

      /* close */
      #lsc-close {
        position:absolute;top:40px;right:13px;
        width:28px;height:28px;border-radius:50%;
        background:rgba(255,255,255,.11);border:none;
        color:rgba(255,255,255,.65);font-size:17px;line-height:1;
        cursor:pointer;display:flex;align-items:center;justify-content:center;
        transition:background .2s,color .2s;z-index:10;
      }
      #lsc-close:hover{background:rgba(255,255,255,.22);color:#fff}

      /* header */
      #lsc-header{text-align:center;padding:26px 24px 10px}
      #lsc-icon{font-size:40px;display:block;margin-bottom:5px;animation:lscBounce 1.9s ease-in-out infinite}
      @keyframes lscBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
      #lsc-title{
        font-family:'Cormorant Garamond','Playfair Display',Georgia,serif;
        font-size:1.52rem;font-weight:700;color:#D4A017;
        letter-spacing:.02em;line-height:1.2;margin-bottom:4px;
      }
      #lsc-sub{font-size:12px;color:rgba(255,255,255,.55);letter-spacing:.05em;text-transform:uppercase}

      /* pop counter dots */
      #lsc-dots{
        display:flex;gap:5px;justify-content:center;margin-top:6px;
      }
      .lsc-dot{
        width:6px;height:6px;border-radius:50%;
        background:rgba(255,255,255,.18);transition:background .3s;
      }
      .lsc-dot.active{background:#D4A017}

      /* scratch zone */
      #lsc-scratch-wrap{
        position:relative;margin:14px 20px 0;border-radius:16px;overflow:hidden;
        box-shadow:0 0 0 2px rgba(212,160,23,.42),0 8px 28px rgba(0,0,0,.38);
        cursor:crosshair;user-select:none;-webkit-user-select:none;
      }
      #lsc-prize{
        width:100%;height:140px;
        background:linear-gradient(135deg,#fff9ee 0%,#fdf3d0 50%,#fae8a0 100%);
        display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;
      }
      #lsc-pct{
        font-family:'Cormorant Garamond',Georgia,serif;
        font-size:3.7rem;font-weight:700;color:#3D2B6B;line-height:1;letter-spacing:-.02em;
      }
      #lsc-plabel{font-size:11px;font-weight:600;color:#8a6a00;letter-spacing:.13em;text-transform:uppercase}
      #lsc-pcode{
        font-size:13px;font-weight:700;color:#3D2B6B;
        background:rgba(61,43,107,.1);border-radius:6px;
        padding:2px 10px;letter-spacing:.08em;margin-top:2px;
      }
      #lsc-canvas{position:absolute;inset:0;border-radius:16px;touch-action:none}

      /* progress */
      #lsc-prog{height:3px;background:rgba(212,160,23,.16);margin:7px 20px 0;border-radius:99px;overflow:hidden}
      #lsc-fill{height:100%;width:0%;background:linear-gradient(90deg,#D4A017,#f0bf3a);border-radius:99px;transition:width .1s}

      /* hint */
      #lsc-hint{
        text-align:center;margin-top:8px;font-size:12px;
        color:rgba(255,255,255,.42);letter-spacing:.03em;
        display:flex;align-items:center;justify-content:center;gap:5px;
        transition:opacity .4s;
      }
      #lsc-hint.hide{opacity:0;pointer-events:none}
      .lsc-finger{animation:lscWiggle 1s ease-in-out infinite}
      @keyframes lscWiggle{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}

      /* revealed */
      #lsc-revealed{
        display:none;flex-direction:column;align-items:center;
        padding:20px 22px 4px;gap:9px;
      }
      #lsc-revealed.show{
        display:flex;
        animation:lscPop .5s cubic-bezier(.34,1.56,.64,1) forwards;
      }
      @keyframes lscPop{from{transform:scale(.8);opacity:0}to{transform:scale(1);opacity:1}}
      #lsc-win-msg{
        font-family:'Cormorant Garamond',Georgia,serif;
        font-size:1.2rem;font-weight:700;color:#D4A017;text-align:center;
      }
      #lsc-code-box{
        background:rgba(212,160,23,.12);
        border:2px dashed rgba(212,160,23,.52);
        border-radius:12px;padding:10px 22px;
        display:flex;align-items:center;gap:10px;
        cursor:pointer;transition:background .2s,border-color .2s;
      }
      #lsc-code-box:hover{background:rgba(212,160,23,.22);border-color:#D4A017}
      #lsc-code-text{
        font-family:'DM Mono','Courier New',monospace;
        font-size:1.42rem;font-weight:700;color:#fff;letter-spacing:.13em;
      }
      #lsc-copy-ic{font-size:18px;color:rgba(255,255,255,.5)}
      #lsc-copy-tip{font-size:11px;color:rgba(255,255,255,.38);margin-top:-4px;letter-spacing:.03em}
      #lsc-shop-btn{
        margin-top:3px;
        background:linear-gradient(135deg,#D4A017,#f0bf3a);
        color:#2a1b52;border:none;border-radius:10px;padding:11px 26px;
        font-family:'DM Sans',sans-serif;font-size:13.5px;font-weight:700;
        letter-spacing:.04em;cursor:pointer;
        transition:transform .15s,box-shadow .15s;
        box-shadow:0 4px 16px rgba(212,160,23,.33);
      }
      #lsc-shop-btn:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(212,160,23,.44)}
      #lsc-expiry{font-size:10.5px;color:rgba(255,255,255,.3);letter-spacing:.04em}

      /* footer */
      #lsc-foot{
        text-align:center;font-size:9.5px;color:rgba(255,255,255,.2);
        padding:14px 0 0;letter-spacing:.06em;text-transform:uppercase;
      }

      /* confetti canvas */
      #lsc-confetti{position:fixed;inset:0;pointer-events:none;z-index:99999}
    `;
    document.head.appendChild(s);
  }

  /* ─── CONFETTI ────────────────────────────────────────────────── */
  function launchConfetti() {
    const cv = document.createElement("canvas");
    cv.id = "lsc-confetti";
    cv.width = window.innerWidth; cv.height = window.innerHeight;
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    const cols = ["#D4A017","#F0BF3A","#3D2B6B","#B85C38","#fff","#fae8a0","#c084fc"];
    const pts = Array.from({length:120},()=>({
      x:Math.random()*cv.width, y:-20-Math.random()*120,
      r:Math.random()*7+3, col:cols[Math.floor(Math.random()*cols.length)],
      spd:Math.random()*3.5+1.5, ang:Math.random()*Math.PI*2,
      spin:(Math.random()-.5)*.14, drift:(Math.random()-.5)*1.3,
      isRect:Math.random()>.45, w:Math.random()*10+4, h:Math.random()*5+2,
    }));
    let f=0;
    (function draw(){
      ctx.clearRect(0,0,cv.width,cv.height);
      pts.forEach(p=>{
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.ang);
        ctx.fillStyle=p.col;ctx.globalAlpha=Math.max(0,1-f/170);
        if(p.isRect)ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);
        else{ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();}
        ctx.restore();
        p.y+=p.spd;p.x+=p.drift;p.ang+=p.spin;
      });
      f++;
      if(f<190)requestAnimationFrame(draw);else cv.remove();
    })();
  }

  /* ─── SCRATCH CANVAS ──────────────────────────────────────────── */
  function initCanvas(canvas, onProgress) {
    const ctx = canvas.getContext("2d");
    const W=canvas.width, H=canvas.height;

    // draw scratch surface
    const g=ctx.createLinearGradient(0,0,W,H);
    g.addColorStop(0,"#3D2B6B");g.addColorStop(.45,"#5A4090");g.addColorStop(1,"#2a1b52");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);

    // weave dots texture
    ctx.fillStyle="rgba(212,160,23,0.17)";
    for(let i=0;i<W;i+=12)for(let j=0;j<H;j+=12){ctx.beginPath();ctx.arc(i,j,1.4,0,Math.PI*2);ctx.fill();}

    // text
    ctx.font="bold 14.5px 'DM Sans',sans-serif";
    ctx.fillStyle="rgba(212,160,23,0.6)";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText("✦  SCRATCH HERE  ✦",W/2,H/2-10);
    ctx.font="12px 'DM Sans',sans-serif";
    ctx.fillStyle="rgba(255,255,255,0.38)";
    ctx.fillText("Your exclusive gift awaits",W/2,H/2+14);

    ctx.globalCompositeOperation="destination-out";
    let painting=false;

    function pos(e){
      const r=canvas.getBoundingClientRect();
      const sx=W/r.width,sy=H/r.height;
      if(e.touches)return{x:(e.touches[0].clientX-r.left)*sx,y:(e.touches[0].clientY-r.top)*sy};
      return{x:(e.clientX-r.left)*sx,y:(e.clientY-r.top)*sy};
    }
    function scratch(e){
      if(!painting)return;e.preventDefault();
      const{x,y}=pos(e);
      ctx.beginPath();ctx.arc(x,y,29,0,Math.PI*2);ctx.fill();
      const d=ctx.getImageData(0,0,W,H);let c=0;
      for(let i=3;i<d.data.length;i+=4)if(d.data[i]===0)c++;
      onProgress(c/(W*H));
    }
    canvas.addEventListener("mousedown",e=>{painting=true;scratch(e)});
    canvas.addEventListener("mousemove",scratch);
    canvas.addEventListener("mouseup",()=>painting=false);
    canvas.addEventListener("mouseleave",()=>painting=false);
    canvas.addEventListener("touchstart",e=>{painting=true;scratch(e)},{passive:false});
    canvas.addEventListener("touchmove",scratch,{passive:false});
    canvas.addEventListener("touchend",()=>painting=false);
  }

  /* ─── COPY TOAST ──────────────────────────────────────────────── */
  function copyCode(code){
    const doCopy=()=>{
      document.querySelectorAll(".lsc-toast").forEach(t=>t.remove());
      const t=document.createElement("div");
      t.className="lsc-toast";
      t.textContent=`✓ ${code} copied!`;
      Object.assign(t.style,{
        position:"fixed",bottom:"24px",left:"50%",transform:"translateX(-50%)",
        background:"#2a9b55",color:"#fff",padding:"10px 22px",borderRadius:"8px",
        fontFamily:"'DM Sans',sans-serif",fontSize:"14px",fontWeight:"600",
        zIndex:"999999",boxShadow:"0 4px 20px rgba(0,0,0,.28)",
        whiteSpace:"nowrap",animation:"lscFadeIn .3s ease",
      });
      document.body.appendChild(t);
      setTimeout(()=>t.remove(),2600);
    };
    if(navigator.clipboard){navigator.clipboard.writeText(code).then(doCopy).catch(doCopy);}
    else{
      const ta=document.createElement("textarea");
      ta.value=code;Object.assign(ta.style,{position:"fixed",opacity:"0"});
      document.body.appendChild(ta);ta.select();
      try{document.execCommand("copy");}catch(e){}
      ta.remove();doCopy();
    }
  }

  /* ─── CLOSE OVERLAY ───────────────────────────────────────────── */
  function closeOverlay(overlay, scratched) {
    overlay.classList.add("lsc-out");
    setTimeout(()=>overlay.remove(), 380);
    if (!scratched) onDismissed();  // schedule re-popup
  }

  /* ─── REVEAL ──────────────────────────────────────────────────── */
  function revealPrize(canvas, revealedEl) {
    let a=1;const ctx=canvas.getContext("2d");
    (function fade(){
      ctx.globalCompositeOperation="destination-out";
      ctx.fillStyle="rgba(0,0,0,0.07)";ctx.fillRect(0,0,canvas.width,canvas.height);
      a-=.07;if(a>0)requestAnimationFrame(fade);
      else{
        canvas.style.opacity="0";canvas.style.transition="opacity .3s";
        revealedEl.classList.add("show");
        document.getElementById("lsc-fill").style.width="100%";
        launchConfetti();
        markScratched();
        cancelPending(); // no more popups ever
      }
    })();
  }

  /* ─── BUILD UI ────────────────────────────────────────────────── */
  function showPopup() {
    if (hasScratched()) return;
    if (isLoggedIn()) return;
    if (sessionPops >= CONFIG.MAX_POPS) return;

    // remove stale overlay if any
    const old = document.getElementById("lsc-overlay");
    if (old) old.remove();

    injectStyles();
    if (!coupon) coupon = pickCoupon();

    sessionPops++;
    const isUrgent  = sessionPops === 2;
    const isLastChance = sessionPops === 3;

    const urgencyText = isLastChance
      ? "⚡ Last Chance — Offer Disappears After This!"
      : "⏰ Don't Miss Out — Claim Your Discount!";

    const overlay = document.createElement("div");
    overlay.id = "lsc-overlay";
    overlay.innerHTML = `
      <div id="lsc-card">
        <!-- urgency banner (2nd & 3rd pop) -->
        <div id="lsc-urgency" class="${(isUrgent||isLastChance)?'show':''}">${urgencyText}</div>

        <!-- corner ornaments -->
        <div class="lsc-c lsc-c-tl"></div><div class="lsc-c lsc-c-tr"></div>
        <div class="lsc-c lsc-c-bl"></div><div class="lsc-c lsc-c-br"></div>

        <!-- close -->
        <button id="lsc-close" aria-label="Close">✕</button>

        <!-- header -->
        <div id="lsc-header">
          <span id="lsc-icon">${isLastChance ? "⏳" : "🎁"}</span>
          <div id="lsc-title">${isLastChance ? "Last Chance Gift!" : "You've got a gift!"}</div>
          <div id="lsc-sub">New customer exclusive · Scratch to reveal</div>
          <!-- popup attempt dots -->
          <div id="lsc-dots">
            ${Array.from({length:CONFIG.MAX_POPS},(_,i)=>`<div class="lsc-dot${i<sessionPops?' active':''}"></div>`).join("")}
          </div>
        </div>

        <!-- scratch area -->
        <div id="lsc-scratch-wrap">
          <div id="lsc-prize">
            <div id="lsc-pct">${coupon.pct}%</div>
            <div id="lsc-plabel">Off your first order</div>
            <div id="lsc-pcode">${coupon.code}</div>
          </div>
          <canvas id="lsc-canvas" width="320" height="140"></canvas>
        </div>

        <!-- progress -->
        <div id="lsc-prog"><div id="lsc-fill"></div></div>

        <!-- hint -->
        <div id="lsc-hint">
          <span class="lsc-finger">👆</span>Scratch the card to reveal your discount
        </div>

        <!-- revealed (hidden until scratched) -->
        <div id="lsc-revealed">
          <div id="lsc-win-msg">🎉 Congratulations! You won:</div>
          <div id="lsc-code-box" title="Tap to copy">
            <span id="lsc-code-text">${coupon.code}</span>
            <span id="lsc-copy-ic">⎘</span>
          </div>
          <div id="lsc-copy-tip">Tap to copy · Applies at checkout</div>
          <button id="lsc-shop-btn">Shop Now &amp; Save ${coupon.pct}%</button>
          <div id="lsc-expiry">Valid for 48 hours · Single use · New users only</div>
        </div>

        <!-- footer -->
        <div id="lsc-foot">Loom Indica · Handwoven Indian Clothing</div>
      </div>`;

    document.body.appendChild(overlay);

    // init scratch
    const canvas = document.getElementById("lsc-canvas");
    const fill   = document.getElementById("lsc-fill");
    const hint   = document.getElementById("lsc-hint");
    const revDiv = document.getElementById("lsc-revealed");
    let done = false;

    initCanvas(canvas, pct => {
      fill.style.width = Math.min(100, Math.round(pct*100)) + "%";
      if (pct > 0.08) hint.classList.add("hide");
      if (!done && pct >= CONFIG.scratchThreshold) {
        done = true;
        revealPrize(canvas, revDiv);
      }
    });

    // close btn
    document.getElementById("lsc-close").addEventListener("click", () => closeOverlay(overlay, done));
    overlay.addEventListener("click", e => { if(e.target===overlay) closeOverlay(overlay, done); });

    // copy + shop
    document.getElementById("lsc-code-box").addEventListener("click", () => copyCode(coupon.code));
    document.getElementById("lsc-shop-btn").addEventListener("click", () => {
      copyCode(coupon.code);
      closeOverlay(overlay, true); // treat as done
      setTimeout(() => { window.location.href="shop.html"; }, 350);
    });

    // keyboard
    function escHandler(e){
      if(e.key==="Escape"){ closeOverlay(overlay, done); document.removeEventListener("keydown",escHandler); }
    }
    document.addEventListener("keydown", escHandler);
  }

  /* ─── INIT ────────────────────────────────────────────────────── */
  function init() {
    if (hasScratched()) return;      // scratched before → never show
    if (isLoggedIn()) return;        // logged in → skip

    // Schedule first popup
    pendingTimer = setTimeout(() => showPopup(), CONFIG.FIRST_DELAY);

    // If user logs in mid-session, cancel all pending popups
    window.addEventListener("loom:login", cancelPending);
    window.addEventListener("loom:auth", cancelPending);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  /* ─── PUBLIC API ──────────────────────────────────────────────── */
  window.LoomScratchCoupon = {
    show:  () => { sessionPops = Math.max(0, sessionPops - 1); showPopup(); },
    reset: () => { localStorage.removeItem(CONFIG.SCRATCH_KEY); sessionPops = 0; coupon = null; },
  };

})();