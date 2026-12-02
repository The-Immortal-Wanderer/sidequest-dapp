import { getBytes, keccak256, toUtf8Bytes } from "ethers";

/** The six sigil colours, all from the design tokens in styles.css. */
export const SIGIL_PALETTE = ["#FFE14D", "#FF5CA8", "#4D6BFE", "#2EE6A6", "#FF8A3D", "#FF4D4D"] as const;

export interface SigilCells {
  /** 5 rows × 5 columns; true = painted cell. Columns 3–4 mirror columns 1–0. */
  cells: boolean[][];
  color: string;
}

/**
 * Deterministic 5×5 mirrored pixel grid from an address.
 * Hash = keccak256 of the lower-cased address. Bytes 0–14 give the left 3 columns
 * (one bit per cell, lowest bit), byte 31 picks the palette colour.
 */
export function sigilCells(address: string): SigilCells {
  const hash = getBytes(keccak256(toUtf8Bytes(address.toLowerCase())));
  const cells: boolean[][] = [];
  for (let r = 0; r < 5; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < 3; c++) row.push((hash[r * 3 + c]! & 1) === 1);
    row.push(row[1]!, row[0]!);
    cells.push(row);
  }
  return { cells, color: SIGIL_PALETTE[hash[31]! % SIGIL_PALETTE.length]! };
}
