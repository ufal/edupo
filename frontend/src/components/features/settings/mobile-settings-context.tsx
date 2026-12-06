'use client'

import { createContext } from 'react'
import type { PoemSettingItem } from '@/config/poem-settings'

export const MobileSettingsContext = createContext<PoemSettingItem | null>(null)
