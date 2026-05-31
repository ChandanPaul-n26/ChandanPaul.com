class ChessGame {
    constructor(timerSeconds = 600) {
        this.board = this.initializeBoard();
        this.moveHistory = [];
        this.capturedPieces = { white: [], black: [] };
        this.currentPlayer = 'white';
        this.selectedSquare = null;
        this.validMoves = [];
        this.gameMode = 'twoPlayer';
        this.aiLevel = 1;
        this.isAIThinking = false;
        this.timers = { white: timerSeconds, black: timerSeconds };
        this.timerInterval = null;
        this.isGameOver = false;
        this.initialTime = timerSeconds;
    }

    initializeBoard() {
        const board = Array(8).fill(null).map(() => Array(8).fill(null));
        for (let i = 0; i < 8; i++) {
            board[1][i] = { color: 'black', type: 'p' };
            board[6][i] = { color: 'white', type: 'p' };
        }
        const backRank = ['r','n','b','q','k','b','n','r'];
        backRank.forEach((type, i) => {
            board[0][i] = { color: 'black', type };
            board[7][i] = { color: 'white', type };
        });
        return board;
    }

    resetGame() {
        this.board = this.initializeBoard();
        this.moveHistory = [];
        this.capturedPieces = { white: [], black: [] };
        this.currentPlayer = 'white';
        this.selectedSquare = null;
        this.validMoves = [];
        this.isAIThinking = false;
        this.timers = { white: this.initialTime, black: this.initialTime };
        this.isGameOver = false;
    }

    isValidSquare(row, col) { return row >= 0 && row < 8 && col >= 0 && col < 8; }
    getPieceColor(piece) { return piece ? piece.color : null; }
    getPieceType(piece) { return piece ? piece.type : null; }
    opponent(color) { return color === 'white' ? 'black' : 'white'; }

    getPseudoMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece) return [];
        switch (piece.type) {
            case 'p': return this.getPawnMoves(row, col);
            case 'n': return this.getKnightMoves(row, col);
            case 'b': return this.getBishopMoves(row, col);
            case 'r': return this.getRookMoves(row, col);
            case 'q': return this.getQueenMoves(row, col);
            case 'k': return this.getKingMoves(row, col);
            default: return [];
        }
    }

    getValidMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece || piece.color !== this.currentPlayer) return [];
        return this.getPseudoMoves(row, col).filter(([r, c]) => !this.wouldBeInCheck(row, col, r, c));
    }

    getPawnMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const dir = piece.color === 'white' ? -1 : 1;
        const startRow = piece.color === 'white' ? 6 : 1;
        const nr = row + dir;

        if (this.isValidSquare(nr, col) && !this.board[nr][col]) {
            moves.push([nr, col]);
            if (row === startRow && !this.board[row + 2 * dir][col])
                moves.push([row + 2 * dir, col]);
        }
        [-1, 1].forEach(dc => {
            const nc = col + dc;
            if (this.isValidSquare(nr, nc)) {
                const target = this.board[nr][nc];
                if (target && target.color !== piece.color) moves.push([nr, nc]);
            }
        });
        return moves;
    }

    getKnightMoves(row, col) {
        const moves = [];
        const color = this.board[row][col].color;
        [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(([dr,dc]) => {
            const nr = row+dr, nc = col+dc;
            if (this.isValidSquare(nr, nc)) {
                const t = this.board[nr][nc];
                if (!t || t.color !== color) moves.push([nr, nc]);
            }
        });
        return moves;
    }

    getLineMoves(row, col, directions) {
        const moves = [];
        const color = this.board[row][col].color;
        directions.forEach(([dr,dc]) => {
            for (let i = 1; i < 8; i++) {
                const nr = row+dr*i, nc = col+dc*i;
                if (!this.isValidSquare(nr, nc)) break;
                const t = this.board[nr][nc];
                if (!t) { moves.push([nr,nc]); }
                else { if (t.color !== color) moves.push([nr,nc]); break; }
            }
        });
        return moves;
    }

    getBishopMoves(row, col) { return this.getLineMoves(row, col, [[-1,-1],[-1,1],[1,-1],[1,1]]); }
    getRookMoves(row, col)   { return this.getLineMoves(row, col, [[-1,0],[1,0],[0,-1],[0,1]]); }
    getQueenMoves(row, col)  { return this.getLineMoves(row, col, [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]); }

    getKingMoves(row, col) {
        const moves = [];
        const color = this.board[row][col].color;
        for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) {
                if (dr===0 && dc===0) continue;
                const nr = row+dr, nc = col+dc;
                if (this.isValidSquare(nr, nc)) {
                    const t = this.board[nr][nc];
                    if (!t || t.color !== color) moves.push([nr,nc]);
                }
            }
        return moves;
    }

    wouldBeInCheck(fromRow, fromCol, toRow, toCol) {
        const movingPiece = this.board[fromRow][fromCol];
        const backup = this.board[toRow][toCol];
        this.board[toRow][toCol] = movingPiece;
        this.board[fromRow][fromCol] = null;
        const inCheck = this.isInCheck(movingPiece.color);
        this.board[fromRow][fromCol] = movingPiece;
        this.board[toRow][toCol] = backup;
        return inCheck;
    }

    findKing(color) {
        for (let r = 0; r < 8; r++)
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && p.color === color && p.type === 'k') return [r,c];
            }
        return null;
    }

    isInCheck(color) {
        const kingPos = this.findKing(color);
        if (!kingPos) return false;
        const [kr, kc] = kingPos;
        for (let r = 0; r < 8; r++)
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && p.color !== color)
                    if (this.getPseudoMoves(r,c).some(([mr,mc]) => mr===kr && mc===kc)) return true;
            }
        return false;
    }

    hasValidMoves(color) {
        const saved = this.currentPlayer;
        this.currentPlayer = color;
        for (let r = 0; r < 8; r++)
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && p.color === color && this.getValidMoves(r,c).length > 0) {
                    this.currentPlayer = saved; return true;
                }
            }
        this.currentPlayer = saved;
        return false;
    }

    makeMove(fromRow, fromCol, toRow, toCol) {
        if (this.isGameOver) return false;
        const piece = this.board[fromRow][fromCol];
        const target = this.board[toRow][toCol];

        if (target) this.capturedPieces[target.color].push(target.type);

        // Pawn promotion → queen
        let movedPiece = piece;
        if (piece.type === 'p' && (toRow === 0 || toRow === 7))
            movedPiece = { color: piece.color, type: 'q' };

        this.board[toRow][toCol] = movedPiece;
        this.board[fromRow][fromCol] = null;

        const from = String.fromCharCode(97+fromCol) + (8-fromRow);
        const to   = String.fromCharCode(97+toCol)   + (8-toRow);
        this.moveHistory.push(`${piece.type.toUpperCase()}(${from})${target?'x':'→'}${to}`);

        this.currentPlayer = this.opponent(this.currentPlayer);
        return true;
    }

    getGameStatus() {
        if (this.isGameOver) {
            if (this.timers.white <= 0) return 'Time Out! Black wins! 🎉';
            if (this.timers.black <= 0) return 'Time Out! White wins! 🎉';
        }
        if (!this.hasValidMoves(this.currentPlayer)) {
            this.isGameOver = true;
            return this.isInCheck(this.currentPlayer)
                ? `Checkmate! ${this.opponent(this.currentPlayer)} wins! 🎉`
                : 'Stalemate! Draw 🤝';
        }
        const name = this.currentPlayer.charAt(0).toUpperCase() + this.currentPlayer.slice(1);
        return this.isInCheck(this.currentPlayer) ? `${name} is in Check! ⚠️` : `${name}'s turn`;
    }

    // ── AI: Minimax with Alpha-Beta ──
    evaluateBoard() {
        const val = { p:10, n:30, b:30, r:50, q:90, k:1000 };
        let score = 0;
        for (let r = 0; r < 8; r++)
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p) {
                    const v = val[p.type] + ((r>=3&&r<=4&&c>=3&&c<=4) ? 2 : 0);
                    score += p.color === 'white' ? v : -v;
                }
            }
        return score;
    }

    minimax(depth, isMaximizing, alpha=-Infinity, beta=Infinity) {
        if (depth === 0) return this.evaluateBoard();
        const color = isMaximizing ? 'white' : 'black';
        const moves = [];
        for (let r = 0; r < 8; r++)
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && p.color === color) {
                    const saved = this.currentPlayer;
                    this.currentPlayer = color;
                    this.getValidMoves(r,c).forEach(([tr,tc]) => moves.push({from:[r,c],to:[tr,tc]}));
                    this.currentPlayer = saved;
                }
            }
        if (moves.length === 0)
            return this.isInCheck(color) ? (isMaximizing ? -10000-depth : 10000+depth) : 0;

        if (isMaximizing) {
            let best = -Infinity;
            for (const m of moves) {
                const bk = this.board[m.to[0]][m.to[1]];
                this.board[m.to[0]][m.to[1]] = this.board[m.from[0]][m.from[1]];
                this.board[m.from[0]][m.from[1]] = null;
                best = Math.max(best, this.minimax(depth-1, false, alpha, beta));
                this.board[m.from[0]][m.from[1]] = this.board[m.to[0]][m.to[1]];
                this.board[m.to[0]][m.to[1]] = bk;
                alpha = Math.max(alpha, best);
                if (beta <= alpha) break;
            }
            return best;
        } else {
            let best = Infinity;
            for (const m of moves) {
                const bk = this.board[m.to[0]][m.to[1]];
                this.board[m.to[0]][m.to[1]] = this.board[m.from[0]][m.from[1]];
                this.board[m.from[0]][m.from[1]] = null;
                best = Math.min(best, this.minimax(depth-1, true, alpha, beta));
                this.board[m.from[0]][m.from[1]] = this.board[m.to[0]][m.to[1]];
                this.board[m.to[0]][m.to[1]] = bk;
                beta = Math.min(beta, best);
                if (beta <= alpha) break;
            }
            return best;
        }
    }

    getAIMove() {
        const moves = [];
        const saved = this.currentPlayer;
        this.currentPlayer = 'black';
        for (let r = 0; r < 8; r++)
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && p.color === 'black')
                    this.getValidMoves(r,c).forEach(([tr,tc]) => moves.push({from:[r,c],to:[tr,tc]}));
            }
        this.currentPlayer = saved;
        if (moves.length === 0) return null;
        moves.sort(() => Math.random()-0.5);
        if (this.aiLevel === 1) return moves[0];
        if (this.aiLevel <= 3) {
            const caps = moves.filter(m => this.board[m.to[0]][m.to[1]]);
            return (caps.length > 0 && Math.random() < 0.7) ? caps[0] : moves[0];
        }
        const depth = this.aiLevel <= 4 ? 1 : this.aiLevel <= 6 ? 2 : this.aiLevel <= 8 ? 3 : 4;
        let best = moves[0], bestScore = Infinity;
        for (const m of moves) {
            const bk = this.board[m.to[0]][m.to[1]];
            this.board[m.to[0]][m.to[1]] = this.board[m.from[0]][m.from[1]];
            this.board[m.from[0]][m.from[1]] = null;
            const score = this.minimax(depth-1, true, -Infinity, Infinity);
            this.board[m.from[0]][m.from[1]] = this.board[m.to[0]][m.to[1]];
            this.board[m.to[0]][m.to[1]] = bk;
            if (score < bestScore) { bestScore = score; best = m; }
        }
        return best;
    }
}

