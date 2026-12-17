import { GridSize } from '../../types/puzzle';
import { ShortestMovesStatus } from './types';

/**
 * 空白マスを除く全ピースのマンハッタン距離の合計を計算する。
 * 正解配置における各ピースの位置 (goalRow, goalCol) と現在位置 (currRow, currCol) の差の絶対値の総和。
 */
export function calculateManhattanDistance(board: number[], gridSize: GridSize): number {
  const totalTiles = gridSize * gridSize;
  const blankId = totalTiles - 1;
  let distance = 0;

  for (let i = 0; i < totalTiles; i++) {
    const tile = board[i];
    if (tile === blankId) {
      continue; // 空白マスは除外
    }

    const currRow = Math.floor(i / gridSize);
    const currCol = i % gridSize;
    const goalRow = Math.floor(tile / gridSize);
    const goalCol = tile % gridSize;

    distance += Math.abs(currRow - goalRow) + Math.abs(currCol - goalCol);
  }

  return distance;
}

/**
 * 各行・列で、順番を直すためにその行・列から退避する必要がある
 * ピース数の下限を合計する。退避しないピースは、目標位置の順番が
 * 昇順でなければならないため、下限は「個数 − 最長増加部分列の長さ」。
 * 同じピースが複数の反転に関わっても、ペアごとには数えない。
 * 退避と復帰の2手はマンハッタン距離に含まれない。行の退避は縦移動、
 * 列の退避は横移動なので、両方向の追加手数を合計できる。
 */
export function calculateLinearConflict(board: number[], gridSize: GridSize): number {
  const blankId = gridSize * gridSize - 1;
  // tails[k] は長さ k + 1 の増加部分列の末尾の最小値。各行・列で再利用する。
  const tails: number[] = [];
  let detours = 0;

  for (const byRow of [true, false]) {
    for (let line = 0; line < gridSize; line++) {
      let count = 0;
      let lisLength = 0;
      for (let offset = 0; offset < gridSize; offset++) {
        const tile = board[byRow ? line * gridSize + offset : offset * gridSize + line];
        if (tile === blankId) continue;

        const goalRow = Math.floor(tile / gridSize);
        const goalCol = tile % gridSize;
        if ((byRow ? goalRow : goalCol) !== line) continue;
        const goalOffset = byRow ? goalCol : goalRow;
        count++;

        // goalOffset 以上の最初の末尾を置き換えるか、部分列を1つ伸ばす。
        let i = 0;
        while (i < lisLength && tails[i] < goalOffset) i++;
        tails[i] = goalOffset;
        if (i === lisLength) lisLength++;
      }
      detours += count - lisLength;
    }
  }
  return detours;
}

/**
 * マンハッタン距離 + 線形コンフリクト (h = MD + 2 * LC) を計算する。
 */
export function calculateHeuristic(board: number[], gridSize: GridSize): number {
  const md = calculateManhattanDistance(board, gridSize);
  const lc = calculateLinearConflict(board, gridSize);
  return md + 2 * lc;
}

/**
 * 状態と数値に応じた表示用文字列を生成する。
 *
 * 表示例:
 * - 探索中: `最短 計算中…`
 * - 確定: `最短 42手（0.5秒）`
 * - タイムアウト: `最短 32手以上（3.0秒）`
 * - 下限のみ (5x5, 6x6): `最短 32手以上`
 * - エラー時: `最短 32手以上`
 */
export function formatShortestMoves(
  status: ShortestMovesStatus,
  moves: number | null,
  elapsedSeconds: number | null
): string {
  switch (status) {
    case 'calculating':
    case 'idle':
      return '最短 計算中…';

    case 'exact':
      if (moves === null) return '最短 計算中…';
      if (elapsedSeconds !== null) {
        return `最短 ${moves}手（${elapsedSeconds.toFixed(1)}秒）`;
      }
      return `最短 ${moves}手`;

    case 'timeout':
      if (moves === null) return '最短 計算中…';
      if (elapsedSeconds !== null) {
        return `最短 ${moves}手以上（${elapsedSeconds.toFixed(1)}秒）`;
      }
      return `最短 ${moves}手以上`;

    case 'lower_bound':
    case 'error':
      if (moves === null) return '最短 計算中…';
      return `最短 ${moves}手以上`;

    default:
      return '最短 計算中…';
  }
}
