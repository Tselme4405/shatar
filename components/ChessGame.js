"use client";

import { useEffect, useRef, useState } from "react";

const FILES = "abcdefgh";
const PIECES = {
  wp: "♙",
  wn: "♘",
  wb: "♗",
  wr: "♖",
  wq: "♕",
  wk: "♔",
  bp: "♟",
  bn: "♞",
  bb: "♝",
  br: "♜",
  bq: "♛",
  bk: "♚",
};

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function createInitialState() {
  return {
    board: [
      ["br", "bn", "bb", "bq", "bk", "bb", "bn", "br"],
      ["bp", "bp", "bp", "bp", "bp", "bp", "bp", "bp"],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      ["wp", "wp", "wp", "wp", "wp", "wp", "wp", "wp"],
      ["wr", "wn", "wb", "wq", "wk", "wb", "wn", "wr"],
    ],
    turn: "w",
    castling: {
      wk: true,
      wq: true,
      bk: true,
      bq: true,
    },
    enPassant: null,
    halfmove: 0,
    fullmove: 1,
    history: [],
    lastMove: null,
    result: null,
  };
}

function cloneState(game) {
  return {
    board: game.board.map((row) => [...row]),
    turn: game.turn,
    castling: { ...game.castling },
    enPassant: game.enPassant ? { ...game.enPassant } : null,
    halfmove: game.halfmove,
    fullmove: game.fullmove,
    history: [...game.history],
    lastMove: game.lastMove ? { ...game.lastMove } : null,
    result: game.result,
  };
}

