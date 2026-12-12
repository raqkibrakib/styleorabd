'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Phone, RefreshCw, Truck } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { authFetch } from '@/lib/auth-client';
import { formatBdt, ORDER_STATUS_META } from '@/lib/bangladesh';
import type { DeliveryStaff, Order } from '@/types/fashion';

export default function DeliveryDashboardPage() {
  const { lang, user, showToast } = useStore();
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [staff, setStaff] = useState<DeliveryStaff | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [metrics, setMetrics] = useState({
    assignedTotal: 0,
    completed: 0,
    active: 0,
    onTimeRate: 98.5,
  });
  const [proofNotes, setProofNotes] = useState<Record<number, string>>({});

  const loadDelivery = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/delivery', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      setForbidden(false);
      const data = await res.json();
      setStaff(data.staff || null);
      setOrders(data.orders || []);
      if (data.metrics) setMetrics(data.metrics);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDelivery();
  }, [loadDelivery, user?.id]);

  const toggleAvailability = async () => {
    if (!staff) return;
    const res = await authFetch('/api/delivery', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_availability',
        staffId: staff.id,
        isAvailable: !staff.isAvailable,
      }),
    });
    if (res.ok) {
      showToast(!staff.isAvailable ? 'Marked Available for Dispatch' : 'Marked Off Duty');
      void loadDelivery();
    }
  };

  const updateOrderDelivery = async (orderId: number, deliveryStatus: string) => {
    const res = await authFetch('/api/delivery', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_delivery_status',
        orderId,
        deliveryStatus,
        proofNote: proofNotes[orderId] || '',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not update delivery status');
    } else {
      showToast(`Order updated to ${deliveryStatus.replace(/_/g, ' ')}`);
      void loadDelivery();
    }
  };

  if (loading) {
    return <div className="p-16 text-center text-sm">Loading Delivery Portal...</div>;
  }

  if (forbidden || !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <Truck className="w-10 h-10 mx-auto text-[#141413]" />
        <h1 className="font-editorial text-4xl">Delivery Portal</h1>
        <p className="text-sm text-[#5C5B57]">
          Authorized access for STYLEORA Delivery Staff, Dispatch Managers, and Store Admins only.
        </p>
        <Link
          href="/login?next=/delivery"
          className="inline-block bg-[#141413] text-white px-7 py-3 text-xs uppercase tracking-wider"
        >
          Sign In to Delivery Portal
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-10 sm:py-14 space-y-8">
      <div className="border-b border-[#E5E3DC] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#5C5B57] mb-1">
            STYLEORA Fleet Operations
          </p>
          <h1 className="font-editorial text-4xl font-normal">Delivery Dispatch Dashboard</h1>
          <p className="text-xs text-[#5C5B57] mt-1">
            Signed in as {user.fullName} ({user.role.replace(/_/g, ' ')})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {staff ? (
            <button
              type="button"
              onClick={() => void toggleAvailability()}
              className={`px-4 py-2 text-xs uppercase tracking-wider border ${
                staff.isAvailable
                  ? 'border-[#2F4F3E] bg-emerald-50 text-[#2F4F3E]'
                  : 'border-[#E5E3DC] bg-[#FAF9F6] text-[#5C5B57]'
              }`}
            >
              {staff.isAvailable ? 'Status: Available for Dispatch' : 'Status: Off Duty'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void loadDelivery()}
            className="border border-[#E5E3DC] px-3 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Assigned', value: metrics.assignedTotal },
          { label: 'Active En Route', value: metrics.active },
          { label: 'Delivered', value: metrics.completed },
          { label: 'On-Time Rate', value: `${metrics.onTimeRate}%` },
        ].map((m) => (
          <div key={m.label} className="border border-[#E5E3DC] bg-[#FAF9F6] p-5">
            <p className="text-[11px] uppercase tracking-wider text-[#5C5B57]">{m.label}</p>
            <p className="font-mono text-2xl font-semibold mt-1">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Assigned Parcels */}
      <div className="space-y-4">
        <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">Assigned Fashion Parcels</h2>
        {orders.length === 0 ? (
          <div className="border border-[#E5E3DC] p-10 text-center text-sm text-[#5C5B57]">
            No parcels currently assigned.
          </div>
        ) : (
          orders.map((ord) => (
            <div key={ord.id} className="border border-[#E5E3DC] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F4F3EF] pb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-semibold">{ord.orderNumber}</span>
                    <span className="text-xs uppercase border border-[#E5E3DC] bg-[#FAF9F6] px-2 py-0.5">
                      {ORDER_STATUS_META[ord.status].en}
                    </span>
                    {ord.deliveryAssignment ? (
                      <span className="text-xs font-mono text-[#5C5B57]">
                        Rider: {ord.deliveryAssignment.staffName}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#5C5B57] mt-1">
                    {ord.customerName} · {ord.deliveryAddress}, {ord.area}, {ord.district}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <a
                    href={`tel:${ord.customerPhone}`}
                    className="inline-flex items-center gap-1.5 border border-[#E5E3DC] px-3 py-1.5 text-xs font-mono hover:border-[#141413]"
                  >
                    <Phone className="w-3.5 h-3.5" /> {ord.customerPhone}
                  </a>
                  <span className="font-mono text-sm font-semibold">
                    {ord.paymentMethod === 'cod' && ord.paymentStatus !== 'paid'
                      ? `Collect COD: ${formatBdt(ord.totalBdt, lang)}`
                      : `Paid (${formatBdt(ord.totalBdt, lang)})`}
                  </span>
                </div>
              </div>

              {ord.status !== 'delivered' && ord.status !== 'cancelled' ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    type="text"
                    value={proofNotes[ord.id] || ''}
                    onChange={(e) => setProofNotes((p) => ({ ...p, [ord.id]: e.target.value }))}
                    placeholder="Delivery confirmation note (e.g. Received by reception)"
                    className="flex-1 border border-[#E5E3DC] px-3 py-2 text-xs outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void updateOrderDelivery(ord.id, 'picked_up')}
                      className="border border-[#141413] px-3 py-2 text-xs uppercase tracking-wider hover:bg-[#FAF9F6]"
                    >
                      Picked Up
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateOrderDelivery(ord.id, 'out_for_delivery')}
                      className="border border-[#141413] px-3 py-2 text-xs uppercase tracking-wider hover:bg-[#FAF9F6]"
                    >
                      Out for Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateOrderDelivery(ord.id, 'delivered')}
                      className="bg-[#141413] text-white px-4 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Delivered
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#2F4F3E] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Completed{' '}
                  {ord.deliveryAssignment?.proofNote ? `— ${ord.deliveryAssignment.proofNote}` : ''}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
