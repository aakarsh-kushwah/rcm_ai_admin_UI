import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import apiClient from '../services/apiClient';
import {
  Film,
  Trash2,
  Search,
  RefreshCw,
  Plus,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Tv,
  Sparkles,
} from 'lucide-react';
import './InstagramReelsManagement.css';

const PAGE_SIZE = 15;

function detectShortOrChannelInput(raw) {
  const value = (raw || '').trim();
  if (!value) return { type: 'empty' };

  const ytShortMatch = value.match(
    /(?:youtube\.com\/(?:shorts|embed|live|v)\/|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  if (ytShortMatch) {
    return { type: 'short_video', id: ytShortMatch[1], label: ytShortMatch[1] };
  }

  if (
    /^UC[\w-]{22}$/.test(value) ||
    /^@[\w.-]{1,100}$/.test(value) ||
    /youtube\.com\/(?:@[\w.-]+|channel\/UC[\w-]{22}|c\/[\w.-]+|user\/[\w.-]+)/i.test(value)
  ) {
    return { type: 'shorts_channel', label: value };
  }

  return { type: 'invalid' };
}

export default function ShortsManagement() {
  const [shorts, setShorts] = useState([]);
  const [channels, setChannels] = useState([]);
  const [loadingShorts, setLoadingShorts] = useState(false);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [error, setError] = useState('');

  const [selectedChannelId, setSelectedChannelId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [importInput, setImportInput] = useState('');
  const [importing, setImporting] = useState(false);
  const [syncingChannelId, setSyncingChannelId] = useState(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [toast, setToast] = useState({ message: '', type: 'success' });
  const toastTimer = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast({ message: '', type: 'success' }), 4200);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const fetchChannels = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoadingChannels(true);
      const res = await apiClient.get('/api/channels/admin/all', {
        params: { includeShortsOnly: 'true' },
      });
      if (res.data?.success) {
        setChannels(res.data.data || []);
      }
    } catch (err) {
      if (!silent) {
        console.error('Failed to fetch channels:', err);
      }
    } finally {
      if (!silent) setLoadingChannels(false);
    }
  }, []);

  const fetchShorts = useCallback(async () => {
    setLoadingShorts(true);
    setError('');
    try {
      const params = {
        page,
        limit: PAGE_SIZE,
      };
      if (selectedChannelId) params.channelId = selectedChannelId;
      if (searchTerm.trim()) params.search = searchTerm.trim();

      const res = await apiClient.get('/api/admin/shorts', { params });
      if (res.data?.success) {
        setShorts(res.data.data || []);
        setTotalPages(res.data.totalPages || 1);
        setTotalItems(
          typeof res.data.totalItems === 'number'
            ? res.data.totalItems
            : (res.data.data || []).length
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load shorts list.');
    } finally {
      setLoadingShorts(false);
    }
  }, [page, selectedChannelId, searchTerm]);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels]);

  useEffect(() => {
    fetchShorts();
  }, [fetchShorts]);

  const shortsOnlyChannels = useMemo(
    () =>
      channels.filter(
        (ch) => Boolean(ch.isShortsOnly) || String(ch.source || '').toLowerCase() === 'shorts-only'
      ),
    [channels]
  );

  const totalShortsInChannels = useMemo(
    () =>
      shortsOnlyChannels.reduce(
        (sum, ch) => sum + Number(ch.shortsCount ?? ch.shorts_count ?? 0),
        0
      ),
    [shortsOnlyChannels]
  );

  const detected = useMemo(() => detectShortOrChannelInput(importInput), [importInput]);

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (detected.type === 'empty' || detected.type === 'invalid') {
      showToast('Enter a valid YouTube Short URL or Shorts-only channel URL/@handle.', 'error');
      return;
    }

    setImporting(true);
    try {
      const trimmed = importInput.trim();
      const isChannel = detected.type === 'shorts_channel';
      const res = await apiClient.post('/api/admin/shorts/import-single', {
        videoUrl: trimmed,
        url: trimmed,
        shortsOnly: isChannel,
      });

      if (res.data?.success) {
        const addedCount =
          res.data.data?.newShortsCount ?? res.data.count ?? res.data.newVideosCount ?? 0;
        showToast(
          isChannel
            ? `${res.data.message || 'Shorts-only channel synced.'} (+${addedCount} new shorts)`
            : res.data.message || 'Short imported successfully.'
        );
        setImportInput('');
        if (page === 1) fetchShorts();
        else setPage(1);
        fetchChannels({ silent: true });
      }
    } catch (err) {
      showToast(
        err.response?.data?.error ||
          err.response?.data?.message ||
          'Could not import this item.',
        'error'
      );
    } finally {
      setImporting(false);
    }
  };

  const handleToggleShortsOnly = async (channelId) => {
    try {
      await apiClient.patch(`/api/admin/channels/${channelId}/toggle-shorts-only`);
      showToast('Channel Shorts-Only mode updated.');
      fetchChannels({ silent: true });
      fetchShorts();
    } catch (err) {
      showToast(
        err.response?.data?.message || 'Could not update Shorts-Only setting.',
        'error'
      );
    }
  };

  const handleSyncChannelShorts = async (ch) => {
    setSyncingChannelId(ch.id);
    try {
      const res = await apiClient.post(`/api/channels/${ch.id}/sync-shorts`);
      const newCount = res.data?.count ?? res.data?.newVideosCount ?? 0;
      const savedShorts = res.data?.shortsCount ?? 0;
      showToast(
        `${ch.name}: +${newCount} new items, ${savedShorts} total shorts in DB.`
      );
      await fetchChannels({ silent: true });
      await fetchShorts();
    } catch (err) {
      showToast(
        err.response?.data?.message || `Failed to sync shorts for ${ch.name}.`,
        'error'
      );
    } finally {
      setSyncingChannelId(null);
    }
  };

  const handleToggleVideoShort = async (videoId) => {
    try {
      await apiClient.patch(`/api/admin/videos/${videoId}/toggle-short`);
      showToast('Video short flag updated.');
      fetchShorts();
      fetchChannels({ silent: true });
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not toggle short status.', 'error');
    }
  };

  const handleDeleteShort = async (videoId) => {
    if (!window.confirm('Delete this short from the feed?')) return;
    try {
      await apiClient.delete(`/api/admin/shorts/${videoId}`);
      showToast('Short deleted.');
      fetchShorts();
      fetchChannels({ silent: true });
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not delete short.', 'error');
    }
  };

  return (
    <div className="igm">
      <div className="igm-toast-wrap" aria-live="polite">
        {toast.message && (
          <div className={`igm-toast igm-toast-${toast.type}`} role="status">
            {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            <span>{toast.message}</span>
          </div>
        )}
      </div>

      <header className="igm-header">
        <span className="igm-logo">
          <Film size={26} />
        </span>
        <div>
          <h2>YouTube Shorts & Shorts-Only Channels</h2>
          <p>
            Add Shorts-only channels (kept separate from normal Channels) and manage short videos
            shown in the feed.
          </p>
        </div>
      </header>

      <section className="igm-stats" aria-label="Shorts summary">
        <div className="igm-stat-card">
          <strong>{totalItems}</strong>
          <span>Total shorts in stream</span>
        </div>
        <div className="igm-stat-card">
          <strong>{shortsOnlyChannels.length}</strong>
          <span>Shorts-only channels</span>
        </div>
        <div className="igm-stat-card">
          <strong>{totalShortsInChannels}</strong>
          <span>Shorts saved from channels</span>
        </div>
      </section>

      {/* Add Short URL or Shorts-Only Channel */}
      <section className="igm-card">
        <h3>Add a YouTube Short or a Shorts-Only Channel</h3>
        <p className="igm-muted">
          Paste a Short link (<code>youtube.com/shorts/...</code>) or a channel link/
          <code>@handle</code> to sync only Shorts without mixing into normal Channels.
        </p>

        <form className="igm-form" onSubmit={handleImportSubmit} noValidate>
          <div className="igm-field igm-field-grow">
            <label htmlFor="shorts-import-input">Short URL or Shorts-Only Channel link / @handle</label>
            <input
              id="shorts-import-input"
              type="text"
              className={`igm-input ${detected.type === 'invalid' ? 'has-issue' : ''}`}
              placeholder="https://youtube.com/shorts/… or https://www.youtube.com/@handle"
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              disabled={importing}
              autoComplete="off"
              spellCheck="false"
            />
          </div>

          <div className="igm-field">
            <label>Detected type</label>
            <div className="igm-input" style={{ display: 'flex', alignItems: 'center' }}>
              {detected.type === 'short_video'
                ? 'Single Short Video'
                : detected.type === 'shorts_channel'
                ? 'Shorts-Only Channel'
                : detected.type === 'invalid'
                ? 'Invalid URL / handle'
                : 'Waiting for input'}
            </div>
          </div>

          <button
            type="submit"
            className="igm-btn igm-btn-primary igm-form-btn"
            disabled={importing || detected.type === 'empty' || detected.type === 'invalid'}
          >
            {importing ? (
              <RefreshCw size={18} className="igm-spin" />
            ) : (
              <Plus size={18} />
            )}
            {importing
              ? 'Syncing…'
              : detected.type === 'shorts_channel'
              ? 'Add Shorts Channel'
              : 'Import Short'}
          </button>
        </form>

        {detected.type === 'invalid' && (
          <p className="igm-issue" role="alert">
            <AlertCircle size={14} /> Enter a valid YouTube Short URL or channel URL / @handle.
          </p>
        )}
        {detected.type === 'shorts_channel' && (
          <p className="igm-ok">
            <Sparkles size={14} /> Will be marked <b>Shorts-Only</b> so only Shorts sync and it
            stays out of regular Channels.
          </p>
        )}
        {detected.type === 'short_video' && (
          <p className="igm-ok">
            <CheckCircle2 size={14} /> Single Short (<code>{detected.id}</code>) will be added to
            the feed.
          </p>
        )}
      </section>

      {/* Shorts-Only Channels Isolation List */}
      <section className="igm-section">
        <div className="igm-section-head">
          <h3>
            <Tv size={20} /> Shorts-Only Channels <small>({shortsOnlyChannels.length})</small>
          </h3>
          <button
            type="button"
            className="igm-btn igm-btn-ghost igm-btn-sm"
            onClick={() => fetchChannels()}
            disabled={loadingChannels}
          >
            <RefreshCw size={14} className={loadingChannels ? 'igm-spin' : ''} /> Refresh channels
          </button>
        </div>

        {shortsOnlyChannels.length === 0 ? (
          <div className="igm-empty">
            No dedicated Shorts-only channels added yet. Paste a channel link or @handle above to
            add one.
          </div>
        ) : (
          <div className="igm-accounts">
            {shortsOnlyChannels.map((ch) => {
              const isSyncing = syncingChannelId === ch.id || ch.lastSyncStatus === 'syncing';
              const savedCount = Number(ch.shortsCount ?? ch.shorts_count ?? 0);
              const isShortsOnly =
                Boolean(ch.isShortsOnly) || String(ch.source || '').toLowerCase() === 'shorts-only';

              return (
                <article key={ch.id} className={`igm-account ${isSyncing ? 'is-syncing' : ''}`}>
                  <div className="igm-account-open" style={{ cursor: 'default' }}>
                    <div className="igm-account-top">
                      <div className="igm-avatar" aria-hidden="true">
                        {(ch.name || 'S').charAt(0).toUpperCase()}
                      </div>
                      <div className="igm-account-id">
                        <strong>{ch.name}</strong>
                        <span>{ch.handle || ch.youtubeChannelId}</span>
                      </div>
                      <span className={`igm-badge ${isSyncing ? 'igm-badge-sync' : 'igm-badge-ok'}`}>
                        {isSyncing ? 'Syncing…' : 'Shorts Only'}
                      </span>
                    </div>

                    <div className="igm-account-meta">
                      <span className="igm-chip">Isolated from Channels</span>
                      <span className="igm-count-box">
                        <b>{savedCount}</b> shorts saved
                      </span>
                      <span className="igm-muted-sm">
                        Status: {ch.lastSyncStatus || 'ready'}
                      </span>
                    </div>

                    {ch.lastSyncError && (
                      <div className="igm-reason-box is-warn">
                        <AlertCircle size={13} />
                        <span>{ch.lastSyncError}</span>
                      </div>
                    )}
                  </div>

                  <div className="igm-account-actions">
                    <button
                      type="button"
                      className="igm-btn igm-btn-ghost igm-btn-sm"
                      onClick={() => handleToggleShortsOnly(ch.id)}
                    >
                      {isShortsOnly ? 'Keep Shorts-Only' : 'Enable Shorts-Only'}
                    </button>

                    <button
                      type="button"
                      className="igm-btn igm-btn-primary igm-btn-sm"
                      onClick={() => handleSyncChannelShorts(ch)}
                      disabled={isSyncing}
                    >
                      <RefreshCw size={14} className={isSyncing ? 'igm-spin' : ''} />
                      {isSyncing ? 'Syncing…' : 'Sync shorts'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Shorts Feed Items Table */}
      <section className="igm-section">
        <div className="igm-section-head">
          <h3>
            <Film size={20} /> Shorts in Feed <small>({totalItems})</small>
          </h3>

          <div className="igm-tools">
            <label className="igm-search">
              <Search size={14} />
              <input
                type="search"
                placeholder="Search title…"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
              />
            </label>

            <select
              className="igm-input"
              style={{ width: 'auto', minWidth: '185px', height: '36px', fontSize: '0.84rem' }}
              value={selectedChannelId}
              onChange={(e) => {
                setSelectedChannelId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All channels</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="igm-btn igm-btn-ghost igm-btn-sm"
              onClick={() => fetchShorts()}
              disabled={loadingShorts}
            >
              <RefreshCw size={14} className={loadingShorts ? 'igm-spin' : ''} /> Refresh
            </button>
          </div>
        </div>

        {loadingShorts ? (
          <div className="igm-empty">Loading shorts…</div>
        ) : error ? (
          <div className="igm-empty igm-empty-error">{error}</div>
        ) : shorts.length === 0 ? (
          <div className="igm-empty">No shorts found for the current filter.</div>
        ) : (
          <div className="igm-card" style={{ padding: 0, overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                minWidth: '720px',
                borderCollapse: 'collapse',
                fontSize: '0.88rem',
              }}
            >
              <thead>
                <tr
                  style={{
                    background: 'var(--igm-surface-2)',
                    borderBottom: '1px solid var(--igm-line)',
                    textAlign: 'left',
                    color: 'var(--igm-muted)',
                  }}
                >
                  <th style={{ padding: '12px 14px' }}>Preview</th>
                  <th style={{ padding: '12px 14px' }}>Title</th>
                  <th style={{ padding: '12px 14px' }}>Channel</th>
                  <th style={{ padding: '12px 14px' }}>Engagement</th>
                  <th style={{ padding: '12px 14px' }}>Published</th>
                  <th style={{ padding: '12px 14px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shorts.map((shortItem) => {
                  const thumb =
                    shortItem.thumbnailUrl ||
                    (shortItem.youtubeVideoId
                      ? `https://i.ytimg.com/vi/${shortItem.youtubeVideoId}/hqdefault.jpg`
                      : '');
                  const channelName =
                    shortItem.channel?.name ||
                    shortItem.channelTitle ||
                    shortItem.channelName ||
                    'Channel';
                  const videoLink = shortItem.youtubeVideoId
                    ? `https://www.youtube.com/shorts/${shortItem.youtubeVideoId}`
                    : null;

                  return (
                    <tr
                      key={shortItem.id}
                      style={{ borderBottom: '1px solid var(--igm-line)' }}
                    >
                      <td style={{ padding: '10px 14px', width: '76px' }}>
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={shortItem.title || 'Short'}
                            style={{
                              width: '52px',
                              height: '76px',
                              objectFit: 'cover',
                              borderRadius: '8px',
                              border: '1px solid var(--igm-line)',
                              display: 'block',
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '52px',
                              height: '76px',
                              borderRadius: '8px',
                              background: 'var(--igm-surface-2)',
                              display: 'grid',
                              placeItems: 'center',
                              color: 'var(--igm-subtle)',
                            }}
                          >
                            <Film size={18} />
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '10px 14px', maxWidth: '320px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--igm-text)' }}>
                          {shortItem.title || 'Untitled Short'}
                        </div>
                        {videoLink && (
                          <a
                            href={videoLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '0.78rem',
                              color: 'var(--igm-accent)',
                              textDecoration: 'none',
                              marginTop: '4px',
                            }}
                          >
                            Watch on YouTube <ExternalLink size={12} />
                          </a>
                        )}
                      </td>

                      <td style={{ padding: '10px 14px', color: 'var(--igm-muted)' }}>
                        {channelName}
                      </td>

                      <td style={{ padding: '10px 14px', color: 'var(--igm-muted)' }}>
                        ❤ {shortItem.likesCount ?? shortItem.likeCount ?? 0} · 💬{' '}
                        {shortItem.commentsCount ?? shortItem.commentCount ?? 0}
                      </td>

                      <td style={{ padding: '10px 14px', color: 'var(--igm-subtle)' }}>
                        {shortItem.publishedAt
                          ? new Date(shortItem.publishedAt).toLocaleDateString()
                          : '—'}
                      </td>

                      <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                          }}
                        >
                          <button
                            type="button"
                            className="igm-btn igm-btn-ghost igm-btn-sm"
                            onClick={() => handleToggleVideoShort(shortItem.id)}
                          >
                            Unmark Short
                          </button>
                          <button
                            type="button"
                            className="igm-icon-btn igm-danger"
                            onClick={() => handleDeleteShort(shortItem.id)}
                            title="Delete short"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <nav className="igm-pager" aria-label="Shorts pages">
            <button
              type="button"
              className="igm-btn igm-btn-ghost igm-btn-sm"
              disabled={page <= 1 || loadingShorts}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={16} /> Prev
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="igm-btn igm-btn-ghost igm-btn-sm"
              disabled={page >= totalPages || loadingShorts}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next <ChevronRight size={16} />
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}