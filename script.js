// --- Configuración básica ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const gameOverMessage = document.getElementById('gameOverMessage');

const gridSize = 20;

const tileCountX = Math.floor(canvas.width / gridSize); 
const tileCountY = Math.floor(canvas.height / gridSize);

let score = 0;
let gameInterval = null;
let isGameOver = true; // Empezamos en "true" para que no corra sola
let isPaused = false;
let isMuted = true; // El sonido empieza activado
let nextDirection = { dx: 1, dy: 0 };

// --- Sistema de Sonido Mágico ---
let audioCtx;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSound(type) {
	if (!audioCtx || isMuted) return; // Si está silenciado, no hace nada
    
    if (audioCtx.state === 'suspended') audioCtx.resume();
	
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'eat') {
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(1600, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'over') {
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(300, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.5);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.5);
    }
}

// --- Estado de la Serpiente ---
const snakeColors = ['#f48fb1', '#ce93d8', '#90caf9', '#a5d6a7', '#fff59d'];
let snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
let food = { x: 15, y: 15 };
let dx = 1;
let dy = 0;
let changingDirection = false;

// --- Pantalla de Inicio ---
function drawStartScreen() {
    ctx.fillStyle = '#e3f2fd';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#d81b60';
    ctx.font = 'bold 25px "Comic Sans MS"';
    ctx.textAlign = 'center';
    ctx.fillText('¡Hola Princesa! ✨', canvas.width / 2, canvas.height / 2 - 20);
    ctx.font = '18px "Comic Sans MS"';
    ctx.fillText('Presiona ENTER para empezar', canvas.width / 2, canvas.height / 2 + 30);
}

function pauseGame(){
	isPaused = !isPaused;
	if (isPaused) {
		ctx.fillStyle = 'rgba(255,255,255,0.5)';
		ctx.fillRect(0,0,canvas.width, canvas.height);
		ctx.fillStyle = '#d81b60';
		ctx.fillText('PAUSA ⏸️', canvas.width/2, canvas.height/2);
	}
	
}

function startGame() {
    initAudio();
    
    // 1. Leemos el valor del combo de velocidad
    const speedSelector = document.getElementById('speedSelect');
    const selectedSpeed = parseInt(speedSelector.value); 

    // 2. Reiniciamos variables de juego
    score = 0;
    if (scoreElement) scoreElement.innerText = score;
	
	snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    dx = 1; 
    dy = 0;
    nextDirection = { dx: 1, dy: 0 }; // <--- AMBOS deben empezar igual	
	
    isGameOver = false;
    isPaused = false;
    
    if (gameOverMessage) gameOverMessage.classList.add('hidden');
    placeFood();
    
    // 3. Usamos la velocidad seleccionada en el setInterval
    if (gameInterval) clearInterval(gameInterval);
    gameInterval = setInterval(gameLoop, selectedSpeed); 
}

// --- Nuevo Sistema de Alta Velocidad ---
function startInputLoop() {
    // Esta función se ejecuta unas 60 veces por segundo (lo más rápido que puede el monitor)
    updateGamepad(); 
    
    // Pedimos al navegador que ejecute esto de nuevo en el siguiente "vuelo"
    //requestAnimationFrame(startInputLoop);
}

function gameLoop() {
    if (isGameOver || isPaused) return;
	
	// Aplicamos el movimiento que el reloj de 200Hz detectó
    dx = nextDirection.dx;
    dy = nextDirection.dy;
	
    changingDirection = false;
    update();
    draw();
}

function update() {
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    
    // Colisiones paredes
    if (head.x < 0 || head.x >= tileCountX || head.y < 0 || head.y >= tileCountY) return endGame();
    // Colisiones cuerpo
    for (let part of snake) { if (head.x === part.x && head.y === part.y) return endGame(); }

    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
        score++;
        scoreElement.innerText = score;
        playSound('eat');
        placeFood();
    } else {
        snake.pop();
    }
}

function draw() {
    ctx.fillStyle = '#e3f2fd';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawFood(food.x, food.y);
    snake.forEach((part, index) => {
        ctx.fillStyle = snakeColors[index % snakeColors.length];
        if (index === 0) drawSnakeHead(part.x, part.y);
        else drawRoundedRect(part.x * gridSize, part.y * gridSize, gridSize, gridSize, 5);
    });
}

// --- Controles Actualizados ---
document.addEventListener('keydown', (e) => {
    // Tecla S: Sonido
    if (e.key.toLowerCase() === 's') {
        toggleMute();
        return;
    }

    // Tecla Enter: Empezar
    if (e.key === 'Enter' && isGameOver) {
        startGame();
        return;
    }

    // Barra Espaciadora: Pausa
    if (e.code === 'Space' && !isGameOver) {
        e.preventDefault();
        if (isPaused) resumeGame();
        else pauseGame();
        return;
    }

    // --- FLECHAS DEL TECLADO ---
    // Ahora guardamos la dirección en 'nextDirection' igual que el joystick
    if (isPaused || isGameOver) return;

    if (e.key === 'ArrowLeft' && dx !== 1) {
        nextDirection = { dx: -1, dy: 0 };
    } else if (e.key === 'ArrowUp' && dy !== 1) {
        nextDirection = { dx: 0, dy: -1 };
    } else if (e.key === 'ArrowRight' && dx !== -1) {
        nextDirection = { dx: 1, dy: 0 };
    } else if (e.key === 'ArrowDown' && dy !== -1) {
        nextDirection = { dx: 0, dy: 1 };
    }
});


