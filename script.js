/* jigsaw on single canvas (3x3) + preview 20s + attempts + highlight wrong pieces Requires file level1.jpeg in same folder. */

const startBtn = document.getElementById("startBtn");
const startScreen = document.getElementById("startScreen");
const imageView = document.getElementById("imageView");
const puzzleView = document.getElementById("puzzleView");
const previewCanvas = document.getElementById("previewCanvas");
const gameCanvas = document.getElementById("gameCanvas");

// Fix: this id in your HTML is "countdown"
const countdownEl = document.getElementById("countdown");
const attemptsEl = document.getElementById("attempts");
const puzzleTimerEl = document.getElementById("puzzle-timer");
const finishBtn = document.getElementById("finishBtn");
const dialog = document.getElementById("dialog");
const dialogTitle = document.getElementById("dialogTitle");
const dialogMsg = document.getElementById("dialogMsg");
const skipBtn = document.getElementById("skipBtn");

const PREVIEW_SECONDS = 20;
const PUZZLE_SECONDS = 90;
const INITIAL_ATTEMPTS = 3;

let currentLevel = 1; // <--- أضفت متغير لتتبع رقم المستوى الحالي

let previewTimer = null;
let previewCount = PREVIEW_SECONDS;
let puzzleTimer = null;
let puzzleCount = PUZZLE_SECONDS;
let attempts = INITIAL_ATTEMPTS;
if (attemptsEl) attemptsEl.textContent = attempts;

// contexts
const ctxPreview = previewCanvas ? previewCanvas.getContext("2d") : null;
const ctx = gameCanvas ? gameCanvas.getContext("2d") : null;

// Level config
let gridSize = 3;
let canvasW = gameCanvas ? gameCanvas.width : 720;
let canvasH = gameCanvas ? gameCanvas.height : 480;
let pieceW = Math.floor(canvasW / gridSize);
let pieceH = Math.floor(canvasH / gridSize);

// knobs arrays
let horizKnobs = [];
let vertKnobs = [];

// pieces state
let pieces = [];
let dragging = null;
let mouse = {x:0,y:0};
let previewDrawn = false;


document.addEventListener('touchstart', function(e) {
    if (e.target.tagName === 'CANVAS') {
        e.preventDefault();
    }
}, { passive: false });

document.addEventListener('touchmove', function(e) {
    if (e.target.tagName === 'CANVAS') {
        e.preventDefault();
    }
}, { passive: false });


function loadPreviewImage(src) {
    return new Promise((resolve, reject) => {
        if (!ctxPreview) return reject(new Error("preview canvas missing"));

        const img = new Image();
        img.src = src;
        img.onload = () => {
            const w = previewCanvas.width;
            const h = previewCanvas.height;

            ctxPreview.clearRect(0, 0, w, h);

            // الصورة تملى الكانفاس زي object-fit: cover
            const scale = Math.max(w / img.width, h / img.height);
            const displayWidth = img.width * scale;
            const displayHeight = img.height * scale;
            const dx = (w - displayWidth) / 2;
            const dy = (h - displayHeight) / 2;

            // نرسم الصورة بحيث تملى الكانفاس كله بدون فراغات
            ctxPreview.drawImage(img, dx, dy, displayWidth, displayHeight);

            // نحن الآن نرسم لاحقًا من previewCanvas نفسه (مش من ملف وسيط)
            previewDrawn = true;
            resolve();
        };

        img.onerror = (e) => reject(e);
    });
}


function generateKnobs(rows, cols) {
    horizKnobs = Array.from({ length: rows + 1 }, () => Array(cols).fill(0));
    vertKnobs = Array.from({ length: rows }, () => Array(cols + 1).fill(0));
    
    for (let r = 0; r <= rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (r === 0 || r === rows) {
                horizKnobs[r][c] = 0;
            } else {
                horizKnobs[r][c] = -horizKnobs[r - 1][c] || (Math.random() < 0.5 ? 1 : -1);
            }
        }
    }
    
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c <= cols; c++) {
            if (c === 0 || c === cols) {
                vertKnobs[r][c] = 0;
            } else {
                vertKnobs[r][c] = -vertKnobs[r][c - 1] || (Math.random() < 0.5 ? 1 : -1);
            }
        }
    }
}


