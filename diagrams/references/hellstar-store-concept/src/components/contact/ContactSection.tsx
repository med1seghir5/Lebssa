import {
  useEffect,
  useRef,
} from 'react'

import './ContactSection.css'

function ContactSection() {
  const rootRef =
    useRef<HTMLElement>(null)

  useEffect(() => {
    const root = rootRef.current

    if (!root) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    if (reducedMotion) {
      root.classList.add('is-visible')
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return

        root.classList.add('is-visible')
        observer.disconnect()
      },
      { threshold: 0.18 },
    )

    observer.observe(root)

    return () => observer.disconnect()
  }, [])

  return (
    <section
      ref={rootRef}
      id="contact"
      className="contact-section"
      aria-labelledby="contact-title"
    >
      <div
        className="contact-section__grid"
        aria-hidden="true"
      />

      <header className="contact-section__header">
        <span>09 / CONTACT</span>

        <span className="contact-section__signal">
          <i /> SIGNAL / OPEN
        </span>
      </header>

      <div className="contact-section__main">
        <div className="contact-section__title-wrap">
          <span className="contact-section__line" aria-hidden="true" />

          <h2 id="contact-title">
            BUILT OUTSIDE
            <br />
            THE SYSTEM.
          </h2>
        </div>

        <div className="contact-section__details">
          <p>
            Hellstar Store Concept is an independent,
            unofficial digital concept designed and developed
            by 9pvbloo.
          </p>

          <div className="contact-section__identity">
            <span>CREATOR / 001</span>
            <strong>9PVBLOO</strong>
          </div>
        </div>
      </div>

      <div className="contact-section__actions">
        <a
          href="https://github.com/9pvbloo"
          target="_blank"
          rel="noreferrer"
          aria-label="Visit 9PVBLOO on GitHub"
        >
          <span>GITHUB ↗</span>
          <span>github.com/9pvbloo</span>
        </a>

        <a
          href="mailto:fcppablo.02@gmail.com"
          aria-label="Email 9PVBLOO at fcppablo.02@gmail.com"
        >
          <span>EMAIL ↗</span>
          <span>fcppablo.02@gmail.com</span>
        </a>
      </div>

      <footer className="contact-section__footer">
        <span>DESIGNED + DEVELOPED BY 9PVBLOO</span>
        <span>HELLSTAR / UNOFFICIAL CONCEPT</span>
        <span>© 2026</span>
      </footer>
    </section>
  )
}

export default ContactSection
