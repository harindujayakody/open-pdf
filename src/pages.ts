export type Margins = [number, number, number, number]; // top, right, bottom, left in display percentages
export type Edit = { n: number; turn: number; crop: Margins };
export function rotate([top, right, bottom, left]: Margins): Margins {
  return [left, top, right, bottom];
}
export const zero: Margins = [0, 0, 0, 0];
