
/* =========================================
   DUEL ARENA 2.0
   OFFLINE GAME ENGINE
   ========================================= */

"use strict";

const STORAGE_KEY = "duelArenaOfflineV2";
const ENTRY_FEE = 50;
const DAILY_REWARD = 50;
const INITIAL_GAME_POINTS = 100;

const defaultState = {
    username: "Player_01",
    coins: 1000,
    points: 0,
    xp: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    matches: 0,
    inventory: [],
    transactions: [],
    lastDailyReward: null,
    sound: true,
    animations: true
};

let state = loadState();

const demoPlayers = [
    { name: "ShadowKing", xp: 8500, wins: 210 },
    { name: "DarkWolf", xp: 7200, wins: 185 },
    { name: "NightFox", xp: 6100, wins: 160 },
    { name: "GhostX", xp: 4800, wins: 130 },
    { name: "Player_Elite", xp: 3500, wins: 95 }
];

const items = {
    crown: { name: "تاج سلطنتی", price: 250, emoji: "👑" },
    diamond: { name: "الماس آبی", price: 400, emoji: "💎" },
    fire: { name: "افکت آتشین", price: 300, emoji: "🔥" }
};

const coinPackages = {
    300: { coins: 300, price: "۴۰,۰۰۰ تومان" },
    700: { coins: 700, price: "۶۰,۰۰۰ تومان" },
    1000: { coins: 1000, price: "۸۵,۰۰۰ تومان" }
};

const pageNames = {
    home: "صفحه اصلی",
    games: "بازی‌ها",
    leaderboard: "رتبه‌بندی",
    tournaments: "تورنمنت‌ها",
    profile: "پروفایل من",
    store: "فروشگاه",
    wallet: "کیف پول",
    friends: "دوستان",
    settings: "تنظیمات"
};

/* =========================================
   STORAGE
   ========================================= */

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) {
            const parsed = JSON.parse(saved);

            return {
                ...defaultState,
                ...parsed,
                inventory: Array.isArray(parsed.inventory)
                    ? parsed.inventory : [],
                transactions: Array.isArray(parsed.transactions)
                    ? parsed.transactions : []
            };
        }
    } catch (error) {
        console.error("Storage error:", error);
    }

    return { ...defaultState };
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
        console.error("Could not save data:", error);
        showToast("ذخیره اطلاعات امکان‌پذیر نبود.");
    }
}

/* =========================================
   HELPERS
   ========================================= */

function $(id) {
    return document.getElementById(id);
}

function formatNumber(number) {
    return Number(number).toLocaleString("fa-IR");
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function todayKey() {
    const date = new Date();

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function getLevelInfo(xp) {
    let level = 1;
    let remainingXP = Math.max(0, xp);

    while (remainingXP >= level * 500) {
        remainingXP -= level * 500;
        level++;
    }

    const requiredXP = level * 500;

    return {
        level,
        currentXP: remainingXP,
        requiredXP,
        progress: Math.min(
            100,
            (remainingXP / requiredXP) * 100
        )
    };
}

function showToast(message) {
    const toast = $("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2700);
}

function addTransaction(title, amount, description = "") {
    state.transactions.unshift({
        title,
        amount,
        description,
        date: new Date().toLocaleString("fa-IR")
    });

    state.transactions = state.transactions.slice(0, 50);
}

function playSound(frequency = 500) {
    if (!state.sound) return;

    try {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        const context = new AudioContextClass();
        const oscillator = context.createOscillator();
        const gain = context.createGain();

        oscillator.frequency.value = frequency;
        oscillator.type = "sine";

        gain.gain.setValueAtTime(.08, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            .001,
            context.currentTime + .12
        );

        oscillator.connect(gain);
        gain.connect(context.destination);

        oscillator.start();
        oscillator.stop(context.currentTime + .12);

        oscillator.onended = () => context.close();
    } catch (error) {
        console.warn("Sound unavailable:", error);
    }
}

/* =========================================
   PAGE NAVIGATION
   ========================================= */

function openPage(pageId) {
    const target = $(pageId);

    if (!target) return;

    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    target.classList.add("active");

    document.querySelectorAll(".nav-item[data-page]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageId
        );
    });

    $("pageTitle").textContent =
        pageNames[pageId] || "Duel Arena";

    $("sidebar").classList.remove("open");

    if (pageId === "settings") {
        $("usernameInput").value = state.username;
        $("soundToggle").checked = state.sound;
        $("animationToggle").checked = state.animations;
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
        openPage(button.dataset.page);
    });
});

