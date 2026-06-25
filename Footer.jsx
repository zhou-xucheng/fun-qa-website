import React from 'react'
import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { DAILY_WISDOMS, APP_INFO } from '../utils/constants.js'
import { getDayOfYear } from '../utils/helpers.js'

export default function Footer() {
  const wisdom = DAILY_WISDOMS[getDayOfYear() % DAILY_WISDOMS.length]

  return (
    <footer className="mt-16 border-t border-gray-800/50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* 上层信息 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
          <div>
            <h4 className="font-bold text-gray-300 mb-3 text-sm">🎭 关于{APP_INFO.name}</h4>
            <p className="text-xs text-gray-500 leading-relaxed">
              一个认真搞笑的沙雕社区。<br />
              所有内容纯属娱乐，<br />
              开心就好 😄
            </p>
          </div>
          <div>
            <h4 className="font-bold text-gray-300 mb-3 text-sm">📌 热门分类</h4>
            <div className="space-y-1.5 text-xs text-gray-500">
              <div>💼 职场整活</div>
              <div>😂 沙雕提问</div>
              <div>💕 恋爱百科</div>
              <div>❄️ 冷知识</div>
            </div>
          </div>
          <div>
            <h4 className="font-bold text-gray-300 mb-3 text-sm">🎮 整活工具</h4>
            <div className="space-y-1.5 text-xs text-gray-500">
              <div>🎲 骰子挑战</div>
              <div>🍀 运气测试</div>
              <div>💀 毒鸡汤</div>
              <div>📝 请假理由</div>
            </div>
          </div>
          <div>
            <h4 className="font-bold text-gray-300 mb-3 text-sm">⚠️ 使用须知</h4>
            <div className="space-y-1.5 text-xs text-gray-500">
              <div>🧠 纯娱乐，请勿当真</div>
              <div>🚫 禁止搬运和抄袭</div>
              <div>📧 联系我们</div>
              <div>📜 社区公约</div>
            </div>
          </div>
        </div>

        {/* 搞笑免责声明 */}
        <div className="rounded-2xl p-4 mb-6 text-center border border-neon-purple/20"
          style={{ background: 'linear-gradient(90deg, #1a0a2e, #16213e, #1a0a2e)' }}>
          <p className="text-xs text-gray-500 leading-relaxed">
            ⚠️ <b className="text-gray-400">免责声明</b>：
            本网站所有内容均为网友整活创作，纯属娱乐，如有雷同纯属巧合。
            本网站不对因阅读内容后产生的任何情绪波动（包括但不限于笑死、笑醒、笑出腹肌）负责。
            请各位整活人理性上网，开心最重要 🎉
          </p>
        </div>

        {/* 底部版权 */}
        <div className="border-t border-gray-800/50 pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-gray-500 text-xs">
            <span className="text-lg">🎭</span>
            <span>{APP_INFO.name} © {new Date().getFullYear()}</span>
            <span className="text-gray-700">|</span>
            <span>Made with <Heart size={12} className="inline text-neon-pink animate-pulse" /> by 沙雕网友</span>
          </div>

          <div className="flex items-center gap-4 text-xs text-gray-600">
            <span className="hover:text-neon-cyan transition cursor-pointer">关于我们</span>
            <span className="hover:text-neon-cyan transition cursor-pointer">隐私政策</span>
            <span className="hover:text-neon-cyan transition cursor-pointer">用户协议</span>
            <span className="hover:text-neon-cyan transition cursor-pointer">联系作者</span>
          </div>
        </div>

        {/* 每日沙雕名言 */}
        <div className="mt-6 text-center">
          <p className="text-xs text-gray-600">🌙 {wisdom}</p>
        </div>
      </div>
    </footer>
  )
}
