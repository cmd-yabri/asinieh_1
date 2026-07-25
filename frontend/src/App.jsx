import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'
import Layout from './components/Layout.jsx'
import { Skeleton } from './components/ui/skeleton.jsx'

const Appointments = lazy(() => import('./pages/Appointments.jsx'))
const Checkout = lazy(() => import('./pages/Checkout.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Expenses = lazy(() => import('./pages/Expenses.jsx'))
const Inventory = lazy(() => import('./pages/Inventory.jsx'))
const Invoices = lazy(() => import('./pages/Invoices.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const Patients = lazy(() => import('./pages/Patients.jsx'))
const Services = lazy(() => import('./pages/Services.jsx'))
const WhatsApp = lazy(() => import('./pages/WhatsApp.jsx'))

function RouteFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-12 w-72 max-w-full" />
      <Skeleton className="h-5 w-[36rem] max-w-full" />
      <div className="grid gap-4 xl:grid-cols-[1fr,0.95fr]">
        <Skeleton className="h-[30rem] rounded-[1.75rem]" />
        <Skeleton className="h-[30rem] rounded-[1.75rem]" />
      </div>
    </div>
  )
}

export default function App() {
  const { user, isAdmin } = useAuth()

  if (!user) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    )
  }

  return (
    <Layout>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={isAdmin ? <Dashboard /> : <Navigate to="/appointments" replace />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/services" element={<Services />} />
          <Route path="/whatsapp" element={<WhatsApp />} />
          {isAdmin && <Route path="/expenses" element={<Expenses />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}