document.querySelectorAll("[data-goto]").forEach(button => {
    button.addEventListener("click", () => {
        openPage(button.dataset.goto);
    });
});

$("mobileMenu").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
});

/* =========================================
   DAILY REWARD
   ========================================= */

function updateDailyButton() {
    const button = $("dailyRewardBtn");

    const claimed = state.lastDailyReward === todayKey();

    button.disabled = claimed;

    button.textContent = claimed
        ? "هدیه امروز دریافت شد ✓"
        : "دریافت ۵۰ سکه";
}

function claimDailyReward() {
    if (state.lastDailyReward === todayKey()) {
        showToast("هدیه امروز رو قبلاً دریافت کردی!");
        return;
    }

    state.coins += DAILY_REWARD;
    state.lastDailyReward = todayKey();

    saveState();
    updateUI();

    playSound(650);
    showToast("۵۰ سکه هدیه روزانه دریافت کردی! 🎁");
}

$("dailyRewardBtn").addEventListener(
    "click",
    claimDailyReward
);

/* =========================================
   UPDATE DASHBOARD
   ========================================= */

function updateUI() {
    const levelInfo = getLevelInfo(state.xp);

    const initial = state.username.charAt(0).toUpperCase();

    $("sidebarUsername").textContent = state.username;
    $("profileUsername").textContent = state.username;

    $("sidebarLevel").textContent = levelInfo.level;
    $("profileLevel").textContent = "LEVEL " + levelInfo.level;

    $("profileAvatar").textContent = initial;
    $("topAvatar").textContent = initial;
    $("sidebarAvatar").textContent = initial;

    $("headerCoins").textContent = formatNumber(state.coins);
    $("homeCoins").textContent = formatNumber(state.coins);
    $("storeCoins").textContent = formatNumber(state.coins);
    $("walletCoins").textContent = formatNumber(state.coins);

    $("headerPoints").textContent = formatNumber(state.points);
    $("homePoints").textContent = formatNumber(state.points);
    $("walletPoints").textContent = formatNumber(state.points);
    $("profilePoints").textContent = formatNumber(state.points);

    $("homeWins").textContent = formatNumber(state.wins);
    $("homeMatches").textContent = formatNumber(state.matches);

    $("profileWins").textContent = formatNumber(state.wins);
    $("profileLosses").textContent = formatNumber(state.losses);
    $("profileDraws").textContent = formatNumber(state.draws);

    const progressText =
        `${formatNumber(levelInfo.currentXP)} / ${formatNumber(levelInfo.requiredXP)} XP`;

    $("profileProgressText").textContent = progressText;

    $("profileProgress").style.width =
        levelInfo.progress + "%";

    updateDailyButton();
    renderLeaderboard();
    renderTransactions();
    updateStoreButtons();
}

/* =========================================
   LEADERBOARD
   ========================================= */

function getLeaderboard() {
    const allPlayers = [
        ...demoPlayers,
        {
            name: state.username,
            xp: state.xp,
            wins: state.wins,
            isMe: true
        }
    ];

    const uniquePlayers = allPlayers.filter(
        (player, index, array) =>
            array.findIndex(p => p.name === player.name) === index
    );

    return uniquePlayers.sort((a, b) => b.xp - a.xp);
}

