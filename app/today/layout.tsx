import Sidebar from '@/components/sidebar'
import Header from '@/components/header'
import AuthGuard from '@/components/AuthGuard'
import EntryTransition from '@/components/EntryTransition'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthGuard>
      <EntryTransition />
      <div className="flex h-screen bg-background">
        <Sidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header />
          <main className="flex-1 overflow-y-auto bg-background">
            {children}
          </main>
        </div>
      </div>
    </AuthGuard>
  )
}
