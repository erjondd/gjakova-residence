"use client";

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error) => void;
  /** Change to reset the boundary (e.g. when the model URL changes). */
  resetKey?: string;
}

interface State {
  error: Error | null;
  key?: string;
}

/** Catches loader / parse errors thrown by useGLTF so a broken model never crashes the page. */
export default class ModelErrorBoundary extends Component<Props, State> {
  state: State = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (props.resetKey !== state.key) return { error: null, key: props.resetKey };
    return null;
  }

  componentDidCatch(error: Error) {
    console.error("[3D] Model failed to load:", error);
    this.props.onError?.(error);
  }

  render() {
    return this.state.error ? this.props.fallback ?? null : this.props.children;
  }
}