function renderLeaderboard() {
    const players = getLeaderboard();

    $("leaderboardBody").innerHTML =
        players.map((player, index) => {
            const level = getLevelInfo(player.xp).level;

            let rankClass = "";

            if (index === 0) rankClass = "rank-gold";
            if (index === 1) rankClass = "rank-silver";
            if (index === 2) rankClass = "rank-bronze";

            return `
                <tr>
                    <td class="${rankClass}">#${index + 1}</td>
                    <td>
                        ${escapeHTML(player.name)}
                        ${player.isMe ? "(شما)" : ""}
                    </td>
                    <td>${formatNumber(level)}</td>
                    <td>${formatNumber(player.xp)}</td>
                    <td>${formatNumber(player.wins)}</td>
                </tr>
            `;
        }).join("");

    $("homeLeaderboard").innerHTML =
        players.slice(0, 4).map((player, index) => `
            <div class="leader-row">
                <div class="rank-number">${index + 1}</div>
                <div class="leader-name">
                    ${escapeHTML(player.name)}
                    ${player.isMe ? "(شما)" : ""}
                </div>
                <div class="leader-xp">
                    ${formatNumber(player.xp)} XP
                </div>
            </div>
        `).join("");
}

/* =========================================
   GAME ENTRY
   ========================================= */

const gameNames = {
    rps: "سنگ، کاغذ، قیچی",
    tictactoe: "دوز",
    number: "حدس عدد"
};

function enterGame(game) {
    if (!gameNames[game]) return;

    if (state.coins < ENTRY_FEE) {
        showToast("سکه کافی نداری! اول سکه جمع کن.");
        openPage("store");
        return;
    }

    const confirmed = confirm(
        `ورود به بازی ${gameNames[game]} هزینه ۵۰ سکه دارد.\nآیا وارد بازی می‌شوی؟`
    );

    if (!confirmed) return;

    state.coins -= ENTRY_FEE;

    saveState();
    updateUI();

    playSound(450);

    if (game === "rps") {
        startRPS();
    } else if (game === "tictactoe") {
        startTicTacToe();
    } else if (game === "number") {
        startNumberGame();
    }
}

document.querySelectorAll("[data-game]").forEach(button => {
    button.addEventListener("click", () => {
        enterGame(button.dataset.game);
    });
});

/* =========================================
   GAME MODAL
   ========================================= */

function openGameModal() {
    $("gameModal").classList.add("show");
    document.body.style.overflow = "hidden";
}

function closeGameModal() {
    clearInterval(rpsTimer);
    $("gameModal").classList.remove("show");
    document.body.style.overflow = "";
}

$("closeModal").addEventListener("click", closeGameModal);

$("gameModal").addEventListener("click", event => {
    if (event.target === $("gameModal")) {
        closeGameModal();
    }
});

document.addEventListener("keydown", event => {
    if (
        event.key === "Escape" &&
        $("gameModal").classList.contains("show")
    ) {
        closeGameModal();
    }
});

/* =========================================
   MATCH RESULT
   ========================================= */

function finishMatch(result, rewardPoints = 0) {
    state.matches++;

    if (result === "win") {
        state.wins++;
        state.xp += 30;
    } else if (result === "loss") {
        state.losses++;
        state.xp += 5;
    } else {
        state.draws++;
        state.xp += 10;
    }

    state.points += rewardPoints;

    // Prevent negative main points.
    state.points = Math.max(0, state.points);

    saveState();
    updateUI();
}

/* =========================================
   ROCK PAPER SCISSORS
   10 ROUNDS / 30 SECONDS
   ========================================= */

const moves = {
    rock: {
        name: "سنگ",
        emoji: "✊"
    },
    paper: {
        name: "کاغذ",
        emoji: "✋"
    },
    scissors: {
        name: "قیچی",
        emoji: "✌"
    }
};

let rpsRound = 1;
let rpsPoints = INITIAL_GAME_POINTS;
let rpsWins = 0;
let rpsLosses = 0;
let rpsDraws = 0;
let rpsTime = 30;
let rpsTimer = null;
let rpsLocked = false;

function startRPS() {
    clearInterval(rpsTimer);

    rpsRound = 1;
    rpsPoints = INITIAL_GAME_POINTS;

    rpsWins = 0;
    rpsLosses = 0;
    rpsDraws = 0;

    rpsTime = 30;
    rpsLocked = false;

    openGameModal();
    renderRPS();
}

