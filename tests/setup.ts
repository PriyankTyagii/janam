import { vi } from 'vitest'

// Unit tests never call paid APIs: blank the keys Vite reads from .env.
vi.stubEnv('VITE_LLM_API_KEY', '')
vi.stubEnv('VITE_SARVAM_API_KEY', '')
