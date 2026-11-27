/**
 * Last line of defence: a rendering error shows this screen instead of a blank window.
 * Data is already on disk (saved after each change), so reloading is safe.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Durum {
  hata: Error | null;
}

export class HataSiniri extends Component<{ children: ReactNode }, Durum> {
  state: Durum = { hata: null };

  static getDerivedStateFromError(hata: Error): Durum {
    return { hata };
  }

  componentDidCatch(hata: Error, bilgi: ErrorInfo): void {
    console.error("[RVLX Vade]", hata, bilgi.componentStack);
  }

  render() {
    if (!this.state.hata) return this.props.children;
    return (
      <div className="yukleniyor" role="alert">
        <div className="panel bos-buyuk" style={{ maxWidth: 520 }}>
          <h2>Bir şeyler ters gitti · Something went wrong</h2>
          <p>
            Verileriniz kaydedildi. Uygulamayı yeniden yükleyin; sorun sürerse bu mesajı bize iletin.
            <br />
            <span className="cok-soluk">Your data is saved. Reload the app; if it happens again, send us this message.</span>
          </p>
          <code style={{ fontSize: 12, color: "var(--metin-3)", overflowWrap: "anywhere" }}>{this.state.hata.message}</code>
          <button className="dugme birincil" onClick={() => window.location.reload()}>
            Yeniden yükle · Reload
          </button>
        </div>
      </div>
    );
  }
}
