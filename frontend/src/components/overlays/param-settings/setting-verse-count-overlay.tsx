'use client'

import { useEffect, useState } from 'react'
import {
  DEFAULT_MAX_STROPHES,
  MAX_STROPHES,
  MIN_STROPHES,
  STROPHE_COUNT_STEP,
  isValidMaxStrophes,
  getRandomMaxStrophes
} from '@/config/poem-param-max-strophes'
import { ShellOverlay } from '../shell-overlay'
import { ShellControlPanel } from '../shell-control-panel'
import { LockedParamOverlay } from './locked-param-overlay'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Input } from '@/components/ui/input'
import { usePoemStore } from '@/stores/poem-store'
import { getParameterAvailability } from '@/config/poem-param-dependencies'
import { poemParamInfoTexts } from '@/config/poem-param-info-texts'

import {
  MIN_VERSES,
  MAX_VERSES,
  VERSE_COUNT_STEP,
  DEFAULT_VERSE_COUNT,
  isValidVerseCount,
  getRandomVerseCount,
} from '@/config/poem-param-verse-count'

export function SettingVerseCountOverlay({ onClose }: { onClose: () => void }) {
  const params = usePoemStore((state) => state.params)
  const mobileUnset = usePoemStore((state) => state.mobileUnset)
  const setMobileUnset = usePoemStore((state) => state.setMobileUnset)
  const isEditable = getParameterAvailability(params, mobileUnset).verseCount
  const storedVerseCount = usePoemStore((state) => state.params.verseCount)
  const updateParams = usePoemStore((state) => state.updateParams)

  useEffect(() => {
    if (!isEditable) return
    setMobileUnset('verseCount', false)
    if (typeof storedVerseCount !== 'number') {
      updateParams({ verseCount: DEFAULT_VERSE_COUNT })
    }
  }, [storedVerseCount, updateParams, isEditable, setMobileUnset])

  const verseCount = storedVerseCount ?? DEFAULT_VERSE_COUNT
  const [inputValue, setInputValue] = useState(String(verseCount))

  useEffect(() => {
    setInputValue(String(verseCount))
  }, [verseCount])


  const storedMaxStrophes = usePoemStore(
    (state) => state.params.maxStrophes,
  )

  useEffect(() => {
    if (!isEditable) return
    setMobileUnset('maxStrophes', false)
    if (typeof storedMaxStrophes !== 'number') {
      updateParams({
        maxStrophes: DEFAULT_MAX_STROPHES,
      })
    }
  }, [storedMaxStrophes, updateParams, isEditable, setMobileUnset])

  const maxStrophes =
    storedMaxStrophes ?? DEFAULT_MAX_STROPHES

  const [maxStrophesInputValue, setMaxStrophesInputValue] = useState(
    String(maxStrophes),
  )

  useEffect(() => {
    setMaxStrophesInputValue(String(maxStrophes))
  }, [maxStrophes])

  if (!isEditable) {
    return (
      <LockedParamOverlay
        iconName="verseList"
        title={poemParamInfoTexts.verseCount.title}
        infoText={poemParamInfoTexts.verseCount.text}
        onClose={onClose}
        messageTitle="Počet veršů je určen zvolenou formou"
        messageBody="U sonetu, limeriku a haiku nastavuje počet veršů automaticky generátor."
      />
    )
  }

  return (
    <ShellOverlay variant="menu" className="bg-yellow-50">
      <ShellControlPanel
        iconName="verseList"
        title={poemParamInfoTexts.verseCount.title}
        onClose={onClose}
        infoText={poemParamInfoTexts.verseCount.text}
      />

      <div className="px-5 pt-8">
        <p className="typo-large text-grey-700">
          Nastavte počet veršů
        </p>

        <div className="mt-4 flex items-center gap-5">
          <label className="typo-body font-semibold text-grey-900">
            Počet veršů a slok
          </label>

        <Input
          type="number"
          min={MIN_VERSES}
          max={MAX_VERSES}
          step={VERSE_COUNT_STEP}
          value={inputValue}
          className="flex-1"
          onChange={(event) => {
            const nextInputValue = event.target.value
            setInputValue(nextInputValue)

            const nextValue = Number(nextInputValue)

            if (!isValidVerseCount(nextValue)) return

            updateParams({ verseCount: nextValue })
          }}
          onBlur={() => {
            setInputValue(String(verseCount))
          }}
        />
        </div>

        <Slider
          colorTheme="green"
          className="mt-4"
          min={MIN_VERSES}
          max={MAX_VERSES}
          step={VERSE_COUNT_STEP}
          value={[verseCount]}
          onValueChange={(value) => {
            updateParams({
              verseCount: value[0] ?? verseCount,
            })
          }}
        />

        <section className="mt-12 pt-8">
          <p className="typo-large text-grey-700">
            Nastavte maximální počet slok
          </p>

          <div className="mt-4 flex items-center gap-5">
            <label className="typo-body font-semibold text-grey-900">
              Maximální počet slok
            </label>

            <Input
              type="number"
              min={MIN_STROPHES}
              max={MAX_STROPHES}
              step={STROPHE_COUNT_STEP}
              value={maxStrophesInputValue}
              className="min-w-0 flex-1"
              onChange={(event) => {
                const nextInputValue = event.target.value
                setMaxStrophesInputValue(nextInputValue)

                const nextValue = Number(nextInputValue)

                if (!isValidMaxStrophes(nextValue)) return

                updateParams({ maxStrophes: nextValue })
              }}
              onBlur={() => {
                setMaxStrophesInputValue(String(maxStrophes))
              }}
            />
          </div>

          <Slider
            colorTheme="green"
            className="mt-4"
            min={MIN_STROPHES}
            max={MAX_STROPHES}
            step={STROPHE_COUNT_STEP}
            value={[maxStrophes]}
            onValueChange={(value) => {
              updateParams({
                maxStrophes: value[0] ?? maxStrophes,
              })
            }}
          />
        </section>

        <Button
          type="button"
          variant="primary"
          size="md"
          className="mt-4 px-10"
          onClick={() => {
            const maxStrophes = getRandomMaxStrophes();
            console.log('Random maxStrophes:', maxStrophes);

            updateParams({
              verseCount: getRandomVerseCount(),
              maxStrophes: maxStrophes
            })
          }}
        >
          Nastavit náhodně
        </Button>
      </div>

    </ShellOverlay>
  )
}