function inBounds(row, col) {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function algebraic(row, col) {
  return `${FILES[col]}${8 - row}`;
}

function pieceColor(piece) {
  return piece ? piece[0] : null;
}

function pieceType(piece) {
  return piece ? piece[1] : null;
}

function opposite(color) {
  return color === "w" ? "b" : "w";
}

function createMove(fromRow, fromCol, toRow, toCol, extra = {}) {
  return {
    from: { row: fromRow, col: fromCol },
    to: { row: toRow, col: toCol },
    ...extra,
  };
}

function generatePseudoMoves(game, row, col, piece) {
  const color = pieceColor(piece);
  const type = pieceType(piece);
  const moves = [];

  if (type === "p") {
    const dir = color === "w" ? -1 : 1;
    const startRow = color === "w" ? 6 : 1;
    const promotionRow = color === "w" ? 0 : 7;
    const forwardRow = row + dir;

    if (inBounds(forwardRow, col) && !game.board[forwardRow][col]) {
      if (forwardRow === promotionRow) {
        ["q", "r", "b", "n"].forEach((promotion) => {
          moves.push(createMove(row, col, forwardRow, col, { promotion }));
        });
      } else {
        moves.push(createMove(row, col, forwardRow, col));
      }

      const doubleRow = row + dir * 2;
      if (row === startRow && !game.board[doubleRow][col]) {
        moves.push(createMove(row, col, doubleRow, col, { doubleStep: true }));
      }
    }

    [-1, 1].forEach((dc) => {
      const captureCol = col + dc;
      if (!inBounds(forwardRow, captureCol)) {
        return;
      }

      const targetPiece = game.board[forwardRow][captureCol];
      if (targetPiece && pieceColor(targetPiece) !== color) {
        if (forwardRow === promotionRow) {
          ["q", "r", "b", "n"].forEach((promotion) => {
            moves.push(
              createMove(row, col, forwardRow, captureCol, {
                captured: targetPiece,
                promotion,
              }),
            );
          });
        } else {
          moves.push(createMove(row, col, forwardRow, captureCol, { captured: targetPiece }));
        }
      }

      if (
        game.enPassant &&
        game.enPassant.row === forwardRow &&
        game.enPassant.col === captureCol
      ) {
        moves.push(
          createMove(row, col, forwardRow, captureCol, {
            captured: `${opposite(color)}p`,
            enPassant: true,
          }),
        );
      }
    });
  }

  if (type === "n") {
    const jumps = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    jumps.forEach(([dr, dc]) => {
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (!inBounds(nextRow, nextCol)) {
        return;
      }
      const target = game.board[nextRow][nextCol];
      if (!target || pieceColor(target) !== color) {
        moves.push(
          createMove(row, col, nextRow, nextCol, {
            captured: target || null,
          }),
        );
      }
    });
  }

  if (type === "b" || type === "r" || type === "q") {
    const directions = [];
    if (type === "b" || type === "q") {
      directions.push(
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      );
    }
    if (type === "r" || type === "q") {
      directions.push(
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      );
    }

    directions.forEach(([dr, dc]) => {
      let nextRow = row + dr;
      let nextCol = col + dc;
      while (inBounds(nextRow, nextCol)) {
        const target = game.board[nextRow][nextCol];
        if (!target) {
          moves.push(createMove(row, col, nextRow, nextCol));
        } else {
          if (pieceColor(target) !== color) {
            moves.push(createMove(row, col, nextRow, nextCol, { captured: target }));
          }
          break;
        }
        nextRow += dr;
        nextCol += dc;
      }
    });
  }

  if (type === "k") {
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) {
          continue;
        }
        const nextRow = row + dr;
        const nextCol = col + dc;
        if (!inBounds(nextRow, nextCol)) {
          continue;
        }
        const target = game.board[nextRow][nextCol];
        if (!target || pieceColor(target) !== color) {
          moves.push(
            createMove(row, col, nextRow, nextCol, {
              captured: target || null,
            }),
          );
        }
      }
    }

    const enemy = opposite(color);
    if (!isInCheck(game, color)) {
      if (
        color === "w" &&
        game.castling.wk &&
        !game.board[7][5] &&
        !game.board[7][6] &&
        !isSquareAttacked(game, 7, 5, enemy) &&
        !isSquareAttacked(game, 7, 6, enemy)
      ) {
        moves.push(createMove(row, col, 7, 6, { castle: "k" }));
      }
      if (
        color === "w" &&
        game.castling.wq &&
        !game.board[7][1] &&
        !game.board[7][2] &&
        !game.board[7][3] &&
        !isSquareAttacked(game, 7, 3, enemy) &&
        !isSquareAttacked(game, 7, 2, enemy)
      ) {
        moves.push(createMove(row, col, 7, 2, { castle: "q" }));
      }
      if (
        color === "b" &&
        game.castling.bk &&
        !game.board[0][5] &&
        !game.board[0][6] &&
        !isSquareAttacked(game, 0, 5, enemy) &&
        !isSquareAttacked(game, 0, 6, enemy)
      ) {
        moves.push(createMove(row, col, 0, 6, { castle: "k" }));
      }
      if (
        color === "b" &&
        game.castling.bq &&
        !game.board[0][1] &&
        !game.board[0][2] &&
        !game.board[0][3] &&
        !isSquareAttacked(game, 0, 3, enemy) &&
        !isSquareAttacked(game, 0, 2, enemy)
      ) {
        moves.push(createMove(row, col, 0, 2, { castle: "q" }));
      }
    }
  }

  return moves;
}

function applyMove(game, move) {
  const next = cloneState(game);
  const piece = next.board[move.from.row][move.from.col];
  const color = pieceColor(piece);
  const type = pieceType(piece);

  next.board[move.from.row][move.from.col] = null;

  if (move.enPassant) {
    const capturedRow = color === "w" ? move.to.row + 1 : move.to.row - 1;
    next.board[capturedRow][move.to.col] = null;
  }

  if (move.castle) {
    if (move.castle === "k") {
      next.board[move.to.row][move.to.col] = piece;
      next.board[move.to.row][5] = next.board[move.to.row][7];
      next.board[move.to.row][7] = null;
    } else {
      next.board[move.to.row][move.to.col] = piece;
      next.board[move.to.row][3] = next.board[move.to.row][0];
      next.board[move.to.row][0] = null;
    }
  } else {
    next.board[move.to.row][move.to.col] = move.promotion ? `${color}${move.promotion}` : piece;
  }

  next.enPassant = null;
  if (type === "p" && move.doubleStep) {
    next.enPassant = {
      row: (move.from.row + move.to.row) / 2,
      col: move.from.col,
    };
  }

  if (piece === "wk") {
    next.castling.wk = false;
    next.castling.wq = false;
  }
  if (piece === "bk") {
    next.castling.bk = false;
    next.castling.bq = false;
  }
  if (piece === "wr" && move.from.row === 7 && move.from.col === 0) {
    next.castling.wq = false;
  }
  if (piece === "wr" && move.from.row === 7 && move.from.col === 7) {
    next.castling.wk = false;
  }
  if (piece === "br" && move.from.row === 0 && move.from.col === 0) {
    next.castling.bq = false;
  }
  if (piece === "br" && move.from.row === 0 && move.from.col === 7) {
    next.castling.bk = false;
  }
  if (move.captured === "wr" && move.to.row === 7 && move.to.col === 0) {
    next.castling.wq = false;
  }
  if (move.captured === "wr" && move.to.row === 7 && move.to.col === 7) {
    next.castling.wk = false;
  }
  if (move.captured === "br" && move.to.row === 0 && move.to.col === 0) {
    next.castling.bq = false;
  }
  if (move.captured === "br" && move.to.row === 0 && move.to.col === 7) {
    next.castling.bk = false;
  }

  next.turn = opposite(game.turn);
  next.lastMove = {
    from: { ...move.from },
    to: { ...move.to },
  };
  next.halfmove = type === "p" || move.captured ? 0 : game.halfmove + 1;
  next.fullmove = game.turn === "b" ? game.fullmove + 1 : game.fullmove;

  return next;
}

