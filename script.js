const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = 20; // Pixels per block

canvas.width = COLS * BLOCK_SIZE;
canvas.height = ROWS * BLOCK_SIZE;

const COLORS = [
    '#000000', // Empty
    '#FF0D72', // T
    '#0DC2FF', // L
    '#0DFF72', // J
    '#F538FF', // Z
    '#FF8E0D', // S
    '#FFE138', // O
    '#3877FF'  // I
];

const SHAPES = [
    // T-shape
    [[0,1,0],
     [1,1,1],
     [0,0,0]],
    // L-shape
    [[0,0,1],
     [1,1,1],
     [0,0,0]],
    // J-shape
    [[1,0,0],
     [1,1,1],
     [0,0,0]],
    // Z-shape
    [[1,1,0],
     [0,1,1],
     [0,0,0]],
    // S-shape
    [[0,1,1],
     [1,1,0],
     [0,0,0]],
    // O-shape
    [[1,1],
     [1,1]],
    // I-shape
    [[0,0,0,0],
     [1,1,1,1],
     [0,0,0,0],
     [0,0,0,0]]
];

let board = [];
let currentPiece;
let nextPiece;
let score = 0;
let gameOver = false;
let gameInterval;
let initialDropInterval = 1000; // Milliseconds
let dropInterval = initialDropInterval;
let minDropInterval = 100; // Minimum drop interval
let speedIncreaseFactor = 0.8; // Multiplier for dropInterval (e.g., 0.8 means 20% faster)
let level = 1;
let levelThreshold = 500; // Score needed to level up
let isPaused = false;

function initBoard() {
    for (let r = 0; r < ROWS; r++) {
        board[r] = [];
        for (let c = 0; c < COLS; c++) {
            board[r][c] = 0; // 0 represents empty
        }
    }
}

function createPiece() {
    const randomShapeIndex = Math.floor(Math.random() * SHAPES.length);
    const shape = SHAPES[randomShapeIndex];
    const colorIndex = randomShapeIndex + 1; // +1 because 0 is empty color

    return {
        shape: shape,
        color: COLORS[colorIndex],
        x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
        y: 0
    };
}

function drawBlock(x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    ctx.strokeStyle = '#333';
    ctx.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
}

function drawBoard() {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            drawBlock(c, r, COLORS[board[r][c]]);
        }
    }
}

function drawPiece(piece) {
    piece.shape.forEach((row, r) => {
        row.forEach((value, c) => {
            if (value === 1) {
                drawBlock(piece.x + c, piece.y + r, piece.color);
            }
        });
    });
}

function isValidMove(piece, offsetX, offsetY, newShape) {
    newShape = newShape || piece.shape;

    for (let r = 0; r < newShape.length; r++) {
        for (let c = 0; c < newShape[r].length; c++) {
            if (newShape[r][c] === 0) continue;

            let newX = piece.x + c + offsetX;
            let newY = piece.y + r + offsetY;

            // Check for wall collisions
            if (newX < 0 || newX >= COLS || newY >= ROWS) {
                return false;
            }
            // Check for collision with other locked blocks (but not above the board)
            if (newY >= 0 && board[newY][newX] !== 0) {
                return false;
            }
        }
    }
    return true;
}

function movePiece(offsetX, offsetY) {
    if (isPaused || gameOver) return;
    if (isValidMove(currentPiece, offsetX, offsetY)) {
        currentPiece.x += offsetX;
        currentPiece.y += offsetY;
    }
}

function rotatePiece() {
    if (isPaused || gameOver) return;
    let rotatedShape = [];
    for (let r = 0; r < currentPiece.shape[0].length; r++) {
        rotatedShape[r] = [];
        for (let c = 0; c < currentPiece.shape.length; c++) {
            rotatedShape[r][c] = currentPiece.shape[currentPiece.shape.length - 1 - c][r];
        }
    }

    // Simple wall kick logic (try to move left/right if rotation causes collision)
    const originalX = currentPiece.x;
    let offset = 0;
    while (!isValidMove(currentPiece, offset, 0, rotatedShape)) {
        offset++;
        if (offset > Math.floor(rotatedShape[0].length / 2)) { // Try moving right
            offset = -1;
            while (!isValidMove(currentPiece, offset, 0, rotatedShape)) {
                offset--;
                if (offset < -Math.floor(rotatedShape[0].length / 2)) { // Try moving left
                    // Cannot rotate
                    return;
                }
            }
        }
    }
    currentPiece.x += offset;
    currentPiece.shape = rotatedShape;
}

