import { Select } from '@base-ui/react/select'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { Check, ChevronDown } from 'lucide-react'
import { useState, useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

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
export function Splitter({ thread }: { thread: RefObject<HTMLDivElement | null> }) {
  const grip = useRef<HTMLElement>(null)
  const drag = useRef<{ x: number; y: number; scroll: number; axis?: 'width' | 'scroll' } | null>(null)
  useLayoutEffect(() => {
    const pane = thread.current,
      handle = grip.current
    if (!pane || !handle) return
    const sync = () => {
      const range = pane.scrollHeight - pane.clientHeight
      const offset = range > 0 ? Math.max(0, Math.min(1, pane.scrollTop / range)) : 0.5
      const travel = Math.max(0, pane.clientHeight - 64)
      handle.style.top =
        pane.getBoundingClientRect().top + pane.clientHeight / 2 + (offset - 0.5) * travel + 'px'
    }
    const size = new ResizeObserver(sync)
    size.observe(pane)
    if (pane.firstElementChild) size.observe(pane.firstElementChild)
    pane.addEventListener('scroll', sync, { passive: true })
    sync()
    return () => {
      size.disconnect()
      pane.removeEventListener('scroll', sync)
    }
  }, [thread])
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
      title="左右调宽度 · 上下滚动对话 · 双击复原"
      onWheel={(e) => {
        if (thread.current && !e.ctrlKey) thread.current.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : 1)
      }}
      ref={(node) => {
        node?.parentElement?.style.setProperty('--chat', ratio + '%')
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        drag.current = { x: e.clientX, y: e.clientY, scroll: thread.current?.scrollTop ?? 0 }
        e.currentTarget.setPointerCapture(e.pointerId)
        e.currentTarget.classList.add('held')
      }}
      onPointerMove={(e) => {
        const d = drag.current,
          pane = thread.current
        if (!d || !pane || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const dx = Math.abs(e.clientX - d.x),
          dy = e.clientY - d.y
        if (!d.axis && Math.max(dx, Math.abs(dy)) < 4) return
        d.axis ??= Math.abs(dy) > dx && pane.scrollHeight > pane.clientHeight ? 'scroll' : 'width'
        if (d.axis === 'width') set((e.clientX / window.innerWidth) * 100)
        else
          pane.scrollTop =
            d.scroll + (dy * (pane.scrollHeight - pane.clientHeight)) / Math.max(1, pane.clientHeight - 64)
      }}
      onLostPointerCapture={(e) => {
        drag.current = null
        e.currentTarget.classList.remove('held')
      }}
      onDoubleClick={() => set(36)}
      onKeyDown={(e) => {
        if (thread.current && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.key)) {
          e.preventDefault()
          thread.current.scrollTop +=
            (e.key.endsWith('Up') ? -1 : 1) *
            (e.key.startsWith('Page') ? thread.current.clientHeight * 0.85 : 54)
          return
        }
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
      <i ref={grip} />
    </div>
  )
}
