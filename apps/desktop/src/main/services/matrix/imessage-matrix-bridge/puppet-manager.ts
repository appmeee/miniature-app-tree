import crypto from "node:crypto";

export class PuppetManager {
  private readonly asToken: string;
  private readonly homeserverUrl: string;
  private readonly botUserId: string;
  private readonly userMxid: string;

  constructor({
    asToken,
    homeserverUrl,
    botUserId,
    userMxid,
  }: {
    asToken: string;
    homeserverUrl: string;
    botUserId: string;
    userMxid: string;
  }) {
    this.asToken = asToken;
    this.homeserverUrl = homeserverUrl;
    this.botUserId = botUserId;
    this.userMxid = userMxid;
  }

  async sendAsUser(
    roomId: string,
    content: Record<string, unknown>
  ): Promise<string> {
    const txnId = crypto.randomUUID();
    const encodedRoom = encodeURIComponent(roomId);
    const encodedUser = encodeURIComponent(this.userMxid);
    const url = `${this.homeserverUrl}/_matrix/client/v3/rooms/${encodedRoom}/send/m.room.message/${txnId}?user_id=${encodedUser}`;

    const res = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${this.asToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(content),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `sendAsUser failed (${res.status}): ${body}`
      );
    }

    const data = (await res.json()) as { event_id: string };
    return data.event_id;
  }

  async sendAsBot(
    roomId: string,
    content: Record<string, unknown>
  ): Promise<string> {
    const txnId = crypto.randomUUID();
    const encodedRoom = encodeURIComponent(roomId);
    const url = `${this.homeserverUrl}/_matrix/client/v3/rooms/${encodedRoom}/send/m.room.message/${txnId}`;

    const res = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${this.asToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(content),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `sendAsBot failed (${res.status}): ${body}`
      );
    }

    const data = (await res.json()) as { event_id: string };
    return data.event_id;
  }

  getBotUserId(): string {
    return this.botUserId;
  }

  getUserMxid(): string {
    return this.userMxid;
  }
}