function locateKing(game, color) {
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if (game.board[row][col] === `${color}k`) {
        return { row, col };
      }
    }
  }
  return null;
}

function isSquareAttacked(game, row, col, byColor) {
  const pawnDir = byColor === "w" ? -1 : 1;
  const pawnRow = row - pawnDir;

  for (const dc of [-1, 1]) {
    const pr = pawnRow;
    const pc = col + dc;
    if (inBounds(pr, pc) && game.board[pr][pc] === `${byColor}p`) {
      return true;
    }
  }

  const knightJumps = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightJumps) {
    const nr = row + dr;
    const nc = col + dc;
    if (inBounds(nr, nc) && game.board[nr][nc] === `${byColor}n`) {
      return true;
    }
  }

  const lines = [
    [-1, 0, ["r", "q"]],
    [1, 0, ["r", "q"]],
    [0, -1, ["r", "q"]],
    [0, 1, ["r", "q"]],
    [-1, -1, ["b", "q"]],
    [-1, 1, ["b", "q"]],
    [1, -1, ["b", "q"]],
    [1, 1, ["b", "q"]],
  ];

  for (const [dr, dc, attackers] of lines) {
    let nr = row + dr;
    let nc = col + dc;
    while (inBounds(nr, nc)) {
      const piece = game.board[nr][nc];
      if (piece) {
        if (pieceColor(piece) === byColor && attackers.includes(pieceType(piece))) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) {
        continue;
      }
      const nr = row + dr;
      const nc = col + dc;
      if (inBounds(nr, nc) && game.board[nr][nc] === `${byColor}k`) {
        return true;
      }
    }
  }

  return false;
}

function isInCheck(game, color) {
  const king = locateKing(game, color);
  if (!king) {
    return false;
  }
  return isSquareAttacked(game, king.row, king.col, opposite(color));
}

function generateLegalMoves(game) {
  const pseudoMoves = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = game.board[row][col];
      if (!piece || pieceColor(piece) !== game.turn) {
        continue;
      }
      pseudoMoves.push(...generatePseudoMoves(game, row, col, piece));
    }
  }

  return pseudoMoves.filter((move) => {
    const next = applyMove(game, move);
    return !isInCheck(next, game.turn);
  });
}

function getGameResult(game) {
  const legal = generateLegalMoves(game);
  const inCheck = isInCheck(game, game.turn);

  if (legal.length === 0 && inCheck) {
    const winner = game.turn === "w" ? "Black" : "White";
    return {
      kind: "checkmate",
      title: `${winner} wins by checkmate`,
      detail: `${game.turn === "w" ? "White" : "Black"} has no legal moves.`,
    };
  }

  if (legal.length === 0) {
    return {
      kind: "stalemate",
      title: "Draw by stalemate",
      detail: "No legal moves remain, but the king is not in check.",
    };
  }

  return null;
}

