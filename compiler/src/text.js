"use strict";
// Small text helpers shared by the stages.

function nearest(input, choices) { let best = null, score = Infinity; for (const choice of choices) { const d = distance(input.toLowerCase(), choice.toLowerCase()); if (d < score) { score = d; best = choice; } } return score <= Math.max(2, Math.floor(input.length / 2)) ? best : null; }
function distance(a, b) { const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j += 1) dp[0][j] = j; for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) dp[i][j] = Math.min(dp[i-1][j]+1, dp[i][j-1]+1, dp[i-1][j-1]+(a[i-1] === b[j-1] ? 0 : 1)); return dp[a.length][b.length]; }
function stripQuotes(value) { if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")) || (value.startsWith("`") && value.endsWith("`")))) return value.slice(1, -1); return value; }

module.exports = { nearest, distance, stripQuotes };
