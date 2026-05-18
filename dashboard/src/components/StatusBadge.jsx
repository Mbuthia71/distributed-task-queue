const styles = {
  pending:    'bg-blue-100 text-blue-700 ring-blue-200',
  processing: 'bg-yellow-100 text-yellow-700 ring-yellow-200',
  done:       'bg-green-100 text-green-700 ring-green-200',
  failed:     'bg-red-100 text-red-700 ring-red-200',
}

export default function StatusBadge({ status }) {
  const s = styles[status] ?? 'bg-gray-100 text-gray-600 ring-gray-200'
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${s}`}>
      {status ?? '—'}
    </span>
  )
}