function createPiecePath(w, h, top, right, bottom, left, knobSizeRatio = 0.22) {
    const p = new Path2D();
    const k = Math.min(w,h) * knobSizeRatio;
    
    p.moveTo(0,0);
    
    if (top === 0) {
        p.lineTo(w, 0);
    } else {
        const midX = w/2;
        const len = w/3;
        p.lineTo(midX - len/2, 0);
        const dir = top;
        p.bezierCurveTo(midX - len/6, 0, midX - k, 0 - dir*k, midX, 0 - dir*k);
        p.bezierCurveTo(midX + k, 0 - dir*k, midX + len/6, 0, midX + len/2, 0);
        p.lineTo(w, 0);
    }
    
    if (right === 0) {
        p.lineTo(w, h);
    } else {
        const midY = h/2;
        const len = h/3;
        const dir = right;
        p.lineTo(w, midY - len/2);
        p.bezierCurveTo(w, midY - len/6, w + dir*k, midY - k, w + dir*k, midY);
        p.bezierCurveTo(w + dir*k, midY + k, w, midY + len/6, w, midY + len/2);
        p.lineTo(w, h);
    }
    
    if (bottom === 0) {
        p.lineTo(0, h);
    } else {
        const midX = w/2;
        const len = w/3;
        const dir = bottom;
        p.lineTo(midX + len/2, h);
        p.bezierCurveTo(midX + len/6, h, midX + k, h + dir*k, midX, h + dir*k);
        p.bezierCurveTo(midX - k, h + dir*k, midX - len/6, h, midX - len/2, h);
        p.lineTo(0, h);
    }
    
    if (left === 0) {
        p.closePath();
    } else {
        const midY = h/2;
        const len = h/3;
        const dir = left;
        p.lineTo(0, midY + len/2);
        p.bezierCurveTo(0, midY + len/6, 0 - dir*k, midY + k, 0 - dir*k, midY);
        p.bezierCurveTo(0 - dir*k, midY - k, 0, midY - len/6, 0, midY - len/2);
        p.closePath();
    }
    
    return p;
}


function buildPieces(rows) {
    pieces = [];
    generateKnobs(rows, rows);
    let all = [];
    
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < rows; c++) {
            const top = horizKnobs[r][c] || 0;
            const bottom = horizKnobs[r+1][c] || 0;
            const left = vertKnobs[r][c] || 0;
            const right = vertKnobs[r][c+1] || 0;
            
            const path = createPiecePath(pieceW, pieceH, top, right, bottom, left, 0.18);
            all.push({ r, c, correctIndex: r*rows + c, currentIndex: null, path, top, right, bottom, left });
        }
    }
    
    all.sort(() => Math.random() - 0.5);
    
    all.forEach((p, idx) => {
        p.currentIndex = idx;
        p.slotX = (idx % rows) * pieceW;
        p.slotY = Math.floor(idx / rows) * pieceH;
        pieces.push(p);
    });
}

function renderAll(highlightWrong=false) {
    if (!ctx) return;
    
    ctx.clearRect(0,0,canvasW,canvasH);
    
    if (previewDrawn && previewCanvas) {
        // رسم مصدر الصورة مباشرة من الـ previewCanvas لضمان التطابق مع القطع
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.drawImage(previewCanvas, 0, 0, canvasW, canvasH);
        ctx.restore();
    } else {
        ctx.fillStyle = "#111";
        ctx.fillRect(0,0,canvasW,canvasH);
    }
    
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(0,0,canvasW,canvasH);
    
    for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        if (dragging && dragging.piece === p) continue;
        drawPieceAtSlot(p, p.slotX, p.slotY, highlightWrong);
    }
    
    if (dragging) {
        const p = dragging.piece;
        const drawX = mouse.x - dragging.offsetX;
        const drawY = mouse.y - dragging.offsetY;
        drawPieceFloating(p, drawX, drawY);
    }
}


