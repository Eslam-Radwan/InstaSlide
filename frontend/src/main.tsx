import { StrictMode, Component, type ReactNode, type ErrorInfo } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo)
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 m-4 bg-destructive/10 border border-destructive text-destructive rounded-lg font-mono text-sm">
          <h1 className="text-lg font-bold mb-2">Application Crash Detected</h1>
          <p className="font-semibold">{this.state.error?.toString()}</p>
          <pre className="mt-4 p-3 bg-black/5 rounded overflow-auto max-h-96 whitespace-pre-wrap text-xs">
            {this.state.error?.stack}
          </pre>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-destructive text-white rounded hover:bg-destructive/90 cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

// Global window error handlers to catch errors outside React render tree
if (typeof window !== "undefined") {
  window.addEventListener("error", (event) => {
    console.error("Global window error captured:", event.error)
  })
  window.addEventListener("unhandledrejection", (event) => {
    console.error("Unhandled promise rejection captured:", event.reason)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
    {import.meta.env.PROD && <Analytics />}
  </StrictMode>,
)

