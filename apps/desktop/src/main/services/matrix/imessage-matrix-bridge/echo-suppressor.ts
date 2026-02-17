export class EchoSuppressor {
  private outboundEchos = new Map<string, number>();
  private inboundEchos = new Map<string, number>();

  private static readonly OUTBOUND_TTL = 60_000;
  private static readonly INBOUND_TTL = 30_000;

  markOutbound(matrixEventId: string): void {
    this.outboundEchos.set(matrixEventId, Date.now());
  }

  isOutboundEcho(matrixEventId: string): boolean {
    if (!this.outboundEchos.has(matrixEventId)) {
      return false;
    }
    this.outboundEchos.delete(matrixEventId);
    return true;
  }

  markInbound(chatId: number, text: string): void {
    this.inboundEchos.set(this.inboundKey(chatId, text), Date.now());
  }

  isInboundEcho(chatId: number, text: string, isFromMe: boolean): boolean {
    if (!isFromMe) {
      return false;
    }

    const key = this.inboundKey(chatId, text);
    if (!this.inboundEchos.has(key)) {
      return false;
    }
    this.inboundEchos.delete(key);
    return true;
  }

  cleanup(): void {
    const now = Date.now();

    for (const [id, ts] of this.outboundEchos) {
      if (now - ts > EchoSuppressor.OUTBOUND_TTL) {
        this.outboundEchos.delete(id);
      }
    }

    for (const [key, ts] of this.inboundEchos) {
      if (now - ts > EchoSuppressor.INBOUND_TTL) {
        this.inboundEchos.delete(key);
      }
    }
  }

  private inboundKey(chatId: number, text: string): string {
    return `${chatId}:${text}`;
  }
}
