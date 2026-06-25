export default function HomeSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Banner Skeleton */}
      <div className="skeleton h-20 rounded-xl mb-8"></div>

      {/* Hero Skeleton */}
      <div className="text-center py-8">
        <div className="skeleton w-24 h-24 rounded-full mx-auto mb-4"></div>
        <div className="skeleton h-10 w-64 mx-auto mb-2"></div>
        <div className="skeleton h-6 w-48 mx-auto"></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Category Skeleton */}
          <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] rounded-xl p-4">
            <div className="skeleton h-6 w-24 mb-3 rounded"></div>
            <div className="flex flex-wrap gap-2">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="skeleton h-8 w-24 rounded-full"></div>
              ))}
            </div>
          </div>

          {/* Questions Skeleton */}
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] rounded-xl p-5">
              <div className="flex items-start gap-3">
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="skeleton h-5 w-16 rounded-full"></div>
                    <div className="skeleton h-4 w-20 rounded"></div>
                  </div>
                  <div className="skeleton h-6 w-full rounded"></div>
                  <div className="skeleton h-4 w-32 rounded"></div>
                </div>
              </div>
              <div className="flex items-center gap-6 mt-4 pt-4 border-t border-gray-800">
                <div className="skeleton h-4 w-12 rounded"></div>
                <div className="skeleton h-4 w-12 rounded"></div>
              </div>
            </div>
          ))}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Tools Skeleton */}
          <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] rounded-xl p-4 border border-neon-pink/30">
            <div className="skeleton h-6 w-32 mx-auto mb-4 rounded"></div>
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="skeleton h-32 rounded-xl"></div>
              ))}
            </div>
          </div>

          {/* Ranking Skeleton */}
          <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] rounded-xl p-5">
            <div className="skeleton h-6 w-32 mb-4 rounded"></div>
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="skeleton w-6 h-6 rounded-full"></div>
                  <div className="skeleton h-4 flex-1 rounded"></div>
                </div>
              ))}
            </div>
          </div>

          {/* Login Skeleton */}
          <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] rounded-xl p-4">
            <div className="skeleton h-6 w-24 mx-auto mb-4 rounded"></div>
            <div className="space-y-3">
              <div className="skeleton h-10 w-full rounded"></div>
              <div className="skeleton h-10 w-full rounded"></div>
              <div className="skeleton h-10 w-full rounded"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
