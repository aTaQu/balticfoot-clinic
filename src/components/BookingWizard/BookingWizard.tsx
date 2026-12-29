'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { clinicNow } from '@/lib/clinicTime'
import { formatDate, LT_MONTHS } from '@/lib/constants'
import { formatDuration } from '@/lib/format'
import {
  formatFormPrice,
  formatOptionDuration,
  formatOptionsDuration,
  formatPriceLabel,
} from '@/lib/servicePriceLabels'
import {
  CONSULTATION_SLUG,
  DEFAULT_OPTIONS_QUESTION,
  serviceOptions,
  UNKNOWN_SERVICE_SLUG,
  withOptionLabel,
  type ServiceOption,
} from '@/lib/serviceOptions'
import type { Service } from '../../../payload-types'
import styles from './BookingWizard.module.css'

const SERVICE_ICONS: Record<string, React.ReactNode> = {
  smiley: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" />
    </svg>
  ),
  heart: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
    </svg>
  ),
  coffee: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8h1a4 4 0 010 8h-1" /><path d="M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8z" />
      <line x1="6" y1="1" x2="6" y2="4" /><line x1="10" y1="1" x2="10" y2="4" /><line x1="14" y1="1" x2="14" y2="4" />
    </svg>
  ),
  shield: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  ),
  activity: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  ),
}

interface BookingState {
  service: Service | null
  /** Chosen nail count or size, for a service priced by it. */
  option: ServiceOption | null
  date: Date | null
  time: string | null
  name: string
  phone: string
  email: string
  notes: string
  gdprConsent: boolean
}

const INITIAL_STATE: BookingState = {
  service: null,
  option: null,
  date: null,
  time: null,
  name: '',
  phone: '',
  email: '',
  notes: '',
  gdprConsent: false,
}

const STEP_LABELS = ['Paslauga', 'Data ir laikas', 'Jūsų duomenys', 'Patvirtinimas']

type CalDay =
  | { type: 'empty'; key: string }
  | { type: 'day'; key: string; d: number; date: Date; disabled: boolean; isAvailable: boolean; isToday: boolean; isSelected: boolean }

