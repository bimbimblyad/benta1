'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Filter,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import ExportCsvButton from '@/components/admin/ExportCsvButton';

export type ExportTypeMeta = {
  id: string;
  label: string;
  description: string;
  fields: string[];
};

type UserResult = {
  id: string;
  label: string;
  email: string;
  role: string;
  status: string;
  courseOrDept: string;
};

const ROLE_LABELS: Record<string, string> = {
  STUDENT: 'Students',
  EMPLOYEE: 'Employees',
  ADMIN: 'Admins',
  MODERATOR: 'Moderators',
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending verification',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  BANNED: 'Banned',
};

const GROUP_LABELS: Record<string, string> = {
  sellers: 'Sellers only',
  buyers: 'Buyers only',
};

const selectClass =
  'w-full rounded-xl border border-[#d1fae5] bg-white px-3 py-2.5 text-sm text-[#0c1f13] outline-none transition-colors focus:border-[#16a34a] focus:ring-2 focus:ring-[#bbf7d0] disabled:bg-gray-50 disabled:text-gray-400';

export default function ExportCenter({
  exportTypes,
  courseOptions,
}: {
  exportTypes: ExportTypeMeta[];
  courseOptions: string[];
}) {
  const [dataset, setDataset] = useState(exportTypes[0]?.id ?? 'users');
  const [role, setRole] = useState('');
  const [course, setCourse] = useState('');
  const [group, setGroup] = useState('all');
  const [status, setStatus] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserResult | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState<UserResult[]>([]);
  const [userOpen, setUserOpen] = useState(false);
  const [userSearching, setUserSearching] = useState(false);
  const [userError, setUserError] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [showColumns, setShowColumns] = useState(false);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [countError, setCountError] = useState('');
  const [counting, setCounting] = useState(true);

  const activeDataset = exportTypes.find((item) => item.id === dataset) ?? exportTypes[0];
  const userId = selectedUser?.id ?? '';

  useEffect(() => {
    setSelectedFields(activeDataset?.fields ?? []);
    setShowColumns(false);
  }, [dataset, activeDataset]);

  const filterParams = useMemo(
    () => ({
      role: role || undefined,
      course: course || undefined,
      group: group !== 'all' ? group : undefined,
      status: status || undefined,
      user: userId || undefined,
      from: from || undefined,
      to: to || undefined,
    }),
    [role, course, group, status, userId, from, to]
  );

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filterParams)) {
      if (value) params.set(key, value);
    }
    return params.toString();
  }, [filterParams]);

  useEffect(() => {
    const controller = new AbortController();
    setCounting(true);
    setCountError('');
    setCounts(null);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/admin/export/preview${queryString ? `?${queryString}` : ''}`,
          { cache: 'no-store', signal: controller.signal }
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Could not count matching records.');
        }
        const data = await res.json();
        setCounts(data.counts ?? null);
      } catch (error: any) {
        if (error?.name !== 'AbortError') {
          setCounts(null);
          setCountError(error.message || 'Could not count matching records.');
        }
      } finally {
        if (!controller.signal.aborted) setCounting(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [queryString]);

  // Live search always queries the current database, so newly registered
  // users can be found without rebuilding the page.
  useEffect(() => {
    if (!userOpen) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setUserSearching(true);
      setUserError('');
      try {
        const res = await fetch(
          `/api/admin/users/search?q=${encodeURIComponent(userQuery)}`,
          { cache: 'no-store', signal: controller.signal }
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Could not search users.');
        }
        const data = await res.json();
        setUserResults(data.users ?? []);
      } catch (error: any) {
        if (error?.name !== 'AbortError') {
          setUserResults([]);
          setUserError(error.message || 'Could not search users.');
        }
      } finally {
        if (!controller.signal.aborted) setUserSearching(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [userQuery, userOpen]);

  const activeFilters: string[] = [];
  if (role) activeFilters.push(ROLE_LABELS[role] ?? role);
  if (course) activeFilters.push(course);
  if (group !== 'all') activeFilters.push(GROUP_LABELS[group] ?? group);
  if (status) activeFilters.push(STATUS_LABELS[status] ?? status);
  if (selectedUser) activeFilters.push(selectedUser.label.split(' — ')[0]);
  if (from || to) activeFilters.push(`${from || 'start'} → ${to || 'today'}`);

  const hasActiveFilters = activeFilters.length > 0;
  const matchingRows = counts?.[dataset];
  const isZero = matchingRows === 0;
  const allFieldsSelected =
    selectedFields.length > 0 && selectedFields.length === (activeDataset?.fields.length ?? 0);
  const fieldsToExport = allFieldsSelected ? undefined : selectedFields;

  const resetFilters = () => {
    setRole('');
    setCourse('');
    setGroup('all');
    setStatus('');
    setSelectedUser(null);
    setUserQuery('');
    setUserResults([]);
    setUserOpen(false);
    setFrom('');
    setTo('');
  };

  const selectUser = (user: UserResult) => {
    setSelectedUser(user);
    setUserQuery('');
    setUserResults([]);
    setUserOpen(false);
    setUserError('');
  };

  const clearUser = () => {
    setSelectedUser(null);
    setUserQuery('');
    setUserResults([]);
    setUserOpen(false);
    setUserError('');
  };

  const toggleField = (field: string) => {
    setSelectedFields((current) =>
      current.includes(field)
        ? current.filter((item) => item !== field)
        : [...current, field]
    );
  };

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-2xl border border-[#bbf7d0] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <Filter className="w-5 h-5 text-[#16a34a]" />
              Filter your export
            </h2>
            <p className="text-sm text-[#4b7a5e] mt-1">
              Pick the data, program, role, or person you need. The export will contain only those
              matching records — not the whole database.
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d1fae5] px-3 py-2 text-xs font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#15803d]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="export-dataset" className="block text-xs font-semibold text-[#0c1f13] mb-1.5">
              Data to export
            </label>
            <select
              id="export-dataset"
              value={dataset}
              onChange={(event) => setDataset(event.target.value)}
              className={selectClass}
            >
              {exportTypes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {activeDataset && (
              <p className="mt-1 text-[11px] text-[#4b7a5e]">{activeDataset.description}</p>
            )}
          </div>

          <div>
            <label htmlFor="export-role" className="block text-xs font-semibold text-[#0c1f13] mb-1.5">
              Role
            </label>
            <select
              id="export-role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className={selectClass}
            >
              <option value="">All roles</option>
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="export-course" className="block text-xs font-semibold text-[#0c1f13] mb-1.5">
              Program / Course
            </label>
            <select
              id="export-course"
              value={course}
              onChange={(event) => setCourse(event.target.value)}
              className={selectClass}
              disabled={courseOptions.length === 0}
            >
              <option value="">All programs</option>
              {courseOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="export-group" className="block text-xs font-semibold text-[#0c1f13] mb-1.5">
              User type
            </label>
            <select
              id="export-group"
              value={group}
              onChange={(event) => setGroup(event.target.value)}
              className={selectClass}
            >
              <option value="all">All users</option>
              <option value="sellers">Sellers only</option>
              <option value="buyers">Buyers only</option>
            </select>
          </div>

          <div>
            <label htmlFor="export-status" className="block text-xs font-semibold text-[#0c1f13] mb-1.5">
              Account status
            </label>
            <select
              id="export-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className={selectClass}
            >
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="export-user-search" className="block text-xs font-semibold text-[#0c1f13] mb-1.5">
              Specific person (optional)
            </label>
            <div className="relative">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4b7a5e]" />
                <input
                  id="export-user-search"
                  type="text"
                  value={userQuery}
                  onChange={(event) => {
                    setUserQuery(event.target.value);
                    setUserOpen(true);
                  }}
                  onFocus={() => setUserOpen(true)}
                  onBlur={() => setUserOpen(false)}
                  placeholder="Search name, email, school ID, or course…"
                  autoComplete="off"
                  className={`${selectClass} pl-9`}
                />
              </div>

              {selectedUser && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2">
                  <span className="min-w-0 truncate text-xs font-semibold text-[#15803d]">
                    Selected: {selectedUser.label}
                  </span>
                  <button
                    type="button"
                    onClick={clearUser}
                    aria-label="Clear selected person"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4b7a5e] hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>
              )}

              {userOpen && (
                <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-[#bbf7d0] bg-white shadow-lg">
                  <div className="max-h-60 overflow-auto">
                    {userSearching && (
                      <p className="px-3 py-3 text-xs text-[#4b7a5e]">Searching users…</p>
                    )}
                    {!userSearching && userError && (
                      <p className="px-3 py-3 text-xs text-rose-600">{userError}</p>
                    )}
                    {!userSearching && !userError && userResults.length === 0 && (
                      <p className="px-3 py-3 text-xs text-[#4b7a5e]">No users found.</p>
                    )}
                    {!userSearching &&
                      userResults.map((user) => (
                        <button
                          key={user.id}
                          type="button"
                          onMouseDown={(event) => {
                            event.preventDefault();
                            selectUser(user);
                          }}
                          className="flex w-full flex-col items-start gap-0.5 border-b border-[#ecfdf5] px-3 py-2.5 text-left hover:bg-[#f0fdf4]"
                        >
                          <span className="text-sm font-semibold text-[#0c1f13]">{user.label}</span>
                          <span className="text-[11px] text-[#4b7a5e]">{user.email}</span>
                        </button>
                      ))}
                  </div>
                  <p className="border-t border-[#ecfdf5] bg-[#f8fffb] px-3 py-2 text-[10px] text-[#4b7a5e]">
                    {userQuery ? 'Showing up to 20 current matches' : 'Recently created users'}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="export-from" className="block text-xs font-semibold text-[#0c1f13] mb-1.5">
              Created from
            </label>
            <input
              id="export-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className={selectClass}
            />
          </div>

          <div>
            <label htmlFor="export-to" className="block text-xs font-semibold text-[#0c1f13] mb-1.5">
              Created until
            </label>
            <input
              id="export-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className={selectClass}
            />
          </div>
        </div>

        <details
          className="rounded-xl border border-[#d1fae5] bg-[#f8fffb] p-3"
          open={showColumns}
          onToggle={(event) => setShowColumns((event.target as HTMLDetailsElement).open)}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[#0c1f13]">
            <span className="flex items-center gap-2">
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showColumns ? 'rotate-180' : ''}`}
              />
              Columns to include ({selectedFields.length} of {activeDataset?.fields.length ?? 0})
            </span>
            <span className="flex items-center gap-3">
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  setSelectedFields(activeDataset?.fields ?? []);
                }}
                className="text-[#15803d] hover:underline"
              >
                Select all
              </button>
              <span className="text-[#bbf7d0]">|</span>
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  setSelectedFields([]);
                }}
                className="text-rose-600 hover:underline"
              >
                Deselect all
              </button>
            </span>
          </summary>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {activeDataset?.fields.map((field) => (
              <label
                key={field}
                className="flex items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-xs text-[#4b7a5e] hover:border-[#bbf7d0] hover:bg-white"
              >
                <input
                  type="checkbox"
                  value={field}
                  checked={selectedFields.includes(field)}
                  onChange={() => toggleField(field)}
                  className="h-3.5 w-3.5 rounded border-[#bbf7d0] text-[#16a34a] focus:ring-[#16a34a]"
                />
                <span className="font-mono-data">{field}</span>
              </label>
            ))}
          </div>
          {selectedFields.length === 0 && (
            <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
              No columns selected. Choose at least one column or click “Select all” to export.
            </p>
          )}
        </details>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#ecfdf5] pt-4">
          {hasActiveFilters ? (
            <>
              <span className="text-xs font-semibold text-[#0c1f13]">Exporting:</span>
              {activeFilters.map((label) => (
                <span
                  key={label}
                  className="rounded-full bg-[#f0fdf4] border border-[#bbf7d0] px-2.5 py-1 text-[11px] font-semibold text-[#15803d]"
                >
                  {label}
                </span>
              ))}
            </>
          ) : (
            <span className="text-xs font-semibold text-amber-700">
              No filters yet — the export will contain every record in this table.
            </span>
          )}
          <span className="ml-auto text-xs text-[#4b7a5e]" aria-live="polite">
            {countError
              ? countError
              : counting
                ? 'Counting matching records…'
                : matchingRows !== undefined
                  ? `${matchingRows.toLocaleString()} matching ${matchingRows === 1 ? 'row' : 'rows'}`
                  : ''}
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1 text-xs text-[#4b7a5e]">
            {activeDataset && (
              <>
                <strong className="font-semibold text-[#0c1f13]">{activeDataset.label}</strong> —{' '}
                {activeDataset.description}
              </>
            )}
          </div>
          <ExportCsvButton
            type={dataset}
            filters={filterParams}
            fields={fieldsToExport}
            disabled={isZero || selectedFields.length === 0}
            label={
              selectedFields.length === 0
                ? 'Select a column first'
                : isZero
                  ? 'No matching rows'
                  : hasActiveFilters
                    ? 'Export filtered CSV'
                    : 'Export CSV'
            }
          />
        </div>
      </section>

      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <p className="flex items-center gap-2 font-semibold">
          <ShieldCheck className="h-4 w-4" />
          Single export button
        </p>
        <p className="mt-1 text-blue-800">
          Choose the data set and filters above, then click the single export button. The file name
          records the filters and columns used.
        </p>
      </div>
    </div>
  );
}
