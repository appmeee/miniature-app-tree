import { NextResponse } from "next/server";
import { auth } from "@/auth";
import type { GuildVoiceState } from "@/lib/integrations/discord/voice";

/**
 * GET /api/integrations/discord/voice
 *
 * Fetches current voice channel state for all Discord guilds.
 * Proxies to the voice server which maintains a persistent Discord connection.
 *
 * Query params:
 * - guildId (optional): Filter to a specific guild
 *
 * Returns: { voiceStates: GuildVoiceState[] }
 */
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const voiceServerUrl = process.env.VOICE_SERVER_URL;
    if (!voiceServerUrl) {
      console.error("[Discord Voice API] VOICE_SERVER_URL not configured");
      return NextResponse.json(
        { error: "Voice server not configured", voiceStates: [] },
        { status: 503 },
      );
    }

    const { searchParams } = new URL(request.url);
    const guildIdFilter = searchParams.get("guildId");

    // Build URL with optional guildId filter
    const url = new URL("/api/voice/states", voiceServerUrl);
    if (guildIdFilter) {
      url.searchParams.set("guildId", guildIdFilter);
    }

    // Proxy request to voice server
    const voiceServerSecret = process.env.VOICE_SERVER_SECRET;
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...(voiceServerSecret && { Authorization: `Bearer ${voiceServerSecret}` }),
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        "[Discord Voice API] Voice server error:",
        response.status,
        errorText,
      );
      return NextResponse.json(
        { error: "Voice server error", voiceStates: [] },
        { status: response.status },
      );
    }

    const data = await response.json();

    // Transform voice server response to match expected GuildVoiceState format
    // Deduplicate guilds by guildId to prevent React key collisions
    const seenGuildIds = new Set<string>();
    const voiceStates: GuildVoiceState[] = data.voiceStates
      .filter((guild: { guildId: string }) => {
        if (seenGuildIds.has(guild.guildId)) {
          console.warn(
            `[Discord Voice API] Duplicate guildId: ${guild.guildId}`,
          );
          return false;
        }
        seenGuildIds.add(guild.guildId);
        return true;
      })
      .map(
        (guild: {
          guildId: string;
          guildName: string;
          guildIcon: string | null;
          channels: Array<{
            id: string;
            name: string;
            participants: Array<{
              id: string;
              name: string;
              avatar: string | null;
              source: "discord" | "appmeee";
              speaking: boolean;
              muted: boolean;
              deafened: boolean;
            }>;
          }>;
        }) => {
          // Deduplicate channels within the guild
          const seenChannelIds = new Set<string>();
          const uniqueChannels = guild.channels.filter((channel) => {
            if (seenChannelIds.has(channel.id)) {
              console.warn(
                `[Discord Voice API] Duplicate channel ${channel.id} in guild ${guild.guildId}`,
              );
              return false;
            }
            seenChannelIds.add(channel.id);
            return true;
          });

          return {
            guildId: guild.guildId,
            guildName: guild.guildName,
            guildIcon: guild.guildIcon,
            memberCount: 0,
            channels: uniqueChannels.map((channel) => ({
              id: channel.id,
              name: channel.name,
              guildId: guild.guildId,
              guildName: guild.guildName,
              position: 0,
              parentId: null,
              parentName: null,
              userLimit: 0,
              bitrate: 64000,
              rtcRegion: null,
              participants: channel.participants.map((p) => ({
                userId: p.id,
                username: p.name,
                discriminator: "0",
                avatar: p.avatar,
                nickname: null,
                voiceState: {
                  selfMute: p.muted,
                  selfDeaf: p.deafened,
                  streaming: false,
                  video: false,
                },
                speaking: p.speaking,
              })),
            })),
          };
        },
      );

    return NextResponse.json({
      voiceStates,
      fetchedAt: data.fetchedAt,
    });
  } catch (error) {
    console.error("[Discord Voice API] Error fetching voice state:", error);

    return NextResponse.json(
      { error: "Failed to fetch voice state", voiceStates: [] },
      { status: 500 },
    );
  }
}
