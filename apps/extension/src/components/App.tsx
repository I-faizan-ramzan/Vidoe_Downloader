import { useEffect, useMemo, useState } from 'react';
import { Download, Link2, Moon, Play, Settings2, Sun, Video, X } from 'lucide-react';
import { Button, Card } from './ui';
import { getHistory, isDirectMediaUrl, probe, startDownload } from '../lib/native';
import type { DownloadRecord, OutputFormat, ProbeResult } from '../lib/types';

const formats: Array<{ value: OutputFormat; label: string }> = [{ value: 'mp4', label: 'MP4' }, { value: 'webm', label: 'WebM' }, { value: 'mkv', label: 'MKV' }, { value: 'audio', label: 'Audio only' }];
const initialHistory: DownloadRecord[] = [];

export default function App() {
  const [url, setUrl] = useState(''); const [format, setFormat] = useState<OutputFormat>('mp4'); const [quality, setQuality] = useState('best');
  const [probeResult, setProbeResult] = useState<ProbeResult | null>(null); const [history, setHistory] = useState(initialHistory); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const [dark, setDark] = useState(() => localStorage.getItem('uvd-theme') === 'dark');
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('uvd-theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => { getHistory().then(setHistory).catch(() => undefined); }, []);
  const source = useMemo(() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return 'Paste a video URL to begin'; } }, [url]);
  async function inspect() { if (!url.trim()) return; setBusy(true); setMessage(''); try { setProbeResult(await probe(url.trim())); } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not inspect this URL'); } finally { setBusy(false); } }
  async function download() { if (!url.trim()) return; setBusy(true); setMessage(''); const id = crypto.randomUUID(); try { const result = await startDownload(id, url.trim(), format, quality, (progress) => setHistory((items) => [progress, ...items.filter((item) => item.id !== progress.id)])); setHistory((items) => [result, ...items.filter((item) => item.id !== result.id)]); setMessage('Download completed in your Downloads folder.'); } catch (e) { setMessage(e instanceof Error ? e.message : 'Download failed'); } finally { setBusy(false); } }
  return <main className="shell">
    <header className="topbar"><div className="brand"><span className="brand-mark"><Video size={18} /></span><span>Universal Downloader</span></div><div className="top-actions"><span className="privacy">Local & private</span><Button className="icon-button" aria-label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</Button><Button className="icon-button" aria-label="Settings"><Settings2 size={17} /></Button></div></header>
    <div className="content"><section className="hero"><div className="eyebrow">AUTHORIZED MEDIA DOWNLOADS</div><h1>Save the video.<br /><em>Keep it simple.</em></h1><p>Paste a link from a supported site or enter a direct media URL. Processing stays on your Mac.</p></section>
      <Card className="download-card"><div className="field-label"><Link2 size={15} /> Video URL</div><div className="url-row"><input value={url} onChange={(e) => { setUrl(e.target.value); setProbeResult(null); }} onKeyDown={(e) => e.key === 'Enter' && inspect()} placeholder="https://..." aria-label="Video URL" /><Button className="inspect" onClick={inspect} disabled={busy || !url}>{busy ? 'Inspecting…' : 'Inspect'}</Button></div><div className="source-row"><span className="source-dot" /> {source}</div>
        {probeResult && <div className="metadata"><div><strong>{probeResult.title}</strong><span>{probeResult.duration ? `${Math.round(probeResult.duration)}s` : 'Detected media'}</span></div><select value={quality} onChange={(e) => setQuality(e.target.value)} aria-label="Quality"><option value="best">Best available</option>{probeResult.formats.map((f) => <option key={f.formatId} value={f.formatId}>{f.label} · {f.ext}</option>)}</select></div>}
        <div className="controls"><label>Format<select value={format} onChange={(e) => setFormat(e.target.value as OutputFormat)}>{formats.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</select></label><label>Quality<select value={quality} onChange={(e) => setQuality(e.target.value)}><option value="best">Best available</option><option value="2160">4K · 2160p</option><option value="1440">2K · 1440p</option><option value="1080">Full HD · 1080p</option><option value="720">HD · 720p</option></select></label><Button className="download" onClick={download} disabled={busy || !url}><Download size={17} /> {busy ? 'Working…' : 'Download'}</Button></div>
        {message && <div className="notice" role="status">{message}<X size={14} onClick={() => setMessage('')} /></div>}
      </Card>
      <div className="section-heading"><h2>Recent downloads</h2><span>{history.length ? `${history.length} item${history.length === 1 ? '' : 's'}` : 'Your library is empty'}</span></div>
      <div className="history">{history.slice(0, 5).map((item) => <Card className="history-item" key={item.id}><div className="history-icon"><Play size={15} /></div><div className="history-main"><strong>{item.title || item.url}</strong><span>{item.status} · {item.format.toUpperCase()} · {item.quality}</span></div><span className="history-progress">{item.status === 'complete' ? 'Done' : `${Math.round(item.progress)}%`}</span></Card>)}{history.length === 0 && <div className="empty"><Download size={20} /><span>Downloads will appear here</span></div>}</div>
      <footer><span>Supports direct media, HLS and DASH streams</span><span>DRM-protected media is not supported</span></footer>
    </div></main>;
}
