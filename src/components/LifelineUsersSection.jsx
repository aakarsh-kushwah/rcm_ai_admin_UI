import React, { useState, useEffect, useCallback } from 'react';
import { Users, KeyRound, Eye, EyeOff, RefreshCw, Search, Copy, Check } from 'lucide-react';
import apiClient from '../services/apiClient';
import './LifelineUsersSection.css';

export default function LifelineUsersSection() {
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ totalUsersWithCredentials: 0, uniqueBuyerIds: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [copiedId, setCopiedId] = useState(null);

  const fetchLifelineUsers = useCallback(async (searchQuery = '') => {
    setLoading(true);
    setError('');
    try {
      const params = { page: 1, limit: 200 };
      if (searchQuery && searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      let res;
      try {
        res = await apiClient.get('/api/lifelines/admin/lifeline-credentials', { params });
      } catch (primaryErr) {
        if (primaryErr?.response?.status === 404) {
          res = await apiClient.get('/api/admin/lifelines/credentials', { params });
        } else {
          throw primaryErr;
        }
      }

      const payload = res?.data || {};
      if (payload.success) {
        const rawList = Array.isArray(payload.users)
          ? payload.users
          : Array.isArray(payload.data)
            ? payload.data
            : [];

        const normalizedList = rawList.map((u, i) => ({
          ...u,
          id: u.id ?? `${u.buyer_id || u.buyerId || 'row'}-${i}`,
          buyer_id: u.buyer_id ?? u.buyerId ?? '',
          name: u.name || u.associate_name || '—',
          password: u.password ?? u.decrypted_password ?? ''
        }));

        setUsers(normalizedList);
        setSummary({
          totalUsersWithCredentials: Number(payload.summary?.totalUsersWithCredentials ?? normalizedList.length),
          uniqueBuyerIds: Number(payload.summary?.uniqueBuyerIds ?? normalizedList.length)
        });
      } else {
        setError(payload.message || 'Could not load Lifeline users.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load Lifeline users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLifelineUsers('');
  }, [fetchLifelineUsers]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLifelineUsers(search);
  };

  const togglePasswordVisibility = (rowId) => {
    setVisiblePasswords((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
  };

  const handleCopy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(String(text || ''));
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (_) {
      // ignore clipboard errors
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      String(u.buyer_id || '').toLowerCase().includes(q) ||
      String(u.name || '').toLowerCase().includes(q) ||
      String(u.associate_name || '').toLowerCase().includes(q) ||
      String(u.user_email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="llu-root">
      <header className="llu-header">
        <div className="llu-title-wrap">
          <div className="llu-icon-box">
            <KeyRound size={22} />
          </div>
          <div>
            <h1>Lifeline Users</h1>
            <p>Users who logged in with Buyer ID &amp; password in the Lifeline section</p>
          </div>
        </div>

        <div className="llu-actions">
          <div className="llu-stat-pill">
            <Users size={16} />
            <span>Total Lifeline Users: <strong>{summary.totalUsersWithCredentials}</strong></span>
          </div>

          <button
            type="button"
            className="llu-refresh-btn"
            onClick={() => fetchLifelineUsers(search)}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'llu-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <div className="llu-card">
        <form onSubmit={handleSearchSubmit} className="llu-search-bar">
          <div className="llu-input-wrap">
            <Search size={16} className="llu-search-ico" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Buyer ID or Name..."
            />
          </div>
          <button type="submit" className="llu-search-btn">Search</button>
        </form>

        {error && <div className="llu-error">{error}</div>}

        <div className="llu-table-wrap">
          <table className="llu-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Buyer ID</th>
                <th>Name</th>
                <th>Password</th>
                <th>Last Login / Update</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="llu-empty">Loading Lifeline users...</td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="llu-empty">No Lifeline users found.</td>
                </tr>
              ) : (
                filteredUsers.map((u, idx) => {
                  const rowKey = u.id ?? `${u.buyer_id}-${idx}`;
                  const isVisible = Boolean(visiblePasswords[rowKey]);
                  const passText = u.password ?? '';
                  const isOldPlaceholder = passText === 'Not saved (old login)';
                  const lastTime = u.updated_at || u.last_used_at;

                  return (
                    <tr key={rowKey}>
                      <td className="llu-muted" data-label="#">{idx + 1}</td>
                      <td data-label="Buyer ID">
                        <div className="llu-inline">
                          <span className="llu-buyer-id">{u.buyer_id}</span>
                          <button
                            type="button"
                            className="llu-icon-btn"
                            title="Copy Buyer ID"
                            onClick={() => handleCopy(u.buyer_id, `id-${rowKey}`)}
                          >
                            {copiedId === `id-${rowKey}` ? <Check size={14} className="llu-ok" /> : <Copy size={14} />}
                          </button>
                        </div>
                      </td>
                      <td className="llu-name" data-label="Name">{u.name || '—'}</td>
                      <td data-label="Password">
                        <div className="llu-inline">
                          <span className={`llu-pass ${isOldPlaceholder ? 'llu-pass-old' : ''}`}>
                            {isVisible ? (passText || '—') : '••••••••'}
                          </span>
                          <button
                            type="button"
                            className="llu-icon-btn"
                            title={isVisible ? 'Hide password' : 'Show password'}
                            onClick={() => togglePasswordVisibility(rowKey)}
                          >
                            {isVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                          {passText && !isOldPlaceholder && (
                            <button
                              type="button"
                              className="llu-icon-btn"
                              title="Copy password"
                              onClick={() => handleCopy(passText, `pw-${rowKey}`)}
                            >
                              {copiedId === `pw-${rowKey}` ? <Check size={14} className="llu-ok" /> : <Copy size={14} />}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="llu-date" data-label="Last Update">
                        {lastTime ? new Date(lastTime).toLocaleString('en-IN') : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}