function drawPieceAtSlot(piece, topLeftX, topLeftY, highlightWrong = false) {
    if (!ctx || !previewCanvas) return;
    
    ctx.save();
    ctx.translate(topLeftX, topLeftY);
    
    const gradient = ctx.createLinearGradient(0, 0, pieceW, pieceH);
    gradient.addColorStop(0, "rgba(0,0,0,0.15)");
    gradient.addColorStop(0.5, "rgba(255,255,255,0.03)");
    gradient.addColorStop(1, "rgba(0,0,0,0.15)");
    
    ctx.beginPath();
    ctx.clip(piece.path);
    
    // draw from previewCanvas (so pieces match what user saw)
    const sx = piece.c * pieceW;
    const sy = piece.r * pieceH;
    ctx.drawImage(
        previewCanvas,
        sx - 0.5, sy - 0.5, pieceW + 1, pieceH + 1,
        -0.5, -0.5, pieceW + 1, pieceH + 1
    );
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, pieceW, pieceH);
    ctx.restore();
    
    ctx.save();
    ctx.translate(topLeftX, topLeftY);
    ctx.shadowColor = "rgba(0,0,0,0.4)";
    ctx.shadowBlur = 4;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#111";
    ctx.stroke(piece.path);
    ctx.restore();
    
    // إضافة الإطار الأحمر للقطع الخاطئة
    if (highlightWrong && !isPieceInCorrectSlot(piece)) {
        ctx.save();
        ctx.translate(topLeftX, topLeftY);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(255,0,0,0.8)";
        ctx.shadowColor = "rgba(255,0,0,0.5)";
        ctx.shadowBlur = 10;
        ctx.stroke(piece.path);
        ctx.restore();
    }
}


