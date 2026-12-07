// 時間切れを知らせる音。音声ファイルは使わず、Web Audio API で鳴らす。
// ブラウザはユーザーの操作なしに音を出させないので、「開始」「再開」を押したときに unlockChime() で準備しておく。

let ctx: AudioContext | null = null;

/** 「開始」「再開」のクリックの中で呼ぶ。以後、タイマーから音を出せるようになる */
export function unlockChime(): void {
  if (typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    // 音が出せない環境では何もしない
  }
}

/** ピンポンと3回鳴らす（約2.5秒） */
export function playChime(): void {
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const t0 = ctx.currentTime + 0.05;
  for (let i = 0; i < 3; i++) {
    tone(ctx, 880, t0 + i * 0.8, 0.35);
    tone(ctx, 660, t0 + i * 0.8 + 0.3, 0.45);
  }
}

function tone(c: AudioContext, freq: number, at: number, length: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.3, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + length + 0.05);
}
