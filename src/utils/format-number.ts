/** How the app writes its numbers, the same way everywhere */
export const fmtInt = (v: number) => Math.round(v).toLocaleString("en-US");
export const fmtUsd = (v: number) => `$${fmtInt(v)}`;
export const fmtPct = (v: number) => `${v.toFixed(1)}%`;
export const fmtDec1 = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const fmtSunHrs = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