function drawPieceFloating(piece, x, y) {
    if (!ctx || !previewCanvas) return;
    
    const scale = dragging?.scale || 1.0;
    const centerX = pieceW / 2;
    const centerY = pieceH / 2;
    
    ctx.save();
    ctx.translate(x + centerX, y + centerY);
    ctx.scale(scale, scale);
    ctx.translate(-centerX, -centerY);
    
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    
    ctx.beginPath();
    ctx.clip(piece.path);
    
    const sx = piece.c * pieceW;
    const sy = piece.r * pieceH;
    ctx.drawImage(
        previewCanvas,
        sx - 0.5, sy - 0.5, pieceW + 1, pieceH + 1,
        -0.5, -0.5, pieceW + 1, pieceH + 1
    );
    
    const gradient = ctx.createLinearGradient(0, 0, pieceW, pieceH);
    gradient.addColorStop(0, "rgba(255,255,255,0.05)");
    gradient.addColorStop(0.5, "rgba(0,0,0,0.05)");
    gradient.addColorStop(1, "rgba(0,0,0,0.2)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, pieceW, pieceH);
    ctx.restore();
    
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#111";
    ctx.stroke(piece.path);
    ctx.restore();
}


function handlePieceDrop() {
    if (!dragging) return;
    
    const targetIdx = getSlotIndexAt(mouse.x, mouse.y);
    const draggedPiece = dragging.piece;
    const correctX = (draggedPiece.correctIndex % gridSize) * pieceW;
    const correctY = Math.floor(draggedPiece.correctIndex / gridSize) * pieceH;
    const currentX = mouse.x - dragging.offsetX;
    const currentY = mouse.y - dragging.offsetY;
    const distance = Math.hypot(currentX - correctX, currentY - correctY);
    
    if (distance < 30) {
        const correctIdx = draggedPiece.correctIndex;
        const targetPiece = pieces.find(p => p.currentIndex === correctIdx);
        if (targetPiece && targetPiece !== draggedPiece) {
            const steps = 8;
            let step = 0;
            const startX = currentX;
            const startY = currentY;
            
            const snapAnim = setInterval(() => {
                step++;
                const t = step / steps;
                draggedPiece.slotX = startX + (correctX - startX) * t;
                draggedPiece.slotY = startY + (correctY - startY) * t;
                renderAll(false);
                if (step >= steps) {
                    clearInterval(snapAnim);
                    swapPieces(draggedPiece, targetPiece);
                    renderAll(false);
                }
            }, 20);
        }
    } else if (targetIdx !== null) {
        const targetPiece = pieces.find(p => p.currentIndex === targetIdx);
        if (targetPiece && targetPiece !== draggedPiece) {
            swapPieces(draggedPiece, targetPiece);
        }
    }
    
    pieces.forEach(p => {
        p.slotX = (p.currentIndex % gridSize) * pieceW;
        p.slotY = Math.floor(p.currentIndex / gridSize) * pieceH;
    });
    
    dragging = null;
    renderAll(false);
}


function findPieceAt(x,y) {
    if (!ctx) return null;
    
    for (let i = pieces.length -1; i >=0; i--) {
        const p = pieces[i];
        if (dragging && dragging.piece === p) continue;
        
        const slotX = p.slotX;
        const slotY = p.slotY;
        ctx.save();
        ctx.translate(slotX, slotY);
        const isInside = ctx.isPointInPath(p.path, x - slotX, y - slotY);
        ctx.restore();
        if (isInside) return p;
    }
    return null;
}

function getSlotIndexAt(x,y, rows=gridSize) {
    if (x < 0 || x >= canvasW || y < 0 || y >= canvasH) return null;
    const col = Math.floor(x / pieceW);
    const row = Math.floor(y / pieceH);
    return row * rows + col;
}

function getPieceBySlotIndex(idx) {
    return pieces.find(p => p.currentIndex === idx);
}

function isPieceInCorrectSlot(piece) {
    return piece.currentIndex === piece.correctIndex;
}

function swapPieces(a, b) {
    const tempIdx = a.currentIndex;
    a.currentIndex = b.currentIndex;
    b.currentIndex = tempIdx;
    
    a.slotX = (a.currentIndex % gridSize) * pieceW;
    a.slotY = Math.floor(a.currentIndex / gridSize) * pieceH;
    b.slotX = (b.currentIndex % gridSize) * pieceW;
    b.slotY = Math.floor(b.currentIndex / gridSize) * pieceH;
}

function checkFinish() {
    return pieces.every(p => p.currentIndex === p.correctIndex);
}


if (finishBtn) {
    finishBtn.addEventListener("click", () => {
        if (finishBtn.classList.contains("disabled")) return;
        
        const ok = checkFinish();
        console.log("Checking finish:", ok); // للتأكد من عمل الدالة
        
        if (ok) {
            // ✅ الحل صحيح
            const levelMatch = document.querySelector("#levelTitle")?.textContent.match(/\d+/);
            const currentLevel = levelMatch ? parseInt(levelMatch[0]) : 1;
            const nextLevel = currentLevel + 1;
            
            if (nextLevel <= 40) { // الحد الأقصى 40 مستوى
                showDialog("🌟 برافو ينجم!", "جاهز للي جي؟");
                
                setTimeout(() => {
                    hideDialog();
                    attempts = INITIAL_ATTEMPTS;
                    if (attemptsEl) attemptsEl.textContent = attempts;
                    
                    // نبدأ المستوى التالي
                    const nextImageSrc = `level${nextLevel}.jpeg`;
                    previewDrawn = false; // نعيد تحميل الصورة الجديدة
                    startGameFlow(nextLevel);
                }, 5000);
            } else {
                showDialog("🎉 مبروك!", "أكملت كل المستويات! 🏆");
                setTimeout(() => resetToStart(true), 5000);
            }
        } else {
            // ❌ الحل خطأ
            showDialog("❌ غلط يمعلم", "حاول تاني");
            renderAll(true); // إظهار القطع الخاطئة
            
            setTimeout(() => {
                hideDialog();
                attempts = Math.max(0, attempts - 1);
                if (attemptsEl) attemptsEl.textContent = attempts;
                
                if (attempts <= 0) {
                    showDialog("😔", "خلصت المحاولات!");
                    setTimeout(() => resetToStart(true), 2000);
                } else {
                    // إعادة عرض نفس المستوى
                    drawPreviewAndStart();
                }
            }, 4000);
        }
    });
}

// skip button handler
if (skipBtn) {
    skipBtn.addEventListener("click", () => {
        clearInterval(previewTimer);
        skipBtn.style.display = "none";
        startPuzzlePhase();
    });
}

function highlightWrongFor10s() {
    renderAll(true);
    setTimeout(() => {
        renderAll(false);
    }, 10000);
}

// preview countdown and start puzzle
function drawPreviewAndStart() {
    if (imageView) imageView.classList.remove("hidden");
    if (puzzleView) puzzleView.classList.add("hidden");
    if (startScreen) startScreen.classList.add("hidden");
    
    previewCount = PREVIEW_SECONDS;
    if (countdownEl) countdownEl.textContent = previewCount;
    
    clearInterval(previewTimer);
    
    // ✨ نظهر زر Skip فقط خلال وقت العرض
    if (skipBtn) skipBtn.style.display = "block";
    
    previewTimer = setInterval(() => {
        previewCount--;
        if (countdownEl) countdownEl.textContent = previewCount;
        
        if (previewCount <= 0) {
            clearInterval(previewTimer);
            // ✨ نخفي زر Skip عند انتهاء وقت العرض
            if (skipBtn) skipBtn.style.display = "none";
            startPuzzlePhase();
        }
    }, 1000);
}

function startPuzzlePhase() {
    if (imageView) imageView.classList.add("hidden");
    if (puzzleView) puzzleView.classList.remove("hidden");
    if (skipBtn) skipBtn.style.display = "none";
    
    buildPieces(gridSize);
    pieces.forEach((p, idx) => {
        p.currentIndex = idx;
        p.slotX = (idx % gridSize) * pieceW;
        p.slotY = Math.floor(idx / gridSize) * pieceH;
    });
    
    if (finishBtn) finishBtn.classList.remove("disabled");
    startPuzzleTimer();
    renderAll(false);
}


function startPuzzleTimer() {
    clearInterval(puzzleTimer);

    // زمن البازل يعتمد على المستوى: من المستوى 4 فصاعدًا نستخدم 120 ثانية
    puzzleCount = (currentLevel >= 4) ? 120 : PUZZLE_SECONDS;

    if (puzzleTimerEl) puzzleTimerEl.textContent = puzzleCount;

    puzzleTimer = setInterval(() => {
        puzzleCount--;
        if (puzzleTimerEl) puzzleTimerEl.textContent = puzzleCount;

        if (puzzleCount <= 0) {
            clearInterval(puzzleTimer);
            // خصم محاولة
            attempts = Math.max(0, attempts - 1);
            if (attemptsEl) attemptsEl.textContent = attempts;

            // عرض الرسالة المطلوبة لمدة 4 ثوانٍ ثم إعادة تشغيل نفس المستوى
            showDialog("⏰ وقتك خلص", "حاول تاني بسرعه");
            setTimeout(() => {
                hideDialog();
                if (attempts <= 0) {
                    resetToStart(true);
                } else {
                    // إعادة تشغيل المستوى الحالي (يعيد تحميل الصورة ويبدأ العرض التمهيدي)
                    startGameFlow(currentLevel);
                }
            }, 4000);
        }
    }, 1000);
}

if (gameCanvas) {
    gameCanvas.addEventListener("pointerdown", (e) => {
        const rect = gameCanvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
        
        const hitExpand = Math.max(8, Math.min(20, Math.floor(Math.min(pieceW, pieceH) * 0.1)));
        const p = pieces.find(piece => {
            const slotX = piece.slotX - hitExpand;
            const slotY = piece.slotY - hitExpand;
            const slotW = pieceW + hitExpand * 2;
            const slotH = pieceH + hitExpand * 2;
            return mouse.x >= slotX && mouse.x <= slotX + slotW && 
                   mouse.y >= slotY && mouse.y <= slotY + slotH;
        });
        
        if (!p) return;
        
        dragging = {
            piece: p,
            offsetX: mouse.x - p.slotX,
            offsetY: mouse.y - p.slotY,
            scale: 1.12,
        };
        
        const idx = pieces.indexOf(p);
        if (idx > -1) {
            pieces.splice(idx, 1);
            pieces.push(p);
        }
        
        gameCanvas.setPointerCapture(e.pointerId);
        renderAll(false);
    });
    
    gameCanvas.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const rect = gameCanvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
        renderAll(false);
    });
    
    gameCanvas.addEventListener("pointerup", (e) => {
        if (!dragging) return;
        const rect = gameCanvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
        
        handlePieceDrop();
    });
    
    gameCanvas.addEventListener("pointercancel", () => {
        dragging = null;
        renderAll(false);
    });
}

