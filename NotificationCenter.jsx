import { useState, useEffect } from 'react'
import { Bell, Check, ThumbsUp, MessageCircle, Award, X } from 'lucide-react'
import { api, authStore } from './clientApi.js'

const TYPE_CONFIG = {
  upvote: { icon: ThumbsUp, color: 'neon-pink', label: '赞' },
  answer: { icon: MessageCircle, color: 'neon-cyan', label: '回答' },
  system: { icon: Award, color: 'neon-yellow', label: '系统' },
}

const formatTime = (dateStr) => {
  if (!dateStr) return ''
  const now = Date.now()
  const t = new Date(dateStr).getTime()
  const diff = now - t
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return `${Math.floor(diff / 86400000)}天前`
}

export default function NotificationCenter({ onClose }) {
  const [list, setList] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!authStore.getToken()) return
    setLoading(true)
    api.getNotifications({ limit: 50, offset: 0 }).then(r => {
      if (r?.success) {
        setList(r.data?.list || [])
        setUnreadCount(Number(r.data?.unreadCount || 0))
      }
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const handleReadAll = () => {
    if (!authStore.getToken()) return
    api.readAllNotifications().then(r => {
      if (r?.success) {
        setList(prev => prev.map(n => ({ ...n, read: true })))
        setUnreadCount(0)
      }
    }).catch(() => {})
  }

  return (
    <div className="absolute right-0 top-full mt-2 w-80 bg-[#1a1a2e] rounded-xl border border-gray-800 shadow-xl animate-slide-up overflow-hidden">
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-gray-200 flex items-center gap-2">
            <Bell size={18} className="text-neon-pink" />
            通知中心
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-neon-pink text-white text-[10px]">{unreadCount}</span>
            )}
          </h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300"><X size={18} /></button>
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto">
        {loading ? (
          <div className="p-8 text-center text-gray-500 text-sm">加载中...</div>
        ) : !authStore.getToken() ? (
          <div className="p-8 text-center text-gray-500">
            <Bell size={32} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">登录后查看通知</p>
          </div>
        ) : list.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <Bell size={32} className="mx-auto mb-2 opacity-50" />
            <p>暂无通知 🎉</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {list.map(n => {
              const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.system
              const Icon = cfg.icon
              return (
                <div key={n.id}
                  className={`p-4 hover:bg-white/5 transition-colors ${!n.read ? 'bg-neon-pink/5' : ''}`}>
                  <div className="flex gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-${cfg.color}/20 text-${cfg.color}`}>
                      <Icon size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-300">{n.content || n.message || '收到一条通知'}</p>
                      <p className="text-xs text-gray-500 mt-1">{formatTime(n.createdAt)}</p>
                    </div>
                    {!n.read && <div className="w-2 h-2 rounded-full bg-neon-pink flex-shrink-0 mt-2" />}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {unreadCount > 0 && authStore.getToken() && (
        <div className="p-3 border-t border-gray-800">
          <button onClick={handleReadAll}
            className="w-full py-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-200 text-sm transition-all flex items-center justify-center gap-2">
            <Check size={16} /> 全部标为已读
          </button>
        </div>
      )}
    </div>
  )
}
