import { ReactNode } from 'react'
import { AppIcon, IconName } from '@/components/icons/app-icon'

export function SettingsCard({
  iconName,
  title,
  value,
  onClick,
}: {
  iconName: IconName
  title: string
  value?: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[136px] min-w-0 cursor-pointer flex-col items-center justify-start gap-2 rounded-[24px] bg-white px-2 pt-[14px] pb-3 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
    >
      <AppIcon name={iconName} size={36} className="text-purple-500" />

      <div className="typo-small text-grey-700">
        {title}
      </div>

      {value && (
        <div className="w-full break-words typo-detail text-grey-500">
          {value}
        </div>
      )}
    </button>
  )
}