if (gameCanvas) {
    gameCanvas.addEventListener("touchstart", (e) => {
        e.preventDefault();
        const touch = e.touches[0];
        const rect = gameCanvas.getBoundingClientRect();
        
        const scaleX = gameCanvas.width / rect.width;
        const scaleY = gameCanvas.height / rect.height;
        
        mouse.x = (touch.clientX - rect.left) * scaleX;
        mouse.y = (touch.clientY - rect.top) * scaleY;
        
        const hitExpand = Math.max(8, Math.min(20, Math.floor(Math.min(pieceW, pieceH) * 0.1)));
        const p = pieces.find(piece => {
            const slotX = piece.slotX - hitExpand;
            const slotY = piece.slotY - hitExpand;
            const slotW = pieceW + hitExpand * 2;
            const slotH = pieceH + hitExpand * 2;
            return mouse.x >= slotX && mouse.x <= slotX + slotW && 
                   mouse.y >= slotY && mouse.y <= slotY + slotH;
        });
        
        if (p) {
            dragging = {
                piece: p,
                offsetX: mouse.x - p.slotX,
                offsetY: mouse.y - p.slotY,
                scale: 1.12,
                startX: mouse.x,
                startY: mouse.y,
                isTouch: true
            };
            
            const idx = pieces.indexOf(p);
            if (idx > -1) {
                pieces.splice(idx, 1);
                pieces.push(p);
            }
            renderAll(false);
        }
    });
    
    gameCanvas.addEventListener("touchmove", (e) => {
        if (!dragging) return;
        e.preventDefault();
        const touch = e.touches[0];
        const rect = gameCanvas.getBoundingClientRect();
        
        const scaleX = gameCanvas.width / rect.width;
        const scaleY = gameCanvas.height / rect.height;
        
        mouse.x = (touch.clientX - rect.left) * scaleX;
        mouse.y = (touch.clientY - rect.top) * scaleY;
        renderAll(false);
    });
    
    gameCanvas.addEventListener("touchend", (e) => {
        if (!dragging) return;
        e.preventDefault();
        
        handlePieceDrop();
    });
    
    gameCanvas.addEventListener("touchcancel", (e) => {
        if (!dragging) return;
        e.preventDefault();
        dragging = null;
        renderAll(false);
    });
}