function renderRPS() {
    clearInterval(rpsTimer);

    rpsTime = 30;
    rpsLocked = false;

    $("gameModalContent").innerHTML = `
        <div class="eyebrow" style="text-align:center">
            DUEL ARENA CHAMPIONSHIP
        </div>

        <h2 class="modal-title">سنگ، کاغذ، قیچی</h2>

        <div class="round-header">
            <div>
                <strong>راند ${rpsRound} از ۱۰</strong>
                <p style="color:#8888a6;margin-top:5px">
                    بازیکن: ${escapeHTML(state.username)}
                </p>
            </div>
            <div class="timer-circle" id="rpsTimer">۳۰</div>
        </div>

        <div class="progress-track">
            <div class="progress-fill"
                style="width:${(rpsRound / 10) * 100}%">
            </div>
        </div>

        <div class="match-score">
            <div>
                <small>امتیاز فعلی مسابقه</small>
                <strong id="rpsPoints">${rpsPoints}</strong>
            </div>
            <div>
                <small>برد</small>
                <strong>${rpsWins}</strong>
            </div>
            <div>
                <small>باخت</small>
                <strong>${rpsLosses}</strong>
            </div>
            <div>
                <small>مساوی</small>
                <strong>${rpsDraws}</strong>
            </div>
        </div>

        <div class="game-versus">
            <div>
                <div style="font-size:38px">👤</div>
                <h3>تو</h3>
                <span>${escapeHTML(state.username)}</span>
            </div>

            <div class="vs-text">VS</div>

            <div>
                <div style="font-size:38px">🤖</div>
                <h3>حریف</h3>
                <span>CPU PLAYER</span>
            </div>
        </div>

        <p class="game-status" id="rpsStatus">
            حرکتت رو قبل از تمام شدن زمان انتخاب کن.
        </p>

        <div class="move-options">
            <button class="move-btn" data-move="rock">
                ✊<small>سنگ</small>
            </button>
            <button class="move-btn" data-move="paper">
                ✋<small>کاغذ</small>
            </button>
            <button class="move-btn" data-move="scissors">
                ✌<small>قیچی</small>
            </button>
        </div>

        <p style="text-align:center;color:#8888a6;font-size:10px">
            برد: ۱۴+ امتیاز | باخت: ۲۰- امتیاز | مساوی: بدون تغییر
        </p>
    `;

    document.querySelectorAll("[data-move]").forEach(button => {
        button.addEventListener("click", () => {
            playRPS(button.dataset.move);
        });
    });

    startRPSTimer();
}

function startRPSTimer() {
    clearInterval(rpsTimer);

    rpsTime = 30;

    rpsTimer = setInterval(() => {
        if (rpsLocked) return;

        rpsTime--;

        const timer = $("rpsTimer");

        if (!timer) {
            clearInterval(rpsTimer);
            return;
        }

        timer.textContent = formatNumber(rpsTime);

        if (rpsTime <= 10) {
            timer.classList.add("danger");
        }

        if (rpsTime <= 0) {
            clearInterval(rpsTimer);
            rpsLocked = true;

            playSound(200);

            finishRPSRound(null, true);
        }
    }, 1000);
}

function getRPSResult(playerMove, cpuMove) {
    if (playerMove === cpuMove) return "draw";

    if (
        (playerMove === "rock" && cpuMove === "scissors") ||
        (playerMove === "paper" && cpuMove === "rock") ||
        (playerMove === "scissors" && cpuMove === "paper")
    ) {
        return "win";
    }

    return "loss";
}

function playRPS(playerMove) {
    if (rpsLocked) return;

    rpsLocked = true;

    clearInterval(rpsTimer);

    const options = Object.keys(moves);

    const cpuMove = options[
        Math.floor(Math.random() * options.length)
    ];

    const result = getRPSResult(playerMove, cpuMove);

    finishRPSRound(result, false, playerMove, cpuMove);
}

