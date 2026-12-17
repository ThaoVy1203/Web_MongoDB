import { Search } from "lucide-react";

const filters = [
  ["all", "Tất cả"],
  ["active", "Còn hiệu lực"],
  ["expiring", "Sắp hết hạn"],
  ["expired", "Đã hết hạn"],
  ["rejected", "Đã thu hồi"],
];

export function RecordFilters({ status, setStatus, counts, query, setQuery }) {
  return (
    <div className="ops-filters">
      <div role="group" aria-label="Lọc theo thời hạn">
        {filters.map(([key, name]) => (
          <button key={key} aria-pressed={status === key} onClick={() => setStatus(key)}>
            {name} <span>{counts[key] || 0}</span>
          </button>
        ))}
      </div>
      <select aria-label="Lọc theo thời hạn" value={status} onChange={e => setStatus(e.target.value)}>
        {filters.map(([key, name]) => <option key={key} value={key}>{name} ({counts[key] || 0})</option>)}
      </select>
      <label>
        <Search size={16}/>
        <input type="search" aria-label="Tìm hồ sơ" placeholder="Tìm tên máy…" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
    </div>
  );
}
