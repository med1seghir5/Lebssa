"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface ModelErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ModelErrorBoundaryState {
  hasError: boolean;
}

/**
 * Filet de sécurité autour d'une scène 3D : si le chargement d'un GLB ou le contexte
 * WebGL échoue, l'expérience retombe proprement sur un visuel statique.
 */
export class ModelErrorBoundary extends Component<ModelErrorBoundaryProps, ModelErrorBoundaryState> {
  state: ModelErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ModelErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[3D] Scène indisponible, repli statique affiché.", error, info.componentStack);
    }
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