function finishRPSRound(result, timeout = false, playerMove = null, cpuMove = null) {
    if (timeout) {
        result = "loss";
    }

    let resultText = "";
    let reward = 0;

    if (result === "win") {
        reward = 14;
        rpsPoints += 14;
        rpsWins++;
        resultText = "تو برنده این راند شدی! 🏆";
        playSound(700);

    } else if (result === "loss") {
        reward = -20;
        rpsPoints -= 20;
        rpsLosses++;
        resultText = timeout
            ? "زمان تمام شد! این راند رو باختی."
            : "حریف برنده این راند شد!";
        playSound(250);

    } else {
        rpsDraws++;
        resultText = "این راند مساوی شد!";
        playSound(500);
    }

    if (rpsPoints < 0) rpsPoints = 0;

    if (timeout) {
        showRPSRoundResult(resultText, reward, null, null);
    } else {
        showRPSRoundResult(resultText, reward, playerMove, cpuMove);
    }

    if (rpsPoints <= 0) {
        setTimeout(() => {
            endRPS(false);
        }, 1300);

        return;
    }

    if (rpsRound >= 10) {
        setTimeout(() => {
            endRPS(true);
        }, 1300);

        return;
    }

    rpsRound++;

    setTimeout(() => {
        if ($("gameModal").classList.contains("show")) {
            renderRPS();
        }
    }, 1500);
}

function showRPSRoundResult(message, reward, playerMove, cpuMove) {
    const status = $("rpsStatus");

    if (!status) return;

    let detail = "";

    if (playerMove && cpuMove) {
        detail = `
            <div style="margin-top:12px">
                انتخاب تو:
                ${moves[playerMove].emoji} ${moves[playerMove].name}
                <br>
                انتخاب حریف:
                ${moves[cpuMove].emoji} ${moves[cpuMove].name}
            </div>
        `;
    }

    const rewardText = reward > 0
        ? `+${reward} امتیاز`
        : reward < 0
            ? `${reward} امتیاز`
            : "بدون تغییر امتیاز";

    status.innerHTML = `
        <strong>${message}</strong>
        ${detail}
        <div class="reward-text">${rewardText}</div>
        <p style="margin-top:8px">امتیاز مسابقه: ${rpsPoints}</p>
    `;

    const points = $("rpsPoints");

    if (points) {
        points.textContent = formatNumber(rpsPoints);
    }

    document.querySelectorAll("[data-move]").forEach(button => {
        button.disabled = true;
    });
}

function endRPS(completed) {
    clearInterval(rpsTimer);

    if (completed) {
        // Transfer remaining match points to the main account.
        state.points += rpsPoints;

        finishMatch(
            rpsWins > rpsLosses
                ? "win"
                : rpsWins < rpsLosses
                    ? "loss"
                    : "draw"
        );

        // finishMatch adds statistics and XP.
        // Match points were already transferred.
        saveState();
        updateUI();

        $("gameModalContent").innerHTML = `
            <div class="result-message">
                <div style="font-size:55px">🏆</div>
                <h2>مسابقه به پایان رسید!</h2>
                <p>تو هر ۱۰ راند رو به پایان رسوندی.</p>
                <p>بردها: ${rpsWins}</p>
                <p>باخت‌ها: ${rpsLosses}</p>
                <p>مساوی‌ها: ${rpsDraws}</p>
                <div class="reward-text">
                    ${formatNumber(rpsPoints)} امتیاز به حساب اصلی اضافه شد!
                </div>
            </div>
            <button class="primary-btn play-again" id="rpsAgain">
                بازی دوباره (۵۰ سکه)
            </button>
            <button class="secondary-btn play-again" id="rpsClose">
                خروج
            </button>
        `;

    } else {
        // No points transfer when the player loses all match points.
        finishMatch("loss", 0);

        $("gameModalContent").innerHTML = `
            <div class="result-message">
                <div style="font-size:55px">⚔️</div>
                <h2>امتیاز مسابقه تمام شد!</h2>
                <p>این بار نتونستی مسابقه رو کامل کنی.</p>
                <p>بردها: ${rpsWins}</p>
                <p>باخت‌ها: ${rpsLosses}</p>
                <div class="reward-text">
                    برای ورود دوباره باید ۵۰ سکه پرداخت کنی.
                </div>
            </div>
            <button class="primary-btn play-again" id="rpsAgain">
                تلاش دوباره (۵۰ سکه)
            </button>
            <button class="secondary-btn play-again" id="rpsClose">
                خروج
            </button>
        `;
    }

    $("rpsAgain").addEventListener("click", () => {
        closeGameModal();
        enterGame("rps");
    });

    $("rpsClose").addEventListener("click", closeGameModal);
}

/* =========================================
   TIC TAC TOE
   ========================================= */

