'use client'

import { useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { parseTimeToMinutes } from '@/lib/time'
import type {
  GrafikasDay,
  GrafikasPerPractitioner,
  GrafikasScheduleResult,
  SchedulePractitioner,
  ScheduledBooking,
} from '@/lib/schedule'

// ───────────────────────────────────────────────────────────────────────────
// Grafikas-mode dashboard (map #14 / ticket #23) — a per-practitioner
// business-hours time-grid with four views. Vilnius-only and additive; the
// Šiauliai chip-band renderer lives in WeekSchedule.tsx and is never touched.
// ───────────────────────────────────────────────────────────────────────────

const DAY_NAMES_LT = ['Sek', 'Pir', 'Ant', 'Tre', 'Ket', 'Pen', 'Šeš']
const WEEK_DAYS = 7

// The grid axis spans at least 08:00–20:00, expanding to include any band that
// falls outside — so a band is never clipped, and empty days keep a stable
// readable envelope ("clamped ~08:00–20:00", ticket #23).
const AXIS_DEFAULT_START = 8 * 60
const AXIS_DEFAULT_END = 20 * 60
const HOUR_PX = 42

type View = 'suvestine' | 'savaite' | 'diena' | 'menuo'

const BLUE = '#2563eb'
const AMBER = '#d97706'

function formatDayHeader(isoDate: string): { top: string; bottom: string } {
  const d = new Date(`${isoDate}T00:00:00Z`)
  const weekday = DAY_NAMES_LT[d.getUTCDay()]
  const day = String(d.getUTCDate()).padStart(2, '0')
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  return { top: weekday, bottom: `${day}.${month}` }
}

function minutesToTime(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function perPFor(day: GrafikasDay, pid: number | string): GrafikasPerPractitioner | undefined {
  return day.perPractitioner.find((pp) => String(pp.practitionerId) === String(pid))
}

/** The earliest band start / latest band end across the given cells, or null. */
function workedRange(cells: (GrafikasPerPractitioner | undefined)[]): { start: number; end: number } | null {
  let start = Infinity
  let end = -Infinity
  for (const pp of cells) {
    if (!pp) continue
    for (const b of pp.bands) {
      const s = parseTimeToMinutes(b.startTime)
      const e = parseTimeToMinutes(b.endTime)
      if (s !== null) start = Math.min(start, s)
      if (e !== null) end = Math.max(end, e)
    }
  }
  if (start === Infinity || end === -Infinity) return null
  return { start, end }
}

function deriveAxis(cells: (GrafikasPerPractitioner | undefined)[]): [number, number] {
  const range = workedRange(cells)
  const start = range ? Math.min(AXIS_DEFAULT_START, range.start) : AXIS_DEFAULT_START
  const end = range ? Math.max(AXIS_DEFAULT_END, range.end) : AXIS_DEFAULT_END
  return [start, end]
}

function bookingCounts(pp: GrafikasPerPractitioner | undefined): { confirmed: number; pending: number } {
  let confirmed = 0
  let pending = 0
  if (pp) {
    for (const b of pp.bookings) {
      if (b.status === 'confirmed') confirmed++
      else pending++
    }
  }
  return { confirmed, pending }
}

function hasWholeDayOff(pp: GrafikasPerPractitioner | undefined): boolean {
  return !!pp && pp.punchOuts.some((po) => po.startTime === null)
}

/** A cell "does nothing": no band, no booking, no punch-out → neutral Nedirba.
 *  A whole-day punch-out is NOT idle — it renders a "Nedarbo diena" block. */
function isIdle(pp: GrafikasPerPractitioner | undefined): boolean {
  return !pp || (pp.bands.length === 0 && pp.bookings.length === 0 && pp.punchOuts.length === 0)
}

export function GrafikasSchedule({ data }: { data: GrafikasScheduleResult }) {
  const practitioners = data.practitioners
  const teamOfOne = practitioners.length <= 1
  const [view, setView] = useState<View>('suvestine')
  const [selectedPid, setSelectedPid] = useState<number | string | null>(
    practitioners[0]?.id ?? null,
  )
  const [dienaIndex, setDienaIndex] = useState(0)

  const activePid = selectedPid ?? practitioners[0]?.id ?? null

  return (
    <div
      style={{
        marginTop: '2rem',
        padding: '1.5rem',
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: '6px',
        background: 'var(--theme-elevation-50)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        <h2 style={{ fontSize: '1.125rem', fontWeight: 600, margin: 0 }}>Savaitės grafikas</h2>
        <ViewTabs view={view} onChange={setView} />
      </div>

      <Legend />

      {practitioners.length === 0 ? (
        <p style={{ color: 'var(--theme-elevation-500)' }}>
          Nėra aktyvių specialistų. Pridėkite specialistą ir jo darbo grafiką.
        </p>
      ) : view === 'suvestine' ? (
        <SummaryView data={data} />
      ) : view === 'savaite' ? (
        <WeekView
          data={data}
          practitioners={practitioners}
          teamOfOne={teamOfOne}
          activePid={activePid}
          onSelect={setSelectedPid}
        />
      ) : view === 'diena' ? (
        <DayView
          data={data}
          practitioners={practitioners}
          index={dienaIndex}
          onIndexChange={setDienaIndex}
        />
      ) : (
        <MonthView data={data} practitioners={practitioners} />
      )}
    </div>
  )
}

function ViewTabs({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const tabs: { value: View; label: string }[] = [
    { value: 'suvestine', label: 'Suvestinė' },
    { value: 'savaite', label: 'Savaitė' },
    { value: 'diena', label: 'Diena' },
    { value: 'menuo', label: 'Mėnuo' },
  ]
  return (
    <div
      style={{
        display: 'inline-flex',
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: '4px',
        overflow: 'hidden',
      }}
    >
      {tabs.map((t) => {
        const active = view === t.value
        return (
          <button
            key={t.value}
            type="button"
            onClick={() => onChange(t.value)}
            style={{
              padding: '0.3rem 0.75rem',
              fontSize: '0.8rem',
              fontWeight: active ? 600 : 400,
              cursor: 'pointer',
              border: 'none',
              background: active ? 'var(--theme-elevation-150)' : 'transparent',
              color: active ? 'var(--theme-elevation-800)' : 'var(--theme-elevation-600)',
            }}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

function Legend() {
  return (
    <div
      style={{
        display: 'flex',
        gap: '1rem',
        marginBottom: '1.25rem',
        fontSize: '0.75rem',
        color: 'var(--theme-elevation-600)',
        flexWrap: 'wrap',
      }}
    >
      <LegendItem swatch={<span style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--theme-elevation-0, #fff)', border: `1px solid ${BLUE}`, display: 'inline-block' }} />} label="Darbo laikas" />
      <LegendItem swatch={<span style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--theme-success-500)', display: 'inline-block' }} />} label="Patvirtinta" />
      <LegendItem swatch={<span style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--theme-elevation-0, #fff)', border: `1px dashed ${AMBER}`, display: 'inline-block' }} />} label="Laukiama" />
      <LegendItem swatch={<span style={{ width: 10, height: 10, borderRadius: 2, backgroundImage: 'repeating-linear-gradient(45deg, var(--theme-elevation-300) 0, var(--theme-elevation-300) 2px, transparent 2px, transparent 4px)', border: '1px solid var(--theme-elevation-300)', display: 'inline-block' }} />} label="Nedarbo laikas" />
    </div>
  )
}

function LegendItem({ swatch, label }: { swatch: ReactNode; label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
      {swatch}
      {label}
    </span>
  )
}

// ── Suvestinė — weekly glance table (default landing) ────────────────────────

function SummaryView({ data }: { data: GrafikasScheduleResult }) {
  const days = data.days.slice(0, WEEK_DAYS)
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: '0.75rem', minWidth: '640px' }}>
        <thead>
          <tr>
            <th style={summaryHeadCell('left')}>Specialistas</th>
            {days.map((d) => {
              const h = formatDayHeader(d.date)
              return (
                <th key={d.date} style={summaryHeadCell('center')}>
                  <div>{h.top}</div>
                  <div style={{ fontWeight: 400, opacity: 0.7 }}>{h.bottom}</div>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {data.practitioners.map((p) => (
            <tr key={p.id}>
              <td style={{ ...summaryBodyCell(), fontWeight: 600, whiteSpace: 'nowrap' }}>{p.name}</td>
              {days.map((d) => {
                const pp = perPFor(d, p.id)
                const range = workedRange([pp])
                const { confirmed, pending } = bookingCounts(pp)
                return (
                  <td key={d.date} style={summaryBodyCell()}>
                    {range ? (
                      <>
                        <div style={{ fontWeight: 600 }}>
                          {minutesToTime(range.start)}–{minutesToTime(range.end)}
                        </div>
                        <div style={{ opacity: 0.85 }}>
                          {confirmed > 0 && <span>{confirmed} patv.</span>}
                          {pending > 0 && <span style={{ color: AMBER }}>{confirmed > 0 ? ' · ' : ''}+{pending}</span>}
                          {confirmed === 0 && pending === 0 && <span style={{ opacity: 0.6 }}>—</span>}
                        </div>
                      </>
                    ) : hasWholeDayOff(pp) ? (
                      <span style={{ color: 'var(--theme-elevation-500)' }}>Nedarbo d.</span>
                    ) : (
                      <span style={{ color: 'var(--theme-elevation-400)' }}>Nedirba</span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function summaryHeadCell(align: 'left' | 'center'): CSSProperties {
  return {
    textAlign: align,
    padding: '0.4rem 0.6rem',
    borderBottom: '2px solid var(--theme-elevation-150)',
    fontWeight: 600,
    position: 'sticky',
    top: 0,
    background: 'var(--theme-elevation-50)',
  }
}

function summaryBodyCell(): CSSProperties {
  return {
    padding: '0.4rem 0.6rem',
    borderBottom: '1px solid var(--theme-elevation-100)',
    verticalAlign: 'top',
    textAlign: 'center',
  }
}

// ── Savaitė — one practitioner × 7 days time-grid ────────────────────────────

function WeekView({
  data,
  practitioners,
  teamOfOne,
  activePid,
  onSelect,
}: {
  data: GrafikasScheduleResult
  practitioners: SchedulePractitioner[]
  teamOfOne: boolean
  activePid: number | string | null
  onSelect: (pid: number | string) => void
}) {
  const days = data.days.slice(0, WEEK_DAYS)
  const cells = days.map((d) => (activePid != null ? perPFor(d, activePid) : undefined))
  const [axisStart, axisEnd] = deriveAxis(cells)

  const columns = days.map((d, i) => {
    const h = formatDayHeader(d.date)
    return { key: d.date, headerTop: h.top, headerBottom: h.bottom, pp: cells[i] }
  })

  return (
    <div>
      {!teamOfOne && (
        <PractitionerPicker practitioners={practitioners} activePid={activePid} onSelect={onSelect} />
      )}
      <TimeGrid axisStart={axisStart} axisEnd={axisEnd} columns={columns} />
    </div>
  )
}

function PractitionerPicker({
  practitioners,
  activePid,
  onSelect,
}: {
  practitioners: SchedulePractitioner[]
  activePid: number | string | null
  onSelect: (pid: number | string) => void
}) {
  return (
    <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.9rem', flexWrap: 'wrap' }}>
      {practitioners.map((p) => {
        const active = String(p.id) === String(activePid)
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect(p.id)}
            style={{
              padding: '0.3rem 0.7rem',
              fontSize: '0.8rem',
              fontWeight: active ? 600 : 400,
              cursor: 'pointer',
              borderRadius: '4px',
              border: `1px solid ${active ? BLUE : 'var(--theme-elevation-150)'}`,
              background: active ? 'var(--theme-elevation-100)' : 'transparent',
              color: 'var(--theme-elevation-800)',
            }}
          >
            {p.name}
          </button>
        )
      })}
    </div>
  )
}

// ── Diena — all practitioners × one day, date stepper ────────────────────────

function DayView({
  data,
  practitioners,
  index,
  onIndexChange,
}: {
  data: GrafikasScheduleResult
  practitioners: SchedulePractitioner[]
  index: number
  onIndexChange: (i: number) => void
}) {
  const clamped = Math.max(0, Math.min(index, data.days.length - 1))
  const day = data.days[clamped]
  const cells = practitioners.map((p) => perPFor(day, p.id))
  const [axisStart, axisEnd] = deriveAxis(cells)
  const header = formatDayHeader(day.date)

  const columns = practitioners.map((p, i) => ({
    key: String(p.id),
    headerTop: p.name,
    headerBottom: undefined,
    pp: cells[i],
  }))

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.9rem' }}>
        <button type="button" onClick={() => onIndexChange(clamped - 1)} disabled={clamped <= 0} style={stepperButton(clamped <= 0)}>
          ‹
        </button>
        <span style={{ fontWeight: 600, fontSize: '0.9rem', minWidth: '7rem', textAlign: 'center' }}>
          {header.top} {header.bottom}
        </span>
        <button
          type="button"
          onClick={() => onIndexChange(clamped + 1)}
          disabled={clamped >= data.days.length - 1}
          style={stepperButton(clamped >= data.days.length - 1)}
        >
          ›
        </button>
      </div>
      <TimeGrid axisStart={axisStart} axisEnd={axisEnd} columns={columns} />
    </div>
  )
}

function stepperButton(disabled: boolean): CSSProperties {
  return {
    width: '2rem',
    height: '2rem',
    borderRadius: '4px',
    border: '1px solid var(--theme-elevation-150)',
    background: 'transparent',
    color: disabled ? 'var(--theme-elevation-300)' : 'var(--theme-elevation-700)',
    cursor: disabled ? 'default' : 'pointer',
    fontSize: '1.1rem',
    lineHeight: 1,
  }
}

// ── Mėnuo — per-practitioner summary cells (NOT a time-grid) ─────────────────

function MonthView({
  data,
  practitioners,
}: {
  data: GrafikasScheduleResult
  practitioners: SchedulePractitioner[]
}) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', fontSize: '0.7rem' }}>
        <thead>
          <tr>
            <th style={{ ...summaryHeadCell('left'), left: 0, zIndex: 1 }}>Specialistas</th>
            {data.days.map((d) => {
              const h = formatDayHeader(d.date)
              return (
                <th key={d.date} style={{ ...summaryHeadCell('center'), padding: '0.3rem 0.25rem', minWidth: '2.4rem' }}>
                  <div style={{ fontWeight: 400, opacity: 0.7 }}>{h.top}</div>
                  <div>{h.bottom.split('.')[0]}</div>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {practitioners.map((p) => (
            <tr key={p.id}>
              <td style={{ ...summaryBodyCell(), textAlign: 'left', fontWeight: 600, whiteSpace: 'nowrap', position: 'sticky', left: 0, background: 'var(--theme-elevation-50)' }}>
                {p.name}
              </td>
              {data.days.map((d) => {
                const pp = perPFor(d, p.id)
                const working = !!pp && pp.bands.length > 0
                const { confirmed, pending } = bookingCounts(pp)
                const total = confirmed + pending
                const wholeOff = !working && hasWholeDayOff(pp)
                return (
                  <td
                    key={d.date}
                    title={monthCellTitle(d.date, pp)}
                    style={{
                      padding: '0.25rem',
                      borderBottom: '1px solid var(--theme-elevation-100)',
                      borderLeft: '1px solid var(--theme-elevation-100)',
                      textAlign: 'center',
                      background: wholeOff
                        ? 'var(--theme-elevation-200)'
                        : working
                          ? 'var(--theme-elevation-0, #fff)'
                          : 'transparent',
                      backgroundImage: wholeOff
                        ? 'repeating-linear-gradient(45deg, var(--theme-elevation-300) 0, var(--theme-elevation-300) 2px, transparent 2px, transparent 5px)'
                        : undefined,
                      color: 'var(--theme-elevation-700)',
                    }}
                  >
                    {working ? (total > 0 ? total : '·') : wholeOff ? '' : ''}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: '0.7rem', color: 'var(--theme-elevation-500)', marginTop: '0.6rem' }}>
        Skaičius — rezervacijų skaičius tą dieną. „·" — dirba, be rezervacijų. Brūkšniuota — nedarbo diena. Tuščia — nedirba.
      </p>
    </div>
  )
}

function monthCellTitle(date: string, pp: GrafikasPerPractitioner | undefined): string {
  const range = workedRange([pp])
  const { confirmed, pending } = bookingCounts(pp)
  if (range) {
    return `${date}: ${minutesToTime(range.start)}–${minutesToTime(range.end)} · ${confirmed} patv.${pending > 0 ? ` +${pending}` : ''}`
  }
  if (hasWholeDayOff(pp)) return `${date}: nedarbo diena`
  return `${date}: nedirba`
}

// ── TimeGrid — shared business-hours grid ────────────────────────────────────

interface GridColumn {
  key: string
  headerTop: string
  headerBottom?: string
  pp: GrafikasPerPractitioner | undefined
}

function TimeGrid({
  axisStart,
  axisEnd,
  columns,
}: {
  axisStart: number
  axisEnd: number
  columns: GridColumn[]
}) {
  const span = axisEnd - axisStart
  const bodyHeight = (span / 60) * HOUR_PX
  const hours = useMemo(() => {
    const out: number[] = []
    for (let m = Math.ceil(axisStart / 60) * 60; m <= axisEnd; m += 60) out.push(m)
    return out
  }, [axisStart, axisEnd])

  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'flex', minWidth: `${80 + columns.length * 110}px` }}>
        {/* Axis gutter */}
        <div style={{ width: '52px', flex: '0 0 52px' }}>
          <div style={{ height: '2.4rem' }} />
          <div style={{ position: 'relative', height: `${bodyHeight}px` }}>
            {hours.map((m) => (
              <div
                key={m}
                style={{
                  position: 'absolute',
                  top: `${((m - axisStart) / span) * 100}%`,
                  right: '0.4rem',
                  transform: 'translateY(-50%)',
                  fontSize: '0.65rem',
                  color: 'var(--theme-elevation-500)',
                }}
              >
                {minutesToTime(m)}
              </div>
            ))}
          </div>
        </div>

        {columns.map((col) => (
          <GridColumnBody
            key={col.key}
            col={col}
            axisStart={axisStart}
            axisEnd={axisEnd}
            bodyHeight={bodyHeight}
            hours={hours}
          />
        ))}
      </div>
    </div>
  )
}

function GridColumnBody({
  col,
  axisStart,
  axisEnd,
  bodyHeight,
  hours,
}: {
  col: GridColumn
  axisStart: number
  axisEnd: number
  bodyHeight: number
  hours: number[]
}) {
  const span = axisEnd - axisStart
  const pp = col.pp
  const idle = isIdle(pp)

  const pct = (min: number) => ((min - axisStart) / span) * 100
  const clamp = (min: number) => Math.max(axisStart, Math.min(axisEnd, min))

  return (
    <div style={{ flex: '1 0 110px', minWidth: '110px', borderLeft: '1px solid var(--theme-elevation-100)' }}>
      <div
        style={{
          height: '2.4rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.75rem',
          fontWeight: 600,
          borderBottom: '1px solid var(--theme-elevation-150)',
          textAlign: 'center',
          lineHeight: 1.15,
        }}
      >
        <span>{col.headerTop}</span>
        {col.headerBottom && <span style={{ fontWeight: 400, opacity: 0.7 }}>{col.headerBottom}</span>}
      </div>

      {/* Column body: tinted (non-working) base, open bands as light overlays,
          punch-outs as hatched labelled blocks, bookings as positioned blocks. */}
      <div
        style={{
          position: 'relative',
          height: `${bodyHeight}px`,
          background: 'var(--theme-elevation-100)',
        }}
      >
        {/* Hour gridlines */}
        {hours.map((m) => (
          <div
            key={m}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: `${pct(m)}%`,
              borderTop: '1px solid var(--theme-elevation-150)',
              opacity: 0.6,
            }}
          />
        ))}

        {idle ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.72rem',
              color: 'var(--theme-elevation-400)',
            }}
          >
            Nedirba
          </div>
        ) : (
          <>
            {/* Open working bands (un-tinted). */}
            {pp!.bands.map((b, i) => {
              const s = parseTimeToMinutes(b.startTime)
              const e = parseTimeToMinutes(b.endTime)
              if (s === null || e === null) return null
              const top = pct(clamp(s))
              const height = pct(clamp(e)) - top
              return (
                <div
                  key={`band-${i}`}
                  title={b.note ?? undefined}
                  style={{
                    position: 'absolute',
                    top: `${top}%`,
                    height: `${height}%`,
                    left: 0,
                    right: 0,
                    background: 'var(--theme-elevation-0, #fff)',
                    borderLeft: `3px solid ${BLUE}`,
                  }}
                />
              )
            })}

            {/* Punch-outs: whole-day fills the column; timed cut covers its slice. */}
            {pp!.punchOuts.map((po, i) => {
              const whole = po.startTime === null
              const s = whole ? axisStart : parseTimeToMinutes(po.startTime as string)
              const e = whole ? axisEnd : parseTimeToMinutes(po.endTime as string)
              if (s === null || e === null) return null
              const top = pct(clamp(s))
              const height = pct(clamp(e)) - top
              return (
                <div
                  key={`off-${i}`}
                  title={po.note ?? undefined}
                  style={{
                    position: 'absolute',
                    top: `${top}%`,
                    height: `${height}%`,
                    left: 0,
                    right: 0,
                    backgroundColor: 'var(--theme-elevation-200)',
                    backgroundImage:
                      'repeating-linear-gradient(45deg, var(--theme-elevation-300) 0, var(--theme-elevation-300) 3px, transparent 3px, transparent 7px)',
                    display: 'flex',
                    alignItems: whole ? 'center' : 'flex-start',
                    justifyContent: 'center',
                    fontSize: '0.65rem',
                    color: 'var(--theme-elevation-600)',
                    textAlign: 'center',
                    padding: '0.1rem',
                    overflow: 'hidden',
                  }}
                >
                  <span>
                    {whole ? 'Nedarbo diena' : `${po.startTime}–${po.endTime}`}
                    {po.note ? ` · ${po.note}` : ''}
                  </span>
                </div>
              )
            })}

            {/* Bookings (on top): solid green confirmed, dashed amber pending. */}
            {pp!.bookings.map((b) => (
              <BookingBlock key={b.id} booking={b} axisStart={axisStart} axisEnd={axisEnd} />
            ))}
          </>
        )}
      </div>
    </div>
  )
}

function BookingBlock({
  booking,
  axisStart,
  axisEnd,
}: {
  booking: ScheduledBooking
  axisStart: number
  axisEnd: number
}) {
  const span = axisEnd - axisStart
  const s = parseTimeToMinutes(booking.timeSlot)
  if (s === null) return null
  const eRaw = booking.endTime ? parseTimeToMinutes(booking.endTime) : null
  const e = eRaw ?? s + 30
  const clamp = (min: number) => Math.max(axisStart, Math.min(axisEnd, min))
  const top = ((clamp(s) - axisStart) / span) * 100
  const height = Math.max(((clamp(e) - clamp(s)) / span) * 100, 3)
  const pending = booking.status === 'pending'

  return (
    <div
      title={`${booking.timeSlot}${booking.endTime ? `–${booking.endTime}` : ''} · ${booking.patientName} · ${booking.serviceName}`}
      style={{
        position: 'absolute',
        top: `${top}%`,
        height: `${height}%`,
        left: '4px',
        right: '4px',
        borderRadius: '3px',
        padding: '0.12rem 0.25rem',
        fontSize: '0.65rem',
        lineHeight: 1.1,
        overflow: 'hidden',
        background: pending ? 'var(--theme-warning-100, #fef3c7)' : 'var(--theme-success-100, #d1fae5)',
        border: pending ? `1px dashed ${AMBER}` : '1px solid var(--theme-success-500)',
        color: 'var(--theme-elevation-800)',
      }}
    >
      <div style={{ fontWeight: 600 }}>
        {booking.timeSlot}
        {booking.endTime ? `–${booking.endTime}` : ''}
      </div>
      <div style={{ opacity: 0.9, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
        {booking.patientName}
      </div>
    </div>
  )
}
