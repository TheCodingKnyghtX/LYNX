"use strict";
const assert=require("assert"),fs=require("fs"),path=require("path");
const source=fs.readFileSync(path.join(__dirname,"../examples/chess.lynx"),"utf8");
const line=source.split("\n").find(x=>x.startsWith("state createChessGame = "));
assert(line,"chess engine state missing");
const create=Function("return ("+line.slice("state createChessGame = ".length)+")")();
const play=(game,moves)=>moves.forEach(x=>assert(game.play(x.slice(0,2),x.slice(2,4),x[4]||"Q"),x));
let game=create(); play(game,["f2f3","e7e5","g2g4","d8h4"]); assert.equal(game.result.type,"checkmate"); assert.equal(game.result.winner,"b"); assert(game.history.at(-1).san.endsWith("#"));
game=create(); play(game,["e2e4","e7e5","g1f3","b8c6","f1e2","g8f6","e1g1"]); assert.equal(game.board[7][6],"K"); assert.equal(game.board[7][5],"R"); assert.equal(game.history.at(-1).san,"O-O");
game=create(); play(game,["e2e4","a7a6","e4e5","d7d5","e5d6"]); assert.equal(game.board[2][3],"P"); assert.equal(game.board[3][3],"");
game=create(); game.board=Array.from({length:8},()=>Array(8).fill(""));game.board[7][4]="K";game.board[0][4]="k";game.board[1][0]="P";game.turn="w";game.castling={K:0,Q:0,k:0,q:0};game.enPassant=null;game.positions={};assert(game.play("a7","a8","N"));assert.equal(game.board[0][0],"N");
game=create(); game.board=Array.from({length:8},()=>Array(8).fill(""));game.board[0][0]="k";game.board[2][2]="K";game.board[3][1]="Q";game.turn="w";game.castling={K:0,Q:0,k:0,q:0};game.enPassant=null;game.positions={};assert(game.play("b5","b6"));assert.equal(game.result.type,"stalemate");
game=create();game.board=Array.from({length:8},()=>Array(8).fill(""));game.board[7][4]="K";game.board[0][4]="k";game.board[1][4]="Q";game.turn="w";game.castling={K:0,Q:0,k:0,q:0};game.enPassant=null;assert.equal(game.play("e7","e8"),false,"a king may not be captured");

// Castling is illegal through an attacked square.
game=create(); game.board=Array.from({length:8},()=>Array(8).fill("")); game.board[7][4]="K"; game.board[7][7]="R"; game.board[0][0]="k"; game.board[0][5]="r"; game.turn="w"; game.castling={K:1,Q:0,k:0,q:0}; game.enPassant=null; game.positions={}; assert.strictEqual(game.play("e1","g1"),false);

// En passant is rejected when removing the pawn would expose its own king.
game=create(); game.board=Array.from({length:8},()=>Array(8).fill("")); game.board[7][4]="K"; game.board[0][0]="k"; game.board[0][4]="r"; game.board[3][4]="P"; game.board[3][3]="p"; game.turn="w"; game.castling={K:0,Q:0,k:0,q:0}; game.enPassant={r:2,c:3}; game.positions={}; assert.strictEqual(game.play("e5","d6"),false);

// Moving a rook permanently removes that side's castling right.
game=create(); game.board=Array.from({length:8},()=>Array(8).fill("")); game.board[7][4]="K"; game.board[7][7]="R"; game.board[0][4]="k"; game.turn="w"; game.castling={K:1,Q:0,k:0,q:0}; game.enPassant=null; game.positions={}; play(game,["h1h2","e8e7","h2h1","e7e8"]); assert.strictEqual(game.play("e1","g1"),false);

// Threefold repetition is claimable; fivefold repetition is automatic.
game=create(); play(game,["g1f3","g8f6","f3g1","f6g8","g1f3","g8f6","f3g1","f6g8"]); assert.strictEqual(game.canClaimDraw(),true); assert.strictEqual(game.claimDraw(),true); assert.strictEqual(game.result.type,"threefold repetition");
game=create(); for(let i=0;i<4;i++) play(game,["g1f3","g8f6","f3g1","f6g8"]); assert.strictEqual(game.result.type,"fivefold-repetition");

// Fifty moves are claimable and seventy-five moves are automatic, with non-dead material.
game=create(); game.board=Array.from({length:8},()=>Array(8).fill("")); game.board[7][4]="K"; game.board[7][0]="R"; game.board[0][4]="k"; game.board[0][7]="r"; game.turn="w"; game.castling={K:0,Q:0,k:0,q:0}; game.enPassant=null; game.positions={}; game.halfmove=99; assert(game.play("a1","a2")); assert.strictEqual(game.canClaimDraw(),true);
game=create(); game.board=Array.from({length:8},()=>Array(8).fill("")); game.board[7][4]="K"; game.board[7][0]="R"; game.board[0][4]="k"; game.board[0][7]="r"; game.turn="w"; game.castling={K:0,Q:0,k:0,q:0}; game.enPassant=null; game.positions={}; game.halfmove=149; assert(game.play("a1","a2")); assert.strictEqual(game.result.type,"seventy-five-move");

// Public move helper rejects malformed squares and invalid promotion pieces.
game=create(); assert.strictEqual(game.play("z9","e4"),false); assert.strictEqual(game.play("e2","e4","X"),false); assert.strictEqual(game.board[6][4],"P");

console.log("Chess rules tests passed: checkmate, castling, en passant, promotion, stalemate, and king safety.");
