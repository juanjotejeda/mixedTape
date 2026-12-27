import { cookieSettings } from './Consent';
import { sentTapes } from './sentTapes';

/** The legal line, a white strip along the bottom of every page: Home, then the Audius credit and the legal links. */
export function Footer({ page }: { page?: boolean }) {
  return (
    <footer className={`credit${page ? ' page-foot' : ''}`}>
      <a href="/">Home</a> · <a href="/how-it-works">How it works</a> · {sentTapes().length > 0 && <><a href="/tapes">Your tapes</a> · </>}<span><a href="/wishes">Wishes</a> ·</span>{' '}
      <span className="wide">Pinch or ⌘ + scroll to zoom · </span>Tracks and artwork live from <a href="https://audius.co" target="_blank" rel="noopener">Audius</a><span className="dot"> · </span><br className="narrow" />
      <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">API Terms</a> ·{' '}
      <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a> ·{' '}
      <a href="/privacy">Our privacy policy</a> · <a href="/terms">Terms</a> · <a href="/imprint">Legal notice</a> ·{' '}
      <button type="button" className="cookie-link" onClick={cookieSettings}>Cookie settings</button>
    </footer>
  );
}
