/**
 * ============================================
 * 整活研究院 - 环境配置
 * ============================================
 * 所有环境相关的配置集中管理
 */

// API 配置
export const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_URL || '/api',
  TIMEOUT: 10000,
}

// 存储键名
export const STORAGE_KEYS = {
  TOKEN: 'fun_qa_token',
  USER: 'fun_qa_user',
  CONTRAST_MODE: 'fun_qa_contrast',
}

// 版本信息
export const APP_INFO = {
  name: '整活研究院',
  version: '2.0.0',
  tagline: '😂 认真你就输了',
}