// ═══════════════ UI LAYER ═══════════════
class GameUI {
    constructor() {
        this.game = null;
        this.pendingMode = null;
        this.pendingLevel = null;
        this.selectedTimerSeconds = 600;
        this.setupEventListeners();
    }

    setupEventListeners() {
        document.getElementById('btnTwoPlayer').addEventListener('click', () => {
            this.pendingMode = 'twoPlayer';
            this.showScreen('timerScreen');
        });
        document.getElementById('btnAI').addEventListener('click', () => {
            this.pendingMode = 'ai';
            this.showScreen('difficultyScreen');
        });
        document.querySelectorAll('.difficulty-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                this.pendingLevel = parseInt(e.currentTarget.dataset.level);
                this.showScreen('timerScreen');
            });
        });
        document.getElementById('btnBackDifficulty').addEventListener('click', () => this.showScreen('menuScreen'));

        document.querySelectorAll('.timer-preset-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                this.selectedTimerSeconds = parseInt(e.currentTarget.dataset.minutes) * 60;
                this.launchGame();
            });
        });
        document.getElementById('btnUseCustom').addEventListener('click', () => {
            const mins = parseInt(document.getElementById('customMinutes').value);
            if (isNaN(mins) || mins < 1) { alert('Enter at least 1 minute.'); return; }
            this.selectedTimerSeconds = mins * 60;
            this.launchGame();
        });
        document.getElementById('btnBackTimer').addEventListener('click', () => {
            this.showScreen(this.pendingMode === 'ai' ? 'difficultyScreen' : 'menuScreen');
        });
        document.getElementById('btnResetGame').addEventListener('click', () => this.confirmReset());
        document.getElementById('btnMenu').addEventListener('click', () => this.confirmQuit());
    }

    launchGame() {
        if (this.pendingMode === 'twoPlayer') this.startTwoPlayer();
        else this.startAIGame(this.pendingLevel);
    }

    showScreen(id) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(id).classList.add('active');
    }

    startTwoPlayer() {
        this.game = new ChessGame(this.selectedTimerSeconds);
        this.game.gameMode = 'twoPlayer';
        document.getElementById('gameTitle').textContent = 'Chess — 2 Player';
        this.showScreen('gameScreen');
        this.startTimer();
        this.renderBoard();
        this.updateStatus();
    }

    startAIGame(level) {
        this.game = new ChessGame(this.selectedTimerSeconds);
        this.game.gameMode = 'ai';
        this.game.aiLevel = level;
        document.getElementById('gameTitle').textContent = `Chess — AI Level ${level}`;
        this.showScreen('gameScreen');
        this.startTimer();
        this.renderBoard();
        this.updateStatus();
    }

    startTimer() {
        if (this.game.timerInterval) clearInterval(this.game.timerInterval);
        this.game.timerInterval = setInterval(() => {
            if (this.game.isGameOver) { clearInterval(this.game.timerInterval); return; }
            this.game.timers[this.game.currentPlayer]--;
            this.updateClockDisplay();
            if (this.game.timers[this.game.currentPlayer] <= 0) {
                this.game.isGameOver = true;
                clearInterval(this.game.timerInterval);
                this.updateStatus();
            }
        }, 1000);
    }

    updateClockDisplay() {
        const fmt = s => {
            s = Math.max(0, s);
            return `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;
        };
        const wc = document.getElementById('whiteClock');
        const bc = document.getElementById('blackClock');
        wc.textContent = `White: ${fmt(this.game.timers.white)}`;
        bc.textContent = `Black: ${fmt(this.game.timers.black)}`;
        wc.classList.toggle('active-turn', this.game.currentPlayer === 'white');
        bc.classList.toggle('active-turn', this.game.currentPlayer === 'black');
    }

    renderBoard() {
        const boardEl = document.getElementById('chessBoard');
        boardEl.innerHTML = '';
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const sq = document.createElement('div');
                sq.className = `square ${(r+c)%2===0 ? 'light' : 'dark'}`;
                if (this.game.selectedSquare?.[0]===r && this.game.selectedSquare?.[1]===c)
                    sq.classList.add('selected');
                if (this.game.validMoves.some(m => m[0]===r && m[1]===c))
                    sq.classList.add(this.game.board[r][c] ? 'valid-capture' : 'valid-move');
                const piece = this.game.board[r][c];
                if (piece) sq.textContent = this.getPieceEmoji(piece);
                sq.addEventListener('click', () => this.squareClicked(r, c));
                boardEl.appendChild(sq);
            }
        }
        this.updateCapturedPieces();
        this.updateMoveHistory();
        this.updateClockDisplay();
    }

    getPieceEmoji(piece) {
        const map = {
            white: { p:'♙', n:'♘', b:'♗', r:'♖', q:'♕', k:'♔' },
            black: { p:'♟', n:'♞', b:'♝', r:'♜', q:'♛', k:'♚' }
        };
        return map[piece.color]?.[piece.type] || '';
    }

    squareClicked(row, col) {
        if (this.game.isAIThinking || this.game.isGameOver) return;
        if (this.game.gameMode === 'ai' && this.game.currentPlayer === 'black') return;

        const sel = this.game.selectedSquare;

        if (sel === null) {
            const piece = this.game.board[row][col];
            if (piece && piece.color === this.game.currentPlayer) {
                this.game.selectedSquare = [row, col];
                this.game.validMoves = this.game.getValidMoves(row, col);
            }
        } else {
            if (this.game.validMoves.some(m => m[0]===row && m[1]===col)) {
                this.game.makeMove(sel[0], sel[1], row, col);
                this.game.selectedSquare = null;
                this.game.validMoves = [];
                this.renderBoard();
                this.updateStatus();
                if (this.game.gameMode==='ai' && this.game.currentPlayer==='black' && !this.game.isGameOver)
                    this.makeAIMove();
                return;
            }
            const piece = this.game.board[row][col];
            if (piece && piece.color === this.game.currentPlayer) {
                this.game.selectedSquare = [row, col];
                this.game.validMoves = this.game.getValidMoves(row, col);
            } else {
                this.game.selectedSquare = null;
                this.game.validMoves = [];
            }
        }
        this.renderBoard();
    }

    async makeAIMove() {
        this.game.isAIThinking = true;
        document.getElementById('gameStatus').textContent = 'AI is thinking... 🤖';
        await new Promise(r => setTimeout(r, 500));
        const move = this.game.getAIMove();
        if (move) this.game.makeMove(move.from[0], move.from[1], move.to[0], move.to[1]);
        this.game.isAIThinking = false;
        this.renderBoard();
        this.updateStatus();
    }

    updateStatus() {
        document.getElementById('gameStatus').textContent = this.game.getGameStatus();
    }

    updateMoveHistory() {
        const ml = document.getElementById('moveList');
        ml.innerHTML = '';
        this.game.moveHistory.forEach((n,i) => {
            const d = document.createElement('div');
            d.className = 'move-item';
            d.textContent = `${i+1}. ${n}`;
            ml.appendChild(d);
        });
        ml.scrollTop = ml.scrollHeight;
    }

    updateCapturedPieces() {
        const we = {p:'♙',n:'♘',b:'♗',r:'♖',q:'♕'};
        const be = {p:'♟',n:'♞',b:'♝',r:'♜',q:'♛'};
        document.getElementById('capturedWhite').innerHTML =
            this.game.capturedPieces.white.map(t => we[t]||'').join(' ');
        document.getElementById('capturedBlack').innerHTML =
            this.game.capturedPieces.black.map(t => be[t]||'').join(' ');
    }

    confirmReset() {
        if (confirm('Reset the game?')) {
            if (this.game.timerInterval) clearInterval(this.game.timerInterval);
            this.game.resetGame();
            this.startTimer();
            this.renderBoard();
            this.updateStatus();
        }
    }

    confirmQuit() {
        if (confirm('Return to main menu?')) {
            if (this.game?.timerInterval) clearInterval(this.game.timerInterval);
            this.showScreen('menuScreen');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => { new GameUI(); });