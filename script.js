// CONFIGURATIONS & GAME VARIABLES
const frame = document.getElementById('game-frame');
const starfield = document.getElementById('starfield');
const hud = document.getElementById('hud');
const player = document.getElementById('player');

// INTERFACE SCREENS
const menuScreen = document.getElementById('menu-screen');
const gameoverScreen = document.getElementById('gameover-screen');

// STATE INVENTORIES
let globalCoins = 100; // Starting budget for immediate validation
let upgrades = {
    hull: { level: 1, baseCost: 50, scale: 1.3 },
    damage: { level: 1, baseCost: 60, scale: 1.3 },
    speed: { level: 1, baseCost: 75, scale: 1.3 }
};

// MATCH STATE DATA
let inBattle = false;
let score = 0;
let matchCoinsEarned = 0;
let currentWave = 1;
let playerHP = 100;
let maxHP = 100;
let playerX = 205;
const playerWidth = 40;
const frameWidth = 450;

// INPUT TRACKING
let keys = {};
let lastFired = 0;

// INSTANCED GAME OBJECTS
let lasers = [];
let enemies = [];
let particles = [];
let executionLoops = [];

// BUILD BACKGROUND STAR STUDS
for (let i = 0; i < 40; i++) {
    let star = document.createElement('div');
    star.classList.add('star');
    star.style.left = Math.random() * 450 + 'px';
    star.style.top = Math.random() * 650 + 'px';
    star.style.animationDuration = (Math.random() * 2 + 1) + 's';
    starfield.appendChild(star);
}

// INITIAL RENDERING CAPABILITIES
updateShopUI();

// SHOP LOGIC CALCULATION
function getUpgradeCost(type) {
    let item = upgrades[type];
    // Exponential compound scaling: base * (1.30 ^ (level - 1))
    return Math.round(item.baseCost * Math.pow(item.scale, item.level - 1));
}

function updateShopUI() {
    document.getElementById('shop-coins').innerText = globalCoins;

    // Loop and assign UI texts dynamically
    for (let key in upgrades) {
        let cost = getUpgradeCost(key);
        document.getElementById(`lvl-${key}`).innerText = `(Lvl ${upgrades[key].level})`;
        let btn = document.getElementById(`btn-upgrade-${key}`);
        btn.innerText = `💰 ${cost}`;

        // Disable button element dynamically if resource pool is insufficient
        if (globalCoins < cost) {
            btn.disabled = true;
        } else {
            btn.disabled = false;
        }
    }
}

function buyUpgrade(type) {
    let cost = getUpgradeCost(type);
    if (globalCoins >= cost) {
        globalCoins -= cost;
        upgrades[type].level++;
        updateShopUI();
    }
}

// TRANSITIONS AND INITIALIZATION
function launchBattle() {
    menuScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    player.classList.remove('hidden');

    // Map Attributes from Upgrades
    maxHP = 100 + (upgrades.hull.level - 1) * 25;
    playerHP = maxHP;
    playerX = 205;
    player.style.left = playerX + 'px';

    // Reset scores
    score = 0;
    matchCoinsEarned = 0;
    currentWave = 1;
    inBattle = true;

    updateHUD();

    // Input handlers bound
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Establish High Refresh Processing Frames
    executionLoops.push(setInterval(gameTick, 1000 / 60)); // 60 FPS Logic
    executionLoops.push(setInterval(waveManager, 3500));  // Spawn pacing
}

function returnToHangar() {
    gameoverScreen.classList.add('hidden');
    menuScreen.classList.remove('hidden');
    updateShopUI();
}

// EVENT LISTENERS CONTROLLERS
function handleKeyDown(e) { keys[e.key] = true; }
function handleKeyUp(e) { keys[e.key] = false; }

// ENGINE SYSTEMS LOGIC TILL COMPROMISED
function gameTick() {
    if (!inBattle) return;

    // Movement handling
    if (keys['ArrowLeft'] && playerX > 0) {
        playerX -= 6;
    }
    if (keys['ArrowRight'] && playerX < (frameWidth - playerWidth)) {
        playerX += 6;
    }
    player.style.left = playerX + 'px';

    // Automation firing engine based on upgrade speed constraints
    let fireDelay = Math.max(80, 400 - (upgrades.speed.level - 1) * 45);
    if (keys[' '] || keys['Spacebar']) {
        let now = Date.now();
        if (now - lastFired > fireDelay) {
            spawnLaser();
            lastFired = now;
        }
    }

    moveLasers();
    moveEnemies();
    processParticles();
    checkCollisions();
}

function spawnLaser() {
    let laser = document.createElement('div');
    laser.classList.add('laser');
    laser.style.left = (playerX + 18) + 'px';
    laser.style.bottom = '80px';
    frame.appendChild(laser);
    lasers.push(laser);
}

function waveManager() {
    if (!inBattle) return;

    let spawnCount = Math.floor(Math.random() * 2) + 1 + Math.floor(currentWave / 3);
    if (enemies.length < 12) {
        for (let i = 0; i < spawnCount; i++) {
            spawnEnemy();
        }
    }

    if (Math.random() > 0.6) {
        currentWave++;
        updateHUD();
    }
}