// --- Funciones Auxiliares (Dibujo) ---
function drawFood(x, y) {
    const rx = x * gridSize, ry = y * gridSize;
    ctx.fillStyle = '#d7ccc8'; drawRoundedRect(rx + 2, ry + 8, gridSize - 4, gridSize - 10, 3);
    ctx.fillStyle = '#f8bbd0'; drawRoundedRect(rx, ry + 2, gridSize, gridSize - 8, 8);
    ctx.fillStyle = '#fff176'; ctx.beginPath(); ctx.arc(rx + gridSize/2, ry + 2, 4, 0, Math.PI*2); ctx.fill();
}

function drawSnakeHead(x, y) {
    const rx = x * gridSize, ry = y * gridSize;
    drawRoundedRect(rx, ry, gridSize, gridSize, 8);
    ctx.fillStyle = 'black';
    ctx.beginPath(); ctx.arc(rx + 6, ry + 6, 2, 0, Math.PI*2); ctx.arc(rx + 14, ry + 6, 2, 0, Math.PI*2); ctx.fill();
}

function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}

function placeFood() {
	food.x = Math.floor(Math.random() * tileCountX);
    food.y = Math.floor(Math.random() * tileCountY);
	}

function endGame() {
    isGameOver = true;
    playSound('over');
    clearInterval(gameInterval);
    gameOverMessage.classList.remove('hidden');
}

function toggleMute() {
    initAudio(); // Asegura que el audio esté inicializado
    isMuted = !isMuted;
    const muteBtn = document.getElementById('muteButton');
    
    if (isMuted) {
        muteBtn.innerText = "🔇 Sonido: OFF";
        muteBtn.classList.add('muted');
    } else {
        muteBtn.innerText = "🔊 Sonido: ON";
        muteBtn.classList.remove('muted');
    }
}

// --- 5. Lógica de Joystick USB ---
function updateGamepad() {
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gamepads[0];


    // Si no hay mando o el juego está detenido, no hacemos nada
    if (!gp || isPaused || isGameOver) return;

    const axisX = gp.axes[0];
    const axisY = gp.axes[1];
    const threshold = 0.5; // Margen para que no se mueva sola si el joystick está viejo

    // IMPORTANTE: Solo cambiamos la dirección si NO hemos cambiado ya en este paso de la serpiente
    if (changingDirection) return;

    if (axisX < -threshold && dx !== 1) { 
        dx = -1; dy = 0; changingDirection = true;
    } else if (axisX > threshold && dx !== -1) { 
        dx = 1; dy = 0; changingDirection = true;
    } else if (axisY < -threshold && dy !== 1) { 
        dx = 0; dy = -1; changingDirection = true;
    } else if (axisY > threshold && dy !== -1) { 
        dx = 0; dy = 1; changingDirection = true;
    }
}

// REVISIÓN ULTRA RÁPIDA (Cada 5ms = 200 veces por segundo)
setInterval(() => {
    const gamepads = navigator.getGamepads();
    const gp = gamepads[0];
    
    if (!gp) return; // Si no hay mando, salimos.

    // 1. LEER BOTONES (Esto debe estar FUERA de los bloqueos de pausa/muerte)
    const buttonA = gp.buttons[0].pressed;
    const buttonB = gp.buttons[1].pressed;
    const buttonC = gp.buttons[2].pressed; 

    // Lógica de Pausa (Botón C)
    if (buttonC && !isPaused && !isGameOver) {
        pauseGame();
    }
    
    // Lógica de Reanudar (Botón B) - Ahora sí llegará aquí aunque esté pausado
    if (buttonB && isPaused && !isGameOver) {
        resumeGame();
    }

    // Lógica de Reiniciar (Botón A) - Ahora sí llegará aquí aunque sea Game Over
    if (buttonA && isGameOver) {
        startGame();
    }

    // 2. LÓGICA DE MOVIMIENTO (Solo si el juego está activo)
    // Ponemos el bloqueo AQUÍ, después de los botones
    if (isPaused || isGameOver) return;

    const threshold = 0.5;
    const ax = gp.axes[0];
    const ay = gp.axes[1];

    if (ax < -threshold && dx !== 1) nextDirection = { dx: -1, dy: 0 };
    else if (ax > threshold && dx !== -1) nextDirection = { dx: 1, dy: 0 };
    else if (ay < -threshold && dy !== 1) nextDirection = { dx: 0, dy: -1 };
    else if (ay > threshold && dy !== -1) nextDirection = { dx: 0, dy: 1 };
    
}, 5);

function resumeGame() {
    // Dibujamos una última vez para limpiar el cartel de "PAUSA"
    draw();
    
    // Esperamos 500ms (medio segundo) antes de que la serpiente empiece a correr
    // Así ella puede soltar el botón B y prepararse
    setTimeout(() => {
        isPaused = false;
    }, 500);
}


// Mostrar pantalla de inicio al cargar
drawStartScreen();

startInputLoop(); // Empezamos a escuchar el joystick inmediatamente
