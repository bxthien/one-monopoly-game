export class BattleshipTurnTimer {
  private interval: ReturnType<typeof setInterval> | null = null;
  private remainingSeconds = 0;

  start(
    seconds: number,
    onTick: (remainingSeconds: number) => void,
    onTimeout: () => void
  ): void {
    this.stop();
    if (seconds <= 0) return;
    this.remainingSeconds = seconds;
    onTick(this.remainingSeconds);
    this.interval = setInterval(() => {
      this.remainingSeconds -= 1;
      onTick(Math.max(0, this.remainingSeconds));
      if (this.remainingSeconds <= 0) {
        this.stop();
        onTimeout();
      }
    }, 1000);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  getRemainingSeconds(): number | null {
    return this.interval ? this.remainingSeconds : null;
  }
}
