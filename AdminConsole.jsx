import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle, ArchiveRestore, Check, CircleSlash, Database, FileClock,
  Download, PencilLine, RefreshCw, ShieldCheck, Users, X,
} from 'lucide-react'
import { api } from './clientApi.js'

const typeLabel = { question: '问题', answer: '回答', comment: '评论', audit_log: '审计日志' }
const REPORT_PAGE_SIZE = 10
const AUDIT_PAGE_SIZE = 10
const DELETED_PAGE_SIZE = 10
const USER_PAGE_SIZE = 10

function Metric({ label, value, detail }) {
  return (
    <div className="border-t border-[#1e1b16] pt-3">
      <div className="text-[11px] tracking-[0.18em] uppercase text-[#756e62]">{label}</div>
      <div className="mt-1 text-3xl font-black tabular-nums text-[#1e1b16]">{value}</div>
      <div className="mt-1 text-xs text-[#756e62]">{detail}</div>
    </div>
  )
}

function EmptyLine({ children }) {
  return <p className="py-8 text-sm text-[#756e62] border-y border-dashed border-[#bcb3a4]">{children}</p>
}

export default function AdminConsole() {
  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [userRole, setUserRole] = useState('')
  const [userQuery, setUserQuery] = useState('')
  const [userOffset, setUserOffset] = useState(0)
  const [userMeta, setUserMeta] = useState({ total: 0, limit: USER_PAGE_SIZE, offset: 0, hasMore: false })
  const [reports, setReports] = useState([])
  const [reportTargetType, setReportTargetType] = useState('')
  const [reportOffset, setReportOffset] = useState(0)
  const [reportMeta, setReportMeta] = useState({ total: 0, limit: REPORT_PAGE_SIZE, offset: 0, hasMore: false })
  const [deleted, setDeleted] = useState([])
  const [deletedTargetType, setDeletedTargetType] = useState('')
  const [deletedOffset, setDeletedOffset] = useState(0)
  const [deletedMeta, setDeletedMeta] = useState({ total: 0, limit: DELETED_PAGE_SIZE, offset: 0, hasMore: false })
  const [audits, setAudits] = useState([])
  const [auditAction, setAuditAction] = useState('')
  const [auditTargetType, setAuditTargetType] = useState('')
  const [auditOffset, setAuditOffset] = useState(0)
  const [auditMeta, setAuditMeta] = useState({ total: 0, limit: AUDIT_PAGE_SIZE, offset: 0, hasMore: false })
  const [notes, setNotes] = useState({})
  const [editors, setEditors] = useState({})
  const [loading, setLoading] = useState(true)
  const [workingId, setWorkingId] = useState('')
  const [exportingAudit, setExportingAudit] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [overviewResult, usersResult, reportsResult, deletedResult, auditsResult] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminUsers({
          limit: USER_PAGE_SIZE,
          offset: userOffset,
          role: userRole || undefined,
          q: userQuery.trim() || undefined,
        }),
        api.getAdminReports({
          status: 'pending',
          limit: REPORT_PAGE_SIZE,
          offset: reportOffset,
          targetType: reportTargetType || undefined,
        }),
        api.getAdminDeletedContent({
          limit: DELETED_PAGE_SIZE,
          offset: deletedOffset,
          targetType: deletedTargetType || undefined,
        }),
        api.getAdminAuditLog({
          limit: AUDIT_PAGE_SIZE,
          offset: auditOffset,
          action: auditAction || undefined,
          targetType: auditTargetType || undefined,
        }),
      ])
      setOverview(overviewResult.data)
      setUsers(usersResult.data || [])
      setUserMeta(usersResult.meta || {
        total: (usersResult.data || []).length,
        limit: USER_PAGE_SIZE,
        offset: userOffset,
        hasMore: false,
      })
      setReports(reportsResult.data || [])
      setReportMeta(reportsResult.meta || {
        total: (reportsResult.data || []).length,
        limit: REPORT_PAGE_SIZE,
        offset: reportOffset,
        hasMore: false,
      })
      setDeleted(deletedResult.data || [])
      setDeletedMeta(deletedResult.meta || {
        total: (deletedResult.data || []).length,
        limit: DELETED_PAGE_SIZE,
        offset: deletedOffset,
        hasMore: false,
      })
      setAudits(auditsResult.data || [])
      setAuditMeta(auditsResult.meta || {
        total: (auditsResult.data || []).length,
        limit: AUDIT_PAGE_SIZE,
        offset: auditOffset,
        hasMore: false,
      })
    } catch (requestError) {
      const status = requestError.response?.status
      setError(status === 403
        ? '当前账号没有管理员权限。请使用已配置 ADMIN_USER_IDS 或 role=admin 的账号登录。'
        : '治理数据加载失败，请确认 API 正在运行后重试。')
    } finally {
      setLoading(false)
    }
  }, [
    auditAction, auditTargetType, auditOffset, deletedOffset, deletedTargetType,
    reportOffset, reportTargetType, userOffset, userQuery, userRole,
  ])

  useEffect(() => { load() }, [load])

  const resolveReport = async (report, status) => {
    setWorkingId(report.id)
    setNotice('')
    try {
      await api.resolveAdminReport(report.id, {
        status,
        note: notes[report.id] || '',
        expectedStatus: 'pending',
      })
      setNotice(`举报已${status === 'resolved' ? '确认处理' : '驳回'}，操作已写入审计日志。`)
      if (reports.length === 1 && reportOffset > 0) {
        setReportOffset(Math.max(0, reportOffset - REPORT_PAGE_SIZE))
      } else {
        await load()
      }
    } catch (requestError) {
      if (requestError.response?.status === 409) {
        await load()
        setError(requestError.response?.data?.message || '举报已被其他管理员处理')
      } else {
        setError(requestError.response?.data?.message || '举报处理失败')
      }
    } finally {
      setWorkingId('')
    }
  }

  const changeUserRole = async user => {
    const nextRole = user.role === 'admin' ? 'user' : 'admin'
    const reason = window.prompt(
      `将 ${user.username} 的角色从 ${user.role} 改为 ${nextRole}。请输入至少 4 个字的变更理由：`,
      '',
    )
    if (reason === null) return
    setWorkingId(`role-${user.id}`)
    setError('')
    setNotice('')
    try {
      await api.updateAdminUserRole(user.id, {
        role: nextRole,
        expectedRole: user.role,
        reason,
      })
      setNotice(`已将 ${user.username} 的角色改为 ${nextRole}，变更理由已写入审计日志。`)
      await load()
    } catch (requestError) {
      if (requestError.response?.status === 409) await load()
      setError(requestError.response?.data?.message || '角色变更失败')
    } finally {
      setWorkingId('')
    }
  }

  const restoreContent = async item => {
    setWorkingId(item.id)
    setNotice('')
    try {
      const result = await api.restoreAdminContent(item.type, item.id)
      const count = result.data?.restored?.length || 1
      setNotice(`已恢复 ${count} 条关联记录，操作已写入审计日志。`)
      if (deleted.length === 1 && deletedOffset > 0) {
        setDeletedOffset(Math.max(0, deletedOffset - DELETED_PAGE_SIZE))
      } else {
        await load()
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || '内容恢复失败')
    } finally {
      setWorkingId('')
    }
  }

  const openContentEditor = async (report, { force = false } = {}) => {
    if (editors[report.id]?.open && !force) {
      setEditors(current => ({ ...current, [report.id]: { ...current[report.id], open: false } }))
      return
    }
    setWorkingId(`edit-${report.id}`)
    setError('')
    try {
      const result = await api.getAdminContent(report.targetType, report.targetId)
      setEditors(current => ({
        ...current,
        [report.id]: {
          open: true,
          targetType: report.targetType,
          targetId: report.targetId,
          title: result.data.title || '',
          content: result.data.content || '',
          revision: result.data.revision,
          reason: '',
          conflict: false,
        },
      }))
    } catch (requestError) {
      setError(requestError.response?.data?.message || '无法读取待修订内容，内容可能已被删除')
    } finally {
      setWorkingId('')
    }
  }

  const updateEditor = (reportId, field, value) => {
    setEditors(current => ({
      ...current,
      [reportId]: { ...current[reportId], [field]: value },
    }))
  }

  const saveContentEdit = async report => {
    const editor = editors[report.id]
    if (!editor) return
    setWorkingId(`edit-${report.id}`)
    setError('')
    setNotice('')
    try {
      const payload = {
        content: editor.content,
        reason: editor.reason,
        expectedRevision: editor.revision,
      }
      if (editor.targetType === 'question') payload.title = editor.title
      const result = await api.updateAdminContent(editor.targetType, editor.targetId, payload)
      setEditors(current => ({ ...current, [report.id]: { ...editor, open: false } }))
      setNotice(`已修订${typeLabel[editor.targetType]}，字段 ${result.data.changedFields.join('、')} 已写入审计日志。`)
      await load()
    } catch (requestError) {
      if (requestError.response?.status === 409) {
        setEditors(current => ({
          ...current,
          [report.id]: { ...current[report.id], conflict: true },
        }))
      }
      setError(requestError.response?.data?.message || '内容修订失败')
    } finally {
      setWorkingId('')
    }
  }

  const exportAuditLog = async () => {
    setExportingAudit(true)
    setError('')
    setNotice('')
    try {
      const result = await api.exportAdminAuditLog({
        action: auditAction || undefined,
        targetType: auditTargetType || undefined,
      })
      const url = URL.createObjectURL(result.blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setNotice(
        `已导出当前筛选 ${result.exported} / ${result.total} 条审计记录${result.truncated ? '；达到 1000 条上限，文件已截断' : ''}。文件 SHA-256 ${result.sha256.slice(0, 12)}…，导出事件 ${result.exportEventId} 已写入审计链。CSV 含治理理由和内部 ID，请按私密数据保存。`,
      )
    } catch (requestError) {
      setError(requestError.response?.data?.message || '审计 CSV 导出失败')
    } finally {
      setExportingAudit(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f4efe5] text-[#1e1b16]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-16">
        <header className="grid lg:grid-cols-[1.35fr_0.65fr] gap-10 items-end pb-8 border-b-2 border-[#1e1b16]">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#c64b21]">
              <ShieldCheck size={18} /> 社区治理 / V2
            </div>
            <h1 className="mt-3 text-4xl sm:text-6xl font-black leading-[0.95] tracking-[-0.04em]">
              让每次处理<br />都有证据可回看
            </h1>
          </div>
          <div className="lg:pb-1">
            <p className="text-sm leading-7 text-[#5f584d]">
              举报结论、软删除恢复和管理员动作统一进入审计链。这里是人工治理工具，不是自动判罚模型。
            </p>
            <button onClick={load} disabled={loading}
              className="mt-4 inline-flex items-center gap-2 text-sm font-bold border-b border-[#1e1b16] pb-1 disabled:opacity-50">
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> 刷新治理数据
            </button>
          </div>
        </header>

        {error && (
          <div role="alert" className="my-6 border border-[#c64b21] bg-[#fff8ee] px-4 py-3 text-sm text-[#7f2f16]">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="my-6 border border-[#62754a] bg-[#f4f7ea] px-4 py-3 text-sm text-[#344226]">
            {notice}
          </div>
        )}

        {loading && !overview ? (
          <p className="py-20 text-[#756e62]">正在读取治理证据…</p>
        ) : overview && (
          <>
            <section aria-label="治理概况" className="grid grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-8 py-10">
              <Metric label="待处理举报" value={overview.pendingReports} detail="需要人工给出结论" />
              <Metric label="有效问题" value={overview.active.questions} detail={`已删除 ${overview.deleted.questions}`} />
              <Metric label="有效回答" value={overview.active.answers} detail={`已删除 ${overview.deleted.answers}`} />
              <Metric label="有效评论" value={overview.active.comments} detail={`已删除 ${overview.deleted.comments}`} />
              <Metric label="审计事件" value={overview.audits} detail={`SQLite schema v${overview.storage.schemaVersion} · 管理统计 SQL 直读`} />
            </section>

            <section aria-labelledby="user-governance-heading" className="mb-12 border-y-2 border-[#1e1b16] py-7">
              <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
                <div>
                  <div className="flex items-center gap-2 text-[#c64b21] font-bold text-sm"><Users size={17} /> 账号与权限</div>
                  <h2 id="user-governance-heading" className="mt-1 text-2xl font-black">角色变更必须说明理由</h2>
                  <p className="mt-2 max-w-2xl text-xs leading-5 text-[#756e62]">
                    列表由关系型用户表直接分页；不展示密码散列。当前账号和 ADMIN_USER_IDS 授权账号不能在这里降权。
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <label className="text-[11px] font-bold tracking-[0.08em] text-[#5f584d]">
                    搜索账号
                    <input value={userQuery}
                      onChange={event => { setUserQuery(event.target.value); setUserOffset(0) }}
                      placeholder="用户名或用户 ID"
                      className="mt-1 block w-full min-w-52 bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-xs text-[#1e1b16] outline-none focus:border-[#c64b21]" />
                  </label>
                  <label className="text-[11px] font-bold tracking-[0.08em] text-[#5f584d]">
                    角色
                    <select value={userRole}
                      onChange={event => { setUserRole(event.target.value); setUserOffset(0) }}
                      className="mt-1 block w-full bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-xs text-[#1e1b16] outline-none focus:border-[#c64b21]">
                      <option value="">全部角色</option>
                      <option value="user">普通用户</option>
                      <option value="admin">管理员</option>
                    </select>
                  </label>
                </div>
              </div>
              {users.length === 0 ? <EmptyLine>当前筛选条件下没有账号。</EmptyLine> : (
                <div className="mt-5 divide-y divide-[#bcb3a4] border-y border-[#bcb3a4]">
                  {users.map(user => (
                    <div key={user.id} className="py-4 grid sm:grid-cols-[1fr_auto] gap-4 sm:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold">{user.username}</span>
                          <span className="border border-[#a49b8c] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">{user.role}</span>
                          {user.configuredAdmin && <span className="text-[10px] font-bold text-[#c64b21]">环境配置授权</span>}
                        </div>
                        <p className="mt-1 truncate text-xs text-[#756e62]">{user.id}{user.email ? ` · ${user.email}` : ''}</p>
                      </div>
                      <button type="button" onClick={() => changeUserRole(user)}
                        disabled={user.configuredAdmin || workingId === `role-${user.id}`}
                        className="border border-[#1e1b16] px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-35">
                        {user.role === 'admin' ? '改为普通用户' : '授予管理员'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-[#756e62]">
                <span>第 {Math.floor(userMeta.offset / userMeta.limit) + 1} 页 · 本页 {users.length} / 共 {userMeta.total} 个账号</span>
                <div className="flex gap-2">
                  <button type="button" disabled={userMeta.offset === 0}
                    onClick={() => setUserOffset(Math.max(0, userMeta.offset - userMeta.limit))}
                    className="border border-[#a49b8c] px-2 py-1 font-bold text-[#1e1b16] disabled:opacity-35">上一页</button>
                  <button type="button" disabled={!userMeta.hasMore}
                    onClick={() => setUserOffset(userMeta.offset + userMeta.limit)}
                    className="border border-[#a49b8c] px-2 py-1 font-bold text-[#1e1b16] disabled:opacity-35">下一页</button>
                </div>
              </div>
            </section>

            <div className="grid xl:grid-cols-[1.25fr_0.75fr] gap-12 xl:gap-16">
              <div className="space-y-14">
                <section>
                  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-5">
                    <div>
                      <div className="flex items-center gap-2 text-[#c64b21] font-bold text-sm"><AlertTriangle size={17} /> 举报队列</div>
                      <h2 className="mt-1 text-2xl font-black">先记录理由，再给结论</h2>
                    </div>
                    <label className="text-[11px] font-bold tracking-[0.08em] text-[#5f584d]">
                      内容类型
                      <select value={reportTargetType}
                        onChange={event => { setReportTargetType(event.target.value); setReportOffset(0) }}
                        aria-label="举报内容类型筛选"
                        className="mt-1 block min-w-36 bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-xs text-[#1e1b16] outline-none focus:border-[#c64b21]">
                        <option value="">全部类型</option>
                        <option value="question">问题</option>
                        <option value="answer">回答</option>
                        <option value="comment">评论</option>
                      </select>
                    </label>
                  </div>
                  {reports.length === 0 ? <EmptyLine>当前没有待处理举报。新的举报会在这里按时间倒序出现。</EmptyLine> : (
                    <div className="divide-y divide-[#bcb3a4] border-y border-[#1e1b16]">
                      {reports.map(report => (
                        <article key={report.id} className="py-5 grid sm:grid-cols-[1fr_15rem] gap-5">
                          <div>
                            <div className="text-xs font-bold tracking-wider text-[#c64b21]">
                              {typeLabel[report.targetType] || report.targetType} · {report.targetId}
                            </div>
                            <p className="mt-2 font-bold leading-6">{report.reason}</p>
                            <p className="mt-2 text-xs text-[#756e62]">举报人 {report.reporterId} · {new Date(report.createdAt).toLocaleString('zh-CN')}</p>
                            <button type="button" onClick={() => openContentEditor(report)}
                              disabled={workingId === `edit-${report.id}`}
                              aria-expanded={Boolean(editors[report.id]?.open)}
                              className="mt-4 inline-flex items-center gap-2 border-b border-[#1e1b16] pb-1 text-xs font-bold disabled:opacity-50">
                              {editors[report.id]?.open ? <X size={14} /> : <PencilLine size={14} />}
                              {editors[report.id]?.open ? '收起修订' : '查看并修订原内容'}
                            </button>
                            {editors[report.id]?.open && (
                              <div className="mt-4 border-l-2 border-[#c64b21] pl-4 space-y-3">
                                <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#c64b21]">人工修订 · 所有变更留痕</div>
                                {editors[report.id].conflict && (
                                  <div role="alert" className="border border-[#c64b21] bg-[#fff8ee] px-3 py-2 text-xs leading-5 text-[#7f2f16]">
                                    当前草稿基于旧版本。为避免覆盖其他管理员的修改，请先
                                    <button type="button" onClick={() => openContentEditor(report, { force: true })}
                                      className="mx-1 font-bold underline underline-offset-2">
                                      重新载入最新内容
                                    </button>
                                    再重新核对。
                                  </div>
                                )}
                                {report.targetType === 'question' && (
                                  <label className="block text-xs font-bold text-[#5f584d]">
                                    标题
                                    <input value={editors[report.id].title}
                                      onChange={event => updateEditor(report.id, 'title', event.target.value)}
                                      maxLength={120}
                                      className="mt-1 block w-full bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-sm text-[#1e1b16] outline-none focus:border-[#c64b21]" />
                                  </label>
                                )}
                                <label className="block text-xs font-bold text-[#5f584d]">
                                  正文
                                  <textarea value={editors[report.id].content}
                                    onChange={event => updateEditor(report.id, 'content', event.target.value)}
                                    maxLength={10000}
                                    className="mt-1 block w-full min-h-28 resize-y bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-sm leading-6 text-[#1e1b16] outline-none focus:border-[#c64b21]" />
                                </label>
                                <label className="block text-xs font-bold text-[#5f584d]">
                                  修订理由（至少 4 个字）
                                  <input value={editors[report.id].reason}
                                    onChange={event => updateEditor(report.id, 'reason', event.target.value)}
                                    maxLength={500}
                                    placeholder="说明事实依据或适用规则"
                                    className="mt-1 block w-full bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-sm text-[#1e1b16] outline-none focus:border-[#c64b21]" />
                                </label>
                                <button type="button" onClick={() => saveContentEdit(report)}
                                  disabled={workingId === `edit-${report.id}`}
                                  className="inline-flex items-center gap-2 bg-[#c64b21] text-[#fffaf1] px-4 py-2 text-xs font-bold disabled:opacity-50">
                                  <Check size={14} /> 保存修订并留痕
                                </button>
                              </div>
                            )}
                          </div>
                          <div>
                            <label className="text-xs font-bold text-[#5f584d]" htmlFor={`note-${report.id}`}>处理备注</label>
                            <textarea id={`note-${report.id}`} value={notes[report.id] || ''}
                              onChange={event => setNotes(current => ({ ...current, [report.id]: event.target.value }))}
                              placeholder="事实、规则条款或复核说明"
                              className="mt-1 w-full min-h-20 resize-y bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-sm outline-none focus:border-[#c64b21]" />
                            <p className="mt-1 text-[11px] text-[#756e62]">至少 4 个字；事实、规则或复核依据会进入审计日志。</p>
                            <div className="mt-2 flex gap-2">
                              <button disabled={workingId === report.id || (notes[report.id] || '').trim().length < 4} onClick={() => resolveReport(report, 'resolved')}
                                className="flex-1 inline-flex items-center justify-center gap-1 bg-[#1e1b16] text-[#fffaf1] px-3 py-2 text-xs font-bold disabled:opacity-50">
                                <Check size={14} /> 确认处理
                              </button>
                              <button disabled={workingId === report.id || (notes[report.id] || '').trim().length < 4} onClick={() => resolveReport(report, 'dismissed')}
                                className="inline-flex items-center justify-center gap-1 border border-[#1e1b16] px-3 py-2 text-xs font-bold disabled:opacity-50">
                                <CircleSlash size={14} /> 驳回
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-[#756e62]">
                    <span>
                      第 {Math.floor(reportMeta.offset / reportMeta.limit) + 1} 页 · 本页 {reports.length} / 共 {reportMeta.total} 条待处理
                    </span>
                    <div className="flex gap-2">
                      <button type="button" disabled={reportMeta.offset === 0}
                        onClick={() => setReportOffset(Math.max(0, reportMeta.offset - reportMeta.limit))}
                        className="border border-[#a49b8c] px-2 py-1 font-bold text-[#1e1b16] disabled:opacity-35">
                        上一页
                      </button>
                      <button type="button" disabled={!reportMeta.hasMore}
                        onClick={() => setReportOffset(reportMeta.offset + reportMeta.limit)}
                        className="border border-[#a49b8c] px-2 py-1 font-bold text-[#1e1b16] disabled:opacity-35">
                        下一页
                      </button>
                    </div>
                  </div>
                </section>

                <section>
                  <div className="flex items-center gap-2 text-[#c64b21] font-bold text-sm"><ArchiveRestore size={17} /> 恢复站</div>
                  <div className="mt-1 mb-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                    <h2 className="text-2xl font-black">软删除内容仍可追溯</h2>
                    <label className="text-[11px] font-bold tracking-[0.08em] text-[#5f584d]">
                      内容类型
                      <select value={deletedTargetType}
                        onChange={event => { setDeletedTargetType(event.target.value); setDeletedOffset(0) }}
                        aria-label="已删除内容类型筛选"
                        className="mt-1 block min-w-36 bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-xs text-[#1e1b16] outline-none focus:border-[#c64b21]">
                        <option value="">全部类型</option>
                        <option value="question">问题</option>
                        <option value="answer">回答</option>
                        <option value="comment">评论</option>
                      </select>
                    </label>
                  </div>
                  {deleted.length === 0 ? <EmptyLine>没有待恢复内容。删除操作仍会保留在审计日志中。</EmptyLine> : (
                    <div className="divide-y divide-[#bcb3a4] border-y border-[#1e1b16]">
                      {deleted.map(item => (
                        <div key={`${item.type}-${item.id}`} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#c64b21]">{typeLabel[item.type]} · {item.id}</div>
                            <p className="mt-1 font-bold truncate">{item.title || item.content || '无摘要'}</p>
                            <p className="mt-1 text-xs text-[#756e62]">{item.deletionReason} · {new Date(item.deletedAt).toLocaleString('zh-CN')}</p>
                          </div>
                          <button disabled={workingId === item.id} onClick={() => restoreContent(item)}
                            className="shrink-0 inline-flex items-center justify-center gap-2 border border-[#1e1b16] px-4 py-2 text-sm font-bold hover:bg-[#1e1b16] hover:text-[#fffaf1] disabled:opacity-50">
                            <ArchiveRestore size={16} /> 恢复
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-[#756e62]">
                    <span>
                      第 {Math.floor(deletedMeta.offset / deletedMeta.limit) + 1} 页 · 本页 {deleted.length} / 共 {deletedMeta.total} 条已删除内容
                    </span>
                    <div className="flex gap-2">
                      <button type="button" disabled={deletedMeta.offset === 0}
                        onClick={() => setDeletedOffset(Math.max(0, deletedMeta.offset - deletedMeta.limit))}
                        className="border border-[#a49b8c] px-2 py-1 font-bold text-[#1e1b16] disabled:opacity-35">
                        上一页
                      </button>
                      <button type="button" disabled={!deletedMeta.hasMore}
                        onClick={() => setDeletedOffset(deletedMeta.offset + deletedMeta.limit)}
                        className="border border-[#a49b8c] px-2 py-1 font-bold text-[#1e1b16] disabled:opacity-35">
                        下一页
                      </button>
                    </div>
                  </div>
                </section>
              </div>

              <aside className="xl:border-l xl:border-[#a49b8c] xl:pl-10">
                <div className="flex items-center gap-2 text-[#c64b21] font-bold text-sm"><FileClock size={17} /> 最近审计</div>
                <h2 className="mt-1 text-2xl font-black">谁，在何时，做了什么</h2>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
                  <label className="text-[11px] font-bold tracking-[0.08em] text-[#5f584d]">
                    动作
                    <select value={auditAction} onChange={event => { setAuditAction(event.target.value); setAuditOffset(0) }}
                      aria-label="审计动作筛选"
                      className="mt-1 block w-full bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-xs text-[#1e1b16] outline-none focus:border-[#c64b21]">
                      <option value="">全部动作</option>
                      <option value="report.resolved">举报已处理</option>
                      <option value="report.dismissed">举报已驳回</option>
                      <option value="content.admin_edit">管理员修订</option>
                      <option value="content.soft_delete">软删除</option>
                      <option value="content.restore">恢复内容</option>
                      <option value="audit.exported">审计导出</option>
                      <option value="user.role_changed">角色变更</option>
                    </select>
                  </label>
                  <label className="text-[11px] font-bold tracking-[0.08em] text-[#5f584d]">
                    内容类型
                    <select value={auditTargetType} onChange={event => { setAuditTargetType(event.target.value); setAuditOffset(0) }}
                      aria-label="审计内容类型筛选"
                      className="mt-1 block w-full bg-[#fffaf1] border border-[#a49b8c] px-3 py-2 text-xs text-[#1e1b16] outline-none focus:border-[#c64b21]">
                      <option value="">全部类型</option>
                      <option value="question">问题</option>
                      <option value="answer">回答</option>
                      <option value="comment">评论</option>
                      <option value="audit_log">审计日志</option>
                      <option value="user">用户</option>
                    </select>
                  </label>
                </div>
                <button type="button" onClick={exportAuditLog} disabled={exportingAudit}
                  className="mt-3 inline-flex items-center gap-2 border-b border-[#1e1b16] pb-1 text-xs font-bold disabled:opacity-50">
                  <Download size={14} /> {exportingAudit ? '正在导出…' : '导出当前筛选（最多 1000 条）'}
                </button>
                <p className="mt-2 text-[11px] leading-5 text-[#756e62]">
                  导出文件含处理理由和内部 ID，仅限管理员私密留存；下载结果会显示数量、截断状态、SHA-256 和导出事件 ID。
                </p>
                <ol className="mt-6 space-y-0">
                  {audits.map((audit, index) => (
                    <li key={audit.id} className="grid grid-cols-[2.2rem_1fr] gap-3 pb-6">
                      <div className="text-xs font-black tabular-nums text-[#c64b21] pt-0.5">{String(index + 1).padStart(2, '0')}</div>
                      <div className="border-b border-[#c8c0b3] pb-5">
                        <div className="font-bold text-sm">{audit.action}</div>
                        <div className="mt-1 text-xs leading-5 text-[#756e62]">
                          {audit.targetType} · {audit.targetId}<br />
                          操作者 {audit.actorId} · {new Date(audit.createdAt).toLocaleString('zh-CN')}
                        </div>
                        {audit.reason && (
                          <p className="mt-2 border-l-2 border-[#c64b21] pl-2 text-xs leading-5 text-[#4f493f]">
                            依据：{audit.reason}
                          </p>
                        )}
                        {(audit.metadata?.beforeStatus || audit.metadata?.afterStatus) && (
                          <div className="mt-2 text-[11px] font-bold text-[#756e62]">
                            状态 {audit.metadata?.beforeStatus || '—'} → {audit.metadata?.afterStatus || '—'}
                          </div>
                        )}
                        {Array.isArray(audit.metadata?.changedFields) && audit.metadata.changedFields.length > 0 && (
                          <div className="mt-1 text-[11px] text-[#756e62]">
                            变更字段：{audit.metadata.changedFields.join('、')}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
                {audits.length === 0 && <EmptyLine>当前筛选条件下暂无审计事件。</EmptyLine>}
                <div className="mt-2 flex items-center justify-between gap-3 border-t border-[#c8c0b3] pt-3 text-[11px] text-[#756e62]">
                  <span>
                    第 {Math.floor(auditMeta.offset / auditMeta.limit) + 1} 页 · 本页 {audits.length} / 共 {auditMeta.total} 条
                  </span>
                  <div className="flex gap-2">
                    <button type="button" disabled={auditMeta.offset === 0}
                      onClick={() => setAuditOffset(Math.max(0, auditMeta.offset - auditMeta.limit))}
                      className="border border-[#a49b8c] px-2 py-1 font-bold text-[#1e1b16] disabled:opacity-35">
                      上一页
                    </button>
                    <button type="button" disabled={!auditMeta.hasMore}
                      onClick={() => setAuditOffset(auditMeta.offset + auditMeta.limit)}
                      className="border border-[#a49b8c] px-2 py-1 font-bold text-[#1e1b16] disabled:opacity-35">
                      下一页
                    </button>
                  </div>
                </div>

                <div className="mt-10 border-t-2 border-[#1e1b16] pt-5 space-y-3 text-sm text-[#5f584d]">
                  <div className="flex items-center gap-2 font-bold text-[#1e1b16]"><Database size={16} /> {overview.storage.engine}</div>
                  <div className="flex items-center gap-2"><Users size={16} /> {overview.users} 个账号记录</div>
                  <p className="text-xs leading-5">管理员操作会落入关系库审计表。界面只证明本地治理链路可用，不等同生产权限审计或合规认证。</p>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
