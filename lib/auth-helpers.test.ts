import { describe, it, expect, vi } from 'vitest'
import { requireUserId, isUnauthorized } from './auth-helpers'
import { NextResponse } from 'next/server'
import { auth } from '@/auth'

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}))

vi.mock('next/server', () => ({
  NextResponse: {
    json: vi.fn((body, init) => ({ ...body, ...init, _isNextResponse: true })),
  },
}))

describe('auth-helpers', () => {
  describe('requireUserId', () => {
    it('returns userId if session exists', async () => {
      vi.mocked(auth).mockResolvedValueOnce({ userId: 'user123' } as any)
      const result = await requireUserId()
      expect(result).toBe('user123')
    })

    it('returns 401 NextResponse if session is null', async () => {
      vi.mocked(auth).mockResolvedValueOnce(null)
      const result = await requireUserId()
      expect((result as any).error).toBe('unauthorized')
      expect((result as any).status).toBe(401)
    })
  })

  describe('isUnauthorized', () => {
    it('returns true if value is NextResponse', () => {
      // Mock instance check for our mock object
      const res = new Response()
      Object.defineProperty(res, '_isNextResponse', { value: true })
      
      // Override instanceof for this test
      const originalHasInstance = Object.defineProperty(NextResponse, Symbol.hasInstance, {
        value: (instance: any) => instance?._isNextResponse === true
      })
      
      const mockNextResponse = { _isNextResponse: true } as any
      expect(isUnauthorized(mockNextResponse)).toBe(true)
    })

    it('returns false if value is a string', () => {
      expect(isUnauthorized('user123')).toBe(false)
    })
  })
})
