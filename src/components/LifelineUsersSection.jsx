import React, { useState, useEffect, useCallback } from 'react';
import { Users, KeyRound, Eye, EyeOff, RefreshCw, Search, Copy, Check } from 'lucide-react';
import apiClient from '../services/apiClient';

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
      const res = await apiClient.get('/api/lifelines/admin/lifeline-credentials', { params });
      const payload = res?.data || {};
      if (payload.success) {
        const list = Array.isArray(payload.users)
          ? payload.users
          : Array.isArray(payload.data)
            ? payload.data
            : [];
        setUsers(list);
        setSummary({
          totalUsersWithCredentials: Number(payload.summary?.totalUsersWithCredentials ?? list.length),
          uniqueBuyerIds: Number(payload.summary?.uniqueBuyerIds ?? list.length)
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
      String(u.name || '').toLowerCase().includes(q)
    );
  });

  return (
    <section
      aria-label="Lifeline Users"
      style={{
        background: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: 14,
        padding: 18,
        marginBottom: 20,
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 14
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: '#eef2ff',
              color: '#3730a3',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <KeyRound size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#111827' }}>
              Lifeline Users
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>
              Users who logged in with Buyer ID &amp; password in the Lifeline section
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 14px',
              borderRadius: 10,
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#166534',
              fontWeight: 700,
              fontSize: 13.5
            }}
          >
            <Users size={16} />
            <span>Total Lifeline Users: {summary.totalUsersWithCredentials}</span>
          </div>

          <button
            type="button"
            onClick={() => fetchLifelineUsers(search)}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 12px',
              borderRadius: 10,
              border: '1px solid #d1d5db',
              background: '#fff',
              color: '#111827',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        style={{
          display: 'flex',
          gap: 8,
          marginBottom: 14,
          maxWidth: 420
        }}
      >
        <div style={{ position: 'relative', flex: 1 }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#9ca3af'
            }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Buyer ID or Name..."
            style={{
              width: '100%',
              height: 36,
              padding: '0 10px 0 32px',
              borderRadius: 8,
              border: '1px solid #d1d5db',
              fontSize: 13
            }}
          />
        </div>
        <button
          type="submit"
          style={{
            height: 36,
            padding: '0 14px',
            borderRadius: 8,
            border: 'none',
            background: '#111827',
            color: '#fff',
            fontWeight: 600,
            fontSize: 13,
            cursor: 'pointer'
          }}
        >
          Search
        </button>
      </form>

      {error && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 8,
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: 13,
            marginBottom: 12
          }}
        >
          {error}
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: 13
          }}
        >
          <thead>
            <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb', textAlign: 'left' }}>
              <th style={{ padding: '10px 12px', color: '#374151' }}>#</th>
              <th style={{ padding: '10px 12px', color: '#374151' }}>Buyer ID</th>
              <th style={{ padding: '10px 12px', color: '#374151' }}>Name</th>
              <th style={{ padding: '10px 12px', color: '#374151' }}>Password</th>
              <th style={{ padding: '10px 12px', color: '#374151' }}>Last Login / Update</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ padding: 18, textAlign: 'center', color: '#6b7280' }}>
                  Loading Lifeline users...
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: 18, textAlign: 'center', color: '#6b7280' }}>
                  No Lifeline users found.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u, idx) => {
                const rowKey = u.id ?? `${u.buyer_id}-${idx}`;
                const isVisible = Boolean(visiblePasswords[rowKey]);
                const passText = u.password ?? '';
                return (
                  <tr key={rowKey} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '10px 12px', color: '#6b7280' }}>{idx + 1}</td>
                    <td style={{ padding: '10px 12px', fontWeight: 700, color: '#111827' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span>{u.buyer_id}</span>
                        <button
                          type="button"
                          title="Copy ID"
                          onClick={() => handleCopy(u.buyer_id, `id-${rowKey}`)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#6b7280',
                            padding: 2
                          }}
                        >
                          {copiedId === `id-${rowKey}` ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                        </button>
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', color: '#1f2937' }}>{u.name || '—'}</td>
                    <td style={{ padding: '10px 12px', fontFamily: 'monospace' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span>{isVisible ? passText : '••••••••'}</span>
                        <button
                          type="button"
                          title={isVisible ? 'Hide password' : 'Show password'}
                          onClick={() => togglePasswordVisibility(rowKey)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#4b5563',
                            padding: 2
                          }}
                        >
                          {isVisible ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        {passText && (
                          <button
                            type="button"
                            title="Copy password"
                            onClick={() => handleCopy(passText, `pw-${rowKey}`)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                              color: '#6b7280',
                              padding: 2
                            }}
                          >
                            {copiedId === `pw-${rowKey}` ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                          </button>
                        )}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', color: '#6b7280', fontSize: 12.5 }}>
                      {u.updated_at ? new Date(u.updated_at).toLocaleString('en-IN') : '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}