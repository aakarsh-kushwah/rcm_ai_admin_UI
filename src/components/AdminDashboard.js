import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import apiClient from '../services/apiClient';
import { NAV_GROUPS } from './navItems';
import LifelineUsersSection from './LifelineUsersSection';
import './Dashboard.css';

// Sidebar me jo features hain, wahi cards bante hain (desc wale items)
const FEATURES = NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.desc);

const isUserManagementCard = (item) =>
  /user\s*management/i.test(String(item?.label || '')) ||
  /\/users\b/i.test(String(item?.to || ''));

const FeatureCard = ({ item }) => {
    const Icon = item.icon;
    return (
        <Link to={item.to} className={`db-card db-${item.color}`}>
            <div className="db-top">
                <div className="db-icon"><Icon size={24} /></div>
                <div className="db-arrow"><ArrowUpRight size={18} /></div>
            </div>
            <div className="db-body">
                <h3>{item.label}</h3>
                <p>{item.desc}</p>
            </div>
        </Link>
    );
};

function AdminDashboard() {
    const [activeCount, setActiveCount] = useState(null);

    useEffect(() => {
        const fetchActiveUsers = async () => {
            try {
                const res = await apiClient.get('/api/admin/analytics/realtime-active');
                if (res.data && res.data.success) {
                    setActiveCount(res.data.activeCount);
                }
            } catch (err) {
                // Ignore background poll errors
            }
        };

        fetchActiveUsers();
        const interval = setInterval(fetchActiveUsers, 20000); // Poll every 20 seconds
        return () => clearInterval(interval);
    }, []);

    const userMgmtIndex = FEATURES.findIndex(isUserManagementCard);
    const beforeAndIncludingUserMgmt =
        userMgmtIndex >= 0 ? FEATURES.slice(0, userMgmtIndex + 1) : [];
    const remainingFeatures =
        userMgmtIndex >= 0 ? FEATURES.slice(userMgmtIndex + 1) : FEATURES;

    return (
        <div className="db-root">
            <header className="db-header">
                <div>
                    <h1>Command Center</h1>
                    <p>Welcome back, Admin. Here's what's happening across RCM AI.</p>
                </div>
                <div className="db-pills">
                    <div className="db-pill" aria-live="polite">
                        <span className="db-dot" />
                        Live active users: {activeCount === null ? '—' : activeCount}
                    </div>
                    <div className="db-pill">
                        <span className="db-dot" />
                        System secured
                    </div>
                </div>
            </header>

            {beforeAndIncludingUserMgmt.length > 0 && (
                <div className="db-grid" style={{ marginBottom: 20 }}>
                    {beforeAndIncludingUserMgmt.map((item) => (
                        <FeatureCard key={item.to} item={item} />
                    ))}
                </div>
            )}

            <LifelineUsersSection />

            <div className="db-grid">
                {remainingFeatures.map((item) => (
                    <FeatureCard key={item.to} item={item} />
                ))}
            </div>
        </div>
    );
}

export default AdminDashboard;