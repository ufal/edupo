'use client'

import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/libs/utils'

import { RHYME_VALUES } from '@/config/poem-param-rhyme-scheme'
import type { RhymeValue } from '@/config/poem-param-rhyme-scheme'

export type { RhymeValue } from '@/config/poem-param-rhyme-scheme'
export type RhymeDisplayValue = RhymeValue | '-'

const valueClasses: Record<RhymeDisplayValue, string> = {
  A: 'bg-purple-100 text-zinc-900',
  B: 'bg-cyan-200 text-zinc-900',
  C: 'bg-teal-100 text-zinc-900',
  D: 'bg-orange-100 text-zinc-900',
  E: 'bg-indigo-200 text-zinc-900',
  X: 'bg-yellow-200 text-zinc-900',
  '-': 'bg-zinc-100 text-zinc-900',
}

type RhymeSlotSelectProps = {
  value: RhymeDisplayValue
  disabled?: boolean
  isOpen: boolean
  allowEmptySelection?: boolean
  mobile?: boolean
  onOpenChange: (open: boolean) => void
  onChange: (value: RhymeValue) => void
}

export function RhymeSlotSelect({
  value,
  disabled,
  isOpen,
  allowEmptySelection = false,
  mobile = false,
  onOpenChange,
  onChange,
}: RhymeSlotSelectProps) {
  if (disabled || (value === '-' && !allowEmptySelection)) {
    return (
      <button
        type="button"
        disabled
        className={cn("flex h-9 min-w-14 items-center justify-center rounded-full bg-grey-300 px-4 typo-small text-zinc-100", mobile && "h-8 w-full min-w-0 px-2")}
      >
        –
      </button>
    )
  }

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Zavřít výběr"
          onClick={() => onOpenChange(false)}
          className={cn("fixed inset-0 z-80", mobile ? "bg-yellow-50/80" : "bg-purple-500/75")}
        />
      )}

      <div className={cn('relative', isOpen && 'z-90')}>
        <button
          type="button"
          onClick={() => onOpenChange(!isOpen)}
          className={cn(
            'flex h-9 min-w-14 items-center justify-between gap-1 rounded-full px-3.5 typo-small',
            valueClasses[value],
            mobile && 'h-8 w-full min-w-0 px-3',
          )}
        >
          {value}
          <ChevronDown size={14} strokeWidth={2.4} className="text-slate-400" />
        </button>

        {isOpen && (
          <div className={cn("absolute left-0 top-11 z-100 w-14.5 rounded-[20px] bg-white p-1 shadow-lg", mobile && "top-9 w-full min-w-[76px]")}>
            <div className="flex flex-col gap-1">
              {RHYME_VALUES.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    onChange(option)
                    onOpenChange(false)
                  }}
                  className={cn(
                    'flex h-9 items-center justify-between rounded-full px-2.5 typo-small',
                    valueClasses[option],
                  )}
                >
                  <span className="w-4 text-left">{option}</span>

                  <span className="grid size-4 place-items-center">
                    {option === value && (
                      <Check size={14} strokeWidth={2.4} className="text-slate-400" />
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  )
}