// تعديل دالة showDialog لتظهر بشكل صحيح
function showDialog(title, msg) {
    if (dialogTitle && dialogMsg && dialog) {
        dialogTitle.textContent = title;
        dialogMsg.innerHTML = msg.replace(/\n/g, "<br/>");
        dialog.classList.remove("hidden");
        dialog.style.display = "flex";
        dialog.style.zIndex = "9999"; // تأكد من ظهور النافذة فوق كل شيء
        
        dialog.style.opacity = "0";
        requestAnimationFrame(() => {
            dialog.style.opacity = "1";
        });
    }
}

// تعديل دالة hideDialog
function hideDialog() {
    if (dialog) {
        dialog.style.opacity = "0";
        setTimeout(() => {
            dialog.classList.add("hidden");
            dialog.style.display = "none";
        }, 300);
    }
}

function resetToStart(full = false) {
    clearInterval(previewTimer);
    clearInterval(puzzleTimer);
    hideDialog();
    
    if (full) attempts = INITIAL_ATTEMPTS;
    if (attemptsEl) attemptsEl.textContent = attempts;
    previewCount = PREVIEW_SECONDS;
    
    if (imageView) imageView.classList.add("hidden");
    if (puzzleView) puzzleView.classList.add("hidden");
    if (startScreen) startScreen.classList.remove("hidden");
    
    pieces = [];
    if (finishBtn) finishBtn.classList.add("disabled");
}

