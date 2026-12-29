import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <div className="map-error" role="alert">
        <p>{this.props.message}</p>
        <button className="retry" type="button" onClick={() => window.location.reload()}>Muat ulang halaman</button>
      </div>;
    }
    return this.props.children;
  }
}