let tttBoard = [];
let tttFinished = false;

function startTicTacToe() {
    tttBoard = Array(9).fill("");
    tttFinished = false;

    openGameModal();
    renderTicTacToe();
}

function renderTicTacToe() {
    $("gameModalContent").innerHTML = `
        <div class="eyebrow" style="text-align:center">
            STRATEGY GAME
        </div>

        <h2 class="modal-title">بازی دوز</h2>

        <p class="game-status" id="tttStatus">
            تو X هستی. حرکتت رو انتخاب کن.
        </p>

        <div class="ttt-board">
            ${tttBoard.map((cell, index) => `
                <button class="ttt-cell"
                    data-cell="${index}"
                    ${cell || tttFinished ? "disabled" : ""}>
                    ${cell}
                </button>
            `).join("")}
        </div>

        <button class="primary-btn play-again" id="tttRestart">
            شروع دوباره
        </button>

        <button class="secondary-btn play-again" id="tttExit">
            خروج
        </button>
    `;

    document.querySelectorAll("[data-cell]").forEach(button => {
        button.addEventListener("click", () => {
            playerTTTMove(Number(button.dataset.cell));
        });
    });

    $("tttRestart").addEventListener("click", startTicTacToe);
    $("tttExit").addEventListener("click", closeGameModal);
}

function checkTTTWinner(board) {
    const lines = [
        [0,1,2], [3,4,5], [6,7,8],
        [0,3,6], [1,4,7], [2,5,8],
        [0,4,8], [2,4,6]
    ];

    for (const [a,b,c] of lines) {
        if (
            board[a] &&
            board[a] === board[b] &&
            board[a] === board[c]
        ) {
            return board[a];
        }
    }

    if (board.every(cell => cell !== "")) {
        return "draw";
    }

    return null;
}

function playerTTTMove(index) {
    if (tttFinished || tttBoard[index]) return;

    tttBoard[index] = "X";

    let winner = checkTTTWinner(tttBoard);

    if (winner) {
        finishTTT(winner);
        return;
    }

    const available = tttBoard
        .map((cell, index) => cell === "" ? index : -1)
        .filter(index => index !== -1);

    if (available.length) {
        const cpuChoice = available[
            Math.floor(Math.random() * available.length)
        ];

        tttBoard[cpuChoice] = "O";
    }

    winner = checkTTTWinner(tttBoard);

    if (winner) {
        finishTTT(winner);
        return;
    }

    renderTicTacToe();
}

function finishTTT(winner) {
    tttFinished = true;

    let result;
    let message;
    let points = 0;

    if (winner === "X") {
        result = "win";
        points = 14;
        message = "تبریک! تو برنده شدی!";
    } else if (winner === "O") {
        result = "loss";
        points = -20;
        message = "کامپیوتر برنده شد!";
    } else {
        result = "draw";
        message = "بازی مساوی شد!";
    }

    finishMatch(result, points);

    renderTicTacToe();

    $("tttStatus").textContent =
        message + " امتیاز: " +
        (points > 0 ? "+" : "") + points;

    playSound(winner === "X" ? 700 : 300);
}

/* =========================================
   NUMBER GUESS GAME
   ========================================= */

let secretNumber = 0;
let numberAttempts = 0;
let numberFinished = false;

function startNumberGame() {
    secretNumber = Math.floor(Math.random() * 20) + 1;
    numberAttempts = 5;
    numberFinished = false;

    openGameModal();
    renderNumberGame();
}

function renderNumberGame(message = "یک عدد بین ۱ تا ۲۰ حدس بزن.") {
    $("gameModalContent").innerHTML = `
        <div class="eyebrow" style="text-align:center">NUMBER CHALLENGE</div>

        <h2 class="modal-title">حدس عدد</h2>

        <p class="game-status" id="numberStatus">${message}</p>

        <div class="number-input">
            <input type="number" id="numberGuess"
                min="1" max="20"
                placeholder="عدد مورد نظر">

            <button class="primary-btn" id="guessButton">
                ثبت حدس
            </button>
        </div>

        <p class="game-status">
            فرصت‌های باقی‌مانده:
            <strong>${numberAttempts}</strong>
        </p>

        <button class="secondary-btn play-again" id="numberExit">
            خروج
        </button>
    `;

    $("guessButton").addEventListener("click", submitGuess);

    $("numberGuess").addEventListener("keydown", event => {
        if (event.key === "Enter") submitGuess();
    });

    $("numberExit").addEventListener("click", closeGameModal);
}

