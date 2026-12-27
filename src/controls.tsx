import { Select } from '@base-ui/react/select'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { Check, ChevronDown } from 'lucide-react'
import { useState, useEffect } from 'react'

export function Choice({
  label,
  options,
  value,
  onChange,
  compact,
  disabled,
}: {
  label: string
  options: { id: string; text: string; hint?: string }[]
  value: string
  onChange: (v: string) => void
  compact?: boolean
  disabled?: boolean
}) {
  return (
    <Select.Root
      value={value}
      disabled={disabled}
      onValueChange={(v) => {
        if (v !== null) onChange(v)
      }}
    >
      <Select.Trigger className={'choose' + (compact ? ' compact' : '')} aria-label={label}>
        <span>{options.find((item) => item.id === value)?.text}</span>
        <Select.Icon>
          <ChevronDown />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          className="menuPosition"
          alignItemWithTrigger={false}
          sideOffset={7}
          align="start"
          collisionPadding={10}
        >
          <Select.Popup className={'menuSurface' + (compact ? ' editions' : '')}>
            <Select.List>
              {options.map(({ id, text, hint }) => (
                <Select.Item className="menuItem" key={id} value={id}>
                  <Select.ItemText>
                    {text}
                    {hint && <small>{hint}</small>}
                  </Select.ItemText>
                  <Select.ItemIndicator>
                    <Check />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

export function ModelEntry({
  models,
  value,
  set,
  disabled,
}: {
  models: string[]
  value: string
  set: (s: string) => void
  disabled: boolean
}) {
  return (
    <Autocomplete.Root
      items={models}
      value={value}
      disabled={disabled}
      onValueChange={(v) => set(v)}
      mode="list"
    >
      <Autocomplete.Input aria-label="模型名" className="modelText" placeholder="输入模型 ID 或读取列表" />
      {models.length > 0 && (
        <Autocomplete.Portal>
          <Autocomplete.Positioner className="menuPosition" sideOffset={6}>
            <Autocomplete.Popup className="menuSurface">
              <Autocomplete.List>
                {(x: string) => (
                  <Autocomplete.Item className="menuItem" key={x} value={x}>
                    {x}
                  </Autocomplete.Item>
                )}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      )}
    </Autocomplete.Root>
  )
}

const splitKey = 'petal-lesson:chat-width'
function clamp(percent: number) {
  const min = Math.min(45, 35500 / window.innerWidth)
  const max = Math.max(min, Math.min(74, 100 - 45400 / window.innerWidth))
  return Math.min(max, Math.max(min, percent))
}
export function Splitter() {
  const [ratio, resize] = useState(() => {
    try {
      return clamp(Number(localStorage.getItem(splitKey)) || 36)
    } catch {
      return 36
    }
  })
  useEffect(() => {
    const fit = () => resize((x) => clamp(x))
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  function set(value: number) {
    const next = clamp(value)
    resize(next)
    try {
      localStorage.setItem(splitKey, String(next))
    } catch {
      /* Per-tab width remains available. */
    }
  }
  return (
    <div
      style={{ left: ratio + '%' }}
      role="separator"
      aria-label="调整对话与文档宽度"
      tabIndex={0}
      aria-orientation="vertical"
      aria-valuenow={Math.round(ratio)}
      aria-valuemin={Math.round(clamp(0))}
      aria-valuemax={Math.round(clamp(100))}
      className="splitter"
      title="拖动调整宽度 · 双击复原"
      ref={(node) => {
        node?.parentElement?.style.setProperty('--chat', ratio + '%')
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        e.currentTarget.classList.add('held')
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) set((e.clientX / window.innerWidth) * 100)
      }}
      onLostPointerCapture={(e) => e.currentTarget.classList.remove('held')}
      onDoubleClick={() => set(36)}
      onKeyDown={(e) => {
        const v = (
          { ArrowLeft: ratio - 2, ArrowRight: ratio + 2, Home: 0, End: 100, Enter: 36 } as Record<
            string,
            number
          >
        )[e.key]
        if (v != null) {
          e.preventDefault()
          set(v)
        }
      }}
    >
      <i />
    </div>
  )
}