function dropPiece() {
    if (isPaused || gameOver) return;
    if (isValidMove(currentPiece, 0, 1)) {
        currentPiece.y++;
    } else {
        lockPiece();
        clearLines();
        currentPiece = nextPiece;
        nextPiece = createPiece();
        if (!isValidMove(currentPiece, 0, 0)) { // Game over if new piece can't be placed
            gameOver = true;
            clearInterval(gameInterval);
            alert('Game Over! Score: ' + score);
        }
    }
}

function lockPiece() {
    currentPiece.shape.forEach((row, r) => {
        row.forEach((value, c) => {
            if (value === 1) {
                board[currentPiece.y + r][currentPiece.x + c] = COLORS.indexOf(currentPiece.color);
            }
        });
    });
    score += 10 * level; // Score for placing a piece
}

function resetGameInterval() {
    clearInterval(gameInterval);
    gameInterval = setInterval(gameLoop, dropInterval);
}

function clearLines() {
    let linesCleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r].every(cell => cell !== 0)) {
            linesCleared++;
            for (let rowToMove = r; rowToMove > 0; rowToMove--) {
                board[rowToMove] = [...board[rowToMove - 1]];
            }
            board[0] = Array(COLS).fill(0); // Fill top row with empty
            r++; // Recheck the same row as it's now filled with the row above
        }
    }
    if (linesCleared > 0) {
        score += linesCleared * 100 * level; // Scoring based on level
        if (score >= level * levelThreshold) {
            level++;
            dropInterval = Math.max(minDropInterval, dropInterval * speedIncreaseFactor);
            resetGameInterval();
        }
        flashScreen(); // Trigger flash effect
    }
}

function flashScreen() {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'; // Semi-transparent white
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setTimeout(() => {
        // Redraw the game state after the flash
        if (!isPaused && !gameOver) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            drawBoard();
            drawPiece(currentPiece);
            drawText(`Score: ${score}`, COLS * BLOCK_SIZE - 5, 20, 'right');
            drawText(`Level: ${level}`, COLS * BLOCK_SIZE - 5, 40, 'right');
        }
    }, 100); // Flash for 100 milliseconds
}

function gameLoop() {
    if (isPaused || gameOver) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height); // Clear canvas
    drawBoard();
    drawPiece(currentPiece);
    // Optionally draw next piece preview
    // drawNextPiece(nextPiece);
    drawText(`Score: ${score}`, COLS * BLOCK_SIZE - 5, 20, 'right');
    drawText(`Level: ${level}`, COLS * BLOCK_SIZE - 5, 40, 'right');
    dropPiece();
}

function drawText(text, x, y, align = 'left', color = '#FFF', font = '16px Arial') {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
}

function startGame() {
    initBoard();
    score = 0;
    level = 1;
    dropInterval = initialDropInterval;
    gameOver = false;
    isPaused = false;
    currentPiece = createPiece();
    nextPiece = createPiece();
    if (gameInterval) clearInterval(gameInterval);
    gameInterval = setInterval(gameLoop, dropInterval);
}

document.addEventListener('keydown', e => {
    if (gameOver) return;

    switch (e.key) {
        case 'ArrowLeft':
            movePiece(-1, 0);
            break;
        case 'ArrowRight':
            movePiece(1, 0);
            break;
        case 'ArrowDown':
            movePiece(0, 1);
            break;
        case 'ArrowUp':
            rotatePiece();
            break;
        case 'p':
        case 'P':
            isPaused = !isPaused;
            if (isPaused) {
                clearInterval(gameInterval);
                ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
                ctx.fillRect(0, canvas.height / 2 - 20, canvas.width, 40);
                ctx.fillStyle = '#FFF';
                ctx.font = '20px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2 + 5);
            } else {
                gameInterval = setInterval(gameLoop, dropInterval);
            }
            break;
    }
    // Redraw immediately after a move/rotation
    if (!isPaused) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawBoard();
        drawPiece(currentPiece);
    }
});

startGame();
