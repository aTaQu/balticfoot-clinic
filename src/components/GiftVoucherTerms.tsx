import { Fragment, type CSSProperties } from 'react'
import { emailStyles } from '@/lib/notifications/styles'
import type { TermsSection, TermsText } from '@/lib/giftVoucherTerms'

/**
 * The gift voucher terms, on the page or inside an email (G2 #63). One component
 * for both, so the text can't differ; only the styling does. The page styles the
 * plain elements from CSS, while mail clients need inline styles.
 */

type Styles = Partial<Record<'h2' | 'p' | 'ul' | 'li' | 'a', CSSProperties>>

const STYLES: Record<'page' | 'email', Styles> = {
  page: {},
  email: {
    h2: { fontSize: '16px', color: '#5c3d2e', margin: '24px 0 6px' },
    p: { ...emailStyles.text, fontSize: '13px', margin: '8px 0' },
    ul: { ...emailStyles.text, fontSize: '13px', margin: '8px 0', paddingLeft: '20px' },
    li: { margin: '4px 0' },
    a: emailStyles.link,
  },
}

function Text({ parts, link }: { parts: TermsText[]; link?: CSSProperties }) {
  return parts.map((part, i) =>
    typeof part === 'string' ? (
      <Fragment key={i}>{part}</Fragment>
    ) : (
      <a key={i} href={part.href} style={link}>
        {part.text}
      </a>
    ),
  )
}

export default function GiftVoucherTerms({
  terms,
  variant = 'page',
}: {
  terms: TermsSection[]
  variant?: 'page' | 'email'
}) {
  const s = STYLES[variant]
  return terms.map((section) => (
    <Fragment key={section.heading}>
      <h2 style={s.h2}>{section.heading}</h2>
      {section.blocks.map((block, i) =>
        block.kind === 'paragraph' ? (
          <p key={i} style={s.p}>
            <Text parts={block.text} link={s.a} />
          </p>
        ) : (
          <ul key={i} style={s.ul}>
            {block.items.map((item, j) => (
              <li key={j} style={s.li}>
                <Text parts={item} link={s.a} />
              </li>
            ))}
          </ul>
        ),
      )}
    </Fragment>
  ))
}