function submitGuess() {
    if (numberFinished) return;

    const input = $("numberGuess");
    const guess = Number(input.value);

    if (!Number.isInteger(guess) || guess < 1 || guess > 20) {
        showToast("یک عدد صحیح بین ۱ تا ۲۰ وارد کن.");
        return;
    }

    numberAttempts--;

    if (guess === secretNumber) {
        numberFinished = true;

        finishMatch("win", 14);

        $("gameModalContent").innerHTML = `
            <div class="result-message">
                <div style="font-size:50px">🎉</div>
                <h2>آفرین! عدد رو پیدا کردی.</h2>
                <p>عدد مخفی ${secretNumber} بود.</p>
                <div class="reward-text">۱۴ امتیاز دریافت کردی!</div>
            </div>
            <button class="primary-btn play-again" id="numberAgain">
                بازی دوباره (۵۰ سکه)
            </button>
            <button class="secondary-btn play-again" id="numberClose">
                خروج
            </button>
        `;

        $("numberAgain").addEventListener("click", () => {
            closeGameModal();
            enterGame("number");
        });

        $("numberClose").addEventListener("click", closeGameModal);

        return;
    }

    if (numberAttempts <= 0) {
        numberFinished = true;

        finishMatch("loss", -20);

        $("gameModalContent").innerHTML = `
            <div class="result-message">
                <div style="font-size:50px">😕</div>
                <h2>فرصت‌ها تموم شد!</h2>
                <p>عدد مخفی ${secretNumber} بود.</p>
                <div class="reward-text">۲۰ امتیاز از دست دادی.</div>
            </div>
            <button class="primary-btn play-again" id="numberAgain">
                تلاش دوباره (۵۰ سکه)
            </button>
            <button class="secondary-btn play-again" id="numberClose">
                خروج
            </button>
        `;

        $("numberAgain").addEventListener("click", () => {
            closeGameModal();
            enterGame("number");
        });

        $("numberClose").addEventListener("click", closeGameModal);

        return;
    }

    const hint = guess < secretNumber
        ? "عدد مخفی بزرگ‌تره!"
        : "عدد مخفی کوچک‌تره!";

    renderNumberGame(hint);
}

/* =========================================
   STORE
   ========================================= */

function buyItem(itemId) {
    const item = items[itemId];

    if (!item) return;

    if (state.inventory.includes(itemId)) {
        showToast("این آیتم رو قبلاً خریدی!");
        return;
    }

    if (state.coins < item.price) {
        showToast("موجودی سکه‌هات کافی نیست!");
        return;
    }

    state.coins -= item.price;
    state.inventory.push(itemId);

    addTransaction(
        "خرید " + item.name,
        -item.price,
        "خرید آیتم ظاهری"
    );

    saveState();
    updateUI();

    playSound(650);
    showToast("آیتم با موفقیت خریداری شد!");
}

function buyCoinPack(packId) {
    const pack = coinPackages[packId];

    if (!pack) return;

    const confirmed = confirm(
        `خرید آزمایشی بسته ${formatNumber(pack.coins)} سکه با قیمت ${pack.price}؟\n\nدر این نسخه هیچ پرداخت واقعی انجام نمی‌شود.`
    );

    if (!confirmed) return;

    state.coins += pack.coins;

    addTransaction(
        `بسته ${pack.coins} سکه`,
        pack.coins,
        "خرید آزمایشی بدون پرداخت واقعی"
    );

    saveState();
    updateUI();

    showToast("سکه‌های آزمایشی به حسابت اضافه شدند! 🪙");
}

document.querySelectorAll("[data-item]").forEach(button => {
    button.addEventListener("click", () => {
        buyItem(button.dataset.item);
    });
});

document.querySelectorAll("[data-pack]").forEach(button => {
    button.addEventListener("click", () => {
        buyCoinPack(button.dataset.pack);
    });
});

