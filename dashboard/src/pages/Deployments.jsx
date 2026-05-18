import { useState, useEffect } from 'react'
import StatusBadge from '../components/StatusBadge'

const API = 'http://localhost:8080'

function decodePayload(b64) {
  if (!b64) return null
  try {
    return JSON.parse(atob(b64))
  } catch {
    return null
  }
}

function parseDeployJob(job) {
  const p = decodePayload(job.payload)

  // After deployment, payload is overwritten with DeployResult {status,port,url}
  // Before deployment, payload is DeployPayload {job_id,repo,branch,commit_sha,pusher}
  const isResult = p && p.url !== undefined

  // Fallback: extract repo slug + sha8 from job ID ("deploy-org-repo-abc12345")
  const idMatch = job.id.match(/^deploy-(.+)-([0-9a-f]{8})$/)

  return {
    id: job.id,
    status: job.status,
    repo: isResult
      ? (idMatch ? idMatch[1].replace(/-/g, '/') : job.id)
      : (p?.repo ?? '—'),
    branch: isResult ? '—' : (p?.branch ?? '—'),
    commitSHA: isResult
      ? (idMatch ? idMatch[2] : '—')
      : (p?.commit_sha?.slice(0, 8) ?? '—'),
    pusher: isResult ? '—' : (p?.pusher ?? '—'),
    url: isResult ? p.url : null,
    port: isResult ? p.port : null,
    updatedAt: job.updated_at,
  }
}

export default function Deployments() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetch(`${API}/jobs`)
      .then((r) => r.json())
      .then((list) => {
        const deploys = (list || [])
          .filter((j) => j.type === 'git_deploy')
          .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
          .map(parseDeployJob)
        setJobs(deploys)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Deployments</h1>
        <p className="text-sm text-gray-500 mt-0.5">All git_deploy jobs triggered via GitHub webhook</p>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          Failed to load: {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100">
            <thead className="bg-gray-50">
              <tr>
                {['Repo', 'Branch', 'Commit', 'Pusher', 'Status', 'Live URL', 'Updated'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-400 text-sm">
                    Loading…
                  </td>
                </tr>
              ) : jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-400 text-sm">
                    No deployments yet. Push to GitHub to trigger one.
                  </td>
                </tr>
              ) : (
                jobs.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-gray-800">{d.repo}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {d.branch !== '—' ? (
                        <span className="inline-flex items-center gap-1">
                          <span className="text-gray-400">⎇</span> {d.branch}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{d.commitSHA}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{d.pusher}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {d.url ? (
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-orange-500 hover:text-orange-600 hover:underline"
                        >
                          {d.url}
                        </a>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-400">
                      {d.updatedAt ? new Date(d.updatedAt).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