function formatMove(game, move, piece) {
  const type = pieceType(piece);
  if (move.castle === "k") {
    return "O-O";
  }
  if (move.castle === "q") {
    return "O-O-O";
  }

  const pieceLabel = type === "p" ? "" : type.toUpperCase();
  const captureMarker = move.captured ? "x" : "-";
  const from = algebraic(move.from.row, move.from.col);
  const to = algebraic(move.to.row, move.to.col);
  const promotion = move.promotion ? `=${move.promotion.toUpperCase()}` : "";
  const suffixState = applyMove(game, move);
  const result = getGameResult(suffixState);
  const checkSuffix =
    result && result.kind === "checkmate"
      ? "#"
      : isInCheck(suffixState, suffixState.turn)
        ? "+"
        : "";

  if (type === "p" && move.captured) {
    return `${FILES[move.from.col]}x${to}${promotion}${checkSuffix}`;
  }

  return `${pieceLabel}${from}${captureMarker}${to}${promotion}${checkSuffix}`;
}

function positionalValue(game, piece, row, col) {
  const color = pieceColor(piece);
  const type = pieceType(piece);
  const forwardRow = color === "w" ? 7 - row : row;
  const centerDistance = Math.abs(3.5 - col) + Math.abs(3.5 - row);

  if (type === "p") {
    return forwardRow * 8 - centerDistance * 2;
  }
  if (type === "n" || type === "b") {
    return 20 - centerDistance * 4;
  }
  if (type === "q") {
    return 10 - centerDistance * 2;
  }
  if (type === "k") {
    return game.history.length < 18 ? -centerDistance * 3 : 14 - centerDistance * 2;
  }
  return 0;
}

function evaluate(game, result, depth) {
  if (result?.kind === "checkmate") {
    return game.turn === "w" ? 100000 - depth : -100000 + depth;
  }
  if (result?.kind === "stalemate") {
    return 0;
  }

  let score = 0;
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = game.board[row][col];
      if (!piece) {
        continue;
      }
      const value = PIECE_VALUES[pieceType(piece)] + positionalValue(game, piece, row, col);
      score += pieceColor(piece) === "b" ? value : -value;
    }
  }

  const mobility = generateLegalMoves(game).length;
  score += game.turn === "b" ? mobility * 2 : -mobility * 2;
  return score;
}

function minimax(game, depth, alpha, beta, maximizing) {
  const result = getGameResult(game);
  if (depth === 0 || result) {
    return evaluate(game, result, depth);
  }

  const moves = generateLegalMoves(game);
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const score = minimax(applyMove(game, move), depth - 1, alpha, beta, false);
      best = Math.max(best, score);
      alpha = Math.max(alpha, score);
      if (beta <= alpha) {
        break;
      }
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    const score = minimax(applyMove(game, move), depth - 1, alpha, beta, true);
    best = Math.min(best, score);
    beta = Math.min(beta, score);
    if (beta <= alpha) {
      break;
    }
  }
  return best;
}

function chooseAiMove(game, depth) {
  const moves = generateLegalMoves(game);
  if (moves.length === 0) {
    return null;
  }

  let bestScore = -Infinity;
  let bestMoves = [];

  moves.forEach((move) => {
    const next = applyMove(game, move);
    const score = minimax(next, depth - 1, -Infinity, Infinity, false);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  });

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function buildBoardPositions(boardFlipped) {
  const positions = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      positions.push(boardFlipped ? [7 - row, 7 - col] : [row, col]);
    }
  }
  return positions;
}