/** The clinic's today (Europe/Vilnius), not the visitor's, as a local midnight. */
function getTodayDate(): Date {
  const [y, m, d] = clinicNow().date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

interface BookingWizardProps {
  services: Service[]
  preselectedSlug?: string | null
  phone: string
  // Grafikas mode (Vilnius): the practitioner this booking is for, forwarded to
  // availability lookups and the booking submission. Omitted/null under
  // Šiauliai, where every fetch and the POST are byte-for-byte unchanged.
  practitionerId?: string | number | null
  /** Clinic line in the confirmation summary. Defaults to the Šiauliai text;
   *  clinics with their own brand (profile `site.wordmark`) pass theirs. */
  clinicLabel?: string
  /** The free-text "Pastabos" field. Off on Vilnius: what patients write there
   *  about their feet is health data, which the clinic doesn't want to collect. */
  askNotes?: boolean
}

export default function BookingWizard({ services, preselectedSlug, phone, practitionerId = null, clinicLabel = 'Baltic Foot — Podologijos kabinetai', askNotes = true }: BookingWizardProps) {
  const [step, setStep] = useState(1)
  const [state, setState] = useState<BookingState>(INITIAL_STATE)
  // Step 1 has two views: the service list, and for a service priced by nail
  // count or size, the question which one it is.
  const [askingOption, setAskingOption] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Set<string>>(new Set())
  const [gdprError, setGdprError] = useState(false)
  const [slots, setSlots] = useState<{ time: string; available: boolean }[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  // Bumped to refetch the day's slots when the server refuses the chosen one.
  const [slotsRefresh, setSlotsRefresh] = useState(0)
  const [availableDates, setAvailableDates] = useState<Set<string>>(new Set())
  const [datesLoading, setDatesLoading] = useState(false)

  const todayDate = useRef<Date>(getTodayDate()).current
  const [calYear, setCalYear] = useState(() => todayDate.getFullYear())
  const [calMonth, setCalMonth] = useState(() => todayDate.getMonth())
  const wizardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (preselectedSlug) {
      const svc = services.find((s) => s.slug === preselectedSlug)
      if (svc) {
        setState((prev) => ({ ...prev, service: svc, option: null }))
        setAskingOption(serviceOptions(svc).length > 0)
      }
    }
  }, [preselectedSlug, services])

  // Times depend on the option, so nothing is looked up until it is chosen.
  const optionMissing = serviceOptions(state.service).length > 0 && !state.option
  const optionParam = state.option ? `&option=${encodeURIComponent(state.option.label)}` : ''

  useEffect(() => {
    if (!state.date || !state.service || optionMissing) {
      setSlots([])
      return
    }
    const dateStr = toISODate(state.date)
    const slug = state.service.slug
    const practitionerParam =
      practitionerId != null ? `&practitioner=${encodeURIComponent(String(practitionerId))}` : ''
    setSlotsLoading(true)
    setState((prev) => ({ ...prev, time: null }))
    fetch(`/api/availability?date=${dateStr}&service=${slug}${practitionerParam}${optionParam}`)
      .then((r) => r.json())
      .then((data: { slots?: { time: string; available: boolean }[] }) => {
        setSlots(data.slots ?? [])
      })
      .catch(() => setSlots([]))
      .finally(() => setSlotsLoading(false))
  }, [state.date, state.service, optionMissing, optionParam, practitionerId, slotsRefresh])

  // Default-closed: fetch which upcoming dates actually have a free slot for the
  // chosen service, then jump the calendar to (and preselect) the next open day.
  useEffect(() => {
    if (!state.service || optionMissing) {
      setAvailableDates(new Set())
      return
    }
    const controller = new AbortController()
    const slug = state.service.slug
    const from = toISODate(todayDate)
    const practitionerParam =
      practitionerId != null ? `&practitioner=${encodeURIComponent(String(practitionerId))}` : ''
    setDatesLoading(true)
    fetch(`/api/availability/dates?service=${slug}&from=${from}&days=120${practitionerParam}${optionParam}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data: { dates?: string[] }) => {
        const list = data.dates ?? []
        setAvailableDates(new Set(list))
        const next = list[0] // sorted ascending → earliest open day
        if (next) {
          const [y, mo, d] = next.split('-').map(Number)
          const dt = new Date(y, mo - 1, d)
          dt.setHours(0, 0, 0, 0)
          setCalYear(y)
          setCalMonth(mo - 1)
          setState((prev) => ({ ...prev, date: dt, time: null }))
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return
        setAvailableDates(new Set())
      })
      .finally(() => {
        if (!controller.signal.aborted) setDatesLoading(false)
      })
    return () => controller.abort()
  }, [state.service, optionMissing, optionParam, todayDate, practitionerId])

  const shake = useCallback(() => {
    const el = wizardRef.current
    if (!el) return
    el.style.animation = 'none'
    void el.offsetHeight
    el.style.animation = 'shake 0.4s ease'
    setTimeout(() => { if (el) el.style.animation = '' }, 450)
  }, [])

  const validate = useCallback(() => {
    if (step === 1 && (!state.service || (askingOption && !state.option))) { shake(); return false }
    if (step === 2 && (!state.date || !state.time)) { shake(); return false }
    if (step === 3) {
      const newErrors = new Set<string>()
      if (!state.name.trim()) newErrors.add('name')
      if (!state.phone.trim() && !state.email.trim()) newErrors.add('contact')
      if (newErrors.size > 0) {
        setErrors(newErrors)
        setTimeout(() => setErrors(new Set()), 5000)
        return false
      }
    }
    return true
  }, [step, state, askingOption, shake])

  const scrollToWizard = () =>
    wizardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })

  const pickService = (svc: Service) => {
    const ask = serviceOptions(svc).length > 0
    setState((s) => ({ ...s, service: svc, option: s.service?.id === svc.id ? s.option : null }))
    setAskingOption(ask)
    if (!ask) setStep(2)
    scrollToWizard()
  }

  const pickOption = (option: ServiceOption) => {
    setState((s) => ({ ...s, option }))
    setStep(2)
    scrollToWizard()
  }

  const unknown = services.find((s) => s.slug === UNKNOWN_SERVICE_SLUG)
  const consultation = services.find((s) => s.slug === CONSULTATION_SLUG)
  const listed = services.filter((s) => s !== unknown)
  const unknownButton = unknown && (
    <button
      type="button"
      className={`${styles.optionBtn} ${state.service?.id === unknown.id ? styles.selected : ''}`}
      onClick={() => pickService(unknown)}
    >
      <span className={styles.optionLabel}>{unknown.name}</span>
      <span className={styles.optionTime}>
        {consultation ? `Konsultacija ${consultation.duration} min, rezervuojama ${unknown.duration} min` : `${unknown.duration} min`}
      </span>
      <span className={styles.optionPrice}>{formatPriceLabel(unknown).amount}</span>
    </button>
  )

  const handleNext = () => {
    if (!validate()) return
    // "Tęsti" on the list with a service that still needs its question.
    if (step === 1 && !askingOption && serviceOptions(state.service).length > 0) {
      setAskingOption(true)
      return
    }
    if (step === 4) {
      if (!state.gdprConsent) {
        setGdprError(true)
        setTimeout(() => setGdprError(false), 2200)
        return
      }
      void handleSubmit()
      return
    }
    setStep((s) => s + 1)
    wizardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const handleBack = () => {
    if (step <= 1) {
      setAskingOption(false)
      return
    }
    setStep((s) => s - 1)
  }

  const handleSubmit = async () => {
    if (!state.service || !state.date || !state.time) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const res = await fetch('/api/booking-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceSlug: state.service.slug,
          ...(state.option ? { serviceOption: state.option.label } : {}),
          date: toISODate(state.date),
          timeSlot: state.time,
          patientName: state.name,
          patientPhone: state.phone,
          patientEmail: state.email,
          patientNotes: state.notes,
          gdprConsent: state.gdprConsent,
          ...(practitionerId != null ? { practitioner: practitionerId } : {}),
        }),
      })
      if (res.status === 409) {
        // Someone took the slot, or it started while the form was being filled in.
        setSubmitError('Šis laikas nebegalimas. Pasirinkite kitą laiką.')
        setSlotsRefresh((n) => n + 1)
        setStep(2)
        return
      }
      if (!res.ok) {
        const err = await res.json() as { error?: string }
        setSubmitError(err.error ?? 'Įvyko klaida. Bandykite dar kartą.')
        return
      }
      setSubmitted(true)
    } catch {
      setSubmitError('Įvyko klaida. Bandykite dar kartą.')
    } finally {
      setSubmitting(false)
    }
  }

  const isPrevDisabled = calYear === todayDate.getFullYear() && calMonth === todayDate.getMonth()
  const prevMonth = () => {
    if (isPrevDisabled) return
    setCalMonth((m) => { if (m === 0) { setCalYear((y) => y - 1); return 11 } return m - 1 })
  }
  const nextMonth = () => {
    setCalMonth((m) => { if (m === 11) { setCalYear((y) => y + 1); return 0 } return m + 1 })
  }
  const pickDate = (date: Date) => setState((s) => ({ ...s, date }))
  const pickTime = (slot: string) => {
    setSubmitError(null)
    setState((s) => ({ ...s, time: slot }))
  }

  const firstDow = new Date(calYear, calMonth, 1).getDay()
  const offset = (firstDow + 6) % 7
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate()

  const calDays: CalDay[] = Array.from({ length: offset }, (_, i) => ({ type: 'empty' as const, key: `e-${i}` }))
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(calYear, calMonth, d)
    date.setHours(0, 0, 0, 0)
    const dateStr = toISODate(date)
    const isPast = date < todayDate
    const isAvailable = availableDates.has(dateStr)
    const isToday = date.getTime() === todayDate.getTime()
    const isSelected =
      state.date?.getFullYear() === calYear &&
      state.date?.getMonth() === calMonth &&
      state.date?.getDate() === d
    calDays.push({
      type: 'day' as const,
      key: `d-${d}`,
      d,
      date,
      disabled: isPast || datesLoading || !isAvailable,
      isAvailable: isAvailable && !datesLoading,
      isToday,
      isSelected,
    })
  }

  return (
    <section className={styles.booking} id="registracija" aria-labelledby="booking-heading">
      <div className="container">
        <div className={`${styles.bookingHeader} reveal`}>
          <div className={styles.bookingLabel}>Rezervacija</div>
          <h2 id="booking-heading">Rezervuokite savo vizitą</h2>
          <p>Paprastas 4 žingsnių procesas — pasirinkite paslaugą, datą ir laiką, įveskite duomenis ir patvirtinkite.</p>
        </div>

        <div className={`${styles.wizard} reveal reveal-delay-1`} ref={wizardRef} id="booking-wizard">
          {!submitted && (
            <div className={styles.wizardProgress} aria-label="Rezervacijos eiga">
              {STEP_LABELS.map((label, i) => {
                const n = i + 1
                const isActive = n === step
                const isDone = n < step
                return (
                  <div
                    key={label}
                    className={`${styles.wizardStepIndicator} ${isActive ? styles.active : ''} ${isDone ? styles.done : ''}`}
                    data-step={n}
                  >
                    <div className={styles.wizardStepNum}>
                      {isDone ? (
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : n}
                    </div>
                    <div className={styles.wizardStepLabel}>{label}</div>
                  </div>
                )
              })}
            </div>
          )}

          <div className={styles.wizardBody}>
            {submitted ? (
              <div className={styles.wizardSuccess} aria-live="polite" aria-atomic="true">
                <div className={styles.wizardSuccessIcon} aria-hidden="true">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </div>
                <h3>Vizitas rezervuotas!</h3>
                <p>Gavome jūsų užklausą. Susisieksime per 24 val. ir patvirtinsime vizito laiką.</p>
                <div className={styles.wizardSuccessDetail}>
                  <strong>{withOptionLabel(state.service?.name ?? '', state.option?.label)}</strong><br />
                  {state.date && formatDate(state.date)}, {state.time}<br />
                  {state.name} · {state.phone}
                </div>
              </div>
            ) : (
              <>
                {step === 1 && askingOption && state.service && (
                  <div className={styles.wizardPanel} role="group" aria-labelledby="step1-option-title">
                    <div className={styles.wizardPanelTitle} id="step1-option-title">
                      {state.service.optionsQuestion || DEFAULT_OPTIONS_QUESTION}
                    </div>
                    <div className={styles.wizardPanelSub}>{state.service.name}</div>
                    <div className={styles.optionList}>
                      {serviceOptions(state.service).map((o) => (
                        <button
                          key={o.label}
                          type="button"
                          className={`${styles.optionBtn} ${state.option?.label === o.label ? styles.selected : ''}`}
                          aria-pressed={state.option?.label === o.label}
                          onClick={() => pickOption(o)}
                        >
                          <span className={styles.optionLabel}>{o.label}</span>
                          <span className={styles.optionTime}>{formatOptionDuration(o)}</span>
                          <span className={styles.optionPrice}>{formatFormPrice(o)}</span>
                        </button>
                      ))}
                      {unknownButton}
                    </div>
                  </div>
                )}

                {step === 1 && !askingOption && (
                  <div className={styles.wizardPanel} role="group" aria-labelledby="step1-title">
                    <div className={styles.wizardPanelTitle} id="step1-title">Pasirinkite paslaugą</div>
                    <div className={styles.wizardPanelSub}>Kurią procedūrą norėtumėte rezervuoti?</div>
                    {unknownButton && <div className={styles.unknownChoice}>{unknownButton}</div>}
                    <div className={styles.svcGrid} role="radiogroup" aria-label="Paslaugų pasirinkimas">
                      {listed.map((svc) => {
                        const isSelected = state.service?.id === svc.id
                        return (
                          <div
                            key={svc.id}
                            className={`${styles.svcOption} ${isSelected ? styles.selected : ''}`}
                            role="radio"
                            aria-checked={isSelected}
                            tabIndex={0}
                            onClick={() => pickService(svc)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                pickService(svc)
                              }
                            }}
                          >
                            <div className={styles.svcOptionHeader}>
                              <div className={styles.svcOptionIcon} aria-hidden="true">
                                {SERVICE_ICONS[svc.icon ?? 'shield']}
                              </div>
                              <div className={styles.svcOptionName}>{svc.name}</div>
                            </div>
                            <div className={styles.svcOptionMeta}>
                              <span>
                                {serviceOptions(svc).length > 0
                                  ? `${formatOptionsDuration(serviceOptions(svc))}.`
                                  : formatDuration(svc.duration)}
                              </span>
                              <span>{formatPriceLabel(svc).amount}</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className={styles.wizardPanel} role="group" aria-labelledby="step2-title">
                    <div className={styles.wizardPanelTitle} id="step2-title">Pasirinkite datą ir laiką</div>
                    <div className={styles.wizardPanelSub}>Laisvi laikai rodomi pasirinkus datą.</div>
                    {unknown?.shortDescription && state.service?.id === unknown.id && (
                      <p className={styles.unknownNote}>{unknown.shortDescription}</p>
                    )}
                    <div className={styles.dtGrid}>
                      <div>
                        <div className={styles.cal} aria-label="Datų kalendorius">
                          <div className={styles.calNav}>
                            <button className={styles.calNavBtn} onClick={prevMonth} disabled={isPrevDisabled} aria-label="Ankstesnis mėnuo">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6" /></svg>
                            </button>
                            <span className={styles.calMonth}>{LT_MONTHS[calMonth]} {calYear}</span>
                            <button className={styles.calNavBtn} onClick={nextMonth} aria-label="Kitas mėnuo">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6" /></svg>
                            </button>
                          </div>
                          <div className={styles.calWeekdays}>
                            {['Pr', 'An', 'Tr', 'Kt', 'Pn', 'Šš', 'Sk'].map((d) => (
                              <div key={d} className={styles.calWeekday}>{d}</div>
                            ))}
                          </div>
                          <div className={styles.calDays}>
                            {calDays.map((cell) => {
                              if (cell.type === 'empty') return <div key={cell.key} className={`${styles.calDay} ${styles.empty}`} />
                              const cls = [
                                styles.calDay,
                                cell.disabled ? styles.disabled : '',
                                cell.isToday ? styles.today : '',
                                cell.isSelected ? styles.selected : '',
                                cell.isAvailable ? styles.available : '',
                              ].filter(Boolean).join(' ')
                              return (
                                <div
                                  key={cell.key}
                                  className={cls}
                                  onClick={() => !cell.disabled && pickDate(cell.date)}
                                  onKeyDown={(e) => {
                                    if (!cell.disabled && (e.key === 'Enter' || e.key === ' ')) {
                                      e.preventDefault()
                                      pickDate(cell.date)
                                    }
                                  }}
                                  tabIndex={cell.disabled ? undefined : 0}
                                  role={cell.disabled ? undefined : 'button'}
                                  aria-label={cell.disabled ? undefined : `${cell.d} ${LT_MONTHS[calMonth]}`}
                                >
                                  {cell.d}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                      {state.service && (
                        <p className={styles.calHint}>
                          {datesLoading
                            ? 'Tikrinami laisvi laikai…'
                            : availableDates.size === 0
                              ? (
                                <>
                                  Šiuo metu laisvų laikų internetu nėra. Skambinkite{' '}
                                  <a href={`tel:${phone}`}>{phone}</a>.
                                </>
                              )
                              : (
                                <>
                                  Rodomos tik dienos su laisvais laikais. Nerandate tinkamo?{' '}
                                  Skambinkite <a href={`tel:${phone}`}>{phone}</a>.
                                </>
                              )}
                        </p>
                      )}
                      <div className={styles.timeSection}>
                        <div className={styles.timeSectionLabel}>Laisvi laikai</div>
                        {submitError && (
                          <p role="alert" style={{ color: 'var(--terra)', marginBottom: '0.75rem', fontSize: '0.875rem' }}>
                            {submitError}
                          </p>
                        )}
                        {!state.date ? (
                          <p className={styles.timePlaceholder}>Pirmiausia pasirinkite datą.</p>
                        ) : slotsLoading ? (
                          <div
                            className={styles.timeSkeleton}
                            role="status"
                            aria-label="Kraunami laikai..."
                            aria-busy="true"
                          >
                            {Array.from({ length: 8 }).map((_, i) => (
                              <div key={i} className={styles.timeSkeletonCell} />
                            ))}
                          </div>
                        ) : slots.length === 0 ? (
                          <p className={styles.timePlaceholder}>
                            Šią dieną laisvų laikų nėra. Dėl vizito skambinkite{' '}
                            <a href={`tel:${phone}`}>{phone}</a>.
                          </p>
                        ) : (
                          <div className={styles.timeGrid} role="radiogroup" aria-label="Laiko pasirinkimas">
                            {slots.map((slot) => {
                              const unavail = !slot.available
                              const isSelected = state.time === slot.time
                              return (
                                <div
                                  key={slot.time}
                                  className={`${styles.timeSlot} ${unavail ? styles.unavailable : ''} ${isSelected ? styles.timeSelected : ''}`}
                                  role="radio"
                                  aria-checked={isSelected}
                                  aria-disabled={unavail}
                                  aria-label={unavail ? `${slot.time} — užimta` : slot.time}
                                  tabIndex={unavail ? undefined : 0}
                                  onClick={() => !unavail && pickTime(slot.time)}
                                  onKeyDown={(e) => {
                                    if (!unavail && (e.key === 'Enter' || e.key === ' ')) {
                                      e.preventDefault()
                                      pickTime(slot.time)
                                    }
                                  }}
                                >
                                  {slot.time}
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className={styles.wizardPanel} role="group" aria-labelledby="step3-title">
                    <div className={styles.wizardPanelTitle} id="step3-title">Jūsų kontaktiniai duomenys</div>
                    <div className={styles.wizardPanelSub}>Reikalinga informacija vizitui patvirtinti. Duomenys naudojami tik rezervacijos tikslais.</div>
                    <div className={styles.wizFormGroup}>
                      <label htmlFor="wiz-name">Vardas ir pavardė *</label>
                      <input type="text" id="wiz-name" placeholder="Jūsų vardas" autoComplete="name" value={state.name} onChange={(e) => setState((s) => ({ ...s, name: e.target.value }))} className={errors.has('name') ? styles.inputError : ''} />
                    </div>
                    <div className={styles.wizFormRow}>
                      <div className={styles.wizFormGroup}>
                        <label htmlFor="wiz-phone">Telefono numeris <span className={styles.optional}>(arba el. paštas)</span></label>
                        <input type="tel" id="wiz-phone" placeholder="+370 ..." autoComplete="tel" value={state.phone} onChange={(e) => setState((s) => ({ ...s, phone: e.target.value }))} className={errors.has('contact') || errors.has('phone') ? styles.inputError : ''} />
                      </div>
                      <div className={styles.wizFormGroup}>
                        <label htmlFor="wiz-email">El. pašto adresas <span className={styles.optional}>(arba telefonas)</span></label>
                        <input type="email" id="wiz-email" placeholder="jusu@pastas.lt" autoComplete="email" value={state.email} onChange={(e) => setState((s) => ({ ...s, email: e.target.value }))} className={errors.has('contact') ? styles.inputError : ''} />
                      </div>
                    </div>
                    {askNotes && <div className={styles.wizFormGroup}>
                      <label htmlFor="wiz-notes">Pastabos <span className={styles.optional}>(neprivaloma)</span></label>
                      <textarea id="wiz-notes" placeholder="Aprašykite savo situaciją arba užduokite klausimą specialistei..." value={state.notes} onChange={(e) => setState((s) => ({ ...s, notes: e.target.value }))} />
                    </div>}
                  </div>
                )}

                {step === 4 && (
                  <div className={styles.wizardPanel} role="group" aria-labelledby="step4-title">
                    <div className={styles.wizardPanelTitle} id="step4-title">Patvirtinkite rezervaciją</div>
                    <div className={styles.wizardPanelSub}>Patikrinkite informaciją ir patvirtinkite vizitą.</div>
                    <div className={styles.confirmSummary}>
                      <div className={styles.confirmSummaryHeader}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                          <line x1="16" y1="2" x2="16" y2="6" />
                          <line x1="8" y1="2" x2="8" y2="6" />
                          <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                        <div>
                          <h4>Vizito informacija</h4>
                          <p>{clinicLabel}</p>
                        </div>
                      </div>
                      <div className={styles.confirmRows}>
                        {([
                          ['Paslauga', withOptionLabel(state.service?.name ?? '', state.option?.label)],
                          ...(state.option ? [['Preliminari kaina', formatFormPrice(state.option)]] : []),
                          ['Data', state.date ? formatDate(state.date) : '—'],
                          ['Laikas', state.time],
                          ['Vardas', state.name],
                          ['Telefonas', state.phone],
                          ['El. paštas', state.email],
                          ...(state.notes ? [['Pastabos', state.notes]] : []),
                        ] as [string, string | undefined][]).map(([label, value]) => (
                          <div key={label} className={styles.confirmRow}>
                            <span className={styles.confirmRowLabel}>{label}</span>
                            <span className={styles.confirmRowValue}>{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className={styles.bdarNotice}>
                      <strong>Duomenų apsaugos informacija (BDAR / GDPR)</strong>
                      {' '}Jūsų pateikti asmens duomenys (vardas, telefono numeris, el. paštas) bus tvarkomi tik vizito
                      rezervacijos tikslais. Duomenys saugomi ne ilgiau kaip vienus metus ir neperduodami trečiosioms
                      šalims. Turite teisę bet kada susipažinti su savo duomenimis, juos ištaisyti arba ištrinti.
                    </div>
                    <label
                      className={`${styles.bdarCheck} ${gdprError ? styles.bdarCheckError : ''}`}
                      htmlFor="bdar-consent"
                    >
                      <input
                        type="checkbox"
                        id="bdar-consent"
                        checked={state.gdprConsent}
                        onChange={(e) => setState((s) => ({ ...s, gdprConsent: e.target.checked }))}
                        aria-required="true"
                      />
                      <span>
                        Sutinku su <strong>asmens duomenų tvarkymo sąlygomis</strong> ir suprantu, kad mano duomenys
                        bus naudojami vizito rezervacijai.
                      </span>
                    </label>
                    {submitError && (
                      <p role="alert" style={{ color: 'var(--terra)', marginTop: '0.75rem', fontSize: '0.875rem' }}>
                        {submitError}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {!submitted && (
            <div className={styles.wizardFooter}>
              <button
                className={styles.wizBackBtn}
                onClick={handleBack}
                style={{ visibility: step === 1 && !askingOption ? 'hidden' : 'visible' }}
                aria-label="Grįžti atgal"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                Atgal
              </button>
              <div className={styles.wizardFooterRight}>
                <span className={styles.wizStepCounter}>{step} / 4</span>
                <button className="btn btn-primary" onClick={handleNext} disabled={submitting}>
                  {submitting ? 'Siunčiama...' : step === 4 ? (
                    <>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                      </svg>
                      Siųsti rezervaciją
                    </>
                  ) : (
                    <>
                      Tęsti
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
