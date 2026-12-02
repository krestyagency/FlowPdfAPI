import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ServerErrorPage } from '../pages/ServerErrorPage.tsx';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage?: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled cleanly by fallback UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <ServerErrorPage
          message={this.state.errorMessage}
          onReset={() => this.setState({ hasError: false, errorMessage: undefined })}
        />
      );
    }
    return this.props.children;
  }
}
