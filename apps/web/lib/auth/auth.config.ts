import { NextAuthOptions } from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import SlackProvider from "next-auth/providers/slack"
import DiscordProvider from "next-auth/providers/discord"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "@/lib/db/prisma"

export const authConfig: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as any,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: 'openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send',
          prompt: "consent",
          access_type: "offline",
          response_type: "code"
        }
      },
    }),
    SlackProvider({
      clientId: process.env.SLACK_CLIENT_ID!,
      clientSecret: process.env.SLACK_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: 'channels:read,channels:history,users:read,users:read.email,chat:write'
        }
      }
    }),
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: 'identify email guilds guilds.members.read'
        }
      }
    })
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id
      }
      return session
    },
    async signIn({ user, account, profile }) {
      // Implement Zero Trust: Log all authentication attempts
      const ipAddress = 'unknown' // In production, get from request headers
      console.log(`[AUDIT] Authentication attempt: ${user.email} from ${ipAddress}`)

      if (account && account.provider === "google") {
        // Encrypt sensitive tokens before storage
        const { encryptCredentials } = await import('@/lib/security/encryption')

        const encryptedCredentials = await encryptCredentials({
          accessToken: account.access_token,
          refreshToken: account.refresh_token,
          expiresAt: account.expires_at
        })

        // Store the encrypted credentials
        await prisma.channel.upsert({
          where: {
            userId_type_accountId: {
              userId: user.id!,
              type: "GMAIL",
              accountId: profile?.email!
            }
          },
          create: {
            userId: user.id!,
            type: "GMAIL",
            name: `Gmail - ${profile?.email}`,
            accountId: profile?.email,
            credentials: encryptedCredentials // Store encrypted
          },
          update: {
            credentials: encryptedCredentials // Store encrypted
          }
        })
      }
      return true
    }
  },
  session: {
    strategy: "jwt"
  },
  pages: {
    signIn: "/auth/signin",
    error: "/auth/error",
  }
}