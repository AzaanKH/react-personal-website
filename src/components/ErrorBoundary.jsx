import { Component } from 'react'

// Contains a render error to the part of the page that threw, so one broken section
// (the room leans on third-party APIs) can't blank the whole app. Around a
// page it shows a heading (every page needs its h1); `compact` is for a section.
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error(error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children

    if (this.props.compact) {
      return (
        <p role="alert" className="pt-16 text-sm leading-6" style={{ color: 'var(--color-text-secondary)' }}>
          This section failed to load. Reloading the page usually fixes it.
        </p>
      )
    }

    return (
      <div className="page-shell pb-16 pt-4 md:pt-8" role="alert">
        <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
          Page failed to load
        </h1>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="page-action is-primary mt-8"
        >
          Reload the page
        </button>
      </div>
    )
  }
}
