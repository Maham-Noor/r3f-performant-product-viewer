import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode; onError: (error: Error) => void }

/** Catches what Suspense can't: a missing model, a broken file, no WebGL. */
export class ViewerErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    this.props.onError(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