// تعديل دالة startGameFlow لتدعم المستويات 1-40 بشكل متسلسل
async function startGameFlow(levelNum = 1) {
    try {
        // تنسيق اسم الملف ليكون level1.jpeg, level2.jpeg, etc.
        const imageSrc = `level${levelNum}.jpeg`;
        await loadPreviewImage(imageSrc);

        // تتبع المستوى الحالي
        currentLevel = levelNum; // <--- احفظ المستوى الحالي هنا

        // تحديث عناوين المستوى
        const imageTitle = document.querySelector("#imageView h2");
        const puzzleTitle = document.querySelector("#puzzleView h2");
        
        // إضافة ايموجي مختلف لكل 5 مستويات
        const emojis = ["🔆", "🔥", "⚡", "🌙", "🌟", "💫", "✨", "🎯"];
        const emoji = emojis[Math.floor((levelNum - 1) / 5) % emojis.length];
        
        // تحديث نص المستوى (المستوى 1, المستوى 2, الخ)
        const levelText = `${emoji} ركّز في الصورة - المستوى ${levelNum}`;
        if (imageTitle) imageTitle.textContent = levelText;
        if (puzzleTitle) puzzleTitle.textContent = levelText.replace("ركّز في الصورة - ", "");
        
        // تعديل صعوبة البازل:
        // المستويات 1-3 => 3x3
        // من المستوى 4 فصاعدًا => n x n (مثال: المستوى 4 => 4x4, المستوى 5 => 5x5, ... حتى 40)
        if (levelNum <= 3) {
            gridSize = 3;
        } else {
            gridSize = Math.min(levelNum, 40); // حد أقصى 40 كما طلبت
        }
        // تأكد من أن الحجم منطقي
        gridSize = Math.max(3, gridSize);

        // إعادة حساب أحجام القطع بناءً على gridSize الجديد
        pieceW = Math.floor(canvasW / gridSize);
        pieceH = Math.floor(canvasH / gridSize);

        drawPreviewAndStart();
    } catch (err) {
        console.error("Error loading preview image:", err);
        alert(`⚠️ خطأ في تحميل المستوى ${levelNum}. تأكد من وجود الملف level${levelNum}.jpeg`);
    }
}

// تحديث دالة start button لتبدأ من المستوى 1
if (startBtn) {
    startBtn.addEventListener("click", () => {
        startGameFlow(1); // دائماً نبدأ من المستوى 1
    });
}

