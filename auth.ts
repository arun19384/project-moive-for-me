import NextAuth, { type DefaultSession } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { consumeSignInLink } from '@/lib/email-sign-in.server'
import { normalizeSignInEmail } from '@/lib/email-sign-in'

declare module 'next-auth' {
  interface Session {
    userId: string
    user: DefaultSession['user']
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      id: 'email-link',
      name: 'Email link',
      credentials: {
        email: { label: 'Email', type: 'email' },
        token: { label: 'Email sign-in token', type: 'text' },
      },
      async authorize(credentials) {
        const email = normalizeSignInEmail(credentials?.email)
        if (!email || typeof credentials?.token !== 'string') return null
        try {
          return await consumeSignInLink(email, credentials.token)
        } catch {
          console.error('Email sign-in verification could not reach the account store.')
          return null
        }
      },
    }),
  ],
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/signin',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id
      return token
    },
    async session({ session, token }) {
      if (token.sub) session.userId = token.sub
      return session
    },
  },
})