function spawnEnemy() {
    let enemy = document.createElement('div');
    enemy.classList.add('enemy');

    let isFighter = Math.random() > 0.6 && currentWave > 2;
    let hp = isFighter ? (15 + currentWave * 5) : (5 + currentWave * 3);

    enemy.dataset.hp = hp;
    enemy.dataset.maxHp = hp;
    enemy.dataset.type = isFighter ? 'fighter' : 'scout';
    enemy.classList.add(isFighter ? 'enemy-fighter' : 'enemy-scout');

    enemy.style.left = Math.random() * (frameWidth - 40) + 'px';
    enemy.style.top = '-40px';

    frame.appendChild(enemy);
    enemies.push(enemy);
}

function moveLasers() {
    for (let i = lasers.length - 1; i >= 0; i--) {
        let l = lasers[i];
        let bottom = parseInt(l.style.bottom);
        if (bottom > 650) {
            l.remove();
            lasers.splice(i, 1);
        } else {
            l.style.bottom = (bottom + 12) + 'px';
        }
    }
}

function moveEnemies() {
    for (let i = enemies.length - 1; i >= 0; i--) {
        let e = enemies[i];
        let top = parseInt(e.style.top);
        let speed = e.dataset.type === 'fighter' ? 1.5 + (currentWave * 0.1) : 2.5 + (currentWave * 0.15);

        if (top > 650) {
            damagePlayer(Math.floor(parseInt(e.dataset.maxHp) * 0.4));
            e.remove();
            enemies.splice(i, 1);
        } else {
            e.style.top = (top + speed) + 'px';
        }
    }
}

function createExplosion(x, y, color) {
    for (let i = 0; i < 10; i++) {
        let p = document.createElement('div');
        p.classList.add('particle');
        p.style.backgroundColor = color;
        p.style.left = x + 'px';
        p.style.top = y + 'px';

        p.dataset.vx = (Math.random() - 0.5) * 6;
        p.dataset.vy = (Math.random() - 0.5) * 6;
        p.dataset.life = 25;

        frame.appendChild(p);
        particles.push(p);
    }
}

function processParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        let life = parseInt(p.dataset.life);
        if (life <= 0) {
            p.remove();
            particles.splice(i, 1);
        } else {
            p.dataset.life = life - 1;
            p.style.left = (parseFloat(p.style.left) + parseFloat(p.dataset.vx)) + 'px';
            p.style.top = (parseFloat(p.style.top) + parseFloat(p.dataset.vy)) + 'px';
            p.style.opacity = life / 25;
        }
    }
}

function checkCollisions() {
    let dmg = 10 + (upgrades.damage.level - 1) * 6;

    for (let eIdx = enemies.length - 1; eIdx >= 0; eIdx--) {
        let enemy = enemies[eIdx];
        let eRect = enemy.getBoundingClientRect();
        let pRect = player.getBoundingClientRect();

        if (!(eRect.right < pRect.left || eRect.left > pRect.right ||
            eRect.bottom < pRect.top || eRect.top > pRect.bottom)) {

            damagePlayer(25);
            createExplosion(eRect.left + 18, eRect.top + 18, '#ff3355');
            enemy.remove();
            enemies.splice(eIdx, 1);
            continue;
        }

        for (let lIdx = lasers.length - 1; lIdx >= 0; lIdx--) {
            let laser = lasers[lIdx];
            let lRect = laser.getBoundingClientRect();

            if (!(eRect.right < lRect.left || eRect.left > lRect.right ||
                eRect.bottom < lRect.top || eRect.top > lRect.bottom)) {

                laser.remove();
                lasers.splice(lIdx, 1);

                let currentHp = parseInt(enemy.dataset.hp) - dmg;
                if (currentHp <= 0) {
                    let reward = enemy.dataset.type === 'fighter' ? 8 : 3;
                    matchCoinsEarned += reward;
                    score += parseInt(enemy.dataset.maxHp) * 10;

                    createExplosion(eRect.left + 18, eRect.top + 18, enemy.dataset.type === 'fighter' ? '#ffcc00' : '#ff3355');
                    enemy.remove();
                    enemies.splice(eIdx, 1);

                    updateHUD();
                    break;
                } else {
                    enemy.dataset.hp = currentHp;
                    createExplosion(lRect.left, lRect.top, '#00b3ff');
                }
            }
        }
    }
}

function damagePlayer(amount) {
    playerHP -= amount;
    if (playerHP <= 0) {
        playerHP = 0;
        triggerGameOver();
    }
    updateHUD();
}

function updateHUD() {
    document.getElementById('val-score').innerText = score;
    document.getElementById('val-coins').innerText = matchCoinsEarned;
    document.getElementById('val-wave').innerText = currentWave;
    document.getElementById('val-hp').innerText = `${playerHP}/${maxHP}`;

    let pct = (playerHP / maxHP) * 100;
    document.getElementById('hp-bar').style.width = `${pct}%`;
}

function triggerGameOver() {
    inBattle = false;

    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    keys = {};

    executionLoops.forEach(clearInterval);
    executionLoops = [];

    lasers.forEach(l => l.remove());
    enemies.forEach(e => e.remove());

    particles.forEach(p => p.remove()); 
    lasers = []; 
    enemies = []; 
    particles = []; 
    globalCoins += matchCoinsEarned; 
    document.getElementById('go-coins').innerText = matchCoinsEarned;
    document.getElementById('go-waves').innerText = currentWave;
    hud.classList.add('hidden'); 
    player.classList.add('hidden'); 
    gameoverScreen.classList.remove('hidden');
    gameoverScreen.classList
};