// ==== Visual feed + cinematic intro init (لا تحذف أي كود آخر) ====
function initVisualFeed(opts = {}) {
  if (document.querySelector('.visual-feed')) return; // لا تكرر الإنشاء

  const body = document.body;

  const vf = document.createElement('div');
  vf.className = 'visual-feed';
  vf.innerHTML = `
    <div class="ambient-gradient"></div>
    <div class="scanlines"></div>
    <div class="flare"></div>
  `;
  body.appendChild(vf);

  const card = document.createElement('div');
  card.className = 'intro-card';
  card.innerHTML = `
  `;
  body.appendChild(card);

  // ضع التاريخ/الوقت بصيغة عربية بسيطة
  const ts = document.getElementById('introTimestamp');
  const now = new Date();
  try {
    ts.textContent = now.toLocaleString('ar-EG', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  } catch (e) {
    ts.textContent = now.toLocaleString();
  }

  // إظهار الأنيميشن ثم الاختفاء تلقائياً
  requestAnimationFrame(() => {
    vf.classList.add('active');
    card.classList.add('show');
  });

  // مدة الظهور الافتراضية 4.5s ثم تخفي التدريجي
  const visibleMs = (typeof opts.duration === 'number') ? opts.duration : 4500;
  setTimeout(() => {
    card.classList.remove('show');
    card.classList.add('hide');
    vf.classList.add('hide');
    // ازالة العناصر بعد انتهاء الانيميشن لتفادي التداخل
    setTimeout(() => {
      vf.remove();
      card.remove();
    }, 600);
  }, visibleMs);
}

// استدعاء تلقائي عند تحميل الصفحة (أو يمكنك استدعاؤها قبل بدء كل مستوى)
// استدعيها فقط بعد تحميل DOM
window.addEventListener('load', () => {
  // تقدر تمرر { duration: 5000 } لتغيير طول الIntro
  initVisualFeed({ duration: 4500 });
});

window.addEventListener("load", () => {

  const intro = document.getElementById("nyxIntro");
  setTimeout(() => {
    if (intro) intro.style.opacity = "0";
  }, 6500);
  setTimeout(() => {
    if (intro) intro.style.display = "none";
  }, 7500);

  setTimeout(() => {
    
    const streak = document.createElement("div");
    streak.className = "golden-streak";
    document.body.appendChild(streak);
    setTimeout(() => streak.remove(), 2300);

    
    setTimeout(() => {
      const flash = document.createElement("div");
      flash.className = "flash-effect";
      document.body.appendChild(flash);
      setTimeout(() => flash.remove(), 600);
    }, 2500);

  
    setTimeout(() => {
      for (let i = 0; i < 35; i++) {
        const particle = document.createElement("div");
        particle.className = "particle";
        particle.style.left = `${window.innerWidth / 2}px`;
        particle.style.top = `${window.innerHeight / 2}px`;
        particle.style.setProperty("--moveX", `${(Math.random() - 0.5) * 500}px`);
        particle.style.setProperty("--moveY", `${(Math.random() - 0.5) * 400}px`);
        particle.style.animationDelay = `${Math.random() * 0.8}s`;
        document.body.appendChild(particle);
        setTimeout(() => particle.remove(), 4500);
      }
    }, 3000);
  }, 4200);
});

// ☀️ إضافة الشعاع السماوي الذهبي للخلفية
const goldBeam = document.createElement("div");
goldBeam.className = "gold-light-beam";
document.body.appendChild(goldBeam);
document.addEventListener("mousemove", (e) => {
  const x = (e.clientX / window.innerWidth) * 100;
  const y = (e.clientY / window.innerHeight) * 100;
  const dist = document.getElementById("distortion");
  if (dist) dist.style.setProperty("--x", `${x}%`);
  if (dist) dist.style.setProperty("--y", `${y}%`);
});
window.addEventListener("load", () => {
  const intro = document.getElementById("nyxIntro");
  const afterIntro = document.getElementById("afterIntroFeed");

  // بعد 7 ثواني من الانترو يبدأ الإنتقال التدريجي
  setTimeout(() => {
    if (!intro || !afterIntro) return;

    // ✨ تأثير الاختفاء التدريجي للانترو
    intro.style.transition = "opacity 2.5s ease-in-out";
    intro.style.opacity = "0";

    // بعد ما يختفي الانترو نهائيًا
    setTimeout(() => {
      intro.style.display = "none";

      // 💀 تفعيل واجهة ما بعد الانترو (النار + الشرار)
      afterIntro.classList.add("active");

      // 🔥 توليد الشرارات
      const createSpark = () => {
        const spark = document.createElement("div");
        spark.className = "spark";
        spark.style.left = `${Math.random() * 100}%`;
        spark.style.top = `${60 + Math.random() * 30}%`;
        spark.style.setProperty("--moveX", `${Math.random() * 200 - 100}px`);
        spark.style.setProperty("--moveY", `${-200 - Math.random() * 100}px`);
        spark.style.animationDelay = `${Math.random() * 2}s`;
        afterIntro.appendChild(spark);
        setTimeout(() => spark.remove(), 3000);
      };

      // توليد شرارات عشوائية
      setInterval(() => {
        if (document.hidden) return;
        for (let i = 0; i < 3; i++) createSpark();
      }, 900);

      // ⚡ فلاش ذهبي عند الانتقال
      const flash = document.createElement("div");
      flash.className = "flash-effect";
      document.body.appendChild(flash);
      setTimeout(() => flash.remove(), 1000);

      // 👁️ تأثير عيون بتفتح وسط النار
      const eyes = document.createElement("div");
      eyes.className = "nyx-eyes";
      eyes.innerHTML = "<div class='eye left'></div><div class='eye right'></div>";
      document.body.appendChild(eyes);
      setTimeout(() => eyes.remove(), 4000);

    }, 2500); // بعد انتهاء تدرج الاختفاء
  }, 7000); // بعد 7 ثواني من تحميل الصفحة
});
// بعد ما تظهر العيون — نضيف الطاقة و الانفجار
setTimeout(() => {
  const energyPulse = document.createElement("div");
  energyPulse.className = "energy-pulse";
  document.body.appendChild(energyPulse);

  // دوائر الطاقة حوالين المركز
  for (let i = 0; i < 3; i++) {
    const ring = document.createElement("div");
    ring.className = "energy-ring";
    document.body.appendChild(ring);
  }

  // انفجار شرارات حواليها
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  for (let i = 0; i < 25; i++) {
    const spark = document.createElement("div");
    spark.className = "spark-burst";
    spark.style.left = `${cx}px`;
    spark.style.top = `${cy}px`;
    spark.style.setProperty("--x", `${Math.random() * 600 - 300}px`);
    spark.style.setProperty("--y", `${Math.random() * 400 - 200}px`);
    document.body.appendChild(spark);
    setTimeout(() => spark.remove(), 1500);
  }

}, 9000); // بعد ظهور العيون بحوالي 2 ثانية