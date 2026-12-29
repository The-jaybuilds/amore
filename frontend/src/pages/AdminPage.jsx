import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  CircleAlert,
  ClipboardList,
  LayoutDashboard,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useConcierge } from '../context/useConcierge'
import { Eyebrow } from '../components/Shared'
import {
  getAdminBookings,
  getAdminBusinesses,
  getAdminExperiences,
  getAdminMemberships,
  getAdminOverview,
  getAdminUsers,
  removeAdminBusiness,
  removeAdminUser,
  updateAdminBusinessStatus,
  updateAdminExperienceStatus,
  updateAdminMembershipRole,
} from '../api/admin'

const adminNavigation = [
  { to: '/admin', end: true, label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/businesses', label: 'Businesses', icon: Building2 },
  { to: '/admin/experiences', label: 'Experiences', icon: ClipboardList },
  { to: '/admin/bookings', label: 'Bookings', icon: CalendarDays },
  { to: '/admin/roles', label: 'Business roles', icon: ShieldCheck },
]

function useAdminResource(resourceKey, loadResource) {
  const [state, setState] = useState({ key: null, data: null, error: '' })
  const [refreshKey, setRefreshKey] = useState(0)
  const request = useCallback(() => loadResource(), [loadResource])
  const loading = state.key !== resourceKey

  useEffect(() => {
    let active = true
    request()
      .then((data) => {
        if (active) setState({ key: resourceKey, data, error: '' })
      })
      .catch((error) => {
        if (active) setState({ key: resourceKey, data: null, error: error.message })
      })

    return () => {
      active = false
    }
  }, [request, resourceKey, refreshKey])

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), [])
  return { data: loading ? null : state.data, error: loading ? '' : state.error, loading, refresh }
}

function AdminApiState({ loading, error, endpoint, onRetry }) {
  if (loading) return <div className="admin-loading" role="status"><span />Loading secure admin data…</div>
  if (error) {
    return (
      <div className="admin-api-state admin-api-error" role="alert">
        <CircleAlert size={20} />
        <div><strong>Admin data could not be loaded.</strong><p>{error}</p><small>Expected API: {endpoint}</small></div>
        <button className="admin-icon-button" type="button" onClick={onRetry} aria-label="Retry request"><RefreshCw size={16} /></button>
      </div>
    )
  }
  return null
}

function AdminOverview() {
  const { token } = useAuth()
  const loadOverview = useCallback(() => getAdminOverview(token), [token])
  const { data, error, loading, refresh } = useAdminResource('overview', loadOverview)
  const summary = data?.summary
  const trend = Array.isArray(data?.revenueTrend) ? data.revenueTrend : []
  const metrics = [
    { label: 'Total users', value: summary?.totalUsers, icon: Users },
    { label: 'Businesses', value: summary?.totalBusinesses, icon: Building2 },
    { label: 'Pending reviews', value: summary?.pendingBusinesses, icon: ClipboardList },
    { label: 'Bookings', value: summary?.totalBookings, icon: CalendarDays },
    { label: 'Experience listings', value: summary?.totalExperiences, icon: ClipboardList },
    { label: 'Revenue', value: summary?.totalRevenue == null ? null : `₹${Number(summary.totalRevenue).toLocaleString('en-IN')}`, icon: ArrowUpRight },
  ]
  const maxRevenue = Math.max(1, ...trend.map((item) => Number(item.revenue) || 0))

  return (
    <>
      <div className="admin-page-heading">
        <div><Eyebrow>PLATFORM ADMINISTRATION</Eyebrow><h1>Good afternoon, <i>{summary ? 'administrator' : 'Amoré admin.'}</i></h1><p>A clear view of the marketplace, its partners, and its customers.</p></div>
        <button type="button" className="admin-refresh-button" onClick={refresh} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </div>
      <AdminApiState loading={loading} error={error} endpoint="GET /api/admin/overview" onRetry={refresh} />
      {summary && (
        <>
          <div className="admin-metric-grid">
            {metrics.map(({ label, value, icon: Icon }) => (
              <article className="admin-metric-card" key={label}>
                <span className="admin-metric-icon"><Icon size={17} /></span>
                <span className="admin-metric-label">{label}</span>
                <strong>{value == null ? '—' : value}</strong>
                <small>{value == null ? 'Not included in API response' : 'Live platform data'}</small>
              </article>
            ))}
          </div>
          <div className="admin-overview-grid">
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><Eyebrow>MARKETPLACE HEALTH</Eyebrow><h2>Revenue trend</h2></div><span className="admin-live-tag"><i /> Live data</span></div>
              {trend.length ? (
                <div className="admin-chart" aria-label="Revenue trend chart">
                  {trend.map((item, index) => (
                    <div className="admin-chart-column" key={`${item.label || item.date}-${index}`} title={`${item.label || item.date}: ₹${Number(item.revenue).toLocaleString('en-IN')}`}>
                      <span style={{ height: `${Math.max(4, (Number(item.revenue) / maxRevenue) * 100)}%` }} />
                      <small>{item.label || item.date}</small>
                    </div>
                  ))}
                </div>
              ) : <p className="admin-empty-copy">Revenue trend data was not returned by the admin API.</p>}
            </section>
            <section className="admin-panel admin-review-panel">
              <div className="admin-panel-heading"><div><Eyebrow>REVIEW QUEUE</Eyebrow><h2>Needs attention</h2></div><ClipboardList size={18} /></div>
              <p>Pending business reviews</p><strong>{summary.pendingBusinesses ?? '—'}</strong>
              <Link to="/admin/businesses">Review businesses <ArrowUpRight size={14} /></Link>
            </section>
          </div>
        </>
      )}
    </>
  )
}

