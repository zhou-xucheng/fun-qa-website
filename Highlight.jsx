export function Highlight({ text, keyword, className = '' }) {
  if (!keyword || !text) return <>{text}</>
  const idx = text.toLowerCase().indexOf(keyword.toLowerCase())
  if (idx === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, idx)}
      <mark className={`bg-neon-yellow/30 text-neon-yellow rounded px-0.5 ${className}`}>
        {text.slice(idx, idx + keyword.length)}
      </mark>
      {text.slice(idx + keyword.length)}
    </>
  )
}

export default Highlight