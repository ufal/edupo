'use client'

import { ShellOverlay } from './../shell-overlay'
import { ShellControlPanel } from '../shell-control-panel'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { usePoemStore } from '@/stores/poem-store'
import { PoemForm } from '@/types/poem'
import { poemParamInfoTexts } from '@/config/poem-param-info-texts'

type FormOption = PoemForm

const options: { value: FormOption; label: string }[] = [
  { value: 'sonet', label: 'Sonet' },
  { value: 'limerik', label: 'Limerik' },
  { value: 'haiku', label: 'Haiku' }
]

export function SettingFormOverlay({ onClose }: { onClose: () => void }) {

  const form = usePoemStore((state) => state.params.form)
  const updateParams = usePoemStore((state) => state.updateParams)

  const formUnset = usePoemStore((state) => state.mobileUnset.form)
  const setMobileUnset = usePoemStore((state) => state.setMobileUnset)
  const selected = formUnset ? 'none' : form ?? 'none'

  return (
    <ShellOverlay variant="menu" className="bg-yellow-50">
      <ShellControlPanel
        iconName="geometry"
        title={poemParamInfoTexts.form.title}
        onClose={onClose}
        infoText={poemParamInfoTexts.form.text}
      />

      <div className="px-5 pt-8">
        <p className="typo-large text-grey-700">Vyberte variantu</p>

        <RadioGroup
          value={selected}
          onValueChange={(value) => {
            if (value === 'none') {
              setMobileUnset('form', true)
            } else {
              updateParams({ form: value as FormOption })
              setMobileUnset('form', false)
            }
          }}
          className="mt-7"
        >
          <label className="flex cursor-pointer items-center gap-3">
            <RadioGroupItem value="none" />
            <span className="typo-body text-grey-900">Nenastaveno</span>
          </label>
          {options.map((opt) => (
            <label
              key={opt.value}
              className="flex cursor-pointer items-center gap-3"
            >
              <RadioGroupItem value={opt.value} />

              <span className="typo-body text-grey-900">
                {opt.label}
              </span>
            </label>
          ))}
        </RadioGroup>

        <Button
          type="button"
          variant="primary"
          size="md"
          className="mt-10 px-10"
          onClick={() => {
            const random = options[Math.floor(Math.random() * options.length)]
            updateParams({ form: random.value })
            setMobileUnset('form', false)
          }}
        >
          Nastavit náhodně
        </Button>
      </div>
    </ShellOverlay>
  )
}