function updateStoreButtons() {
    document.querySelectorAll("[data-item]").forEach(button => {
        const itemId = button.dataset.item;
        const owned = state.inventory.includes(itemId);

        button.textContent = owned
            ? "خریداری شده ✓"
            : "خرید";

        button.disabled = owned;
    });
}

/* =========================================
   WALLET
   ========================================= */

function renderTransactions() {
    const list = $("transactionList");

    if (!state.transactions.length) {
        list.innerHTML = `
            <p class="empty-message">
                هنوز خریدی ثبت نشده است.
            </p>
        `;
        return;
    }

    list.innerHTML = state.transactions.map(transaction => `
        <div class="transaction-row">
            <div>
                <strong>${escapeHTML(transaction.title)}</strong>
                <div style="color:#77778f;font-size:10px;margin-top:6px">
                    ${escapeHTML(transaction.date)}
                </div>
                <div style="color:#77778f;font-size:9px;margin-top:3px">
                    ${escapeHTML(transaction.description || "")}
                </div>
            </div>

            <strong class="${transaction.amount >= 0
                ? "transaction-positive" : ""}">
                ${transaction.amount > 0 ? "+" : ""}
                ${formatNumber(transaction.amount)} 🪙
            </strong>
        </div>
    `).join("");
}

$("calculateConversion").addEventListener("click", calculateConversion);

function calculateConversion() {
    const amount = Number($("convertAmount").value);

    if (
        !Number.isInteger(amount) ||
        amount < 100 ||
        amount % 100 !== 0
    ) {
        showToast("مقدار امتیاز باید مضربی از ۱۰۰ باشد.");
        return;
    }

    const result = amount / 100 * 5000;

    $("conversionResult").textContent =
        formatNumber(result) + " تومان";
}

document.querySelectorAll("[data-wallet]").forEach(button => {
    button.addEventListener("click", () => {
        const action = button.dataset.wallet;

        if (action === "deposit") {
            openPage("store");
            showToast("برای افزایش موجودی وارد فروشگاه شو.");
        }

        if (action === "withdraw") {
            showToast("برداشت واقعی در نسخه آنلاین پیاده‌سازی می‌شود.");
        }

        if (action === "convert") {
            $("convertAmount").focus();
            $("convertAmount").scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

            showToast("مقدار امتیاز رو وارد کن و محاسبه رو بزن.");
        }
    });
});

/* =========================================
   USER SETTINGS
   ========================================= */

$("saveUsername").addEventListener("click", () => {
    const newName = $("usernameInput").value.trim();

    if (newName.length < 3) {
        showToast("نام کاربری باید حداقل ۳ کاراکتر باشد.");
        return;
    }

    if (newName.length > 18) {
        showToast("نام کاربری نباید بیشتر از ۱۸ کاراکتر باشد.");
        return;
    }

    state.username = newName;

    saveState();
    updateUI();

    showToast("نام کاربری تغییر کرد!");
});

$("soundToggle").addEventListener("change", event => {
    state.sound = event.target.checked;
    saveState();
    showToast("تنظیمات صدا ذخیره شد.");
});

$("animationToggle").addEventListener("change", event => {
    state.animations = event.target.checked;

    document.body.style.setProperty(
        "--animation-duration",
        state.animations ? ".3s" : "0s"
    );

    saveState();
    showToast("تنظیمات انیمیشن ذخیره شد.");
});

$("resetData").addEventListener("click", () => {
    const confirmed = confirm(
        "تمام سکه‌ها، امتیازها، خریدها و اطلاعات آزمایشی پاک شوند؟"
    );

    if (!confirmed) return;

    clearInterval(rpsTimer);

    state = { ...defaultState };

    saveState();
    updateUI();

    $("usernameInput").value = state.username;

    showToast("اطلاعات آزمایشی بازنشانی شد.");
});

/* =========================================
   INITIALIZATION
   ========================================= */

function initializeApp() {
    updateUI();

    $("usernameInput").value = state.username;

    $("soundToggle").checked = state.sound;
    $("animationToggle").checked = state.animations;

    console.log("DUEL ARENA OFFLINE V2.0 READY");
}

initializeApp();