export default function ChessGame() {
  const [game, setGame] = useState(createInitialState);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [legalTargets, setLegalTargets] = useState([]);
  const [boardFlipped, setBoardFlipped] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const aiTimeoutRef = useRef(null);

  useEffect(() => {
    if (game.result || game.turn !== "b") {
      return undefined;
    }

    setAiThinking(true);
    aiTimeoutRef.current = window.setTimeout(() => {
      setGame((current) => {
        const move = chooseAiMove(current, 3);
        if (!move) {
          setAiThinking(false);
          return current;
        }

        const piece = current.board[move.from.row][move.from.col];
        const next = applyMove(current, move);
        next.history.push(formatMove(current, move, piece));
        next.result = getGameResult(next);
        setAiThinking(false);
        return next;
      });
    }, 220);

    return () => {
      if (aiTimeoutRef.current) {
        window.clearTimeout(aiTimeoutRef.current);
      }
    };
  }, [game]);

  const status = (() => {
    if (game.result) {
      return game.result;
    }
    if (aiThinking) {
      return { title: "AI is thinking...", detail: "Black is choosing a move." };
    }
    if (game.turn === "w") {
      return {
        title: isInCheck(game, "w") ? "Your king is in check" : "Your turn",
        detail: "White to move.",
      };
    }
    return {
      title: isInCheck(game, "b") ? "Black king is in check" : "AI turn",
      detail: "Black to move.",
    };
  })();

  const boardPositions = buildBoardPositions(boardFlipped);

  function handleSquareClick(row, col) {
    if (game.result || aiThinking || game.turn !== "w") {
      return;
    }

    const piece = game.board[row][col];

    if (selectedSquare) {
      const chosenMove = legalTargets.find((move) => move.to.row === row && move.to.col === col);
      if (chosenMove) {
        setGame((current) => {
          const currentPiece = current.board[chosenMove.from.row][chosenMove.from.col];
          const next = applyMove(current, chosenMove);
          next.history.push(formatMove(current, chosenMove, currentPiece));
          next.result = getGameResult(next);
          return next;
        });
        setSelectedSquare(null);
        setLegalTargets([]);
        return;
      }
    }

    if (piece && pieceColor(piece) === "w") {
      setSelectedSquare({ row, col });
      setLegalTargets(
        generateLegalMoves(game).filter(
          (move) => move.from.row === row && move.from.col === col,
        ),
      );
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  }

  function handleReset() {
    if (aiTimeoutRef.current) {
      window.clearTimeout(aiTimeoutRef.current);
    }
    setGame(createInitialState());
    setSelectedSquare(null);
    setLegalTargets([]);
    setAiThinking(false);
  }

  return (
    <main className="app">
      <section className="hero">
        <p className="eyebrow">Next.js Game</p>
        <h1>Chess 1v1 vs AI</h1>
        <p className="subtitle">
          Play as White. The AI controls Black and replies automatically after your move.
        </p>
      </section>

      <section className="game-shell">
        <div className="board-wrap">
          <div className="board-frame">
            <div className="board" aria-label="Chess board">
              {boardPositions.map(([row, col]) => {
                const piece = game.board[row][col];
                const target = legalTargets.find(
                  (move) => move.to.row === row && move.to.col === col,
                );
                const isSelected =
                  selectedSquare &&
                  selectedSquare.row === row &&
                  selectedSquare.col === col;
                const isLastMove =
                  game.lastMove &&
                  ((game.lastMove.from.row === row && game.lastMove.from.col === col) ||
                    (game.lastMove.to.row === row && game.lastMove.to.col === col));

                return (
                  <button
                    key={`${row}-${col}`}
                    type="button"
                    className={[
                      "square",
                      (row + col) % 2 === 0 ? "light" : "dark",
                      isSelected ? "selected" : "",
                      target ? (target.captured ? "capture" : "legal") : "",
                      isLastMove ? "last-move" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => handleSquareClick(row, col)}
                  >
                    {piece ? PIECES[piece] : ""}
                    {col === (boardFlipped ? 7 : 0) ? (
                      <span className="coord rank">{8 - row}</span>
                    ) : null}
                    {row === (boardFlipped ? 0 : 7) ? (
                      <span className="coord file">{FILES[col]}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="side-panel">
          <div className="panel">
            <h2>Status</h2>
            <p>{status.title}</p>
            <p className="detail">{status.detail}</p>
          </div>

          <div className="panel">
            <h2>Controls</h2>
            <button className="button" type="button" onClick={handleReset}>
              New Game
            </button>
            <button
              className="button"
              type="button"
              onClick={() => setBoardFlipped((current) => !current)}
            >
              Flip Board
            </button>
          </div>

          <div className="panel">
            <h2>Moves</h2>
            <ol className="move-list">
              {game.history.map((move, index) => (
                <li key={`${index}-${move}`}>{`${index + 1}. ${move}`}</li>
              ))}
            </ol>
          </div>
        </aside>
      </section>
    </main>
  );
}
