import { Component, type ErrorInfo, type ReactNode } from "react";
import { logger } from "../lib/logger";

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  error: Error | null;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    logger.error("Falha inesperada na interface.", { error, componentStack: info.componentStack });
  }

  private reload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="shell" data-open="true" data-side="right" data-theme="editorial">
        <section className="panel" aria-hidden="false">
          <div className="crash">
            <p className="crash-title">Algo saiu do eixo.</p>
            <p className="crash-text">
              O painel encontrou um erro inesperado. Recarregar costuma resolver; os dados ficam
              salvos.
            </p>
            <pre className="crash-detail">{this.state.error.message}</pre>
            <button className="crash-action" type="button" onClick={this.reload}>
              Recarregar painel
            </button>
          </div>
        </section>
      </div>
    );
  }
}