function formatValue(value) {
  if (value == null || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function AdminTablePage({ title, description, endpoint, resourceKey, loadRows, columns, actions, searchKeys = [], filters = [] }) {
  const { token } = useAuth()
  const { notify } = useConcierge()
  const loadResource = useCallback(() => loadRows(token), [loadRows, token])
  const { data, error, loading, refresh } = useAdminResource(resourceKey, loadResource)
  const [search, setSearch] = useState('')
  const [activeFilters, setActiveFilters] = useState({})
  const [actionError, setActionError] = useState('')
  const [actingId, setActingId] = useState('')
  const filteredRows = useMemo(() => {
    let rows = Array.isArray(data) ? data : []
    for (const filter of filters) {
      const value = activeFilters[filter.key]
      if (value && value !== 'all') {
        rows = rows.filter((row) => formatValue(row[filter.key]).toLowerCase() === value.toLowerCase())
      }
    }
    const query = search.trim().toLowerCase()
    if (!query) return rows
    return rows.filter((row) => searchKeys.some((key) => formatValue(row[key]).toLowerCase().includes(query)))
  }, [data, search, searchKeys, activeFilters, filters])
  const filtersActive = filters.some((filter) => activeFilters[filter.key] && activeFilters[filter.key] !== 'all')

  async function runAction(row, action) {
    if (!window.confirm(action.confirmation)) return
    setActionError('')
    setActingId(row.id || row.user_id)
    try {
      await action.run(row, token)
      notify(action.successMessage)
      refresh()
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setActingId('')
    }
  }

  return (
    <section className="admin-table-page">
      <div className="admin-page-heading">
        <div><Eyebrow>PLATFORM ADMINISTRATION</Eyebrow><h1>{title}</h1><p>{description}</p></div>
        <button type="button" className="admin-refresh-button" onClick={refresh} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </div>
      <div className="admin-table-toolbar">
        <label className="admin-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${title.toLowerCase()}…`} /></label>
        {filters.map((filter) => (
          <label className="admin-filter" key={filter.key}>
            <span>{filter.label}</span>
            <select value={activeFilters[filter.key] || 'all'} onChange={(event) => setActiveFilters((current) => ({ ...current, [filter.key]: event.target.value }))}>
              <option value="all">All</option>
              {filter.options.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
        ))}
        {filtersActive && (
          <button type="button" className="admin-filter-clear" onClick={() => setActiveFilters({})}>Clear filters</button>
        )}
        <span>{loading ? 'Loading…' : `${filteredRows.length} records`}</span>
      </div>
      <AdminApiState loading={loading} error={error} endpoint={endpoint} onRetry={refresh} />
      {actionError && <p className="account-error" role="alert">{actionError}</p>}
      {!loading && !error && (
        filteredRows.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr>{columns.map((column) => <th key={column.label}>{column.label}</th>)}{actions && <th>Actions</th>}</tr></thead>
              <tbody>
                {filteredRows.map((row, index) => (
                  <tr key={row.id || row.user_id || `${resourceKey}-${index}`}>
                    {columns.map((column) => <td key={column.label}>{column.render ? column.render(row) : formatValue(row[column.key])}</td>)}
                    {actions && <td><div className="admin-row-actions">{actions.map((action) => (
                      <button key={action.label} type="button" className={`admin-action-button ${action.variant || ''}`} disabled={Boolean(actingId)} onClick={() => runAction(row, action)}>
                        {actingId === (row.id || row.user_id) ? 'Saving…' : action.label}
                      </button>
                    ))}</div></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="admin-empty-state"><span><Search size={19} /></span><h2>{search ? 'No matching records' : `No ${title.toLowerCase()} to show`}</h2><p>{search ? 'Try another search term.' : 'The API returned no records for this section.'}</p></div>
      )}
    </section>
  )
}

const userColumns = [
  { label: 'Name', key: 'full_name' },
  { label: 'Email', key: 'email' },
  { label: 'City', key: 'city' },
  { label: 'Global role', key: 'app_role' },
  { label: 'Joined', key: 'created_at' },
]

const businessColumns = [
  { label: 'Business', key: 'name' },
  { label: 'Category', key: 'category' },
  { label: 'City', key: 'city' },
  { label: 'Status', key: 'status' },
  { label: 'Created', key: 'created_at' },
]

const userActions = [
  {
    label: 'Remove user',
    variant: 'danger',
    confirmation: 'Permanently remove this user, their bookings and memberships, and any businesses they own with related business data? This cannot be undone.',
    successMessage: 'User and related data permanently removed.',
    run: (row, authToken) => removeAdminUser(authToken, row.id),
  },
]

const bookingColumns = [
  { label: 'Booking', key: 'id' },
  { label: 'Business', key: 'business_name' },
  { label: 'Experience', key: 'experience_name' },
  { label: 'Date', key: 'booking_date' },
  { label: 'Status', key: 'status' },
  { label: 'Amount', render: (row) => row.amount == null ? '—' : `₹${Number(row.amount).toLocaleString('en-IN')}` },
]

const experienceColumns = [
  { label: 'Experience', key: 'name' },
  { label: 'Business', key: 'business_name' },
  { label: 'Category', key: 'category' },
  { label: 'Status', key: 'status' },
  { label: 'Created', key: 'created_at' },
]

const membershipColumns = [
  { label: 'Member', key: 'full_name' },
  { label: 'Email', key: 'email' },
  { label: 'Business', key: 'business_name' },
  { label: 'Role', key: 'role' },
]

function AdminContentRoutes() {
  const businessActions = [
    { label: 'Approve', variant: 'positive', confirmation: 'Approve this business?', successMessage: 'Business approved.', run: (row, authToken) => updateAdminBusinessStatus(authToken, row.id, 'approved') },
    { label: 'Reject', variant: 'danger', confirmation: 'Reject this business?', successMessage: 'Business rejected.', run: (row, authToken) => updateAdminBusinessStatus(authToken, row.id, 'rejected') },
    { label: 'Remove business', variant: 'danger', confirmation: 'Permanently remove this business, its experiences, availability, bookings, and memberships? This cannot be undone.', successMessage: 'Business and related data permanently removed.', run: (row, authToken) => removeAdminBusiness(authToken, row.id) },
  ]
  const experienceActions = [
    { label: 'Approve', variant: 'positive', confirmation: 'Approve this experience?', successMessage: 'Experience approved.', run: (row, authToken) => updateAdminExperienceStatus(authToken, row.id, 'approved') },
    { label: 'Reject', variant: 'danger', confirmation: 'Reject this experience?', successMessage: 'Experience rejected.', run: (row, authToken) => updateAdminExperienceStatus(authToken, row.id, 'rejected') },
  ]
  const membershipActions = [
    { label: 'Set owner', confirmation: 'Change this member to business owner?', successMessage: 'Business role updated.', run: (row, authToken) => updateAdminMembershipRole(authToken, row.business_id, row.user_id, 'owner') },
    { label: 'Set manager', confirmation: 'Change this member to business manager?', successMessage: 'Business role updated.', run: (row, authToken) => updateAdminMembershipRole(authToken, row.business_id, row.user_id, 'manager') },
    { label: 'Set staff', confirmation: 'Change this member to business staff?', successMessage: 'Business role updated.', run: (row, authToken) => updateAdminMembershipRole(authToken, row.business_id, row.user_id, 'staff') },
  ]

  return (
    <Routes>
      <Route index element={<AdminOverview />} />
      <Route path="users" element={<AdminTablePage title="Users" description="Review customer accounts and platform roles." endpoint="GET /api/admin/users" resourceKey="users" loadRows={getAdminUsers} columns={userColumns} filters={[{ key: 'app_role', label: 'Global role', options: ['admin', 'customer'] }]} actions={userActions} searchKeys={['full_name', 'email', 'city', 'app_role']} />} />
      <Route path="businesses" element={<AdminTablePage title="Businesses" description="Review partner applications and business status." endpoint="GET /api/admin/businesses" resourceKey="businesses" loadRows={getAdminBusinesses} columns={businessColumns} filters={[{ key: 'status', label: 'Status', options: ['pending', 'approved', 'rejected'] }, { key: 'category', label: 'Category', options: ['Restaurants', 'Cinemas', 'Cafes', 'Adventure', 'Workshops', 'Nightlife', 'Weekend getaways'] }]} actions={businessActions} searchKeys={['name', 'category', 'city', 'status']} />} />
      <Route path="bookings" element={<AdminTablePage title="Bookings" description="Review marketplace bookings. Customer information should be limited to what administration requires." endpoint="GET /api/admin/bookings" resourceKey="bookings" loadRows={getAdminBookings} columns={bookingColumns} filters={[{ key: 'status', label: 'Status', options: ['pending', 'confirmed', 'cancelled', 'completed'] }]} searchKeys={['id', 'business_name', 'experience_name', 'status']} />} />
      <Route path="experiences" element={<AdminTablePage title="Experiences" description="Moderate experience listings submitted by businesses." endpoint="GET /api/admin/experiences" resourceKey="experiences" loadRows={getAdminExperiences} columns={experienceColumns} filters={[{ key: 'status', label: 'Status', options: ['pending', 'approved', 'rejected'] }]} actions={experienceActions} searchKeys={['name', 'business_name', 'category', 'status']} />} />
      <Route path="roles" element={<AdminTablePage title="Business roles" description="Review and update business membership roles. Global administrator access is provisioned separately." endpoint="GET /api/admin/memberships" resourceKey="memberships" loadRows={getAdminMemberships} columns={membershipColumns} filters={[{ key: 'role', label: 'Role', options: ['owner', 'manager', 'staff'] }]} actions={membershipActions} searchKeys={['full_name', 'email', 'business_name', 'role']} />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}

export function AdminPage() {
  const { user } = useAuth()
  const location = useLocation()

  if (!user || user.app_role !== 'admin') {
    return <Navigate to="/admin-access" replace state={{ from: location }} />
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin"><span className="admin-brand-mark brand-mark-logo"><img src="/love-heart-logo.jpg" alt="" /></span><span><strong>lovelogic</strong><small>PLATFORM ADMIN</small></span></Link>
        <nav className="admin-nav" aria-label="Admin navigation">
          <Eyebrow>WORKSPACE</Eyebrow>
          {adminNavigation.map(({ to, end, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}>
              <Icon size={17} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-footer"><ShieldCheck size={16} /><span>Protected admin area</span></div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar"><div><span className="admin-topbar-dot" /> Administration</div><div className="admin-user-chip"><span>{(user.full_name || 'A').slice(0, 1).toUpperCase()}</span><strong>{user.full_name || user.email}</strong><small>Platform admin</small></div></header>
        <div className="admin-content"><AdminContentRoutes /></div>
        <footer className="admin-footer">Global platform administrator · Business roles do not grant admin access.</footer>
      </main>
    </div>
  )
}

export function AdminAccessPage() {
  const { user, retrySession } = useAuth()
  if (user?.app_role === 'admin') return <Navigate to="/admin" replace />

  return (
    <div className="page-shell">
      <div className="container admin-access-card">
        <span><ShieldCheck size={22} /></span>
        <Eyebrow>RESTRICTED AREA</Eyebrow>
        <h1>Admin access is <i>required.</i></h1>
        <p>{user?.app_role === 'admin'
          ? 'Your account is not being recognized as a platform administrator. Sign in again after your account role has been configured.'
          : 'This account does not have a verified global administrator role. Business owner, manager, or staff membership does not grant platform admin access.'}</p>
        <p className="admin-role-diagnostic">Role returned by the signed-in account: <code>{user?.app_role || 'app_role was not returned'}</code></p>
        <button type="button" className="admin-refresh-button" onClick={retrySession}>Refresh my access</button>
        <Link to="/dashboard" className="button button-dark">Return to my account <ArrowUpRight size={15} /></Link>
      </div>
    </div>
  )
}
